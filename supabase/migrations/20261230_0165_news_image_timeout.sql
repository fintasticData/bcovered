-- Give thumbnail generation enough time for a lettering repair.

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
    timeout_milliseconds := 250000
  );
end $$;
revoke all on function public.website_news_image_dispatch(uuid) from public, anon, authenticated;
grant execute on function public.website_news_image_dispatch(uuid) to service_role;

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
    timeout_milliseconds := 250000
  );
end $$;
revoke all on function public.community_image_dispatch(uuid) from public, anon, authenticated;
grant execute on function public.community_image_dispatch(uuid) to service_role;
