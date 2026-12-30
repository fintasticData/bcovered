-- Mark-as-unread must survive a realtime refresh, and a conversation stays unread
-- even when the latest message is your own.

drop function if exists public.chat_thread(uuid, timestamptz, int);

create or replace function public.chat_thread(
  p_conversation_id uuid,
  p_before timestamptz default null,
  p_limit int default 40,
  p_mark_read boolean default true
)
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

  if coalesce(p_mark_read, true) then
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
  end if;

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

create or replace function public.chat_unread_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(count(*)::int, 0)
    from public.chat_participants p
    join public.chat_conversations c on c.id = p.conversation_id
   where p.user_id = (select auth.uid())
     and p.left_at is null
     and p.status = 'active'
     and p.muted = false
     and p.archived = false
     and c.last_message_at is not null
     and (p.last_read_at is null or c.last_message_at > p.last_read_at);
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
          case
            when c.last_message_at is not null and (p.last_read_at is null or c.last_message_at > p.last_read_at)
            then greatest(1, (
              select count(*)::int
                from public.chat_messages m
               where m.conversation_id = c.id
                 and m.sender_id <> uid
                 and m.deleted_for_everyone_at is null
                 and (p.last_read_at is null or m.created_at > p.last_read_at)
            ))
            else 0
          end as unread,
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

revoke all on function public.chat_thread(uuid, timestamptz, int, boolean) from public, anon;
grant execute on function public.chat_thread(uuid, timestamptz, int, boolean) to authenticated;
grant execute on function public.chat_unread_count() to authenticated;
grant execute on function public.chat_home() to authenticated;
