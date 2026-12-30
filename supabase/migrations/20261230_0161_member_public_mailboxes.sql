-- Every person gets a BCovered mailbox and a public mailbox (their login email).
-- Directory lists the signed-in person and everyone else, searchable by either address.

alter table public.mailbox_instances drop constraint if exists mailbox_instances_kind_check;
alter table public.mailbox_instances
  add constraint mailbox_instances_kind_check
  check (kind = any (array[
    'provisioned'::text, 'connected'::text, 'virtual'::text, 'shared'::text,
    'relationship'::text, 'process'::text, 'internal'::text, 'public'::text
  ]));

create unique index if not exists mailbox_instances_one_public_per_owner
  on public.mailbox_instances (owner_id)
  where kind = 'public';

create or replace function public.mailbox_provision(p_user_id uuid)
returns public.mailbox_instances
language plpgsql
security definer
set search_path = public
as $$
declare
  mb public.mailbox_instances;
  pub public.mailbox_instances;
  pub_addr text;
begin
  select * into mb from public.mailbox_instances
   where owner_id = p_user_id and kind = 'provisioned'
   limit 1;
  if mb.id is null then
    insert into public.mailbox_instances (tenant_id, owner_id, kind, label, address, data_category)
    values (
      (select au.tenant_id from public.app_users au where au.id = p_user_id),
      p_user_id, 'provisioned', 'My inbox', public.mailbox_pick_address(p_user_id), 'live'
    )
    returning * into mb;

    insert into public.mailbox_members (mailbox_id, user_id, access)
    values (mb.id, p_user_id, 'manage')
    on conflict do nothing;
  end if;

  select lower(trim(coalesce(au.email, u.email, '')))
    into pub_addr
    from auth.users u
    left join public.app_users au on au.id = u.id
   where u.id = p_user_id;

  if pub_addr is not null
     and pub_addr <> ''
     and pub_addr <> lower(coalesce(mb.address, ''))
     and pub_addr ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    select * into pub from public.mailbox_instances
     where owner_id = p_user_id and kind = 'public'
     limit 1;

    if pub.id is null then
      insert into public.mailbox_instances (tenant_id, owner_id, kind, label, address, data_category)
      values (
        coalesce(mb.tenant_id, (select au.tenant_id from public.app_users au where au.id = p_user_id)),
        p_user_id, 'public', 'Public mailbox', pub_addr, 'live'
      )
      on conflict (address) do nothing
      returning * into pub;

      if pub.id is null then
        select * into pub from public.mailbox_instances
         where owner_id = p_user_id and kind = 'public'
         limit 1;
      end if;
    end if;

    if pub.id is not null then
      insert into public.mailbox_members (mailbox_id, user_id, access)
      values (pub.id, p_user_id, 'manage')
      on conflict do nothing;
    end if;
  end if;

  return mb;
end;
$$;

select public.mailbox_provision(u.id) from auth.users u;

create or replace function public.mailbox_provision_on_signup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.mailbox_provision(new.id);
  return new;
end;
$$;

drop trigger if exists mailbox_provision_on_signup on auth.users;
create trigger mailbox_provision_on_signup
  after insert on auth.users
  for each row execute function public.mailbox_provision_on_signup();

create or replace function public.ensure_my_mailbox()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  mb public.mailbox_instances;
  pub_addr text;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  mb := public.mailbox_provision(uid);
  select i.address into pub_addr
    from public.mailbox_instances i
   where i.owner_id = uid and i.kind = 'public'
   limit 1;

  if not exists (select 1 from public.message_refs r where r.mailbox_id = mb.id and r.meta ? 'sample') then
    insert into public.message_refs
      (mailbox_id, tenant_id, source_message_id, from_address, from_name, subject, snippet, category, thread_id, received_at, meta)
    values
      (mb.id, mb.tenant_id, 'sample-endorse-1', 'client@example.com', 'Thabo Nkosi',
       'Please add my new Mercedes-Benz', 'I bought a 2024 Mercedes-Benz C200 and need it added to my policy from Monday.',
       'endorsement', 'thread-thabo-1', now() - interval '35 minutes', '{"sample": true, "sender_role": "client"}'),
      (mb.id, mb.tenant_id, 'sample-quote-1', 'quotes@insurer.example', 'Insurer quotations desk',
       'Updated quotation received', 'Motor quotation QT-00342 attached. Premium revised after the no-claims bonus check.',
       'quote', 'thread-qt-00342', now() - interval '2 hours', '{"sample": true, "sender_role": "insurer", "reference": "QT-00342", "attachments": ["Quotation.pdf"]}'),
      (mb.id, mb.tenant_id, 'sample-confirm-1', 'broker@bcovered.example', 'B Covered broker desk',
       'Please confirm your vehicle details', 'Before we bind cover, please confirm the registration and tracking device on file.',
       'quote', 'thread-qt-00342', now() - interval '5 hours', '{"sample": true, "sender_role": "broker", "pending": true}'),
      (mb.id, mb.tenant_id, 'sample-claim-1', 'priya.naidoo@example.com', 'Priya Naidoo',
       'Accident photographs attached', 'Photos from this morning''s fender-bender. The rear bumper photo is still missing.',
       'claim', 'thread-priya-claim', now() - interval '1 day', '{"sample": true, "sender_role": "client", "missing": ["rear bumper photo"]}'),
      (mb.id, mb.tenant_id, 'sample-renewal-1', 'priya.naidoo@example.com', 'Priya Naidoo',
       'When is my renewal date?', 'Hi B Covered, can you confirm when my personal lines renewal date is?',
       'renewal', 'thread-priya-1', now() - interval '2 days', '{"sample": true, "sender_role": "client"}'),
      (mb.id, mb.tenant_id, 'sample-general-1', 'priya.naidoo@example.com', 'Priya Naidoo',
       'Please send my policy document', 'Please send me my policy schedule for the current year.',
       'general', 'thread-priya-1', now() - interval '3 days', '{"sample": true, "sender_role": "client"}')
    on conflict (mailbox_id, source_message_id) do nothing;
  end if;

  return to_jsonb(mb) || jsonb_build_object('public_address', pub_addr);
end;
$$;

drop function if exists public.mailbox_directory(text);

create function public.mailbox_directory(p_query text)
returns table (address text, display_name text, mailbox_kind text, is_self boolean)
language sql
stable
security definer
set search_path = public
as $$
  select i.address,
         coalesce(nullif(au.full_name, ''), split_part(i.address, '@', 1)) as display_name,
         i.kind as mailbox_kind,
         i.owner_id = auth.uid() as is_self
    from public.mailbox_instances i
    left join public.app_users au on au.id = i.owner_id
   where auth.uid() is not null
     and i.kind in ('provisioned', 'public')
     and i.address is not null
     and (
       length(trim(coalesce(p_query, ''))) = 0
       or i.address ilike '%' || trim(p_query) || '%'
       or au.full_name ilike '%' || trim(p_query) || '%'
       or exists (
         select 1 from public.mailbox_instances other
          where other.owner_id = i.owner_id
            and other.kind in ('provisioned', 'public')
            and other.address ilike '%' || trim(p_query) || '%'
       )
     )
   order by (i.owner_id = auth.uid()) desc, display_name, case when i.kind = 'provisioned' then 0 else 1 end
   limit case when length(trim(coalesce(p_query, ''))) = 0 then 80 else 24 end
$$;

create or replace function public.mailbox_send(
  p_to text[],
  p_subject text,
  p_body text,
  p_category text default 'general',
  p_draft_id uuid default null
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
  recipients text[];
  unknown text[];
  src text := 'internal-' || gen_random_uuid();
  thread text;
  cat text := coalesce(nullif(p_category, ''), 'general');
  delivered int;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select coalesce(array_agg(distinct lower(trim(a))), '{}')
    into recipients
    from unnest(coalesce(p_to, '{}')) a
   where trim(a) <> '';

  if cardinality(recipients) = 0 then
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

  insert into public.message_refs
    (mailbox_id, tenant_id, source_message_id, from_address, from_name, subject, snippet, body, category,
     thread_id, folder, sender_user_id, to_addresses, meta)
  select dest.id, dest.tenant_id, src, sender.address, sender_name, trim(p_subject), left(p_body, 280), p_body, cat,
         thread, 'inbox', uid, recipients, '{"internal": true}'::jsonb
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
     thread, 'sent', uid, recipients, now(), '{"internal": true}'::jsonb);

  if p_draft_id is not null then
    delete from public.message_refs r
     where r.id = p_draft_id and r.mailbox_id = sender.id and r.folder = 'drafts';
  end if;

  return jsonb_build_object('source_message_id', src, 'delivered', delivered, 'to', recipients);
end;
$$;

do $$
declare
  def text;
begin
  def := pg_get_functiondef('public.customer_profile_get()'::regprocedure);
  if position('publicMail' in def) = 0 then
    def := replace(def, 'v_mb public.mailbox_instances;', 'v_mb public.mailbox_instances;' || chr(10) || '  v_public text;');
    def := replace(
      def,
      'v_mb := public.mailbox_provision(uid);',
      'v_mb := public.mailbox_provision(uid);' || chr(10)
        || '  select i.address into v_public from public.mailbox_instances i where i.owner_id = uid and i.kind = ''public'' limit 1;'
    );
    def := replace(def, '''memberMail'', v_mb.address,', '''memberMail'', v_mb.address,' || chr(10) || '      ''publicMail'', v_public,');
    execute def;
  end if;
end;
$$;

revoke all on function public.mailbox_pick_address(uuid) from public, anon, authenticated;
revoke all on function public.mailbox_provision(uuid) from public, anon, authenticated;
revoke all on function public.mailbox_provision_on_signup() from public, anon, authenticated;
revoke all on function public.mailbox_directory(text) from public, anon;
revoke all on function public.mailbox_send(text[], text, text, text, uuid) from public, anon;
revoke all on function public.ensure_my_mailbox() from public, anon;
grant execute on function public.mailbox_directory(text) to authenticated;
grant execute on function public.mailbox_send(text[], text, text, text, uuid) to authenticated;
grant execute on function public.ensure_my_mailbox() to authenticated;
grant execute on function public.customer_profile_get() to authenticated;
