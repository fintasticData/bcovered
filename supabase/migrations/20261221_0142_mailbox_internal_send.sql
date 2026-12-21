-- Virtual mailboxes (phase 2): simple addresses, drafts and member-to-member sending.
-- Sending is internal only: every recipient must be an existing app-member mailbox. No external email leaves the app.
-- One send = one source message referenced from each recipient inbox and the sender's Sent folder.

begin;

alter table public.message_refs
  add column if not exists body text,
  add column if not exists folder text not null default 'inbox',
  add column if not exists sender_user_id uuid,
  add column if not exists to_addresses text[] not null default '{}',
  add column if not exists updated_at timestamptz not null default now();

alter table public.message_refs drop constraint if exists message_refs_folder_check;
alter table public.message_refs
  add constraint message_refs_folder_check check (folder in ('inbox','sent','drafts'));

create index if not exists message_refs_folder_idx
  on public.message_refs (mailbox_id, folder, received_at desc);

-- firstname@mail.bcovered.co.za, then firstname.lastname@, then firstname2@ …
create or replace function public.mailbox_pick_address(p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  domain constant text := '@mail.bcovered.co.za';
  full_name text;
  email text;
  first_part text;
  last_part text;
  candidate text;
  n int := 2;
begin
  select au.full_name, coalesce(au.email, u.email)
    into full_name, email
    from auth.users u
    left join public.app_users au on au.id = u.id
   where u.id = p_user_id;

  full_name := lower(coalesce(nullif(trim(full_name), ''), split_part(coalesce(email, ''), '@', 1)));
  full_name := trim(regexp_replace(full_name, '[._\-]+', ' ', 'g'));
  first_part := regexp_replace(split_part(full_name, ' ', 1), '[^a-z0-9]', '', 'g');
  last_part := regexp_replace(regexp_replace(full_name, '^\S+\s*', ''), '[^a-z0-9]', '', 'g');
  if first_part = '' then
    first_part := regexp_replace(split_part(lower(coalesce(email, 'member')), '@', 1), '[^a-z0-9]', '', 'g');
  end if;
  first_part := left(coalesce(nullif(first_part, ''), 'member'), 20);

  candidate := first_part || domain;
  if not exists (select 1 from public.mailbox_instances where address = candidate) then
    return candidate;
  end if;

  if last_part <> '' then
    candidate := first_part || '.' || left(last_part, 20) || domain;
    if not exists (select 1 from public.mailbox_instances where address = candidate) then
      return candidate;
    end if;
  end if;

  loop
    candidate := first_part || n || domain;
    exit when not exists (select 1 from public.mailbox_instances where address = candidate);
    n := n + 1;
  end loop;
  return candidate;
end;
$$;

-- Creates the user's provisioned mailbox if missing (no sample mail). Internal helper.
create or replace function public.mailbox_provision(p_user_id uuid)
returns public.mailbox_instances
language plpgsql
security definer
set search_path = public
as $$
declare
  mb public.mailbox_instances;
begin
  select * into mb from public.mailbox_instances
   where owner_id = p_user_id and kind = 'provisioned'
   limit 1;
  if mb.id is not null then
    return mb;
  end if;

  insert into public.mailbox_instances (tenant_id, owner_id, kind, label, address, data_category)
  values (
    (select au.tenant_id from public.app_users au where au.id = p_user_id),
    p_user_id, 'provisioned', 'My inbox', public.mailbox_pick_address(p_user_id), 'live'
  )
  returning * into mb;

  insert into public.mailbox_members (mailbox_id, user_id, access)
  values (mb.id, p_user_id, 'manage')
  on conflict do nothing;

  return mb;
end;
$$;

-- Simplify the existing address and give every current user a mailbox so members can reach each other.
update public.mailbox_instances
   set address = null
 where kind = 'provisioned' and address like '%@in.bcovered.example';
update public.mailbox_instances
   set address = public.mailbox_pick_address(owner_id)
 where kind = 'provisioned' and address is null;

select public.mailbox_provision(u.id) from auth.users u;

-- Caller's inbox; first-ever visit also seeds the sample correspondence.
create or replace function public.ensure_my_mailbox()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  mb public.mailbox_instances;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  mb := public.mailbox_provision(uid);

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

  return to_jsonb(mb);
end;
$$;

-- App-member address book for the To field (other members only, min 2 characters, max 8 results).
create or replace function public.mailbox_directory(p_query text)
returns table (address text, display_name text)
language sql
stable
security definer
set search_path = public
as $$
  select i.address, coalesce(nullif(au.full_name, ''), split_part(i.address, '@', 1)) as display_name
    from public.mailbox_instances i
    left join public.app_users au on au.id = i.owner_id
   where auth.uid() is not null
     and i.kind = 'provisioned'
     and i.owner_id <> auth.uid()
     and length(trim(coalesce(p_query, ''))) >= 2
     and (i.address ilike '%' || trim(p_query) || '%' or au.full_name ilike '%' || trim(p_query) || '%')
   order by display_name
   limit 8
$$;

-- Creates or updates a draft in the caller's Drafts folder. Returns the draft id.
create or replace function public.mailbox_save_draft(
  p_draft_id uuid,
  p_to text[],
  p_subject text,
  p_body text,
  p_category text default 'general'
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
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if length(coalesce(p_subject, '')) > 200 or length(coalesce(p_body, '')) > 10000 then
    raise exception 'draft_too_long';
  end if;
  mb := public.mailbox_provision(uid);

  update public.message_refs r
     set to_addresses = coalesce(p_to, '{}'),
         subject = nullif(trim(coalesce(p_subject, '')), ''),
         body = p_body,
         snippet = left(coalesce(p_body, ''), 280),
         category = coalesce(nullif(p_category, ''), 'general'),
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
       coalesce(nullif(p_category, ''), 'general'), 'drafts', uid, coalesce(p_to, '{}'), now(), '{"internal": true}')
    returning id into draft_id;
  end if;

  return draft_id;
end;
$$;

create or replace function public.mailbox_delete_draft(p_draft_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.message_refs r
   where r.id = p_draft_id
     and r.folder = 'drafts'
     and r.mailbox_id in (select i.id from public.mailbox_instances i where i.owner_id = auth.uid());
end;
$$;

-- Sends to app members only. Unknown addresses are rejected; nothing is delivered unless every recipient is valid.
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
   where not exists (select 1 from public.mailbox_instances i where i.address = r and i.kind = 'provisioned');
  if cardinality(unknown) > 0 then
    raise exception 'Only app members can receive mail for now. Not a member address: %', array_to_string(unknown, ', ');
  end if;

  sender := public.mailbox_provision(uid);
  select au.full_name into sender_name from public.app_users au where au.id = uid;
  thread := 'thread-' || src;

  insert into public.message_refs
    (mailbox_id, tenant_id, source_message_id, from_address, from_name, subject, snippet, body, category,
     thread_id, folder, sender_user_id, to_addresses, meta)
  select i.id, i.tenant_id, src, sender.address, sender_name, trim(p_subject), left(p_body, 280), p_body, cat,
         thread, 'inbox', uid, recipients, '{"internal": true}'::jsonb
    from public.mailbox_instances i
   where i.kind = 'provisioned' and i.address = any (recipients);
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

revoke all on function public.mailbox_pick_address(uuid) from public, anon, authenticated;
revoke all on function public.mailbox_provision(uuid) from public, anon, authenticated;
revoke all on function public.mailbox_directory(text) from public, anon;
revoke all on function public.mailbox_save_draft(uuid, text[], text, text, text) from public, anon;
revoke all on function public.mailbox_delete_draft(uuid) from public, anon;
revoke all on function public.mailbox_send(text[], text, text, text, uuid) from public, anon;
grant execute on function public.mailbox_directory(text) to authenticated;
grant execute on function public.mailbox_save_draft(uuid, text[], text, text, text) to authenticated;
grant execute on function public.mailbox_delete_draft(uuid) to authenticated;
grant execute on function public.mailbox_send(text[], text, text, text, uuid) to authenticated;

commit;
