-- Sample calculations for Naledi VIP. Missing Fortuner value and excess stay empty.

begin;

insert into public.user_calculations (
  id, tenant_id, data_category, user_id, customer_id, person_id,
  calculator_id, calculator_version, name, description,
  inputs, outputs, assumptions, field_mappings, calculation_mode, status, is_favourite
) values
(
  'ca1c0000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-000000000001',
  'sample',
  'a0000000-0000-4000-8000-000000000210',
  'a0000000-0000-4000-8000-000000000310',
  'c0000000-0000-4000-8000-000000000310',
  'premium-escalation',
  1,
  'Toyota Fortuner — annual premium projection',
  'Uses the recorded monthly premium. Vehicle value is not supplied.',
  '{"premium":1890,"annualIncrease":8,"years":5}'::jsonb,
  '{"futurePremium":2777.16,"increaseAmount":887.16,"futureAnnual":33325.92}'::jsonb,
  '{"source":"actual_policy","premium":"actual_policy"}'::jsonb,
  '{"premium":"policy.monthly_premium"}'::jsonb,
  'linked',
  'saved',
  true
),
(
  'ca1c0000-0000-4000-8000-000000000002',
  'a0000000-0000-4000-8000-000000000001',
  'sample',
  'a0000000-0000-4000-8000-000000000210',
  'a0000000-0000-4000-8000-000000000310',
  'c0000000-0000-4000-8000-000000000310',
  'replacement-value',
  1,
  'Parkhurst home — replacement value 2029',
  'Uses the recorded building sum insured.',
  '{"currentValue":4200000,"inflationRate":5,"years":3}'::jsonb,
  '{"futureCost":4862025,"increase":662025}'::jsonb,
  '{"source":"actual_policy"}'::jsonb,
  '{"currentValue":"item.asset_value"}'::jsonb,
  'snapshot',
  'saved',
  false
),
(
  'ca1c0000-0000-4000-8000-000000000003',
  'a0000000-0000-4000-8000-000000000001',
  'sample',
  'a0000000-0000-4000-8000-000000000210',
  'a0000000-0000-4000-8000-000000000310',
  'c0000000-0000-4000-8000-000000000310',
  'premium-savings',
  1,
  'Illustrative premium comparison',
  'User-entered alternative premium. Not a quotation.',
  '{"currentPremium":1890,"alternativePremium":1650,"months":12}'::jsonb,
  '{"monthlySaving":240,"annualSaving":2880,"savingPercentage":12.7,"fiveYearSaving":14400}'::jsonb,
  '{"alternativePremium":"user_assumption"}'::jsonb,
  '{"currentPremium":"policy.monthly_premium"}'::jsonb,
  'snapshot',
  'saved',
  false
)
on conflict (id) do nothing;

insert into public.calculation_links (calculation_id, tenant_id, data_category, entity_type, entity_id, relationship_type, field_mappings)
values
  ('ca1c0000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'sample', 'insured_item', 'a0000000-0000-4000-8000-000000000321', 'subject', '{"premium":"policy.monthly_premium"}'::jsonb),
  ('ca1c0000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'sample', 'insured_item', 'a0000000-0000-4000-8000-000000000322', 'subject', '{"currentValue":"item.asset_value"}'::jsonb)
on conflict (calculation_id, entity_type, entity_id) do nothing;

insert into public.calculation_versions (calculation_id, tenant_id, data_category, version_no, inputs, outputs, assumptions)
select id, tenant_id, data_category, 1, inputs, outputs, assumptions
  from public.user_calculations
 where id in (
   'ca1c0000-0000-4000-8000-000000000001',
   'ca1c0000-0000-4000-8000-000000000002',
   'ca1c0000-0000-4000-8000-000000000003'
 )
on conflict (calculation_id, version_no) do nothing;

insert into public.calculation_shares (calculation_id, tenant_id, data_category, shared_by, permission, status)
select 'ca1c0000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'sample', 'a0000000-0000-4000-8000-000000000210', 'view', 'active'
 where not exists (
   select 1 from public.calculation_shares
    where calculation_id = 'ca1c0000-0000-4000-8000-000000000001' and status = 'active'
 );

commit;
