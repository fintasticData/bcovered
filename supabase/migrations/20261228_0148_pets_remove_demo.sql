-- Removes the B-Covered Pets demonstration data. Pets are now created by signed-in users.

begin;

create or replace function pg_temp.pid(k text) returns uuid language sql immutable as $$ select md5('bcovered-pets-demo:' || k)::uuid $$;

do $$
declare
  pp uuid[]; ii uuid[]; pol uuid[]; cl uuid[]; cr uuid[]; cu uuid[]; pe uuid[]; ins uuid[]; prov uuid[]; tr uuid[];
begin
  select coalesce(array_agg(id), '{}'), coalesce(array_agg(insured_item_id), '{}') into pp, ii
    from public.pets where data_category = 'sample';
  select coalesce(array_agg(id), '{}') into cu from public.customers where source_system = 'pets_demo' and data_category = 'sample';
  select coalesce(array_agg(person_id), '{}') into pe from public.customer_persons where customer_id = any (cu);
  select coalesce(array_agg(id), '{}') into pol from public.policies where cover_type = 'pet' and data_category = 'sample';
  select coalesce(array_agg(id), '{}') into cl from public.claims where policy_id = any (pol);
  select coalesce(array_agg(id), '{}') into cr from public.concierge_requests where insured_item_id = any (ii) or customer_id = any (cu);
  select array_agg(pg_temp.pid('insurer' || g)) into ins from generate_series(1, 5) g;
  select array_agg(pg_temp.pid('prov' || g)) into prov from generate_series(1, 12) g;
  select coalesce(array_agg(id), '{}') into tr from public.service_trade_types where data_category = 'sample' and code like 'pet\_%';

  delete from public.service_job_allocations where job_id in (select id from public.service_jobs where concierge_request_id = any (cr) or trade_type_id = any (tr));
  delete from public.service_jobs where concierge_request_id = any (cr) or trade_type_id = any (tr);
  delete from public.concierge_request_events where request_id = any (cr);
  delete from public.concierge_requests where id = any (cr);
  delete from public.tasks where (subject_table = 'pets' and subject_id = any (pp)) or customer_id = any (cu) or policy_id = any (pol);
  delete from public.client_interactions where (subject_table = 'pets' and subject_id = any (pp)) or customer_id = any (cu) or person_id = any (pe);

  delete from public.claim_transactions where claim_id = any (cl);
  delete from public.claim_events where claim_id = any (cl);
  delete from public.claim_evidence_attachments where claim_id = any (cl);
  delete from public.claim_evidence_requirements where claim_id = any (cl);
  delete from public.claim_affected_items where claim_id = any (cl);
  delete from public.claims where id = any (cl);

  delete from public.customer_quote_requests where comparison_source = 'pets_demo_adapter' or customer_id = any (cu);
  delete from public.quotes where product_category = 'pet' and data_category = 'sample';
  delete from public.leads where product_category = 'pet' and data_category = 'sample';

  delete from public.commission_earnings where scenario_id = 'pets-demo';
  delete from public.commission_scale_versions where scenario_id = 'pets-demo';
  delete from public.commission_scales where scenario_id = 'pets-demo';

  delete from public.policy_premium_rates where policy_id = any (pol);
  delete from public.policy_version_items where policy_version_id in (select id from public.policy_versions where policy_id = any (pol));
  delete from public.policy_versions where policy_id = any (pol);
  delete from public.policy_cover where policy_id = any (pol);
  delete from public.policies where id = any (pol);

  delete from public.customer_documents where pet_id = any (pp);
  delete from public.pets where id = any (pp);
  delete from public.media_assets where owner_table = 'insured_items' and owner_id = any (ii);
  delete from public.insured_items where id = any (ii);

  delete from public.customer_consents where source = 'pets_demo' or customer_id = any (cu);
  delete from public.customer_persons where customer_id = any (cu);
  delete from public.contact_assignment_events where person_id = any (pe);
  delete from public.customers where id = any (cu);
  delete from public.persons where id = any (pe);

  delete from public.service_provider_areas where provider_id = any (prov);
  delete from public.service_provider_trades where provider_id = any (prov) or trade_type_id = any (tr);
  delete from public.service_providers where id = any (prov);
  delete from public.service_trade_types where id = any (tr);

  delete from public.pet_product_rules where data_category = 'sample' and partnership_status = 'demo';
  delete from public.product_versions where source_reference = 'pets-demo';
  delete from public.products where provider_id = any (ins);
  delete from public.insurers where id = any (ins);
end $$;

commit;
