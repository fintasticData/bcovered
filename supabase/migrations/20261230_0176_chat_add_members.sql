-- Add people to an existing private group, claim room or policy room.
create or replace function public.chat_add_members(p_conversation_id uuid, p_user_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  conv public.chat_conversations;
  mine public.chat_participants;
  peer uuid;
  members uuid[];
  added int := 0;
begin
  if uid is null then perform app.chat_fail('Sign in first.'); end if;
  if not app.chat_is_active_member(p_conversation_id) then
    perform app.chat_fail('That conversation is not available.');
  end if;

  select * into conv from public.chat_conversations where id = p_conversation_id;
  if conv.kind not in ('private_group', 'claim', 'policy') then
    perform app.chat_fail('People can be added to a group, claim room or policy room.');
  end if;

  select * into mine
    from public.chat_participants
   where conversation_id = p_conversation_id and user_id = uid and left_at is null;
  if mine.role not in ('owner', 'admin') and not app.is_staff() then
    perform app.chat_fail('Only a group owner or admin can add people.');
  end if;

  members := array(
    select distinct x
      from unnest(coalesce(p_user_ids, '{}')) x
     where x is not null and x <> uid
  );
  if cardinality(members) < 1 then perform app.chat_fail('Choose at least one person to add.'); end if;

  foreach peer in array members loop
    if app.chat_user_tenant(peer) is distinct from conv.tenant_id then
      perform app.chat_fail('Groups stay inside your B-Covered organisation.');
    end if;
    if app.chat_blocked(uid, peer) then
      perform app.chat_fail('One of those people cannot be added.');
    end if;
    if not app.chat_related(peer) and not app.is_staff() then
      perform app.chat_fail('You can add people you already work with, or send them a message request first.');
    end if;

    insert into public.chat_participants (conversation_id, user_id, role, status, left_at)
    values (p_conversation_id, peer, 'member', 'active', null)
    on conflict (conversation_id, user_id) do update
      set status = 'active', left_at = null, role = case
        when public.chat_participants.role in ('owner', 'admin') then public.chat_participants.role
        else 'member'
      end;
    added := added + 1;
  end loop;

  insert into public.chat_messages (tenant_id, conversation_id, sender_id, body, kind)
  values (
    conv.tenant_id,
    conv.id,
    uid,
    app.chat_display_name(uid) || ' added ' || added || case when added = 1 then ' person.' else ' people.' end,
    'system'
  );

  update public.chat_conversations
     set last_message_at = now(),
         last_message_preview = app.chat_display_name(uid) || ' added people.',
         updated_at = now()
   where id = conv.id;

  perform app.chat_audit('members_added', conv.id, jsonb_build_object('count', added));
  return jsonb_build_object('id', conv.id, 'added', added);
end;
$$;

revoke all on function public.chat_add_members(uuid, uuid[]) from public, anon;
grant execute on function public.chat_add_members(uuid, uuid[]) to authenticated;
