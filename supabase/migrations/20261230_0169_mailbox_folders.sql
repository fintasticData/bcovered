-- Archive and user-created folders so the main mailbox stays clear.

alter table public.message_refs drop constraint if exists message_refs_folder_check;
alter table public.message_refs
  add constraint message_refs_folder_check
  check (folder = any (array['inbox'::text, 'sent'::text, 'drafts'::text, 'archive'::text, 'filed'::text]));

alter table public.message_refs
  add column if not exists user_folder_id uuid,
  add column if not exists filed_from text;

alter table public.message_refs drop constraint if exists message_refs_filed_from_check;
alter table public.message_refs
  add constraint message_refs_filed_from_check
  check (filed_from is null or filed_from = any (array['inbox'::text, 'sent'::text]));

create table if not exists public.mailbox_folders (
  id uuid primary key default gen_random_uuid(),
  mailbox_id uuid not null references public.mailbox_instances(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  constraint mailbox_folders_name_len check (char_length(btrim(name)) between 1 and 40)
);

create unique index if not exists mailbox_folders_mailbox_name_uidx
  on public.mailbox_folders (mailbox_id, lower(btrim(name)));

create index if not exists mailbox_folders_mailbox_idx
  on public.mailbox_folders (mailbox_id, created_at);

alter table public.message_refs drop constraint if exists message_refs_user_folder_id_fkey;
alter table public.message_refs
  add constraint message_refs_user_folder_id_fkey
  foreign key (user_folder_id) references public.mailbox_folders(id) on delete set null;

create index if not exists message_refs_user_folder_idx
  on public.message_refs (mailbox_id, user_folder_id, received_at desc)
  where user_folder_id is not null;

alter table public.mailbox_folders enable row level security;

drop policy if exists mailbox_folders_member on public.mailbox_folders;
create policy mailbox_folders_member
  on public.mailbox_folders
  for select
  to authenticated
  using (
    mailbox_id in (select i.id from public.mailbox_instances i where i.owner_id = (select auth.uid()))
    or mailbox_id in (select m.mailbox_id from public.mailbox_members m where m.user_id = (select auth.uid()))
  );

revoke all on table public.mailbox_folders from public, anon;
grant select on table public.mailbox_folders to authenticated;

create or replace function app.mailbox_can_use(p_mailbox_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.mailbox_instances i
     where i.id = p_mailbox_id
       and (
         i.owner_id = (select auth.uid())
         or exists (
           select 1 from public.mailbox_members m
            where m.mailbox_id = i.id and m.user_id = (select auth.uid())
         )
       )
  );
$$;

revoke all on function app.mailbox_can_use(uuid) from public, anon, authenticated;

create or replace function public.mailbox_folders_list()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mb uuid;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  select i.id into v_mb
    from public.mailbox_instances i
   where i.owner_id = auth.uid() and i.kind = 'provisioned'
   limit 1;
  if v_mb is null then
    perform public.ensure_my_mailbox();
    select i.id into v_mb
      from public.mailbox_instances i
     where i.owner_id = auth.uid() and i.kind = 'provisioned'
     limit 1;
  end if;
  if v_mb is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', f.id,
      'name', f.name,
      'count', (
        select count(*)::int from public.message_refs r
         where r.mailbox_id = v_mb and r.user_folder_id = f.id and r.folder = 'filed'
      )
    ) order by f.created_at, f.name)
      from public.mailbox_folders f
     where f.mailbox_id = v_mb
  ), '[]'::jsonb);
end;
$$;

create or replace function public.mailbox_folder_create(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mb uuid;
  v_name text := btrim(coalesce(p_name, ''));
  v_row public.mailbox_folders;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if char_length(v_name) < 1 or char_length(v_name) > 40 then
    perform app.profile_fail('Use a folder name between 1 and 40 characters.');
  end if;
  if lower(v_name) = any (array['inbox', 'sent', 'drafts', 'archive', 'community', 'filed']) then
    perform app.profile_fail('Choose a different folder name.');
  end if;
  perform public.ensure_my_mailbox();
  select i.id into v_mb
    from public.mailbox_instances i
   where i.owner_id = auth.uid() and i.kind = 'provisioned'
   limit 1;
  if v_mb is null then perform app.profile_fail('Your mailbox could not be opened.'); end if;
  if (select count(*) from public.mailbox_folders where mailbox_id = v_mb) >= 30 then
    perform app.profile_fail('You can keep up to 30 folders.');
  end if;
  begin
    insert into public.mailbox_folders (mailbox_id, name)
    values (v_mb, v_name)
    returning * into v_row;
  exception when unique_violation then
    perform app.profile_fail('That folder already exists.');
  end;
  return jsonb_build_object('id', v_row.id, 'name', v_row.name, 'count', 0);
end;
$$;

create or replace function public.mailbox_folder_rename(p_folder_id uuid, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_row public.mailbox_folders;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if p_folder_id is null then perform app.profile_fail('Choose a folder.'); end if;
  if char_length(v_name) < 1 or char_length(v_name) > 40 then
    perform app.profile_fail('Use a folder name between 1 and 40 characters.');
  end if;
  if lower(v_name) = any (array['inbox', 'sent', 'drafts', 'archive', 'community', 'filed']) then
    perform app.profile_fail('Choose a different folder name.');
  end if;
  select * into v_row from public.mailbox_folders where id = p_folder_id;
  if v_row.id is null or not app.mailbox_can_use(v_row.mailbox_id) then
    perform app.profile_fail('That folder is not in your mailbox.');
  end if;
  begin
    update public.mailbox_folders set name = v_name where id = p_folder_id returning * into v_row;
  exception when unique_violation then
    perform app.profile_fail('That folder already exists.');
  end;
  return jsonb_build_object('id', v_row.id, 'name', v_row.name);
end;
$$;

create or replace function public.mailbox_folder_delete(p_folder_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.mailbox_folders;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  select * into v_row from public.mailbox_folders where id = p_folder_id;
  if v_row.id is null or not app.mailbox_can_use(v_row.mailbox_id) then
    perform app.profile_fail('That folder is not in your mailbox.');
  end if;
  update public.message_refs
     set folder = coalesce(filed_from, 'inbox'),
         user_folder_id = null,
         filed_from = null,
         updated_at = now()
   where mailbox_id = v_row.mailbox_id
     and user_folder_id = p_folder_id;
  delete from public.mailbox_folders where id = p_folder_id;
end;
$$;

create or replace function public.mailbox_file_message(p_message_id uuid, p_dest text, p_folder_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_msg public.message_refs;
  v_folder public.mailbox_folders;
  v_from text;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if p_message_id is null or p_dest is null then perform app.profile_fail('Choose a message and a folder.'); end if;
  select * into v_msg from public.message_refs where id = p_message_id;
  if v_msg.id is null or not app.mailbox_can_use(v_msg.mailbox_id) then
    perform app.profile_fail('That message is not in your mailbox.');
  end if;
  if v_msg.folder = 'drafts' then perform app.profile_fail('Drafts stay in Drafts until you send them.'); end if;

  v_from := case
    when v_msg.folder in ('inbox', 'sent') then v_msg.folder
    else coalesce(v_msg.filed_from, 'inbox')
  end;

  if p_dest = 'inbox' then
    update public.message_refs
       set folder = v_from,
           user_folder_id = null,
           filed_from = null,
           updated_at = now()
     where id = p_message_id
     returning * into v_msg;
  elsif p_dest = 'archive' then
    update public.message_refs
       set folder = 'archive',
           user_folder_id = null,
           filed_from = v_from,
           read_at = coalesce(read_at, now()),
           updated_at = now()
     where id = p_message_id
     returning * into v_msg;
  elsif p_dest = 'folder' then
    if p_folder_id is null then perform app.profile_fail('Choose a folder.'); end if;
    select * into v_folder from public.mailbox_folders where id = p_folder_id;
    if v_folder.id is null or v_folder.mailbox_id <> v_msg.mailbox_id then
      perform app.profile_fail('That folder is not in your mailbox.');
    end if;
    update public.message_refs
       set folder = 'filed',
           user_folder_id = p_folder_id,
           filed_from = v_from,
           read_at = coalesce(read_at, now()),
           updated_at = now()
     where id = p_message_id
     returning * into v_msg;
  else
    perform app.profile_fail('Choose Inbox, Archive, or one of your folders.');
  end if;

  return jsonb_build_object(
    'id', v_msg.id,
    'folder', v_msg.folder,
    'userFolderId', v_msg.user_folder_id,
    'filedFrom', v_msg.filed_from
  );
end;
$$;

revoke all on function public.mailbox_folders_list() from public, anon;
revoke all on function public.mailbox_folder_create(text) from public, anon;
revoke all on function public.mailbox_folder_rename(uuid, text) from public, anon;
revoke all on function public.mailbox_folder_delete(uuid) from public, anon;
revoke all on function public.mailbox_file_message(uuid, text, uuid) from public, anon;

grant execute on function public.mailbox_folders_list() to authenticated;
grant execute on function public.mailbox_folder_create(text) to authenticated;
grant execute on function public.mailbox_folder_rename(uuid, text) to authenticated;
grant execute on function public.mailbox_folder_delete(uuid) to authenticated;
grant execute on function public.mailbox_file_message(uuid, text, uuid) to authenticated;
