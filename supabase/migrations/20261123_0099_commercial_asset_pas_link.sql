-- Phase 3: link commercial_assets to Stack A insured_items / policies (no parallel PAS tables)

alter table public.commercial_assets
  add column if not exists insured_item_id uuid references public.insured_items(id),
  add column if not exists policy_id uuid references public.policies(id);

create index if not exists commercial_assets_insured_item_idx
  on public.commercial_assets (tenant_id, insured_item_id)
  where insured_item_id is not null;

create index if not exists commercial_assets_policy_idx
  on public.commercial_assets (tenant_id, policy_id)
  where policy_id is not null;

-- Map commercial asset_class → PAS insured_items.item_type
create or replace function app.commercial_asset_item_type(p_class text)
returns text
language sql immutable as $$
  select case lower(coalesce(p_class, ''))
    when 'buildings' then 'building'
    when 'building' then 'building'
    when 'vehicle' then 'vehicle'
    when 'vehicles' then 'vehicle'
    when 'fleet' then 'vehicle'
    when 'motorbike' then 'vehicle'
    else 'contents'
  end;
$$;

create or replace function public.commercial_link_asset(
  p_asset_id uuid,
  p_insured_item_id uuid default null,
  p_policy_id uuid default null,
  p_category text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cat text := coalesce(nullif(p_category, ''), nullif(app.active_category(), 'denied'), 'sample');
  asset commercial_assets%rowtype;
  bp business_profiles%rowtype;
  item insured_items%rowtype;
  pol policies%rowtype;
begin
  perform app.pc_require_staff();

  select * into asset from commercial_assets where id = p_asset_id and tenant_id = app.tenant_id();
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;

  select * into bp from business_profiles where id = asset.business_profile_id and tenant_id = app.tenant_id();
  if not found then raise exception 'business_profile_not_found' using errcode = 'P0002'; end if;

  if p_insured_item_id is not null then
    select * into item from insured_items
     where id = p_insured_item_id and tenant_id = app.tenant_id() and data_category = cat;
    if not found then raise exception 'insured_item_not_found' using errcode = 'P0002'; end if;
  end if;

  if p_policy_id is not null then
    select * into pol from policies
     where id = p_policy_id and tenant_id = app.tenant_id() and data_category = cat;
    if not found then raise exception 'policy_not_found' using errcode = 'P0002'; end if;
  end if;

  update commercial_assets
     set insured_item_id = coalesce(p_insured_item_id, insured_item_id),
         policy_id = coalesce(p_policy_id, policy_id),
         updated_at = now()
   where id = asset.id
  returning * into asset;

  return jsonb_build_object(
    'outcome', 'saved',
    'asset_id', asset.id,
    'insured_item_id', asset.insured_item_id,
    'policy_id', asset.policy_id,
    'summary', 'Commercial asset linked to PAS cover'
  );
end $$;

revoke all on function public.commercial_link_asset(uuid, uuid, uuid, text) from public, anon;
grant execute on function public.commercial_link_asset(uuid, uuid, uuid, text) to authenticated;

create or replace function public.commercial_promote_asset_cover(
  p_asset_id uuid,
  p_policy_number text,
  p_confirmed_effective_at timestamptz,
  p_confirmation_source text default 'broker',
  p_premium_amount numeric default null,
  p_premium_frequency text default 'monthly',
  p_insurer_name text default null,
  p_cover_type text default 'commercial_package',
  p_idempotency_key text default null,
  p_category text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cat text := coalesce(nullif(p_category, ''), nullif(app.active_category(), 'denied'), 'sample');
  asset commercial_assets%rowtype;
  bp business_profiles%rowtype;
  person uuid;
  item_id uuid;
  item_type text;
  filed jsonb;
  pol_id uuid;
  key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
begin
  perform app.pc_require_staff();

  select * into asset from commercial_assets where id = p_asset_id and tenant_id = app.tenant_id();
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;

  select * into bp from business_profiles where id = asset.business_profile_id and tenant_id = app.tenant_id();
  if not found then raise exception 'business_profile_not_found' using errcode = 'P0002'; end if;

  -- Already linked + same policy number replay
  if asset.policy_id is not null and asset.insured_item_id is not null and key is not null then
    if exists (
      select 1 from policies p
       where p.id = asset.policy_id and p.data_category = cat
         and (p.reference = 'policy_setup:' || key or p.policy_number = trim(p_policy_number))
    ) then
      return jsonb_build_object(
        'outcome', 'saved',
        'asset_id', asset.id,
        'insured_item_id', asset.insured_item_id,
        'policy_id', asset.policy_id,
        'summary', 'Asset already promoted to PAS cover',
        'replayed', true
      );
    end if;
  end if;

  select cp.person_id into person
    from customer_persons cp
   where cp.customer_id = bp.customer_id
     and cp.tenant_id = app.tenant_id()
     and cp.data_category = cat
   order by cp.is_primary desc nulls last, cp.created_at asc
   limit 1;
  if person is null then
    -- Fall back without category filter (some books omit data_category on bridge)
    select cp.person_id into person
      from customer_persons cp
     where cp.customer_id = bp.customer_id and cp.tenant_id = app.tenant_id()
     order by cp.is_primary desc nulls last, cp.created_at asc
     limit 1;
  end if;
  if person is null then raise exception 'person_bridge_missing'; end if;

  item_type := app.commercial_asset_item_type(asset.asset_class);
  item_id := asset.insured_item_id;

  if item_id is null then
    insert into insured_items (
      tenant_id, data_category, person_id, item_type, status, display_label, details
    ) values (
      app.tenant_id(), cat, person, item_type, 'awaiting_cover',
      coalesce(nullif(trim(asset.description), ''), 'Commercial asset'),
      jsonb_strip_nulls(jsonb_build_object(
        'source', 'commercial_asset',
        'commercial_asset_id', asset.id,
        'asset_class', asset.asset_class,
        'declared_value', asset.declared_value
      ))
    ) returning id into item_id;

    update commercial_assets
       set insured_item_id = item_id, updated_at = now()
     where id = asset.id;
  end if;

  filed := public.pc_file_policy(
    person,
    trim(p_policy_number),
    p_confirmed_effective_at,
    coalesce(nullif(trim(p_confirmation_source), ''), 'broker'),
    null,
    p_insurer_name,
    null,
    'commercial_promote',
    'Promoted from commercial asset ' || asset.id::text,
    null,
    coalesce(nullif(trim(p_cover_type), ''), 'commercial_package'),
    coalesce(p_premium_amount, asset.insured_value, asset.declared_value),
    coalesce(nullif(trim(p_premium_frequency), ''), 'monthly'),
    coalesce(key, 'commercial-promote:' || asset.id::text),
    cat,
    coalesce(nullif(trim(asset.description), ''), 'Commercial asset'),
    item_type,
    null,
    item_id
  );

  if filed ->> 'outcome' <> 'saved' then
    raise exception 'file_failed: %', coalesce(filed ->> 'summary', filed::text);
  end if;

  pol_id := (filed ->> 'policy_id')::uuid;
  item_id := coalesce((filed ->> 'item_id')::uuid, item_id);

  update commercial_assets
     set insured_item_id = item_id,
         policy_id = pol_id,
         updated_at = now()
   where id = asset.id
  returning * into asset;

  return jsonb_build_object(
    'outcome', 'saved',
    'asset_id', asset.id,
    'insured_item_id', asset.insured_item_id,
    'policy_id', asset.policy_id,
    'policy_number', filed ->> 'policy_number',
    'reference', filed ->> 'reference',
    'summary', coalesce(filed ->> 'summary', 'Commercial asset promoted to PAS cover'),
    'replayed', coalesce((filed ->> 'replayed')::boolean, false)
  );
end $$;

revoke all on function public.commercial_promote_asset_cover(uuid, text, timestamptz, text, numeric, text, text, text, text, text) from public, anon;
grant execute on function public.commercial_promote_asset_cover(uuid, text, timestamptz, text, numeric, text, text, text, text, text) to authenticated;

-- Honest cover status from PAS links
create or replace function public.business_page_get(
  p_category text default null,
  p_business_profile_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  ctx record;
  bp business_profiles%rowtype;
  industry_name text;
  broker_name text;
  locations jsonb := '[]'::jsonb;
  assets jsonb := '[]'::jsonb;
  open_requests jsonb := '[]'::jsonb;
  attention jsonb := '[]'::jsonb;
  exposure_count int := 0;
  is_preview boolean := false;
  greeting text;
  trading text;
  cat text := coalesce(nullif(p_category, ''), nullif(app.active_category(), 'denied'), 'sample');
begin
  perform set_config(
    'request.headers',
    jsonb_set(
      coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb),
      '{x-data-category}',
      to_jsonb(cat)
    )::text,
    true
  );

  if p_business_profile_id is not null then
    select * into bp from business_profiles where id = p_business_profile_id;
    if not found then
      raise exception 'not_found' using errcode = 'P0002', message = 'Business profile not found';
    end if;
    is_preview := true;
  else
    select * into ctx from app.customer_page_resolve_person(null);
    select * into bp from business_profiles where customer_id = ctx.customer_id limit 1;
    if not found then
      raise exception 'not_found' using errcode = 'P0002', message = 'No business profile is linked to this customer.';
    end if;
  end if;

  select coalesce(t.name, bp.industry_key) into industry_name
    from industry_risk_templates t
   where t.key = bp.industry_key
   limit 1;
  industry_name := coalesce(industry_name, bp.industry_key);

  select coalesce(u.full_name, null) into broker_name
    from app_users u
   where u.id = bp.assigned_broker_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object('id', bl.id, 'name', bl.name, 'city', bl.city)
      order by bl.name
    ),
    '[]'::jsonb
  )
    into locations
    from business_locations bl
   where bl.business_profile_id = bp.id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', a.id,
        'asset_class', a.asset_class,
        'display_label', a.description,
        'description', a.description,
        'quantity', a.quantity,
        'declared_value', a.declared_value,
        'value_basis', a.value_basis,
        'valuation_date', a.valuation_date,
        'location_id', a.location_id,
        'location_name', (
          select case
            when bl.city is not null then bl.name || ' · ' || bl.city
            else bl.name
          end
          from business_locations bl
          where bl.id = a.location_id
        ),
        'insured_item_id', a.insured_item_id,
        'policy_id', a.policy_id,
        'policy_number', (
          select p.policy_number from policies p where p.id = a.policy_id
        ),
        'cover_status', case
          when a.policy_id is not null
            and exists (select 1 from policies p where p.id = a.policy_id and p.status = 'in_force')
            then 'covered'
          when a.insured_item_id is not null
            and exists (
              select 1 from insured_items i
               where i.id = a.insured_item_id and i.status = 'covered'
            ) then 'covered'
          when a.insured_item_id is not null then 'awaiting_cover'
          when a.declared_value is null then 'not_confirmed'
          when a.value_basis = 'unknown' or a.source = 'declared' then 'review_needed'
          when a.source = 'verified' then 'awaiting_cover'
          else 'not_confirmed'
        end,
        'photo_url', null,
        'source', a.source,
        'purchase_price', a.purchase_price,
        'purchase_date', a.purchase_date,
        'insured_value', a.insured_value,
        'mobility_type', a.mobility_type,
        'usual_base_place_id', a.usual_base_place_id
      )
      order by a.description
    ),
    '[]'::jsonb
  )
    into assets
    from commercial_assets a
   where a.business_profile_id = bp.id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', t.id,
        'title', t.title,
        'detail', t.detail,
        'kind', t.kind,
        'due_date', t.due_date
      )
      order by t.created_at
    ),
    '[]'::jsonb
  )
    into open_requests
    from tasks t
   where t.subject_id = bp.id
     and t.audience = 'customer'
     and t.status = 'open';

  select count(*)::int into exposure_count
    from risk_exposures re
    join business_risk_profiles rp on rp.id = re.risk_profile_id and rp.status = 'current'
   where rp.business_profile_id = bp.id;

  if jsonb_array_length(open_requests) > 0 then
    attention := attention || jsonb_build_array(
      jsonb_build_object(
        'priority', 1,
        'kind', 'open_request',
        'label', open_requests->0->>'title',
        'href', '/my/business?tab=requests',
        'target_id', open_requests->0->>'id'
      )
    );
  end if;

  trading := coalesce(bp.trading_name, bp.registered_name);
  greeting := coalesce(bp.primary_contact->>'name', trading);
  if position(' ' in greeting) > 0 then
    greeting := split_part(greeting, ' ', 1);
  end if;

  return jsonb_build_object(
    'profile_id', bp.id,
    'customer_id', bp.customer_id,
    'is_preview', is_preview,
    'is_sample', bp.is_synthetic,
    'trading_name', trading,
    'registered_name', bp.registered_name,
    'industry_name', industry_name,
    'greeting_name', greeting,
    'review_status', null,
    'assigned_broker', broker_name,
    'brokerage', jsonb_build_object(
      'trading_name', case when is_preview then 'Broker preview' else 'Your brokerage' end,
      'logo_url', null
    ),
    'locations', locations,
    'assets', assets,
    'attention', attention,
    'open_requests', open_requests,
    'open_request_count', coalesce(jsonb_array_length(open_requests), 0),
    'exposure_count', exposure_count
  );
end;
$$;

revoke all on function public.business_page_get(text, uuid) from public, anon;
grant execute on function public.business_page_get(text, uuid) to authenticated;
