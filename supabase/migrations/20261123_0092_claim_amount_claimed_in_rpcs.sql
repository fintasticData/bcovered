-- Expose amount_claimed (and settlement rollups on list) for claim PDF / CSV export.
-- Applied live via MCP as claim_amount_claimed_in_rpcs + pc_list_claims_amount_claimed.

create or replace function public.pc_claim_detail(p_claim_id uuid, p_category text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare cat text := coalesce(p_category, app.active_category());
declare c claims%rowtype;
declare paid numeric;
declare recoveries numeric;
declare as_of_excess numeric;
declare sched_from timestamptz;
declare sched_to timestamptz;
declare jobs jsonb := '[]'::jsonb;
begin
  perform app.pc_require_staff();
  select * into c from claims where id = p_claim_id and data_category = cat and tenant_id = app.tenant_id();
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if app.book_restricted() and not app.can_see_person(c.person_id) then raise exception 'forbidden' using errcode = '42501'; end if;

  select coalesce(sum(case when txn_type = 'payment' and status = 'confirmed' then amount
                           when txn_type = 'reversal' and status = 'confirmed' then -amount else 0 end), 0),
         coalesce(sum(case when txn_type = 'recovery' and status = 'confirmed' then amount else 0 end), 0)
    into paid, recoveries
  from claim_transactions where claim_id = c.id and data_category = cat;

  if c.policy_version_id is not null then
    select (terms->>'excess')::numeric, effective_at, superseded_at
      into as_of_excess, sched_from, sched_to
    from policy_versions where id = c.policy_version_id;
  end if;

  select coalesce((
    select jsonb_agg(app.service_job_json(j.id, 'broker') order by j.created_at)
    from service_jobs j
    where j.claim_id = c.id and j.data_category = cat and j.tenant_id = c.tenant_id
  ), '[]'::jsonb) into jobs;

  return jsonb_build_object(
    'id', c.id, 'reference', c.reference, 'client_number', (select client_number from persons where id = c.person_id),
    'customer_name', app.pc_person_name(c.person_id), 'person_id', c.person_id,
    'incident_type', c.incident_type, 'incident_at', c.incident_at, 'incident_time_unknown', c.incident_time_unknown,
    'description', c.description, 'status', c.status,
    'owner_name', (select full_name from sales_team_members where id = c.owner_member_id),
    'next_action', c.next_action, 'due_at', c.due_at, 'version_review_needed', c.version_review_needed,
    'version_review_reason', c.version_review_reason, 'policy_id', c.policy_id, 'policy_version_id', c.policy_version_id,
    'as_of_excess', as_of_excess,
    'schedule_effective_at', sched_from,
    'schedule_superseded_at', sched_to,
    'insurer_name', (select i.name from policies pol join insurers i on i.id = pol.provider_id where pol.id = c.policy_id),
    'insurer_reference', c.insurer_reference, 'submitted_at', c.submitted_at,
    'decision', c.decision, 'decision_source', c.decision_source, 'settlement_amount', c.settlement_amount,
    'amount_claimed', c.amount_claimed,
    'approved_settlement', coalesce(c.settlement_amount, 0),
    'confirmed_payments', paid,
    'outstanding', greatest(coalesce(c.settlement_amount, 0) - paid, 0),
    'recoveries', recoveries,
    'quotes_unlocked', app.claim_allows_service_quotes(c),
    'suggested_trade_codes', to_jsonb(app.claim_suggested_trade_codes(c.incident_type)),
    'service_jobs', jobs,
    'affected_items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'display_label', a.display_label, 'item_type', a.item_type, 'status', 'covered',
        'details', a.snapshot, 'section_code', a.section_code, 'policy_version_id', a.policy_version_id
      ))
      from claim_affected_items a where a.claim_id = c.id
    ), '[]'::jsonb),
    'settlement_transactions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'txn_type', t.txn_type, 'payee', t.payee, 'amount', t.amount,
        'status', t.status, 'txn_date', t.txn_date, 'reference', t.reference
      ) order by t.txn_date, t.created_at)
      from claim_transactions t where t.claim_id = c.id
    ), '[]'::jsonb),
    'evidence', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id,
        'label', e.label,
        'status', e.status,
        'media_asset_id', e.media_asset_id,
        'attachments', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', att.id,
            'media_asset_id', m.id,
            'file_name', m.file_name,
            'kind', m.kind,
            'bucket', m.bucket,
            'mime_type', m.mime_type,
            'storage_path', m.storage_path,
            'public_url', m.public_url,
            'url', coalesce(m.public_url, m.storage_path),
            'created_at', att.created_at
          ) order by att.created_at)
          from claim_evidence_attachments att
          join media_assets m on m.id = att.media_asset_id
          where att.requirement_id = e.id
        ), '[]'::jsonb)
      ) order by e.created_at)
      from claim_evidence_requirements e where e.claim_id = c.id
    ), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'event_type', e.event_type, 'from_status', e.from_status, 'to_status', e.to_status,
        'note', e.note, 'created_at', e.created_at, 'visibility', e.visibility
      ) order by e.created_at)
      from claim_events e where e.claim_id = c.id
    ), '[]'::jsonb)
  );
end
$$;

create or replace function public.pc_list_claims(
  p_category text default null,
  p_query text default null,
  p_filter text default null,
  p_person_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare cat text := coalesce(p_category, app.active_category());
begin
  perform app.pc_require_staff();
  return jsonb_build_object('rows', coalesce((
    select jsonb_agg(row_to_json(x)::jsonb)
    from (
      select c.id, c.reference, p.client_number, app.pc_person_name(p.id) as customer_name, p.id as person_id,
             c.incident_type, c.incident_at, c.created_at, c.intake_source, c.broker_acknowledged_at,
             (select string_agg(a.display_label, ', ') from claim_affected_items a where a.claim_id = c.id) as affected_summary,
             i.name as insurer_name, c.insurer_reference, c.status, m.full_name as owner_name,
             c.next_action, c.due_at, c.version_review_needed,
             c.amount_claimed,
             c.settlement_amount as approved_settlement,
             (select coalesce(sum(case when t.txn_type = 'payment' and t.status = 'confirmed' then t.amount
                                      when t.txn_type = 'reversal' and t.status = 'confirmed' then -t.amount else 0 end), 0)
                from claim_transactions t where t.claim_id = c.id and t.data_category = cat) as confirmed_payments
      from claims c
      join persons p on p.id = c.person_id
      left join policies pol on pol.id = c.policy_id
      left join insurers i on i.id = pol.provider_id
      left join sales_team_members m on m.id = c.owner_member_id
      where c.tenant_id = app.tenant_id() and c.data_category = cat
        and (p_person_id is null or c.person_id = p_person_id)
        and (not app.book_restricted() or app.can_see_person(c.person_id))
        and (p_query is null or p_query = '' or p.client_number ilike '%'||p_query||'%'
             or app.pc_person_name(p.id) ilike '%'||p_query||'%' or c.reference ilike '%'||p_query||'%')
        and (
          p_filter is null or p_filter = ''
          or (p_filter = 'new' and (
            c.status = 'reported'
            or (c.intake_source = 'customer' and c.broker_acknowledged_at is null)
          ))
          or (p_filter = 'missing_evidence' and c.status = 'awaiting_evidence')
          or (p_filter = 'awaiting_insurer' and c.status in ('submitted_to_insurer','awaiting_insurer_update','under_assessment'))
          or (p_filter = 'overdue' and c.due_at is not null and c.due_at < now() and c.status not in ('closed','decision_received'))
          or (p_filter = 'version_review' and c.version_review_needed)
        )
      order by c.updated_at desc
    ) x
  ), '[]'::jsonb));
end;
$$;

grant execute on function public.pc_claim_detail(uuid, text) to authenticated;
grant execute on function public.pc_list_claims(text, text, text, uuid) to authenticated;

notify pgrst, 'reload schema';
