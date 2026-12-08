-- Workboard live wire: claim booking RPC, workboard list, asset attachments, claim detail booking fields.

-- ------------------------------------------------------------------ pc_confirm_claim_booking
create or replace function public.pc_confirm_claim_booking(
  p_claim_id uuid,
  p_slot_label text,
  p_idempotency_key text default null,
  p_category text default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  cat text := coalesce(nullif(p_category, ''), nullif(app.active_category(), 'denied'), 'sample');
  c claims%rowtype;
  cust uuid := app.my_customer_id();
  is_staff boolean := false;
  person uuid;
begin
  begin
    perform app.pc_require_staff();
    is_staff := true;
  exception when others then
    is_staff := false;
  end;

  select * into c from claims where id = p_claim_id and data_category = cat;
  if not found then
    select * into c from claims where id = p_claim_id;
  end if;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;

  if is_staff then
    if c.tenant_id is distinct from app.tenant_id() and app.tenant_id() is not null then
      raise exception 'forbidden' using errcode = '42501';
    end if;
    if app.book_restricted() and not app.can_see_person(c.person_id) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
  else
    if cust is null then raise exception 'forbidden' using errcode = '42501'; end if;
    select cp.person_id into person
      from customer_persons cp
     where cp.customer_id = cust
     order by cp.is_primary desc nulls last
     limit 1;
    if person is null or person is distinct from c.person_id then
      raise exception 'forbidden' using errcode = '42501';
    end if;
  end if;

  if p_idempotency_key is not null and exists (
    select 1 from claim_events
     where claim_id = c.id and idempotency_key = p_idempotency_key and event_type = 'booking_confirmed'
  ) then
    return jsonb_build_object(
      'outcome', 'saved', 'replayed', true,
      'claim_id', c.id,
      'booking_confirmed_at', c.booking_confirmed_at,
      'booking_slot_label', c.booking_slot_label,
      'summary', 'Booking already confirmed'
    );
  end if;

  if c.booking_confirmed_at is not null and c.booking_slot_label = p_slot_label then
    return jsonb_build_object(
      'outcome', 'saved', 'replayed', true,
      'claim_id', c.id,
      'booking_confirmed_at', c.booking_confirmed_at,
      'booking_slot_label', c.booking_slot_label,
      'summary', 'Booking already confirmed'
    );
  end if;

  update claims
     set booking_confirmed_at = now(),
         booking_confirmed_by = auth.uid(),
         booking_slot_label = p_slot_label,
         next_action = coalesce(next_action, 'Repair booking confirmed'),
         updated_at = now()
   where id = c.id
   returning * into c;

  insert into claim_events (
    tenant_id, data_category, claim_id, event_type, from_status, to_status,
    actor_user_id, note, visibility, idempotency_key, payload
  ) values (
    c.tenant_id, c.data_category, c.id, 'booking_confirmed', c.status, c.status,
    auth.uid(),
    'Repair booking confirmed: ' || p_slot_label,
    'shared',
    p_idempotency_key,
    jsonb_build_object(
      'slot_label', p_slot_label,
      'confirmed_at', c.booking_confirmed_at,
      'by_role', case when is_staff then 'broker' else 'customer' end
    )
  );

  return jsonb_build_object(
    'outcome', 'saved',
    'claim_id', c.id,
    'booking_confirmed_at', c.booking_confirmed_at,
    'booking_slot_label', c.booking_slot_label,
    'summary', 'Booking confirmed for ' || p_slot_label
  );
end $$;

revoke all on function public.pc_confirm_claim_booking(uuid, text, text, text) from public, anon;
grant execute on function public.pc_confirm_claim_booking(uuid, text, text, text) to authenticated;

-- ------------------------------------------------------------------ commercial_asset_attachments
create table if not exists public.commercial_asset_attachments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  data_category text not null default 'sample',
  profile_id uuid not null,
  asset_id uuid not null references public.commercial_assets(id) on delete cascade,
  label text not null,
  amount numeric,
  note text,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create index if not exists commercial_asset_attachments_profile_idx
  on public.commercial_asset_attachments (tenant_id, profile_id, asset_id);

alter table public.commercial_asset_attachments enable row level security;

drop policy if exists commercial_asset_attachments_tenant on public.commercial_asset_attachments;
create policy commercial_asset_attachments_tenant on public.commercial_asset_attachments
  for all using (tenant_id = app.tenant_id() or app.tenant_id() is null)
  with check (tenant_id = coalesce(app.tenant_id(), tenant_id));

create or replace function public.commercial_asset_attachment_upsert(
  p_asset_id uuid,
  p_profile_id uuid,
  p_label text,
  p_amount numeric default null,
  p_note text default null,
  p_category text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cat text := coalesce(nullif(p_category, ''), nullif(app.active_category(), 'denied'), 'sample');
  tid uuid := coalesce(app.tenant_id(), (select tenant_id from commercial_assets where id = p_asset_id));
  row_id uuid;
begin
  if tid is null then raise exception 'missing_tenant' using errcode = '42501'; end if;
  insert into commercial_asset_attachments (tenant_id, data_category, profile_id, asset_id, label, amount, note, created_by)
  values (tid, cat, p_profile_id, p_asset_id, p_label, p_amount, p_note, auth.uid())
  returning id into row_id;
  return jsonb_build_object(
    'id', row_id, 'asset_id', p_asset_id, 'profile_id', p_profile_id,
    'label', p_label, 'amount', p_amount, 'created_at', now()
  );
end $$;

create or replace function public.commercial_asset_attachments_list(
  p_profile_id uuid,
  p_asset_id uuid default null,
  p_category text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cat text := coalesce(nullif(p_category, ''), nullif(app.active_category(), 'denied'), 'sample');
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', a.id, 'asset_id', a.asset_id, 'profile_id', a.profile_id,
      'label', a.label, 'amount', a.amount, 'note', a.note, 'created_at', a.created_at
    ) order by a.created_at desc)
    from commercial_asset_attachments a
    where a.profile_id = p_profile_id
      and a.data_category = cat
      and (p_asset_id is null or a.asset_id = p_asset_id)
  ), '[]'::jsonb);
end $$;

revoke all on function public.commercial_asset_attachment_upsert(uuid, uuid, text, numeric, text, text) from public, anon;
revoke all on function public.commercial_asset_attachments_list(uuid, uuid, text) from public, anon;
grant execute on function public.commercial_asset_attachment_upsert(uuid, uuid, text, numeric, text, text) to authenticated;
grant execute on function public.commercial_asset_attachments_list(uuid, uuid, text) to authenticated;

-- ------------------------------------------------------------------ broker_workboard_list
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

  -- Claims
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

  -- Leads (open)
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

  -- Service jobs (provider requests)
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

  -- Commission statement exceptions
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

  return jsonb_build_object('rows', coalesce(rows, '[]'::jsonb), 'scope', scope, 'member_id', my_member);
end $$;

revoke all on function public.broker_workboard_list(text, text) from public, anon;
grant execute on function public.broker_workboard_list(text, text) to authenticated;

-- ------------------------------------------------------------------ assign claim owner (bulk)
create or replace function public.pc_assign_claim_owner(
  p_claim_id uuid,
  p_owner_member_id uuid,
  p_category text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cat text := coalesce(nullif(p_category, ''), nullif(app.active_category(), 'denied'), 'sample');
  c claims%rowtype;
begin
  perform app.pc_require_staff();
  select * into c from claims where id = p_claim_id and data_category = cat and tenant_id = app.tenant_id();
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  update claims set owner_member_id = p_owner_member_id, updated_at = now() where id = c.id;
  return jsonb_build_object('outcome', 'saved', 'claim_id', c.id, 'owner_member_id', p_owner_member_id);
end $$;

revoke all on function public.pc_assign_claim_owner(uuid, uuid, text) from public, anon;
grant execute on function public.pc_assign_claim_owner(uuid, uuid, text) to authenticated;

notify pgrst, 'reload schema';
