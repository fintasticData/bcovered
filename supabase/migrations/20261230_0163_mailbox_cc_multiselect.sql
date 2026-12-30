-- Multi-select To/CC, and directory search that uses the text after the last comma.

create or replace function public.mailbox_directory(p_query text)
returns table (address text, display_name text, mailbox_kind text, is_self boolean)
language sql
stable
security definer
set search_path = public
as $$
  with q as (
    select trim(both from regexp_replace(coalesce(p_query, ''), '^.*[,;]', '')) as term
  )
  select i.address,
         coalesce(nullif(au.full_name, ''), split_part(i.address, '@', 1)) as display_name,
         i.kind as mailbox_kind,
         i.owner_id = auth.uid() as is_self
    from public.mailbox_instances i
    left join public.app_users au on au.id = i.owner_id
    cross join q
   where auth.uid() is not null
     and i.kind in ('provisioned', 'public')
     and i.address is not null
     and (
       length(q.term) = 0
       or i.address ilike '%' || q.term || '%'
       or au.full_name ilike '%' || q.term || '%'
       or exists (
         select 1 from public.mailbox_instances other
          where other.owner_id = i.owner_id
            and other.kind in ('provisioned', 'public')
            and other.address ilike '%' || q.term || '%'
       )
     )
   order by (i.owner_id = auth.uid()) desc, display_name, case when i.kind = 'provisioned' then 0 else 1 end
   limit case when length((select term from q)) = 0 then 80 else 24 end
$$;

drop function if exists public.mailbox_send(text[], text, text, text, uuid);

create function public.mailbox_send(
  p_to text[],
  p_subject text,
  p_body text,
  p_category text default 'general',
  p_draft_id uuid default null,
  p_cc text[] default '{}'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  sender public.mailbox_instances;
  sender_name text;
  to_list text[];
  cc_list text[];
  recipients text[];
  unknown text[];
  src text := 'internal-' || gen_random_uuid();
  thread text;
  cat text := coalesce(nullif(p_category, ''), 'general');
  delivered int;
  payload jsonb;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select coalesce(array_agg(distinct lower(trim(a))), '{}')
    into to_list
    from unnest(coalesce(p_to, '{}')) a
   where trim(a) <> '';

  select coalesce(array_agg(distinct lower(trim(a))), '{}')
    into cc_list
    from unnest(coalesce(p_cc, '{}')) a
   where trim(a) <> ''
     and lower(trim(a)) <> all (to_list);

  recipients := to_list || cc_list;

  if cardinality(to_list) = 0 then
    raise exception 'Add at least one recipient.';
  end if;
  if cardinality(recipients) > 10 then
    raise exception 'You can send to at most 10 members at a time.';
  end if;
  if length(trim(coalesce(p_subject, ''))) = 0 then
    raise exception 'Add a subject.';
  end if;
  if length(trim(coalesce(p_body, ''))) = 0 then
    raise exception 'Write a message before sending.';
  end if;
  if length(p_subject) > 200 or length(p_body) > 10000 then
    raise exception 'Subject or message is too long.';
  end if;
  if cat not in ('quote','claim','endorsement','renewal','general') then
    cat := 'general';
  end if;

  select coalesce(array_agg(r), '{}') into unknown
    from unnest(recipients) r
   where not exists (
     select 1 from public.mailbox_instances i
      where i.address = r and i.kind in ('provisioned', 'public')
   );
  if cardinality(unknown) > 0 then
    raise exception 'Only app members can receive mail for now. Not a member address: %', array_to_string(unknown, ', ');
  end if;

  sender := public.mailbox_provision(uid);
  select au.full_name into sender_name from public.app_users au where au.id = uid;
  thread := 'thread-' || src;
  payload := jsonb_build_object('internal', true, 'mail_to', to_jsonb(to_list), 'cc', to_jsonb(cc_list));

  insert into public.message_refs
    (mailbox_id, tenant_id, source_message_id, from_address, from_name, subject, snippet, body, category,
     thread_id, folder, sender_user_id, to_addresses, meta)
  select dest.id, dest.tenant_id, src, sender.address, sender_name, trim(p_subject), left(p_body, 280), p_body, cat,
         thread, 'inbox', uid, recipients, payload
    from public.mailbox_instances dest
   where dest.kind = 'provisioned'
     and dest.owner_id in (
       select i.owner_id
         from public.mailbox_instances i
        where i.address = any (recipients)
          and i.kind in ('provisioned', 'public')
     );
  get diagnostics delivered = row_count;

  insert into public.message_refs
    (mailbox_id, tenant_id, source_message_id, from_address, from_name, subject, snippet, body, category,
     thread_id, folder, sender_user_id, to_addresses, read_at, meta)
  values
    (sender.id, sender.tenant_id, src || '-sent', sender.address, sender_name, trim(p_subject), left(p_body, 280), p_body, cat,
     thread, 'sent', uid, recipients, now(), payload);

  if p_draft_id is not null then
    delete from public.message_refs r
     where r.id = p_draft_id and r.mailbox_id = sender.id and r.folder = 'drafts';
  end if;

  return jsonb_build_object('source_message_id', src, 'delivered', delivered, 'to', to_list, 'cc', cc_list);
end;
$$;

drop function if exists public.mailbox_save_draft(uuid, text[], text, text, text);

create function public.mailbox_save_draft(
  p_draft_id uuid,
  p_to text[],
  p_subject text,
  p_body text,
  p_category text default 'general',
  p_cc text[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  mb public.mailbox_instances;
  draft_id uuid;
  to_list text[];
  cc_list text[];
  recipients text[];
  payload jsonb;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if length(coalesce(p_subject, '')) > 200 or length(coalesce(p_body, '')) > 10000 then
    raise exception 'draft_too_long';
  end if;
  mb := public.mailbox_provision(uid);

  select coalesce(array_agg(distinct lower(trim(a))), '{}')
    into to_list
    from unnest(coalesce(p_to, '{}')) a
   where trim(a) <> '';
  select coalesce(array_agg(distinct lower(trim(a))), '{}')
    into cc_list
    from unnest(coalesce(p_cc, '{}')) a
   where trim(a) <> ''
     and lower(trim(a)) <> all (to_list);
  recipients := to_list || cc_list;
  payload := jsonb_build_object('internal', true, 'mail_to', to_jsonb(to_list), 'cc', to_jsonb(cc_list));

  update public.message_refs r
     set to_addresses = recipients,
         subject = nullif(trim(coalesce(p_subject, '')), ''),
         body = p_body,
         snippet = left(coalesce(p_body, ''), 280),
         category = coalesce(nullif(p_category, ''), 'general'),
         meta = coalesce(r.meta, '{}'::jsonb) || payload,
         updated_at = now(),
         received_at = now()
   where r.id = p_draft_id and r.mailbox_id = mb.id and r.folder = 'drafts'
  returning r.id into draft_id;

  if draft_id is null then
    insert into public.message_refs
      (mailbox_id, tenant_id, source_message_id, from_address, from_name, subject, snippet, body, category,
       folder, sender_user_id, to_addresses, read_at, meta)
    values
      (mb.id, mb.tenant_id, 'draft-' || gen_random_uuid(), mb.address,
       (select au.full_name from public.app_users au where au.id = uid),
       nullif(trim(coalesce(p_subject, '')), ''), left(coalesce(p_body, ''), 280), p_body,
       coalesce(nullif(p_category, ''), 'general'), 'drafts', uid, recipients, now(), payload)
    returning id into draft_id;
  end if;

  return draft_id;
end;
$$;

revoke all on function public.mailbox_directory(text) from public, anon;
revoke all on function public.mailbox_send(text[], text, text, text, uuid, text[]) from public, anon;
revoke all on function public.mailbox_save_draft(uuid, text[], text, text, text, text[]) from public, anon;
grant execute on function public.mailbox_directory(text) to authenticated;
grant execute on function public.mailbox_send(text[], text, text, text, uuid, text[]) to authenticated;
grant execute on function public.mailbox_save_draft(uuid, text[], text, text, text, text[]) to authenticated;
