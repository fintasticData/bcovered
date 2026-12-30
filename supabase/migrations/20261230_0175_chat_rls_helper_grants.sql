-- RLS and storage policies run as the signed-in user, so membership helpers must be executable.
grant execute on function app.chat_is_member(uuid) to authenticated;
grant execute on function app.chat_is_active_member(uuid) to authenticated;
