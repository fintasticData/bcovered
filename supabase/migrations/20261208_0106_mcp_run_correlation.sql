-- Migration Ava: correlation columns on copilot_actions for MCP Activity linkage.
begin;

alter table public.copilot_actions
  add column if not exists correlation_id uuid,
  add column if not exists thread_id text,
  add column if not exists status text;

create index if not exists copilot_actions_correlation_idx
  on public.copilot_actions (tenant_id, correlation_id);

create index if not exists copilot_actions_thread_idx
  on public.copilot_actions (tenant_id, thread_id);

comment on column public.copilot_actions.correlation_id is 'Links a chat receipt to its MCP/tool run for Migration Ava Activity.';
comment on column public.copilot_actions.thread_id is 'Migration Ava / copilot conversation thread id when known.';
comment on column public.copilot_actions.status is 'running | completed | failed | waiting | cancelled when recorded at the tool boundary.';

commit;
