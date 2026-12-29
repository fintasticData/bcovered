-- Public BCovered website: news articles, edit history and the daily news generator schedule.

begin;

create table if not exists public.news_articles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default 'a0000000-0000-4000-8000-000000000001' references public.organisations(id),
  path text not null unique check (path ~ '^/(news|result/Articles)/[^/]+$'),
  title text not null check (length(trim(title)) between 3 and 200),
  excerpt text not null default '' check (length(excerpt) <= 400),
  body text not null default '' check (length(body) <= 60000),
  image_url text check (image_url is null or image_url ~ '^https://'),
  sources jsonb not null default '[]'::jsonb check (jsonb_typeof(sources) = 'array'),
  status text not null default 'draft' check (status in ('draft', 'held', 'published', 'unpublished')),
  origin text not null default 'staff' check (origin in ('imported', 'generated', 'staff')),
  topic text,
  checks jsonb not null default '{}'::jsonb,
  research_run_id uuid references public.research_runs(id) on delete set null,
  published_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists news_articles_published_idx on public.news_articles (status, published_at desc);
create index if not exists news_articles_tenant_idx on public.news_articles (tenant_id);
create index if not exists news_articles_run_idx on public.news_articles (research_run_id);
create index if not exists news_articles_created_by_idx on public.news_articles (created_by);
create index if not exists news_articles_updated_by_idx on public.news_articles (updated_by);

create table if not exists public.news_article_revisions (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.news_articles(id) on delete cascade,
  title text not null,
  excerpt text not null,
  body text not null,
  image_url text,
  sources jsonb not null,
  status text not null,
  edited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists news_article_revisions_article_idx on public.news_article_revisions (article_id, created_at desc);
create index if not exists news_article_revisions_editor_idx on public.news_article_revisions (edited_by);

create or replace function app.news_article_before()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(new.created_by, auth.uid());
    new.updated_by := coalesce(new.updated_by, auth.uid());
  else
    new.updated_at := now();
    new.updated_by := coalesce(auth.uid(), new.updated_by);
    if (old.title, old.excerpt, old.body, old.image_url, old.sources, old.status)
       is distinct from (new.title, new.excerpt, new.body, new.image_url, new.sources, new.status) then
      insert into public.news_article_revisions (article_id, title, excerpt, body, image_url, sources, status, edited_by, created_at)
      values (old.id, old.title, old.excerpt, old.body, old.image_url, old.sources, old.status, old.updated_by, old.updated_at);
    end if;
  end if;
  if new.status = 'published' and new.published_at is null then new.published_at := now(); end if;
  return new;
end $$;
revoke all on function app.news_article_before() from public, anon, authenticated;

drop trigger if exists news_article_before on public.news_articles;
create trigger news_article_before before insert or update on public.news_articles
  for each row execute function app.news_article_before();

alter table public.news_articles enable row level security;
alter table public.news_article_revisions enable row level security;
revoke all on public.news_articles, public.news_article_revisions from anon, authenticated;
grant select (id, path, title, excerpt, body, image_url, sources, status, published_at, updated_at) on public.news_articles to anon;
grant select, insert, update, delete on public.news_articles to authenticated;
grant select on public.news_article_revisions to authenticated;
grant all on public.news_articles, public.news_article_revisions to service_role;

drop policy if exists news_articles_public_read on public.news_articles;
create policy news_articles_public_read on public.news_articles for select to anon using (status = 'published');
drop policy if exists news_articles_member_read on public.news_articles;
create policy news_articles_member_read on public.news_articles for select to authenticated
  using (status = 'published' or (select app.website_admin()));
drop policy if exists news_articles_admin_insert on public.news_articles;
create policy news_articles_admin_insert on public.news_articles for insert to authenticated
  with check ((select app.website_admin()));
drop policy if exists news_articles_admin_update on public.news_articles;
create policy news_articles_admin_update on public.news_articles for update to authenticated
  using ((select app.website_admin())) with check ((select app.website_admin()));
drop policy if exists news_articles_admin_delete on public.news_articles;
create policy news_articles_admin_delete on public.news_articles for delete to authenticated
  using ((select app.website_admin()));
drop policy if exists news_article_revisions_admin_read on public.news_article_revisions;
create policy news_article_revisions_admin_read on public.news_article_revisions for select to authenticated
  using ((select app.website_admin()));

-- Generator runs are stored in research_runs with strategy_key 'website_news'.
create index if not exists research_runs_website_news_idx on public.research_runs (created_at desc) where strategy_key = 'website_news';

create or replace function public.website_news_runs()
returns table (id uuid, status text, summary text, cost_usd numeric, evidence_count int, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.website_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query
    select r.id, r.status, r.summary, round(r.cost_zar / 18, 4), r.evidence_count, r.created_at
    from public.research_runs r
    where r.strategy_key = 'website_news' and r.tenant_id = 'a0000000-0000-4000-8000-000000000001'
    order by r.created_at desc limit 20;
end $$;
revoke all on function public.website_news_runs() from public, anon;
grant execute on function public.website_news_runs() to authenticated;

-- ------------------------------------------------------------------ daily schedule
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'website_news_cron_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'website_news_cron_secret',
      'Authenticates the daily website news cron call');
  end if;
end $$;

create or replace function public.website_news_cron_ok(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(length(p_secret) >= 32 and exists (
    select 1 from vault.decrypted_secrets where name = 'website_news_cron_secret' and decrypted_secret = p_secret), false);
$$;
revoke all on function public.website_news_cron_ok(text) from public, anon, authenticated;
grant execute on function public.website_news_cron_ok(text) to service_role;

create or replace function app.website_news_tick()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare v_secret text;
begin
  if not exists (select 1 from public.website_settings where tenant_id = 'a0000000-0000-4000-8000-000000000001' and news_enabled) then
    return null;
  end if;
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'website_news_cron_secret';
  return net.http_post(
    url := 'https://cgwgmzpcrvimoqaxgoop.supabase.co/functions/v1/website-news-worker',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    body := jsonb_build_object('trigger', 'schedule'),
    timeout_milliseconds := 150000
  );
end $$;
revoke all on function app.website_news_tick() from public, anon, authenticated;

-- 04:00 UTC is 06:00 SAST.
select cron.unschedule(jobid) from cron.job where jobname = 'website-news-daily';
select cron.schedule('website-news-daily', '0 4 * * *', 'select app.website_news_tick()');

commit;
