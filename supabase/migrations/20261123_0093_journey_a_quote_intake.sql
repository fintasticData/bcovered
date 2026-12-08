-- P0 Journey A: quote intake on workboard + claim RPC + comparison persistence columns

alter table public.customer_quote_requests
  add column if not exists comparison_json jsonb,
  add column if not exists comparison_source text,
  add column if not exists comparison_at timestamptz;

-- ------------------------------------------------------------------ broker_claim_quote_request
create or replace function public.broker_claim_quote_request(
  p_request_id uuid,
  p_category text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cat text := coalesce(nullif(p_category, ''), nullif(app.active_category(), 'denied'), 'sample');
  q customer_quote_requests%rowtype;
begin
  perform app.pc_require_staff();
  select * into q from customer_quote_requests
   where id = p_request_id and tenant_id = app.tenant_id() and data_category = cat;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if app.book_restricted() and not app.can_see_person(q.person_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if q.status = 'with_broker' then
    return jsonb_build_object(
      'outcome', 'saved', 'request_id', q.id, 'reference', q.reference,
      'status', q.status, 'summary', 'Already with broker', 'replayed', true
    );
  end if;
  if q.status not in ('submitted', 'offers_ready') then
    raise exception 'invalid_status: cannot claim quote request in status %', q.status;
  end if;
  update customer_quote_requests
     set status = 'with_broker', updated_at = now()
   where id = q.id;
  return jsonb_build_object(
    'outcome', 'saved', 'request_id', q.id, 'reference', q.reference,
    'status', 'with_broker', 'summary', 'Quote request claimed'
  );
end $$;

revoke all on function public.broker_claim_quote_request(uuid, text) from public, anon;
grant execute on function public.broker_claim_quote_request(uuid, text) to authenticated;

-- ------------------------------------------------------------------ broker_save_quote_comparison
create or replace function public.broker_save_quote_comparison(
  p_request_id uuid,
  p_comparison jsonb,
  p_source text default 'sample_fixed',
  p_category text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cat text := coalesce(nullif(p_category, ''), nullif(app.active_category(), 'denied'), 'sample');
  q customer_quote_requests%rowtype;
  src text := coalesce(nullif(trim(p_source), ''), 'sample_fixed');
begin
  perform app.pc_require_staff();
  select * into q from customer_quote_requests
   where id = p_request_id and tenant_id = app.tenant_id() and data_category = cat;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if app.book_restricted() and not app.can_see_person(q.person_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_comparison is null or jsonb_typeof(p_comparison) <> 'object' then
    raise exception 'comparison_json is required';
  end if;
  update customer_quote_requests
     set comparison_json = p_comparison,
         comparison_source = src,
         comparison_at = now(),
         status = case when status in ('accepted', 'withdrawn', 'replaced') then status else 'offers_ready' end,
         updated_at = now()
   where id = q.id
   returning * into q;
  return jsonb_build_object(
    'outcome', 'saved',
    'request_id', q.id,
    'reference', q.reference,
    'status', q.status,
    'comparison_source', q.comparison_source,
    'summary', 'Comparison saved'
  );
end $$;

revoke all on function public.broker_save_quote_comparison(uuid, jsonb, text, text) from public, anon;
grant execute on function public.broker_save_quote_comparison(uuid, jsonb, text, text) to authenticated;

-- ------------------------------------------------------------------ broker_workboard_list (+ quote_request)
create or replace function public.broker_workboard_list(
  p_scope text default 'mine',
  p_category text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cat text := coalesce(nullif(p_category, ''), nullif(app.active_category(), 'denied'), 'sample');
  tid uuid := app.tenant_id();
  my_member uuid;
  scope text := coalesce(nullif(p_scope, ''), 'mine');
  rows jsonb := '[]'::jsonb;
begin
  perform app.pc_require_staff();
  select id into my_member from sales_team_members where user_id = auth.uid() and tenant_id = tid limit 1;

  select coalesce(jsonb_agg(jsonb_build_object(
    'source', 'claim',
    'id', c.id,
    'reference', c.reference,
    'title', coalesce(c.incident_type, 'Claim'),
    'customer_label', app.pc_person_name(c.person_id),
    'customer_category', case when exists (
      select 1 from customer_persons cp
      join business_profiles bp on bp.customer_id = cp.customer_id
       where cp.person_id = c.person_id
    ) then 'business' else 'individual' end,
    'status', c.status,
    'owner_member_id', c.owner_member_id,
    'owner_label', (select full_name from sales_team_members where id = c.owner_member_id),
    'due_at', c.due_at,
    'amount', c.settlement_amount,
    'person_id', c.person_id,
    'claim_id', c.id,
    'booking_confirmed_at', c.booking_confirmed_at,
    'booking_slot_label', c.booking_slot_label,
    'next_action', c.next_action,
    'created_at', c.created_at
  ) order by c.updated_at desc), '[]'::jsonb)
  into rows
  from claims c
  where c.tenant_id = tid and c.data_category = cat
    and c.status not in ('closed', 'withdrawn', 'declined')
    and (
      scope = 'team'
      or c.owner_member_id is null
      or c.owner_member_id = my_member
      or not app.book_restricted()
    );

  rows := rows || coalesce((
    select jsonb_agg(jsonb_build_object(
      'source', 'lead',
      'id', l.id,
      'reference', coalesce(l.source, l.id::text),
      'title', coalesce(l.product_category, l.line, 'Lead'),
      'customer_label', coalesce(
        (select cu.full_name from customers cu where cu.id = l.customer_id),
        'Prospect'
      ),
      'customer_category', 'business',
      'status', l.status,
      'owner_member_id', null,
      'owner_label', null,
      'due_at', l.next_action_due_at,
      'amount', null,
      'lead_id', l.id,
      'customer_id', l.customer_id,
      'next_action', l.next_action,
      'created_at', l.created_at
    ) order by l.updated_at desc)
    from leads l
    where l.tenant_id = tid and l.data_category = cat
      and l.status not in ('closed', 'live', 'accepted')
      and (scope = 'team' or not app.book_restricted())
  ), '[]'::jsonb);

  rows := rows || coalesce((
    select jsonb_agg(jsonb_build_object(
      'source', 'provider_request',
      'id', j.id,
      'reference', j.id::text,
      'title', coalesce(j.work_description, j.next_action, 'Provider request'),
      'customer_label', coalesce(app.pc_person_name(j.person_id), 'Customer'),
      'customer_category', 'individual',
      'status', j.status,
      'owner_member_id', null,
      'owner_label', null,
      'due_at', j.appointment_at,
      'amount', j.agreed_amount_zar,
      'service_job_id', j.id,
      'claim_id', j.claim_id,
      'person_id', j.person_id,
      'next_action', j.next_action,
      'created_at', j.created_at
    ) order by j.updated_at desc)
    from service_jobs j
    where j.tenant_id = tid and j.data_category = cat
      and j.status not in ('completed', 'cancelled', 'closed')
      and (scope = 'team' or not app.book_restricted() or app.can_see_person(j.person_id))
  ), '[]'::jsonb);

  rows := rows || coalesce((
    select jsonb_agg(jsonb_build_object(
      'source', 'commission_exception',
      'id', sl.id,
      'reference', coalesce(sl.source_ref, sl.id::text),
      'title', 'Commission difference',
      'customer_label', coalesce(
        (select app.pc_person_name(e.person_id) from commission_earnings e where e.id = sl.earning_id),
        'Client'
      ),
      'customer_category', 'business',
      'status', sl.match_status,
      'owner_member_id', null,
      'owner_label', null,
      'due_at', null,
      'amount', coalesce(sl.variance, sl.expected_amount - sl.reported_amount),
      'commission_txn_id', sl.id,
      'policy_id', sl.policy_id,
      'expected', sl.expected_amount,
      'received', sl.reported_amount,
      'created_at', sl.created_at
    ) order by sl.created_at desc)
    from commission_statement_lines sl
    where sl.tenant_id = tid and sl.data_category = cat
      and sl.match_status in ('unmatched', 'exception')
  ), '[]'::jsonb);

  -- Customer quote requests (Journey A intake)
  rows := rows || coalesce((
    select jsonb_agg(jsonb_build_object(
      'source', 'quote_request',
      'id', q.id,
      'reference', q.reference,
      'title', coalesce(nullif(trim(q.cover_requested), ''), 'Quote request'),
      'customer_label', coalesce(app.pc_person_name(q.person_id), 'Customer'),
      'customer_category', case when exists (
        select 1 from customer_persons cp
        join business_profiles bp on bp.customer_id = cp.customer_id
         where cp.person_id = q.person_id
      ) then 'business' else 'individual' end,
      'status', q.status,
      'owner_member_id', null,
      'owner_label', null,
      'due_at', null,
      'amount', null,
      'person_id', q.person_id,
      'quote_request_id', q.id,
      'item_ids', to_jsonb(q.item_ids),
      'next_action', case
        when q.status = 'submitted' then 'Start quote'
        when q.status = 'offers_ready' then 'Present offers'
        else 'Review request'
      end,
      'created_at', q.created_at
    ) order by q.created_at desc)
    from customer_quote_requests q
    where q.tenant_id = tid and q.data_category = cat
      and q.status in ('submitted', 'with_broker', 'offers_ready')
      and (scope = 'team' or not app.book_restricted() or app.can_see_person(q.person_id))
  ), '[]'::jsonb);

  return jsonb_build_object('rows', coalesce(rows, '[]'::jsonb), 'scope', scope, 'member_id', my_member);
end $$;

revoke all on function public.broker_workboard_list(text, text) from public, anon;
grant execute on function public.broker_workboard_list(text, text) to authenticated;
