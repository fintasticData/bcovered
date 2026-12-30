-- Bulk mailbox filing and read-state updates for multi-select.

create or replace function public.mailbox_file_messages(
  p_message_ids uuid[],
  p_dest text,
  p_folder_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_moved int := 0;
  v_skipped int := 0;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if p_message_ids is null or coalesce(array_length(p_message_ids, 1), 0) = 0 then
    perform app.profile_fail('Select at least one message.');
  end if;
  if coalesce(array_length(p_message_ids, 1), 0) > 100 then
    perform app.profile_fail('Select up to 100 messages at a time.');
  end if;
  if p_dest is null then perform app.profile_fail('Choose Inbox, Archive, or one of your folders.'); end if;

  foreach v_id in array p_message_ids loop
    begin
      perform public.mailbox_file_message(v_id, p_dest, p_folder_id);
      v_moved := v_moved + 1;
    exception when others then
      v_skipped := v_skipped + 1;
    end;
  end loop;

  if v_moved = 0 then
    perform app.profile_fail('Those messages could not be moved.');
  end if;

  return jsonb_build_object('moved', v_moved, 'skipped', v_skipped);
end;
$$;

create or replace function public.mailbox_set_read(
  p_message_ids uuid[],
  p_read boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated int := 0;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if p_message_ids is null or coalesce(array_length(p_message_ids, 1), 0) = 0 then
    perform app.profile_fail('Select at least one message.');
  end if;
  if coalesce(array_length(p_message_ids, 1), 0) > 100 then
    perform app.profile_fail('Select up to 100 messages at a time.');
  end if;
  if p_read is null then perform app.profile_fail('Choose read or unread.'); end if;

  update public.message_refs r
     set read_at = case when p_read then coalesce(r.read_at, now()) else null end,
         updated_at = now()
   where r.id = any (p_message_ids)
     and app.mailbox_can_use(r.mailbox_id)
     and coalesce(r.folder, 'inbox') = 'inbox';

  get diagnostics v_updated = row_count;
  return jsonb_build_object('updated', v_updated);
end;
$$;

revoke all on function public.mailbox_file_messages(uuid[], text, uuid) from public, anon;
revoke all on function public.mailbox_set_read(uuid[], boolean) from public, anon;
grant execute on function public.mailbox_file_messages(uuid[], text, uuid) to authenticated;
grant execute on function public.mailbox_set_read(uuid[], boolean) to authenticated;
