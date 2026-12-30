-- Chat writes go through SECURITY DEFINER RPCs. Authenticated clients keep SELECT only.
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
    execute format('revoke insert, update, delete, truncate, references, trigger on table public.%I from authenticated, anon, public', t);
    execute format('grant select on table public.%I to authenticated', t);
  end loop;
end $$;
