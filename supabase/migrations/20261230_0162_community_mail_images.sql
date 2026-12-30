-- Generated thumbnails for community mailbox posts, shared with linked news articles.

begin;

create or replace function public.community_image_dispatch(p_message uuid)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare v_secret text;
begin
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'website_news_cron_secret';
  return net.http_post(
    url := 'https://cgwgmzpcrvimoqaxgoop.supabase.co/functions/v1/website-news-worker',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    body := jsonb_build_object('action', 'image', 'community_id', p_message, 'apply', true),
    timeout_milliseconds := 150000
  );
end $$;
revoke all on function public.community_image_dispatch(uuid) from public, anon, authenticated;
grant execute on function public.community_image_dispatch(uuid) to service_role;

create or replace function public.community_feed()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_box uuid;
begin
  if auth.uid() is null then
    perform app.profile_fail('Sign in first.');
  end if;
  v_box := app.ensure_community_mailbox();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m.id,
      'title', coalesce(m.subject, 'Community post'),
      'body', coalesce(m.body, m.snippet, ''),
      'kind', coalesce(m.meta ->> 'kind', 'update'),
      'sentAt', m.received_at,
      'newsPath', m.meta ->> 'newsPath',
      'imageUrl', coalesce(a.image_url, m.meta ->> 'imageUrl')
    ) order by m.received_at desc)
    from public.message_refs m
    left join public.news_articles a on a.path = m.meta ->> 'newsPath'
    where m.mailbox_id = v_box
      and coalesce(m.folder, 'inbox') = 'inbox'
  ), '[]'::jsonb);
end;
$$;

create or replace function public.community_publish(
  p_kind text,
  p_title text,
  p_body text,
  p_publish_news boolean default false,
  p_article_body text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_box uuid;
  v_kind text := coalesce(nullif(trim(p_kind), ''), 'update');
  v_title text := trim(coalesce(p_title, ''));
  v_body text := trim(coalesce(p_body, ''));
  v_article text := trim(coalesce(p_article_body, p_body, ''));
  v_problem text;
  v_id uuid;
  v_news uuid;
  v_path text;
  v_base text;
  v_n int := 2;
  v_src text := 'community-' || gen_random_uuid()::text;
begin
  if auth.uid() is null then
    perform app.profile_fail('Sign in first.');
  end if;
  if not app.website_admin() then
    perform app.profile_fail('Only website admins can publish community posts.');
  end if;
  if v_kind not in ('news', 'promotion', 'update') then
    v_kind := 'update';
  end if;
  if length(v_title) < 3 or length(v_title) > 200 then
    perform app.profile_fail('Use a title between 3 and 200 characters.');
  end if;
  if length(v_body) < 8 or length(v_body) > 8000 then
    perform app.profile_fail('Write a community post between 8 and 8000 characters.');
  end if;

  v_problem := app.community_privacy_problem(v_title || E'\n' || v_body || E'\n' || v_article);
  if v_problem is not null then
    perform app.profile_fail(v_problem);
  end if;

  v_box := app.ensure_community_mailbox();

  if p_publish_news then
    if length(v_article) < 40 then
      perform app.profile_fail('Write the news article before publishing it.');
    end if;
    v_base := app.community_slug(v_title);
    v_path := '/news/' || v_base;
    while exists (select 1 from public.news_articles where path = v_path) loop
      v_path := '/news/' || v_base || '-' || v_n::text;
      v_n := v_n + 1;
    end loop;
    insert into public.news_articles (
      tenant_id, path, title, excerpt, body, status, origin, topic, published_at, created_by, updated_by
    ) values (
      'a0000000-0000-4000-8000-000000000001',
      v_path,
      v_title,
      left(v_body, 400),
      v_article,
      'published',
      'staff',
      case when v_kind = 'promotion' then 'promotion' else 'community' end,
      now(),
      auth.uid(),
      auth.uid()
    )
    returning id into v_news;
  end if;

  insert into public.message_refs (
    mailbox_id, tenant_id, source_message_id, from_address, from_name, subject, snippet, body,
    category, thread_id, folder, sender_user_id, to_addresses, meta
  ) values (
    v_box,
    'a0000000-0000-4000-8000-000000000001',
    v_src,
    'community@mail.bcovered.co.za',
    'BCovered Community',
    v_title,
    left(v_body, 280),
    v_body,
    'general',
    v_src,
    'inbox',
    auth.uid(),
    array['community@mail.bcovered.co.za'],
    jsonb_build_object('kind', v_kind, 'community', true, 'newsPath', v_path, 'newsId', v_news)
  )
  returning id into v_id;

  perform app.profile_audit('community_publish', 'message_refs', v_id, jsonb_build_object('kind', v_kind, 'newsPath', v_path));

  begin
    if v_news is not null then
      perform public.website_news_image_dispatch(v_news);
    else
      perform public.community_image_dispatch(v_id);
    end if;
  exception when others then
    null;
  end;

  return jsonb_build_object('id', v_id, 'newsPath', v_path);
end;
$$;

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
    jsonb_build_object(
      'kind', case when a.topic = 'promotion' then 'promotion' else 'news' end,
      'newsPath', a.path,
      'newsId', a.id,
      'community', true,
      'imageUrl', a.image_url
    )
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

revoke all on function public.community_feed() from public, anon;
revoke all on function public.community_publish(text, text, text, boolean, text) from public, anon;
grant execute on function public.community_feed() to authenticated;
grant execute on function public.community_publish(text, text, text, boolean, text) to authenticated;
revoke all on function app.seed_community_news() from public, anon, authenticated;

update public.message_refs m
set meta = coalesce(m.meta, '{}'::jsonb) || jsonb_build_object('imageUrl', a.image_url, 'newsId', a.id)
from public.news_articles a, public.mailbox_instances i
where i.id = m.mailbox_id
  and i.address = 'community@mail.bcovered.co.za'
  and m.meta ->> 'newsPath' = a.path
  and a.image_url is not null
  and coalesce(m.meta ->> 'imageUrl', '') = '';

commit;
