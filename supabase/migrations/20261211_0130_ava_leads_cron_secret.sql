-- Platform cron secret store for ava-leads-worker (service_role only).
-- The live secret value is set via MCP/ops — do not commit real secret values here.

begin;

create table if not exists public.ava_leads_platform_secrets (
  secret_key text primary key,
  secret_value text not null,
  updated_at timestamptz not null default now()
);

alter table public.ava_leads_platform_secrets enable row level security;

drop policy if exists deny_all_authenticated on public.ava_leads_platform_secrets;
create policy deny_all_authenticated on public.ava_leads_platform_secrets
  for all to authenticated using (false) with check (false);

revoke all on table public.ava_leads_platform_secrets from public, anon, authenticated;
grant select, insert, update, delete on table public.ava_leads_platform_secrets to service_role;

commit;
