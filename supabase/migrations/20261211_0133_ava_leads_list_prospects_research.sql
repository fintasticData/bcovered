-- Return research + address on prospect list so Control Centre can show broker briefs.
create or replace function public.ava_leads_list_prospects(
  p_category text,
  p_strategy_key text default null,
  p_min_score numeric default null,
  p_limit int default 50
) returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  t uuid := public.ava_leads_guard(p_category, false);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id,
      'business_name', p.business_name,
      'email', p.email,
      'phone', p.phone,
      'website', p.website,
      'area', p.area,
      'address', p.address,
      'industry', p.industry,
      'business_function', p.business_function,
      'status', p.status,
      'customer_id', p.customer_id,
      'opportunity_score', p.opportunity_score,
      'profile_completeness', p.profile_completeness,
      'intelligence_stage', p.intelligence_stage,
      'contact_eligible', p.contact_eligible,
      'source_strategy_key', p.source_strategy_key,
      'verification_summary', p.verification_summary,
      'profile', p.profile,
      'research', p.research,
      'created_at', p.created_at,
      'updated_at', p.updated_at,
      'next_review_at', p.next_review_at,
      'open_path', '/broker/lead-intelligence?prospect=' || p.id,
      'lead_open_path', (
        select '/broker/leads/' || l.id
        from public.leads l
        where l.prospect_id = p.id
        order by l.created_at desc
        limit 1
      )
    ) order by p.updated_at desc nulls last, p.opportunity_score desc nulls last)
    from (
      select * from public.lead_prospects
      where tenant_id = t and data_category = p_category
        and (p_strategy_key is null or source_strategy_key = p_strategy_key)
        and (p_min_score is null or coalesce(opportunity_score, 0) >= p_min_score)
      order by updated_at desc nulls last, opportunity_score desc nulls last, created_at desc
      limit greatest(1, least(coalesce(p_limit, 50), 200))
    ) p
  ), '[]'::jsonb);
end;
$$;

grant execute on function public.ava_leads_list_prospects(text, text, numeric, int) to authenticated;
