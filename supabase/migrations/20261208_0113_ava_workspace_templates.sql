-- Ava desktop workspace: templates, defaults, pins, demo datasets, starter packs + capabilities.
begin;

create table if not exists public.ava_workspace_templates (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  name text not null,
  purpose text not null,
  role_key text not null,
  task_key text not null,
  owner_scope text not null check (owner_scope in ('personal', 'brokerage')),
  owner_user_id uuid null,
  version int not null default 1,
  published_at timestamptz null,
  definition jsonb not null default '{}'::jsonb,
  data_category text not null default 'sample' check (data_category in ('sample', 'live')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ava_workspace_templates_tenant_idx on public.ava_workspace_templates (tenant_id, task_key);

create table if not exists public.ava_workspace_defaults (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  role_key text not null,
  task_key text not null,
  owner_scope text not null check (owner_scope in ('personal', 'brokerage', 'built_in')),
  owner_user_id uuid null,
  template_id uuid not null references public.ava_workspace_templates(id),
  template_version int not null default 1,
  created_at timestamptz not null default now(),
  unique (tenant_id, role_key, task_key, owner_scope, owner_user_id)
);

create table if not exists public.ava_workspace_pins (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  user_id uuid not null,
  environment text not null default 'demo',
  case_ref jsonb not null,
  queue_ref text null,
  ui_state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists ava_workspace_pins_user_idx on public.ava_workspace_pins (user_id, tenant_id);

create table if not exists public.ava_demo_datasets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid null references public.organisations(id),
  version int not null default 1,
  seed text not null,
  scenario text not null,
  label text not null,
  starting_state jsonb not null default '{}'::jsonb,
  expected_decision text not null default '',
  progress text[] not null default '{}',
  data_category text not null default 'sample',
  created_at timestamptz not null default now()
);

create table if not exists public.ava_starter_packs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  owner_user_id uuid not null,
  status text not null check (status in ('draft', 'published')),
  version int not null default 1,
  publish_key text not null,
  suggested_default_task_key text not null default 'morning_call_list',
  template_ids uuid[] not null default '{}',
  demo_ids uuid[] not null default '{}',
  published_at timestamptz null,
  data_category text not null default 'sample',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists ava_starter_packs_publish_key_version_idx
  on public.ava_starter_packs (publish_key, version);

alter table public.ava_workspace_templates enable row level security;
alter table public.ava_workspace_defaults enable row level security;
alter table public.ava_workspace_pins enable row level security;
alter table public.ava_demo_datasets enable row level security;
alter table public.ava_starter_packs enable row level security;

insert into public.business_capabilities (
  capability_key, business_name, description, family, io_class, approval_level,
  handler_kind, handler_name, environments, implementation_status, enabled, owned_by_copilot
)
values
  ('ava.workspace.pin_case', 'Pin Ava case', 'Pin case-bound tab state for restore', 'appearance', 'write', 1, 'mcp_job', 'ava.workspace.pin_case', array['sample','live'], 'implemented', true, 'ava'),
  ('ava.workspace.save_template', 'Save Ava reusable view', 'Extract layout + comparison rules without case literals', 'appearance', 'write', 1, 'mcp_job', 'ava.workspace.save_template', array['sample','live'], 'implemented', true, 'ava'),
  ('ava.workspace.set_default', 'Set Ava workspace default', 'Personal or brokerage default for role/task', 'appearance', 'write', 2, 'mcp_job', 'ava.workspace.set_default', array['sample','live'], 'implemented', true, 'ava'),
  ('ava.workspace.pack_draft', 'Draft Ava starter pack', 'Owner draft with three starters and demos', 'appearance', 'write', 2, 'mcp_job', 'ava.workspace.pack_draft', array['sample'], 'implemented', true, 'ava'),
  ('ava.workspace.pack_publish', 'Publish Ava starter pack', 'Idempotent publish of starter pack version', 'appearance', 'write', 2, 'mcp_job', 'ava.workspace.pack_publish', array['sample','live'], 'implemented', true, 'ava'),
  ('ava.claims.followup_list', 'Claims follow-up list', 'Demo claims awaiting client or insurer', 'claims', 'read', 1, 'mcp_job', 'ava.claims.followup_list', array['sample'], 'implemented', true, 'ava')
on conflict (capability_key, version) do update
  set enabled = excluded.enabled,
      implementation_status = excluded.implementation_status,
      business_name = excluded.business_name,
      updated_at = now();

commit;
