-- Show a mail link on every copy of the same message.
-- Inbox and Sent keep separate rows for one send, so a link saved on one copy
-- must still appear when the other copy is opened.

create or replace function app.profile_mail_copy_ids(p_message uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(copy.id), array[p_message])
    from public.message_refs mine
    join public.mailbox_instances box on box.id = mine.mailbox_id
    join public.message_refs copy
      on copy.mailbox_id = mine.mailbox_id
     and copy.source_message_id in (
       regexp_replace(coalesce(mine.source_message_id, ''), '-sent$', ''),
       regexp_replace(coalesce(mine.source_message_id, ''), '-sent$', '') || '-sent'
     )
   where mine.id = p_message
     and box.owner_id = auth.uid();
$$;

revoke all on function app.profile_mail_copy_ids(uuid) from public, anon, authenticated;

create or replace function public.profile_source_links(p_source_kind text, p_source_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := app.profile_person_id();
  v_ids uuid[];
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if p_source_kind not in ('document', 'mail') then
    perform app.profile_fail('Choose a file or message.');
  end if;
  if p_source_kind = 'document' and not app.profile_owns_document(p_source_id) then
    perform app.profile_fail('That file is not on your profile.');
  end if;
  if p_source_kind = 'mail' and not app.profile_owns_message(p_source_id) then
    perform app.profile_fail('That message is not in your mailbox.');
  end if;

  v_ids := case
    when p_source_kind = 'mail' then app.profile_mail_copy_ids(p_source_id)
    else array[p_source_id]
  end;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', l.id,
      'targetKind', l.target_kind,
      'targetId', l.target_id
    ) order by l.created_at)
      from public.profile_record_links l
     where l.person_id = v_person
       and l.source_kind = p_source_kind
       and l.source_id = any (v_ids)
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.profile_source_links(text, uuid) from public, anon;
grant execute on function public.profile_source_links(text, uuid) to authenticated;
