-- Generated photos for public news articles.

begin;

alter table public.news_articles
  add column if not exists image_meta jsonb not null default '{}'::jsonb check (jsonb_typeof(image_meta) = 'object');

alter table public.website_settings
  add column if not exists news_images_enabled boolean not null default true;

create index if not exists research_runs_website_news_image_idx on public.research_runs (created_at desc) where strategy_key = 'website_news_image';

-- Starts the photo step as its own worker call.
create or replace function public.website_news_image_dispatch(p_article uuid)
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
    body := jsonb_build_object('action', 'image', 'article_id', p_article, 'apply', true),
    timeout_milliseconds := 150000
  );
end $$;
revoke all on function public.website_news_image_dispatch(uuid) from public, anon, authenticated;
grant execute on function public.website_news_image_dispatch(uuid) to service_role;

commit;
