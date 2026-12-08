-- Enable QE capabilities for Ava (sample + live environments).
begin;

update public.business_capabilities
set enabled = true,
    implementation_status = 'implemented',
    environments = array['sample', 'live'],
    updated_at = now()
where capability_key in (
  'qe.validate_quote',
  'qe.generate_quote',
  'qe.get_quote_status',
  'qe.get_quote_results',
  'qe.compare_quotes'
);

commit;
