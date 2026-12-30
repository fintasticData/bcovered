-- Member directory dropdown, visible mail alerts, and stored profile Ava chats.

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
     and (
       length(trim(coalesce(p_query, ''))) = 0
       or i.address ilike '%' || trim(p_query) || '%'
       or au.full_name ilike '%' || trim(p_query) || '%'
     )
   order by display_name
   limit case when length(trim(coalesce(p_query, ''))) = 0 then 40 else 12 end
$$;

alter table public.customer_profile_prefs
  add column if not exists mail_alerts boolean not null default true;

create or replace function public.profile_mail_alerts()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client jsonb;
  v_customer uuid;
  v_on boolean;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  v_client := app.profile_identity();
  v_customer := (v_client ->> 'customer_id')::uuid;
  if v_customer is null then return true; end if;
  insert into public.customer_profile_prefs (customer_id, tenant_id)
  values (v_customer, 'a0000000-0000-4000-8000-000000000001')
  on conflict (customer_id) do nothing;
  select mail_alerts into v_on from public.customer_profile_prefs where customer_id = v_customer;
  return coalesce(v_on, true);
end;
$$;

create or replace function public.profile_save_mail_alerts(p_on boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client jsonb;
  v_customer uuid;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  v_client := app.profile_identity();
  v_customer := (v_client ->> 'customer_id')::uuid;
  if v_customer is null then perform app.profile_fail('Open a customer profile to save notifications.'); end if;
  insert into public.customer_profile_prefs (customer_id, tenant_id, mail_alerts)
  values (v_customer, 'a0000000-0000-4000-8000-000000000001', coalesce(p_on, true))
  on conflict (customer_id) do update
    set mail_alerts = coalesce(p_on, true), updated_at = now();
  return coalesce(p_on, true);
end;
$$;

create table if not exists public.profile_ava_chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profile_ava_messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.profile_ava_chats(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'ava')),
  body text not null,
  context_note text,
  created_at timestamptz not null default now()
);

create index if not exists profile_ava_messages_chat_idx
  on public.profile_ava_messages (chat_id, created_at);

alter table public.profile_ava_chats enable row level security;
alter table public.profile_ava_messages enable row level security;

revoke all on public.profile_ava_chats, public.profile_ava_messages from anon, authenticated;
grant select on public.profile_ava_chats, public.profile_ava_messages to authenticated;
grant select, insert, update, delete on public.profile_ava_chats, public.profile_ava_messages to service_role;

drop policy if exists profile_ava_chats_own on public.profile_ava_chats;
create policy profile_ava_chats_own on public.profile_ava_chats
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists profile_ava_messages_own on public.profile_ava_messages;
create policy profile_ava_messages_own on public.profile_ava_messages
  for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.profile_ava_load()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_chat uuid;
begin
  if uid is null then perform app.profile_fail('Sign in first.'); end if;
  insert into public.profile_ava_chats (user_id)
  values (uid)
  on conflict (user_id) do update set updated_at = public.profile_ava_chats.updated_at
  returning id into v_chat;
  if v_chat is null then
    select id into v_chat from public.profile_ava_chats where user_id = uid;
  end if;
  return jsonb_build_object(
    'chatId', v_chat,
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'role', m.role,
        'body', m.body,
        'contextNote', m.context_note,
        'createdAt', m.created_at
      ) order by m.created_at)
      from public.profile_ava_messages m
      where m.chat_id = v_chat
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.profile_ava_save(p_role text, p_body text, p_context_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_chat uuid;
  v_id uuid;
  v_role text := lower(trim(coalesce(p_role, '')));
  v_body text := trim(coalesce(p_body, ''));
begin
  if uid is null then perform app.profile_fail('Sign in first.'); end if;
  if v_role not in ('user', 'ava') then perform app.profile_fail('Use a user or Ava message.'); end if;
  if length(v_body) < 1 or length(v_body) > 8000 then perform app.profile_fail('Write a chat message first.'); end if;
  insert into public.profile_ava_chats (user_id)
  values (uid)
  on conflict (user_id) do update set updated_at = now()
  returning id into v_chat;
  if v_chat is null then
    select id into v_chat from public.profile_ava_chats where user_id = uid;
  end if;
  insert into public.profile_ava_messages (chat_id, user_id, role, body, context_note)
  values (v_chat, uid, v_role, v_body, nullif(trim(coalesce(p_context_note, '')), ''))
  returning id into v_id;
  update public.profile_ava_chats set updated_at = now() where id = v_chat;
  return jsonb_build_object('id', v_id, 'chatId', v_chat);
end;
$$;

revoke all on function public.mailbox_directory(text) from public, anon;
revoke all on function public.profile_mail_alerts() from public, anon;
revoke all on function public.profile_save_mail_alerts(boolean) from public, anon;
revoke all on function public.profile_ava_load() from public, anon;
revoke all on function public.profile_ava_save(text, text, text) from public, anon;
grant execute on function public.mailbox_directory(text) to authenticated;
grant execute on function public.profile_mail_alerts() to authenticated;
grant execute on function public.profile_save_mail_alerts(boolean) to authenticated;
grant execute on function public.profile_ava_load() to authenticated;
grant execute on function public.profile_ava_save(text, text, text) to authenticated;
