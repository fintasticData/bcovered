-- AI Helpers Club — presentation registry (not permissions / not MCP execution).
-- Characters are digital colleagues; Ava remains the orchestrator.

create table if not exists public.ai_helper_characters (
  character_key text primary key,
  display_name text not null,
  role_label text not null,
  personality text,
  gender_presentation text not null default 'neutral'
    check (gender_presentation in ('feminine', 'masculine', 'neutral')),
  tagline text,
  asset_base_path text not null,
  capability_tags text[] not null default '{}',
  job_hints text[] not null default '{}',
  accent_hex text not null default '#243665',
  sort_order int not null default 100,
  is_orchestrator boolean not null default false,
  is_active boolean not null default true,
  theme_overrides jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.ai_helper_characters is
  'Presentation identities for AI helpers (Ava, Russ, …). Separate from business_capabilities permissions.';

insert into public.ai_helper_characters (
  character_key, display_name, role_label, personality, gender_presentation, tagline,
  asset_base_path, capability_tags, job_hints, accent_hex, sort_order, is_orchestrator
) values
  (
    'ava', 'Ava', 'Main copilot', 'Confident, caring, resourceful', 'feminine',
    'Your main copilot — routes work and keeps you moving.',
    '/ai-helpers/ava',
    array['orchestrator','intake','linking','concierge','guidance'],
    array['ava.','copilot','intake','surface'],
    '#8BD8BD', 10, true
  ),
  (
    'russ', 'Russ', 'Research & knowledge', 'Relaxed, wise, thoughtful', 'masculine',
    'Digs into cover, markets and knowledge when you need depth.',
    '/ai-helpers/russ',
    array['research','quotes','commercial','knowledge'],
    array['russ','research','quote','commercial','risk'],
    '#243665', 20, false
  ),
  (
    'jbhai', 'JBhai', 'Marketing & leads', 'Street-smart, outgoing, cheeky', 'masculine',
    'Finds and qualifies prospects when the book needs pipeline.',
    '/ai-helpers/jbhai',
    array['leads','prospects','growth','marketing'],
    array['lead','prospect','growth','discover','fleet'],
    '#243665', 30, false
  ),
  (
    'dino', 'Dino', 'Jobs & processes', 'Organised, enthusiastic, dependable', 'masculine',
    'Watches bulk work, checklists and process progress.',
    '/ai-helpers/dino',
    array['jobs','bulk','processes','approvals'],
    array['bulk','process','automation','job','qualify','collection'],
    '#243665', 40, false
  ),
  (
    'tino', 'Tino', 'Creative assistant', 'Energetic, playful, artistic', 'masculine',
    'Helps with creative drafts, media and expressive content.',
    '/ai-helpers/tino',
    array['creative','media','content','brand'],
    array['creative','media','brand','content','tino'],
    '#8BD8BD', 50, false
  )
on conflict (character_key) do update set
  display_name = excluded.display_name,
  role_label = excluded.role_label,
  personality = excluded.personality,
  gender_presentation = excluded.gender_presentation,
  tagline = excluded.tagline,
  asset_base_path = excluded.asset_base_path,
  capability_tags = excluded.capability_tags,
  job_hints = excluded.job_hints,
  accent_hex = excluded.accent_hex,
  sort_order = excluded.sort_order,
  is_orchestrator = excluded.is_orchestrator,
  updated_at = now();

alter table public.ai_helper_characters enable row level security;

drop policy if exists ai_helper_characters_read on public.ai_helper_characters;
create policy ai_helper_characters_read on public.ai_helper_characters
  for select to authenticated, anon
  using (is_active = true);

-- Optional user prefs for presentation density (does not change capabilities).
create table if not exists public.ai_helper_user_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  presentation text not null default 'full'
    check (presentation in ('full', 'avatar', 'minimal')),
  animations_enabled boolean not null default true,
  character_notifications boolean not null default true,
  tone text not null default 'playful'
    check (tone in ('playful', 'professional')),
  updated_at timestamptz not null default now()
);

alter table public.ai_helper_user_prefs enable row level security;

drop policy if exists ai_helper_user_prefs_own on public.ai_helper_user_prefs;
create policy ai_helper_user_prefs_own on public.ai_helper_user_prefs
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
