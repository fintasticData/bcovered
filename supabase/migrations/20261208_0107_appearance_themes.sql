-- Migration Ava: appearance theme catalogue (built-in / personal / brokerage).
begin;

create table if not exists public.appearance_themes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid null references public.organisations(id),
  owner_user_id uuid null,
  scope text not null check (scope in ('built_in', 'personal', 'brokerage')),
  name text not null,
  swatches text[] not null,
  roles jsonb not null,
  style_tags text[] not null default '{}',
  best_for text[] not null default '{}',
  revision int not null default 1,
  archived_at timestamptz null,
  starter_key text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists appearance_themes_starter_key_uidx
  on public.appearance_themes (starter_key)
  where starter_key is not null;

create index if not exists appearance_themes_scope_idx on public.appearance_themes (scope, tenant_id);

create table if not exists public.appearance_theme_batches (
  request_id text primary key,
  tenant_id uuid null,
  owner_user_id uuid not null,
  scope text not null,
  payload_hash text not null,
  theme_ids uuid[] not null,
  created_at timestamptz not null default now()
);

create table if not exists public.renewal_view_presets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid null references public.organisations(id),
  owner_user_id uuid not null,
  name text not null,
  theme_id uuid null references public.appearance_themes(id),
  layout jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.appearance_themes enable row level security;
alter table public.appearance_theme_batches enable row level security;
alter table public.renewal_view_presets enable row level security;

-- Idempotent starter seed: insert only when starter_key absent.
insert into public.appearance_themes (scope, name, swatches, roles, style_tags, best_for, starter_key)
select s.scope, s.name, s.swatches, s.roles, s.style_tags, s.best_for, s.starter_key
from (values
  ('built_in'::text, 'Girly', array['#FFF4F8','#F2BECF','#95375E','#38202D'],
   '{"background":"#FFF4F8","surface":"#FFFFFF","text":"#38202D","accent":"#95375E","textOnAccent":"#FFF4F8"}'::jsonb,
   array['soft','personal'], array['Personal workspace','Client presentation'], 'girly'),
  ('built_in', 'Executive', array['#FCFAF4','#D5D4CD','#25585A','#9B7740','#20282A'],
   '{"background":"#FCFAF4","surface":"#FFFFFF","text":"#20282A","accent":"#25585A","textOnAccent":"#FCFAF4"}'::jsonb,
   array['formal','muted'], array['Review meeting','Management report'], 'executive'),
  ('built_in', 'Teen', array['#F7F4FF','#D8CCFF','#663CB0','#16867F','#27223B'],
   '{"background":"#F7F4FF","surface":"#FFFFFF","text":"#27223B","accent":"#663CB0","textOnAccent":"#FFFFFF"}'::jsonb,
   array['bold','mobile'], array['Bold highlights','Mobile view'], 'teen'),
  ('built_in', 'Neutral', array['#FAFAF8','#E1E2DD','#616967','#242927'],
   '{"background":"#FAFAF8","surface":"#FFFFFF","text":"#242927","accent":"#616967","textOnAccent":"#FAFAF8"}'::jsonb,
   array['dense','daily'], array['Daily work','Dense comparison'], 'neutral'),
  ('built_in', 'African Sunset', array['#FFF5E4','#EACDA2','#AC513B','#A47829','#542E43','#31252B'],
   '{"background":"#FFF5E4","surface":"#FFFFFF","text":"#31252B","accent":"#AC513B","textOnAccent":"#FFF5E4"}'::jsonb,
   array['warm','presentation'], array['Client presentation','Renewal review'], 'african_sunset')
) as s(scope, name, swatches, roles, style_tags, best_for, starter_key)
where not exists (
  select 1 from public.appearance_themes t where t.starter_key = s.starter_key
);

commit;
