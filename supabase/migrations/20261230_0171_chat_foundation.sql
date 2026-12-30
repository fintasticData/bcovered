-- Phase 1 messaging centre: conversations, membership, messages, receipts,
-- attachments, blocks, preferences and audit. Writes go through RPCs.
-- Chat membership never grants access to underlying insurance records.

begin;

-- ------------------------------------------------------------------ tables
create table if not exists public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null default 'live' check (data_category in ('sample','live')),
  kind text not null check (kind in (
    'direct','private_group','public_group','channel',
    'broker','business','claim','policy','concierge','support','ai'
  )),
  title text,
  description text,
  created_by uuid not null,
  record_table text,
  record_id uuid,
  posting_policy text not null default 'members' check (posting_policy in ('members','admins')),
  status text not null default 'active' check (status in ('active','pending','archived')),
  direct_key text,
  last_message_at timestamptz,
  last_message_preview text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists chat_conversations_direct_key_idx
  on public.chat_conversations (tenant_id, data_category, direct_key)
  where direct_key is not null;

create index if not exists chat_conversations_tenant_idx
  on public.chat_conversations (tenant_id, last_message_at desc nulls last);

create table if not exists public.chat_participants (
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  user_id uuid not null,
  role text not null default 'member' check (role in ('owner','admin','moderator','member')),
  status text not null default 'active' check (status in ('active','requested','left','blocked')),
  muted boolean not null default false,
  pinned boolean not null default false,
  archived boolean not null default false,
  last_read_at timestamptz,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (conversation_id, user_id)
);

create index if not exists chat_participants_user_idx
  on public.chat_participants (user_id, status)
  where left_at is null;

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  sender_id uuid not null,
  body text not null default '',
  reply_to_id uuid references public.chat_messages(id),
  kind text not null default 'text' check (kind in ('text','system','card','attachment')),
  edited_at timestamptz,
  deleted_for_everyone_at timestamptz,
  idempotency_key text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create unique index if not exists chat_messages_idempotency_idx
  on public.chat_messages (conversation_id, sender_id, idempotency_key)
  where idempotency_key is not null;

create index if not exists chat_messages_thread_idx
  on public.chat_messages (conversation_id, created_at desc);

create table if not exists public.chat_message_versions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  body text not null,
  edited_by uuid not null,
  created_at timestamptz not null default now()
);

create table if not exists public.chat_reactions (
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  user_id uuid not null,
  emoji text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table if not exists public.chat_receipts (
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  user_id uuid not null,
  delivered_at timestamptz,
  read_at timestamptz,
  hidden_at timestamptz,
  primary key (message_id, user_id)
);

create index if not exists chat_receipts_user_idx
  on public.chat_receipts (user_id, read_at);

create table if not exists public.chat_attachments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  message_id uuid references public.chat_messages(id) on delete set null,
  uploaded_by uuid not null,
  bucket text not null default 'chat-attachments',
  storage_path text not null,
  file_name text not null,
  mime_type text,
  file_size bigint,
  created_at timestamptz not null default now()
);

create index if not exists chat_attachments_conversation_idx
  on public.chat_attachments (conversation_id, created_at desc);

create table if not exists public.chat_record_links (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  record_table text not null,
  record_id uuid not null,
  created_at timestamptz not null default now(),
  unique (conversation_id, record_table, record_id)
);

create table if not exists public.chat_preferences (
  user_id uuid primary key,
  who_can_message text not null default 'relationships' check (who_can_message in ('relationships','members','nobody')),
  show_last_seen boolean not null default true,
  notify_desktop boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.chat_blocks (
  blocker_id uuid not null,
  blocked_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.chat_audit_log (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid,
  actor_id uuid,
  action text not null,
  conversation_id uuid,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists chat_audit_log_conversation_idx
  on public.chat_audit_log (conversation_id, created_at desc);

-- ------------------------------------------------------------------ grants + RLS
do $$
declare
  t text;
begin
  foreach t in array array[
    'chat_conversations','chat_participants','chat_messages','chat_message_versions',
    'chat_reactions','chat_receipts','chat_attachments','chat_record_links',
    'chat_preferences','chat_blocks','chat_audit_log'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon', t);
    execute format('grant select on table public.%I to authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
  end loop;
end $$;

-- ------------------------------------------------------------------ helpers
create or replace function app.chat_fail(p_msg text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception '%', p_msg using errcode = 'P0001';
end;
$$;

create or replace function app.chat_display_name(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(trim(u.full_name), ''), 'Member')
    from public.app_users u
   where u.id = p_user;
$$;

create or replace function app.chat_user_tenant(p_user uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select u.tenant_id from public.app_users u where u.id = p_user),
    (select m.tenant_id from public.organisation_memberships m
      where m.user_id = p_user and m.status = 'active'
      order by m.created_at desc limit 1),
    (select c.tenant_id from public.app_users u
       join public.customers c on c.id = u.customer_id
      where u.id = p_user)
  );
$$;

create or replace function app.chat_is_member(p_conversation uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.chat_participants p
     where p.conversation_id = p_conversation
       and p.user_id = (select auth.uid())
       and p.left_at is null
       and p.status in ('active','requested')
  );
$$;

create or replace function app.chat_is_active_member(p_conversation uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.chat_participants p
     where p.conversation_id = p_conversation
       and p.user_id = (select auth.uid())
       and p.left_at is null
       and p.status = 'active'
  );
$$;

create or replace function app.chat_blocked(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.chat_blocks b
     where (b.blocker_id = p_a and b.blocked_id = p_b)
        or (b.blocker_id = p_b and b.blocked_id = p_a)
  );
$$;

create or replace function app.chat_related(p_other uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  my_tenant uuid;
  their_tenant uuid;
begin
  if uid is null or p_other is null or uid = p_other then
    return false;
  end if;
  if app.chat_blocked(uid, p_other) then
    return false;
  end if;
  my_tenant := app.chat_user_tenant(uid);
  their_tenant := app.chat_user_tenant(p_other);
  if my_tenant is null or their_tenant is null or my_tenant <> their_tenant then
    return false;
  end if;
  if app.is_staff() then
    return true;
  end if;
  if exists (
    select 1 from public.app_users u
     where u.id = p_other
       and u.role in ('broker','claims_admin','manager','admin','brokerage_owner','brokerage_admin','representative','operations_admin','sub_broker','agent')
  ) then
    return true;
  end if;
  if exists (
    select 1
      from public.chat_participants a
      join public.chat_participants b on b.conversation_id = a.conversation_id
     where a.user_id = uid and b.user_id = p_other
       and a.left_at is null and b.left_at is null
       and a.status = 'active' and b.status = 'active'
  ) then
    return true;
  end if;
  return exists (
    select 1
      from public.app_users me
      join public.customer_persons cp on cp.customer_id = me.customer_id and cp.effective_to is null
      join public.persons p on p.id = cp.person_id
      join public.sales_team_members stm on stm.id = p.assigned_member_id
     where me.id = uid and stm.user_id = p_other
  ) or exists (
    select 1
      from public.sales_team_members stm
      join public.persons p on p.assigned_member_id = stm.id
      join public.customer_persons cp on cp.person_id = p.id and cp.effective_to is null
      join public.app_users them on them.customer_id = cp.customer_id
     where stm.user_id = uid and them.id = p_other
  );
end;
$$;

create or replace function app.chat_audit(p_action text, p_conversation uuid, p_detail jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.chat_audit_log (tenant_id, actor_id, action, conversation_id, detail)
  values (app.tenant_id(), auth.uid(), p_action, p_conversation, coalesce(p_detail, '{}'::jsonb));
end;
$$;

revoke all on function app.chat_fail(text) from public, anon, authenticated;
revoke all on function app.chat_display_name(uuid) from public, anon, authenticated;
revoke all on function app.chat_user_tenant(uuid) from public, anon, authenticated;
revoke all on function app.chat_is_member(uuid) from public, anon;
revoke all on function app.chat_is_active_member(uuid) from public, anon;
grant execute on function app.chat_is_member(uuid) to authenticated;
grant execute on function app.chat_is_active_member(uuid) to authenticated;
revoke all on function app.chat_blocked(uuid, uuid) from public, anon, authenticated;
revoke all on function app.chat_related(uuid) from public, anon, authenticated;
revoke all on function app.chat_audit(text, uuid, jsonb) from public, anon, authenticated;

-- ------------------------------------------------------------------ policies
drop policy if exists chat_conversations_member on public.chat_conversations;
create policy chat_conversations_member on public.chat_conversations
  for select to authenticated
  using (app.chat_is_member(id));

drop policy if exists chat_participants_member on public.chat_participants;
create policy chat_participants_member on public.chat_participants
  for select to authenticated
  using (app.chat_is_member(conversation_id) or user_id = (select auth.uid()));

drop policy if exists chat_messages_member on public.chat_messages;
create policy chat_messages_member on public.chat_messages
  for select to authenticated
  using (
    app.chat_is_member(conversation_id)
    and not exists (
      select 1 from public.chat_receipts r
       where r.message_id = chat_messages.id
         and r.user_id = (select auth.uid())
         and r.hidden_at is not null
    )
  );

drop policy if exists chat_message_versions_member on public.chat_message_versions;
create policy chat_message_versions_member on public.chat_message_versions
  for select to authenticated
  using (
    exists (
      select 1 from public.chat_messages m
       where m.id = message_id and app.chat_is_member(m.conversation_id)
    )
  );

drop policy if exists chat_reactions_member on public.chat_reactions;
create policy chat_reactions_member on public.chat_reactions
  for select to authenticated
  using (
    exists (
      select 1 from public.chat_messages m
       where m.id = message_id and app.chat_is_member(m.conversation_id)
    )
  );

drop policy if exists chat_receipts_member on public.chat_receipts;
create policy chat_receipts_member on public.chat_receipts
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.chat_messages m
       where m.id = message_id and m.sender_id = (select auth.uid())
    )
  );

drop policy if exists chat_attachments_member on public.chat_attachments;
create policy chat_attachments_member on public.chat_attachments
  for select to authenticated
  using (app.chat_is_member(conversation_id));

drop policy if exists chat_record_links_member on public.chat_record_links;
create policy chat_record_links_member on public.chat_record_links
  for select to authenticated
  using (app.chat_is_member(conversation_id));

drop policy if exists chat_preferences_self on public.chat_preferences;
create policy chat_preferences_self on public.chat_preferences
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists chat_blocks_self on public.chat_blocks;
create policy chat_blocks_self on public.chat_blocks
  for select to authenticated
  using (blocker_id = (select auth.uid()));

drop policy if exists chat_audit_staff on public.chat_audit_log;
create policy chat_audit_staff on public.chat_audit_log
  for select to authenticated
  using (app.is_staff() and tenant_id = app.tenant_id());

-- ------------------------------------------------------------------ storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'chat-attachments',
  'chat-attachments',
  false,
  15728640,
  array[
    'image/png','image/jpeg','image/webp','image/gif',
    'application/pdf','text/plain',
    'audio/webm','audio/mpeg','audio/mp4','audio/ogg'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists chat_attachments_insert on storage.objects;
create policy chat_attachments_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'chat-attachments'
    and (storage.foldername(name))[1] = app.tenant_id()::text
    and app.chat_is_active_member(((storage.foldername(name))[2])::uuid)
  );

drop policy if exists chat_attachments_select on storage.objects;
create policy chat_attachments_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'chat-attachments'
    and app.chat_is_member(((storage.foldername(name))[2])::uuid)
  );

-- ------------------------------------------------------------------ RPCs
create or replace function public.chat_unread_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(count(*)::int, 0)
    from public.chat_messages m
    join public.chat_participants p
      on p.conversation_id = m.conversation_id
     and p.user_id = (select auth.uid())
     and p.left_at is null
     and p.status = 'active'
     and p.muted = false
     and p.archived = false
   where (select auth.uid()) is not null
     and m.sender_id <> (select auth.uid())
     and m.deleted_for_everyone_at is null
     and (p.last_read_at is null or m.created_at > p.last_read_at)
     and not exists (
       select 1 from public.chat_receipts r
        where r.message_id = m.id and r.user_id = (select auth.uid()) and r.hidden_at is not null
     );
$$;

create or replace function public.chat_home()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then perform app.chat_fail('Sign in first.'); end if;
  return jsonb_build_object(
    'unread', public.chat_unread_count(),
    'conversations', coalesce((
      select jsonb_agg(row_to_json(x)::jsonb order by x.pinned desc, x.last_message_at desc nulls last)
      from (
        select
          c.id,
          c.kind,
          c.status,
          c.title,
          c.description,
          c.record_table,
          c.record_id,
          c.last_message_at,
          c.last_message_preview,
          p.role,
          p.muted,
          p.pinned,
          p.archived,
          p.status as membership,
          (
            select count(*)::int
              from public.chat_messages m
             where m.conversation_id = c.id
               and m.sender_id <> uid
               and m.deleted_for_everyone_at is null
               and (p.last_read_at is null or m.created_at > p.last_read_at)
          ) as unread,
          (
            select coalesce(jsonb_agg(jsonb_build_object(
              'user_id', op.user_id,
              'name', app.chat_display_name(op.user_id),
              'role', op.role
            ) order by app.chat_display_name(op.user_id)), '[]'::jsonb)
              from public.chat_participants op
             where op.conversation_id = c.id
               and op.left_at is null
               and op.status = 'active'
               and op.user_id <> uid
          ) as others,
          case
            when c.kind = 'direct' then coalesce((
              select app.chat_display_name(op.user_id)
                from public.chat_participants op
               where op.conversation_id = c.id and op.user_id <> uid
               limit 1
            ), c.title, 'Direct message')
            else coalesce(c.title, 'Conversation')
          end as display_title
        from public.chat_participants p
        join public.chat_conversations c on c.id = p.conversation_id
       where p.user_id = uid
         and p.left_at is null
         and p.status in ('active','requested')
         and p.archived = false
      ) x
    ), '[]'::jsonb),
    'requests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'title', app.chat_display_name(c.created_by),
        'preview', c.last_message_preview,
        'created_at', c.created_at
      ) order by c.created_at desc)
      from public.chat_participants p
      join public.chat_conversations c on c.id = p.conversation_id
     where p.user_id = uid
       and p.status = 'requested'
       and p.left_at is null
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.chat_directory(p_query text default '')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  term text := trim(coalesce(p_query, ''));
  my_tenant uuid;
begin
  if uid is null then perform app.chat_fail('Sign in first.'); end if;
  my_tenant := app.chat_user_tenant(uid);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'user_id', x.id,
      'name', app.chat_display_name(x.id),
      'staff', x.staff,
      'related', x.related
    ) order by app.chat_display_name(x.id))
    from (
      select
        u.id,
        u.role in ('broker','claims_admin','manager','admin','brokerage_owner','brokerage_admin','representative','operations_admin','sub_broker','agent') as staff,
        app.chat_related(u.id) as related
      from public.app_users u
     where u.id <> uid
       and app.chat_user_tenant(u.id) = my_tenant
       and not app.chat_blocked(uid, u.id)
       and (
         (length(term) = 0 and app.chat_related(u.id))
         or (
           length(term) >= 2
           and app.chat_display_name(u.id) ilike '%' || term || '%'
           and (app.is_staff() or app.chat_related(u.id) or u.role in ('broker','claims_admin','manager','admin','brokerage_owner','brokerage_admin','representative','operations_admin','sub_broker','agent'))
         )
       )
     order by app.chat_display_name(u.id)
     limit 24
    ) x
  ), '[]'::jsonb);
end;
$$;

create or replace function public.chat_open_direct(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  my_tenant uuid;
  their_tenant uuid;
  key text;
  conv public.chat_conversations;
  related boolean;
begin
  if uid is null then perform app.chat_fail('Sign in first.'); end if;
  if p_user_id is null or p_user_id = uid then perform app.chat_fail('Choose someone to message.'); end if;
  if app.chat_blocked(uid, p_user_id) then perform app.chat_fail('This conversation is not available.'); end if;
  my_tenant := app.chat_user_tenant(uid);
  their_tenant := app.chat_user_tenant(p_user_id);
  if my_tenant is null or their_tenant is distinct from my_tenant then
    perform app.chat_fail('You can only message people in your B-Covered organisation.');
  end if;

  key := least(uid::text, p_user_id::text) || ':' || greatest(uid::text, p_user_id::text);
  select * into conv
    from public.chat_conversations
   where tenant_id = my_tenant and direct_key = key
   limit 1;
  if conv.id is not null then
    update public.chat_participants
       set left_at = null, status = case when status = 'left' then 'active' else status end
     where conversation_id = conv.id and user_id = uid;
    return jsonb_build_object('id', conv.id, 'status', conv.status, 'kind', conv.kind);
  end if;

  related := app.chat_related(p_user_id);
  insert into public.chat_conversations (
    tenant_id, data_category, kind, created_by, status, direct_key, title
  ) values (
    my_tenant, 'live', 'direct', uid, case when related then 'active' else 'pending' end, key,
    app.chat_display_name(p_user_id)
  ) returning * into conv;

  insert into public.chat_participants (conversation_id, user_id, role, status)
  values
    (conv.id, uid, 'owner', 'active'),
    (conv.id, p_user_id, 'member', case when related then 'active' else 'requested' end);

  perform app.chat_audit(case when related then 'direct_opened' else 'direct_requested' end, conv.id, jsonb_build_object('peer', p_user_id));
  return jsonb_build_object('id', conv.id, 'status', conv.status, 'kind', conv.kind);
end;
$$;

create or replace function public.chat_respond_request(p_conversation_id uuid, p_accept boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then perform app.chat_fail('Sign in first.'); end if;
  if not exists (
    select 1 from public.chat_participants
     where conversation_id = p_conversation_id and user_id = uid and status = 'requested' and left_at is null
  ) then
    perform app.chat_fail('That message request is no longer waiting.');
  end if;
  if p_accept then
    update public.chat_participants set status = 'active' where conversation_id = p_conversation_id and user_id = uid;
    update public.chat_conversations set status = 'active', updated_at = now() where id = p_conversation_id;
    perform app.chat_audit('request_accepted', p_conversation_id, '{}'::jsonb);
  else
    update public.chat_participants set status = 'left', left_at = now() where conversation_id = p_conversation_id and user_id = uid;
    perform app.chat_audit('request_declined', p_conversation_id, '{}'::jsonb);
  end if;
  return jsonb_build_object('id', p_conversation_id, 'accepted', p_accept);
end;
$$;

create or replace function public.chat_create_group(p_title text, p_user_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  my_tenant uuid;
  conv public.chat_conversations;
  peer uuid;
  members uuid[];
begin
  if uid is null then perform app.chat_fail('Sign in first.'); end if;
  if length(trim(coalesce(p_title, ''))) < 2 then perform app.chat_fail('Give the group a name.'); end if;
  my_tenant := app.chat_user_tenant(uid);
  members := array(select distinct x from unnest(coalesce(p_user_ids, '{}')) x where x is not null and x <> uid);
  if cardinality(members) < 1 then perform app.chat_fail('Add at least one other person.'); end if;
  if cardinality(members) > 20 then perform app.chat_fail('A private group can start with up to 20 people.'); end if;
  foreach peer in array members loop
    if app.chat_user_tenant(peer) is distinct from my_tenant then
      perform app.chat_fail('Groups stay inside your B-Covered organisation.');
    end if;
    if app.chat_blocked(uid, peer) then
      perform app.chat_fail('One of those people cannot be added.');
    end if;
    if not app.chat_related(peer) and not app.is_staff() then
      perform app.chat_fail('You can add people you already work with, or send them a message request first.');
    end if;
  end loop;

  insert into public.chat_conversations (tenant_id, data_category, kind, title, created_by, status)
  values (my_tenant, 'live', 'private_group', trim(p_title), uid, 'active')
  returning * into conv;

  insert into public.chat_participants (conversation_id, user_id, role, status)
  values (conv.id, uid, 'owner', 'active');
  insert into public.chat_participants (conversation_id, user_id, role, status)
  select conv.id, x, 'member', 'active' from unnest(members) x;

  insert into public.chat_messages (tenant_id, conversation_id, sender_id, body, kind)
  values (my_tenant, conv.id, uid, app.chat_display_name(uid) || ' created the group.', 'system');

  perform app.chat_audit('group_created', conv.id, jsonb_build_object('title', conv.title));
  return jsonb_build_object('id', conv.id, 'kind', conv.kind, 'title', conv.title);
end;
$$;

create or replace function public.chat_thread(p_conversation_id uuid, p_before timestamptz default null, p_limit int default 40)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  conv public.chat_conversations;
  lim int := greatest(1, least(coalesce(p_limit, 40), 80));
begin
  if uid is null then perform app.chat_fail('Sign in first.'); end if;
  if not app.chat_is_member(p_conversation_id) then perform app.chat_fail('That conversation is not available.'); end if;
  select * into conv from public.chat_conversations where id = p_conversation_id;

  update public.chat_participants
     set last_read_at = now()
   where conversation_id = p_conversation_id and user_id = uid and status = 'active';

  update public.chat_receipts r
     set read_at = coalesce(r.read_at, now()), delivered_at = coalesce(r.delivered_at, now())
    from public.chat_messages m
   where r.message_id = m.id
     and m.conversation_id = p_conversation_id
     and r.user_id = uid
     and r.hidden_at is null;

  return jsonb_build_object(
    'conversation', jsonb_build_object(
      'id', conv.id,
      'kind', conv.kind,
      'status', conv.status,
      'title', case
        when conv.kind = 'direct' then coalesce((
          select app.chat_display_name(p.user_id)
            from public.chat_participants p
           where p.conversation_id = conv.id and p.user_id <> uid
           limit 1
        ), conv.title)
        else conv.title
      end,
      'description', conv.description,
      'record_table', conv.record_table,
      'record_id', conv.record_id,
      'membership', (select status from public.chat_participants where conversation_id = conv.id and user_id = uid)
    ),
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', p.user_id,
        'name', app.chat_display_name(p.user_id),
        'role', p.role,
        'status', p.status
      ) order by app.chat_display_name(p.user_id))
      from public.chat_participants p
     where p.conversation_id = conv.id and p.left_at is null
    ), '[]'::jsonb),
    'messages', coalesce((
      select jsonb_agg(row_to_json(x)::jsonb order by x.created_at)
      from (
        select
          m.id,
          m.sender_id,
          app.chat_display_name(m.sender_id) as sender_name,
          case when m.deleted_for_everyone_at is not null then 'This message was removed.' else m.body end as body,
          m.kind,
          m.reply_to_id,
          m.edited_at,
          m.deleted_for_everyone_at,
          m.created_at,
          m.sender_id = uid as mine,
          coalesce((
            select jsonb_agg(jsonb_build_object('emoji', r.emoji, 'user_id', r.user_id, 'mine', r.user_id = uid))
              from public.chat_reactions r where r.message_id = m.id
          ), '[]'::jsonb) as reactions,
          coalesce((
            select jsonb_agg(jsonb_build_object(
              'id', a.id, 'file_name', a.file_name, 'mime_type', a.mime_type, 'file_size', a.file_size
            ))
              from public.chat_attachments a where a.message_id = m.id
          ), '[]'::jsonb) as attachments,
          (
            select count(*) from public.chat_receipts rc
             where rc.message_id = m.id and rc.read_at is not null and rc.user_id <> m.sender_id
          ) as read_count
        from public.chat_messages m
       where m.conversation_id = conv.id
         and (p_before is null or m.created_at < p_before)
         and not exists (
           select 1 from public.chat_receipts hide
            where hide.message_id = m.id and hide.user_id = uid and hide.hidden_at is not null
         )
       order by m.created_at desc
       limit lim
      ) x
    ), '[]'::jsonb),
    'links', coalesce((
      select jsonb_agg(jsonb_build_object('record_table', l.record_table, 'record_id', l.record_id))
        from public.chat_record_links l where l.conversation_id = conv.id
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.chat_send(
  p_conversation_id uuid,
  p_body text,
  p_reply_to uuid default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  conv public.chat_conversations;
  msg public.chat_messages;
  body text := trim(coalesce(p_body, ''));
begin
  if uid is null then perform app.chat_fail('Sign in first.'); end if;
  if not app.chat_is_active_member(p_conversation_id) then perform app.chat_fail('You cannot send in this conversation yet.'); end if;
  select * into conv from public.chat_conversations where id = p_conversation_id;
  if conv.status = 'pending' and conv.created_by <> uid then
    perform app.chat_fail('Accept the message request before replying.');
  end if;
  if length(body) = 0 then perform app.chat_fail('Write a message first.'); end if;
  if length(body) > 8000 then perform app.chat_fail('That message is too long.'); end if;
  if p_reply_to is not null and not exists (
    select 1 from public.chat_messages where id = p_reply_to and conversation_id = p_conversation_id
  ) then
    perform app.chat_fail('The message you replied to is no longer in this conversation.');
  end if;

  if p_idempotency_key is not null then
    select * into msg from public.chat_messages
     where conversation_id = p_conversation_id and sender_id = uid and idempotency_key = p_idempotency_key;
    if msg.id is not null then
      return jsonb_build_object('id', msg.id, 'created_at', msg.created_at, 'duplicate', true);
    end if;
  end if;

  insert into public.chat_messages (tenant_id, conversation_id, sender_id, body, reply_to_id, idempotency_key)
  values (conv.tenant_id, conv.id, uid, body, p_reply_to, nullif(trim(coalesce(p_idempotency_key, '')), ''))
  returning * into msg;

  insert into public.chat_receipts (message_id, user_id, delivered_at)
  select msg.id, p.user_id, case when p.user_id = uid then now() else null end
    from public.chat_participants p
   where p.conversation_id = conv.id and p.left_at is null and p.status in ('active','requested')
  on conflict do nothing;

  update public.chat_conversations
     set last_message_at = msg.created_at,
         last_message_preview = left(body, 140),
         updated_at = now()
   where id = conv.id;

  update public.chat_participants set last_read_at = now()
   where conversation_id = conv.id and user_id = uid;

  return jsonb_build_object('id', msg.id, 'created_at', msg.created_at, 'duplicate', false);
end;
$$;

create or replace function public.chat_react(p_message_id uuid, p_emoji text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  conv uuid;
  emo text := trim(coalesce(p_emoji, ''));
begin
  if uid is null then perform app.chat_fail('Sign in first.'); end if;
  select conversation_id into conv from public.chat_messages where id = p_message_id;
  if conv is null or not app.chat_is_active_member(conv) then perform app.chat_fail('That message is not available.'); end if;
  if length(emo) = 0 then perform app.chat_fail('Choose a reaction.'); end if;
  if exists (select 1 from public.chat_reactions where message_id = p_message_id and user_id = uid and emoji = emo) then
    delete from public.chat_reactions where message_id = p_message_id and user_id = uid and emoji = emo;
    return jsonb_build_object('on', false);
  end if;
  insert into public.chat_reactions (message_id, user_id, emoji) values (p_message_id, uid, emo);
  return jsonb_build_object('on', true);
end;
$$;

create or replace function public.chat_hide_message(p_message_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  conv uuid;
begin
  if uid is null then perform app.chat_fail('Sign in first.'); end if;
  select conversation_id into conv from public.chat_messages where id = p_message_id;
  if conv is null or not app.chat_is_member(conv) then perform app.chat_fail('That message is not available.'); end if;
  insert into public.chat_receipts (message_id, user_id, hidden_at)
  values (p_message_id, uid, now())
  on conflict (message_id, user_id) do update set hidden_at = now();
  return jsonb_build_object('hidden', true);
end;
$$;

create or replace function public.chat_register_attachment(
  p_conversation_id uuid,
  p_message_id uuid,
  p_storage_path text,
  p_file_name text,
  p_mime_type text,
  p_file_size bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  conv public.chat_conversations;
  att public.chat_attachments;
begin
  if uid is null then perform app.chat_fail('Sign in first.'); end if;
  if not app.chat_is_active_member(p_conversation_id) then perform app.chat_fail('You cannot attach files here.'); end if;
  select * into conv from public.chat_conversations where id = p_conversation_id;
  if p_storage_path is null or p_storage_path not like conv.tenant_id::text || '/' || conv.id::text || '/%' then
    perform app.chat_fail('That file path is not valid for this conversation.');
  end if;
  insert into public.chat_attachments (
    tenant_id, conversation_id, message_id, uploaded_by, storage_path, file_name, mime_type, file_size
  ) values (
    conv.tenant_id, conv.id, p_message_id, uid, p_storage_path, left(coalesce(p_file_name, 'file'), 180), p_mime_type, p_file_size
  ) returning * into att;
  update public.chat_messages set kind = 'attachment' where id = p_message_id and conversation_id = conv.id;
  return jsonb_build_object('id', att.id, 'file_name', att.file_name);
end;
$$;

create or replace function public.chat_attachment_path(p_attachment_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  att public.chat_attachments;
begin
  if auth.uid() is null then perform app.chat_fail('Sign in first.'); end if;
  select * into att from public.chat_attachments where id = p_attachment_id;
  if att.id is null or not app.chat_is_member(att.conversation_id) then
    perform app.chat_fail('That file is not available.');
  end if;
  return jsonb_build_object('bucket', att.bucket, 'path', att.storage_path, 'file_name', att.file_name, 'mime_type', att.mime_type);
end;
$$;

create or replace function public.chat_block(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then perform app.chat_fail('Sign in first.'); end if;
  if p_user_id is null or p_user_id = auth.uid() then perform app.chat_fail('Choose someone to block.'); end if;
  insert into public.chat_blocks (blocker_id, blocked_id) values (auth.uid(), p_user_id)
  on conflict do nothing;
  perform app.chat_audit('blocked', null, jsonb_build_object('blocked', p_user_id));
  return jsonb_build_object('blocked', true);
end;
$$;

create or replace function public.chat_mark_unread(p_conversation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then perform app.chat_fail('Sign in first.'); end if;
  if not app.chat_is_member(p_conversation_id) then perform app.chat_fail('That conversation is not available.'); end if;
  update public.chat_participants
     set last_read_at = coalesce((
       select m.created_at - interval '1 second'
         from public.chat_messages m
        where m.conversation_id = p_conversation_id
        order by m.created_at desc
        limit 1
     ), now() - interval '1 day')
   where conversation_id = p_conversation_id and user_id = auth.uid();
  return jsonb_build_object('unread', true);
end;
$$;

-- Tighten mailbox directory: no empty-query harvest, tenant scoped, names only after search.
create or replace function public.mailbox_directory(p_query text)
returns table (address text, display_name text, mailbox_kind text, is_self boolean)
language sql
stable
security definer
set search_path = public
as $$
  with q as (
    select trim(both from regexp_replace(coalesce(p_query, ''), '^.*[,;]', '')) as term
  ),
  me as (
    select app.tenant_id() as tenant_id
  )
  select i.address,
         coalesce(nullif(au.full_name, ''), split_part(i.address, '@', 1)) as display_name,
         i.kind as mailbox_kind,
         i.owner_id = auth.uid() as is_self
    from public.mailbox_instances i
    left join public.app_users au on au.id = i.owner_id
    cross join q
    cross join me
   where auth.uid() is not null
     and i.kind in ('provisioned', 'public')
     and i.address is not null
     and (
       i.owner_id = auth.uid()
       or (
         length(q.term) >= 2
         and (i.tenant_id is not distinct from me.tenant_id or au.tenant_id is not distinct from me.tenant_id)
         and (
           i.address ilike '%' || q.term || '%'
           or au.full_name ilike '%' || q.term || '%'
         )
       )
     )
   order by (i.owner_id = auth.uid()) desc, display_name, case when i.kind = 'provisioned' then 0 else 1 end
   limit 24
$$;

-- ------------------------------------------------------------------ grants on functions
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'chat_unread_count()',
    'chat_home()',
    'chat_directory(text)',
    'chat_open_direct(uuid)',
    'chat_respond_request(uuid,boolean)',
    'chat_create_group(text,uuid[])',
    'chat_thread(uuid,timestamptz,int)',
    'chat_send(uuid,text,uuid,text)',
    'chat_react(uuid,text)',
    'chat_hide_message(uuid)',
    'chat_register_attachment(uuid,uuid,text,text,text,bigint)',
    'chat_attachment_path(uuid)',
    'chat_block(uuid)',
    'chat_mark_unread(uuid)',
    'mailbox_directory(text)'
  ]
  loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end $$;

-- ------------------------------------------------------------------ realtime
alter table public.chat_messages replica identity full;
alter table public.chat_receipts replica identity full;
alter table public.chat_participants replica identity full;
alter table public.chat_reactions replica identity full;

do $$
begin
  begin
    alter publication supabase_realtime add table public.chat_messages;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.chat_receipts;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.chat_participants;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.chat_reactions;
  exception when duplicate_object then null;
  end;
end $$;

commit;
