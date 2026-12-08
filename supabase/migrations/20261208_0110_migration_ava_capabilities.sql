-- Register Migration Ava proof capabilities in business_capabilities (idempotent).
begin;

insert into public.business_capabilities (
  capability_key, business_name, description, family, io_class, approval_level,
  handler_kind, handler_name, environments, implementation_status, enabled, owned_by_copilot
)
values
  ('ava.renewals.compare_motor', 'Compare motor renewal', 'Private motor current vs renewal offer comparison', 'renewals', 'read', 1, 'mcp_job', 'ava.renewals.compare_motor', array['sample'], 'implemented', true, 'ava'),
  ('ava.tasks.request_broker_option', 'Request broker renewal option', 'Idempotent customer→broker excess option task', 'tasks', 'write', 2, 'mcp_job', 'ava.tasks.request_broker_option', array['sample'], 'implemented', true, 'ava'),
  ('ava.renewals.needs_call', 'Renewals needing a call', 'Broker book renewals due for a call today', 'renewals', 'read', 1, 'mcp_job', 'ava.renewals.needs_call', array['sample'], 'implemented', true, 'ava'),
  ('ava.quotes.alternatives_for_renewal', 'Quote alternatives for renewal', 'Sample alternatives under excess constraints', 'quotations', 'read', 2, 'mcp_job', 'ava.quotes.alternatives_for_renewal', array['sample'], 'implemented', true, 'ava'),
  ('themes_list', 'List appearance themes', 'List theme catalogue', 'appearance', 'read', 1, 'mcp_job', 'themes_list', array['sample','live'], 'implemented', true, 'ava'),
  ('themes_create_batch', 'Create themes batch', 'Atomic batch create with request-id idempotency', 'appearance', 'write', 2, 'mcp_job', 'themes_create_batch', array['sample','live'], 'implemented', true, 'ava'),
  ('themes_patch', 'Patch theme', 'Patch owned theme by revision', 'appearance', 'write', 2, 'mcp_job', 'themes_patch', array['sample','live'], 'implemented', true, 'ava'),
  ('themes_archive', 'Archive theme', 'Archive personal/brokerage theme', 'appearance', 'write', 2, 'mcp_job', 'themes_archive', array['sample','live'], 'implemented', true, 'ava'),
  ('appearance.apply_theme', 'Apply theme to view', 'Apply theme without mutating catalogue', 'appearance', 'write', 1, 'mcp_job', 'appearance.apply_theme', array['sample','live'], 'implemented', true, 'ava'),
  ('appearance.preview_view', 'Prepare renewal call view', 'Compose theme + layout for motor renewal call', 'appearance', 'write', 1, 'mcp_job', 'appearance.preview_view', array['sample'], 'implemented', true, 'ava'),
  ('appearance.patch_layout', 'Patch renewal layout', 'Allowlisted panel width/order changes', 'appearance', 'write', 1, 'mcp_job', 'appearance.patch_layout', array['sample'], 'implemented', true, 'ava'),
  ('appearance.save_view', 'Save renewal call view', 'Persist theme + layout preset', 'appearance', 'write', 1, 'mcp_job', 'appearance.save_view', array['sample'], 'implemented', true, 'ava')
on conflict (capability_key, version) do update
  set enabled = excluded.enabled,
      implementation_status = excluded.implementation_status,
      business_name = excluded.business_name,
      updated_at = now();

commit;
