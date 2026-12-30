-- Do not seed a news article that a community post already links.

create or replace function app.seed_community_news()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_box uuid := app.community_mailbox_id();
begin
  if v_box is null then
    return;
  end if;

  insert into public.message_refs (
    mailbox_id, tenant_id, source_message_id, from_address, from_name, subject, snippet, body,
    category, thread_id, folder, to_addresses, read_at, meta
  )
  select
    v_box,
    'a0000000-0000-4000-8000-000000000001',
    'news-' || a.id::text,
    'community@mail.bcovered.co.za',
    'BCovered Community',
    a.title,
    left(coalesce(nullif(a.excerpt, ''), a.body), 280),
    coalesce(nullif(a.excerpt, ''), left(a.body, 1200)),
    'general',
    'community-' || a.id::text,
    'inbox',
    array['community@mail.bcovered.co.za'],
    now(),
    jsonb_build_object('kind', case when a.topic = 'promotion' then 'promotion' else 'news' end, 'newsPath', a.path, 'community', true)
  from public.news_articles a
  where a.status = 'published'
    and app.community_privacy_problem(a.title || ' ' || coalesce(a.excerpt, '') || ' ' || left(a.body, 1200)) is null
    and not exists (
      select 1 from public.message_refs existing
       where existing.mailbox_id = v_box
         and existing.meta ->> 'newsPath' = a.path
    )
  on conflict (mailbox_id, source_message_id) do nothing;
end;
$$;

delete from public.message_refs seeded
using public.mailbox_instances i, public.message_refs staff
where i.id = seeded.mailbox_id
  and i.address = 'community@mail.bcovered.co.za'
  and seeded.source_message_id like 'news-%'
  and staff.mailbox_id = seeded.mailbox_id
  and staff.id <> seeded.id
  and staff.source_message_id like 'community-%'
  and staff.meta ->> 'newsPath' = seeded.meta ->> 'newsPath';

revoke all on function app.seed_community_news() from public, anon, authenticated;
