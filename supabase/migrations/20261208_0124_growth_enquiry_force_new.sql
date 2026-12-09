-- Growth public enquiries always create a prospect (force_new).

create or replace function public.growth_submit_enquiry(
  p_first_names text,
  p_surname text,
  p_phone text,
  p_email text,
  p_interest text,
  p_message text,
  p_consent boolean,
  p_client_key text,
  p_category text default 'sample',
  p_growth_source text default 'growth_landing',
  p_page_path text default null,
  p_tool_slug text default null,
  p_microsite_slug text default null,
  p_campaign text default null,
  p_keyword text default null,
  p_utm jsonb default '{}'::jsonb,
  p_referral_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  m sales_team_members;
  org organisations;
  r jsonb;
  cat text := coalesce(nullif(trim(p_category), ''), 'sample');
  src text := coalesce(nullif(trim(p_growth_source), ''), 'growth_landing');
  v_code text;
  eid uuid;
begin
  if cat not in ('sample', 'live') then
    raise exception using message = 'validation', detail = 'Unknown category.';
  end if;
  if src not in ('growth_microsite', 'growth_landing', 'growth_tool') then
    raise exception using message = 'validation', detail = 'Unknown growth source.';
  end if;

  perform app.check_public_enquiry(p_first_names, p_surname, p_phone, p_email, p_consent, p_client_key);

  if coalesce(nullif(trim(p_microsite_slug), ''), '') <> '' then
    select stm.* into m
      from growth_broker_microsites g
      join sales_team_members stm on stm.id = g.broker_member_id
     where g.slug = lower(trim(p_microsite_slug))
       and g.data_category = cat
       and g.status = 'published'
     limit 1;
  end if;

  if m.id is null and coalesce(nullif(trim(p_referral_code), ''), '') <> '' then
    select * into m from sales_team_members
     where referral_code = upper(trim(p_referral_code))
       and coalesce(status, 'active') <> 'suspended'
     limit 1;
  end if;

  if m.id is null then
    select * into m from sales_team_members
     where referral_code = 'NALEDI-MZRL'
       and coalesce(status, 'active') <> 'suspended'
     limit 1;
  end if;

  if m.id is null then
    raise exception using message = 'validation',
      detail = 'No broker is available for this Growth enquiry.';
  end if;

  select * into org from organisations where id = m.tenant_id;
  if cat = 'live' and coalesce(org.lifecycle_status, '') <> 'active' then
    raise exception using message = 'validation',
      detail = format('%s is not accepting live Growth enquiries yet.', coalesce(org.trading_name, org.name));
  end if;

  v_code := coalesce(nullif(trim(p_referral_code), ''), m.referral_code);

  r := app.create_enquiry(
    m.tenant_id,
    cat,
    src,
    v_code,
    m.id,
    m.id,
    p_first_names,
    p_surname,
    p_phone,
    p_email,
    coalesce(nullif(trim(p_interest), ''), 'Growth enquiry'),
    p_message,
    now(),
    null,
    true,
    false,
    true,
    null,
    'growth:' || p_client_key
  );

  eid := nullif(r ->> 'enquiry_id', '')::uuid;
  if eid is not null then
    update sales_enquiries set
      growth_source = src,
      growth_campaign = nullif(trim(coalesce(p_campaign, '')), ''),
      growth_keyword = nullif(trim(coalesce(p_keyword, '')), ''),
      growth_tool_slug = nullif(trim(coalesce(p_tool_slug, '')), ''),
      growth_page_path = nullif(trim(coalesce(p_page_path, '')), ''),
      utm = coalesce(p_utm, '{}'::jsonb),
      attribution = jsonb_build_object(
        'channel', 'growth_radar',
        'source', src,
        'page_path', nullif(trim(coalesce(p_page_path, '')), ''),
        'tool_slug', nullif(trim(coalesce(p_tool_slug, '')), ''),
        'microsite_slug', nullif(trim(coalesce(p_microsite_slug, '')), ''),
        'campaign', nullif(trim(coalesce(p_campaign, '')), ''),
        'keyword', nullif(trim(coalesce(p_keyword, '')), ''),
        'broker_member_id', m.id,
        'captured_at', now()
      )
    where id = eid;
  end if;

  return jsonb_build_object(
    'ok', true,
    'reference', r ->> 'reference',
    'enquiry_id', r ->> 'enquiry_id',
    'referrer_name', split_part(m.full_name, ' ', 1),
    'brokerage', coalesce(org.trading_name, org.name),
    'category', cat,
    'growth_source', src,
    'person_id', r ->> 'person_id',
    'customer_id', r ->> 'customer_id',
    'assigned_member_id', m.id,
    'open_path', case
      when r ->> 'person_id' is not null then '/broker/customers/people/' || (r ->> 'person_id')
      else '/broker/leads?view=inbound'
    end
  );
end $$;
