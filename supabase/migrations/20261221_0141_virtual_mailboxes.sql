-- Virtual mailboxes (phase 1): one provisioned, read-only inbox per user.
-- Messages are references to source messages; linking a message elsewhere never grants access.
-- Credentials never live here. Inbound routing, connected providers and sending come later.

begin;

create table if not exists public.mailbox_instances (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.organisations(id),
  owner_id uuid not null,
  kind text not null default 'provisioned'
    check (kind in ('provisioned','connected','virtual','shared','relationship','process','internal')),
  label text not null default 'My inbox',
  address text unique,
  data_category text not null default 'sample'
    check (data_category in ('sample','live')),
  created_at timestamptz not null default now()
);

create unique index if not exists mailbox_instances_one_provisioned_per_owner
  on public.mailbox_instances (owner_id)
  where kind = 'provisioned';

create table if not exists public.mailbox_members (
  mailbox_id uuid not null references public.mailbox_instances(id) on delete cascade,
  user_id uuid not null,
  access text not null default 'read' check (access in ('read','manage')),
  created_at timestamptz not null default now(),
  primary key (mailbox_id, user_id)
);

create index if not exists mailbox_members_user_idx on public.mailbox_members (user_id);

create table if not exists public.message_refs (
  id uuid primary key default gen_random_uuid(),
  mailbox_id uuid not null references public.mailbox_instances(id) on delete cascade,
  tenant_id uuid references public.organisations(id),
  source_message_id text not null,
  from_address text not null,
  from_name text,
  subject text,
  snippet text,
  category text check (category in ('quote','claim','endorsement','renewal','general')),
  thread_id text,
  received_at timestamptz not null default now(),
  read_at timestamptz,
  meta jsonb not null default '{}'::jsonb,
  unique (mailbox_id, source_message_id)
);

create index if not exists message_refs_inbox_idx
  on public.message_refs (mailbox_id, received_at desc);

alter table public.mailbox_instances enable row level security;
alter table public.mailbox_members enable row level security;
alter table public.message_refs enable row level security;

drop policy if exists mailbox_members_self on public.mailbox_members;
create policy mailbox_members_self on public.mailbox_members
  for select using (user_id = (select auth.uid()));

drop policy if exists mailbox_instances_member on public.mailbox_instances;
create policy mailbox_instances_member on public.mailbox_instances
  for select using (
    owner_id = (select auth.uid())
    or id in (select m.mailbox_id from public.mailbox_members m where m.user_id = (select auth.uid()))
  );

drop policy if exists message_refs_member on public.message_refs;
create policy message_refs_member on public.message_refs
  for select using (
    mailbox_id in (select i.id from public.mailbox_instances i where i.owner_id = (select auth.uid()))
    or mailbox_id in (select m.mailbox_id from public.mailbox_members m where m.user_id = (select auth.uid()))
  );

-- Creates (once) the caller's provisioned inbox and seeds sample correspondence.
create or replace function public.ensure_my_mailbox()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  mb public.mailbox_instances;
  local_part text;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select * into mb from public.mailbox_instances
   where owner_id = uid and kind = 'provisioned'
   limit 1;

  if mb.id is null then
    select coalesce(nullif(regexp_replace(lower(split_part(u.email, '@', 1)), '[^a-z0-9]+', '', 'g'), ''), 'inbox')
      into local_part
      from auth.users u where u.id = uid;

    insert into public.mailbox_instances (tenant_id, owner_id, kind, label, address, data_category)
    values (
      app.tenant_id(),
      uid,
      'provisioned',
      'My inbox',
      left(coalesce(local_part, 'inbox'), 24) || '-' || substr(replace(uid::text, '-', ''), 1, 6) || '@in.bcovered.example',
      'sample'
    )
    returning * into mb;

    insert into public.mailbox_members (mailbox_id, user_id, access)
    values (mb.id, uid, 'manage')
    on conflict do nothing;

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

-- Marks one message read; only the mailbox owner or a member may do this.
create or replace function public.mailbox_mark_read(p_message_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.message_refs r
     set read_at = coalesce(r.read_at, now())
   where r.id = p_message_id
     and (
       r.mailbox_id in (select i.id from public.mailbox_instances i where i.owner_id = auth.uid())
       or r.mailbox_id in (select m.mailbox_id from public.mailbox_members m where m.user_id = auth.uid())
     );
end;
$$;

revoke all on function public.ensure_my_mailbox() from public, anon;
revoke all on function public.mailbox_mark_read(uuid) from public, anon;
grant execute on function public.ensure_my_mailbox() to authenticated;
grant execute on function public.mailbox_mark_read(uuid) to authenticated;

grant select on public.mailbox_instances, public.mailbox_members, public.message_refs to authenticated;

commit;
