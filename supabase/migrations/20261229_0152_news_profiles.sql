-- At-a-glance profiles for public news articles.

begin;

alter table public.news_articles
  add column if not exists profile jsonb not null default '{}'::jsonb check (jsonb_typeof(profile) = 'object');
alter table public.news_article_revisions
  add column if not exists profile jsonb not null default '{}'::jsonb;

grant select (profile) on public.news_articles to anon;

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
    if (old.title, old.excerpt, old.body, old.image_url, old.sources, old.status, old.profile)
       is distinct from (new.title, new.excerpt, new.body, new.image_url, new.sources, new.status, new.profile) then
      insert into public.news_article_revisions (article_id, title, excerpt, body, image_url, sources, status, profile, edited_by, created_at)
      values (old.id, old.title, old.excerpt, old.body, old.image_url, old.sources, old.status, old.profile, old.updated_by, old.updated_at);
    end if;
  end if;
  if new.status = 'published' and new.published_at is null then new.published_at := now(); end if;
  return new;
end $$;
revoke all on function app.news_article_before() from public, anon, authenticated;

commit;
