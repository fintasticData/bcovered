-- P1-1: confirm cancellation → policies.status = cancelled + supersede version

create or replace function public.pc_confirm_cancellation(
  p_request_id uuid,
  p_effective_at timestamptz default null,
  p_confirmation_source text default 'insurer',
  p_idempotency_key text default null,
  p_category text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cat text := coalesce(nullif(p_category, ''), nullif(app.active_category(), 'denied'), 'sample');
  req policy_service_requests%rowtype;
  pol policies%rowtype;
  ver policy_versions%rowtype;
  eff timestamptz;
  src text;
begin
  perform app.pc_require_staff();

  select * into req
    from policy_service_requests
   where id = p_request_id
     and tenant_id = app.tenant_id()
     and data_category = cat;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if req.request_type <> 'cancellation' then raise exception 'not_a_cancellation'; end if;
  if app.book_restricted() and not app.can_see_person(req.person_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_idempotency_key is not null and trim(p_idempotency_key) <> '' then
    if exists (
      select 1 from policy_service_request_events
       where request_id = req.id
         and idempotency_key = trim(p_idempotency_key)
         and event_type = 'confirmed'
    ) then
      return jsonb_build_object(
        'outcome', 'saved',
        'policy_id', req.policy_id,
        'request_id', req.id,
        'summary', 'Cancellation already confirmed',
        'replayed', true
      );
    end if;
  end if;

  if req.status = 'confirmed' then
    select * into pol from policies where id = req.policy_id;
    return jsonb_build_object(
      'outcome', 'saved',
      'policy_id', req.policy_id,
      'request_id', req.id,
      'status', pol.status,
      'summary', 'Cancellation already confirmed',
      'replayed', true
    );
  end if;

  if req.status in ('withdrawn', 'declined', 'cancelled') then
    raise exception 'cancellation_closed' using errcode = '22023';
  end if;

  select * into pol
    from policies
   where id = req.policy_id
     and tenant_id = app.tenant_id()
     and data_category = cat;
  if not found then raise exception 'policy_not_found' using errcode = 'P0002'; end if;

  eff := coalesce(p_effective_at, req.requested_effective_at, now());
  src := coalesce(nullif(trim(p_confirmation_source), ''), 'insurer');

  select * into ver
    from policy_versions
   where policy_id = pol.id and data_category = cat and superseded_at is null
   order by version_no desc
   limit 1;
  if ver.id is not null then
    update policy_versions set superseded_at = eff where id = ver.id;
  end if;

  update policies
     set status = 'cancelled',
         renewal_date = null,
         updated_at = now()
   where id = pol.id;

  update policy_service_requests
     set status = 'confirmed',
         confirmed_effective_at = eff,
         confirmation_source = src,
         next_action = null,
         updated_at = now()
   where id = req.id;

  insert into policy_service_request_events (
    tenant_id, data_category, request_id, event_type, from_status, to_status,
    actor_user_id, note, idempotency_key, payload
  ) values (
    app.tenant_id(), cat, req.id, 'confirmed', req.status, 'confirmed',
    auth.uid(),
    'Cancellation confirmed from ' || src,
    nullif(trim(coalesce(p_idempotency_key, '')), ''),
    jsonb_build_object(
      'policy_id', pol.id,
      'effective_at', eff,
      'confirmation_source', src,
      'prior_version_id', ver.id
    )
  );

  return jsonb_build_object(
    'outcome', 'saved',
    'policy_id', pol.id,
    'request_id', req.id,
    'status', 'cancelled',
    'effective_at', eff,
    'summary', format('Policy %s cancelled effective %s', pol.policy_number, eff::date)
  );
end $$;

revoke all on function public.pc_confirm_cancellation(uuid, timestamptz, text, text, text) from public, anon;
grant execute on function public.pc_confirm_cancellation(uuid, timestamptz, text, text, text) to authenticated;
