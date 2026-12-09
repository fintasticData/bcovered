-- Growth enquiry attribution + growth_submit_enquiry RPC.

begin;

alter table public.sales_enquiries
  add column if not exists growth_source text,
  add column if not exists growth_campaign text,
  add column if not exists growth_keyword text,
  add column if not exists growth_tool_slug text,
  add column if not exists growth_page_path text,
  add column if not exists utm jsonb not null default '{}'::jsonb,
  add column if not exists attribution jsonb not null default '{}'::jsonb;

create index if not exists sales_enquiries_growth_source_idx
  on public.sales_enquiries (tenant_id, data_category, growth_source)
  where growth_source is not null;

create index if not exists sales_enquiries_growth_page_idx
  on public.sales_enquiries (tenant_id, data_category, growth_page_path)
  where growth_page_path is not null;

alter table public.sales_enquiries drop constraint if exists sales_enquiries_source_check;
alter table public.sales_enquiries
  add constraint sales_enquiries_source_check
  check (source = any (array[
    'referral_link'::text,
    'referral_code'::text,
    'phone'::text,
    'copilot'::text,
    'manual'::text,
    'website'::text,
    'growth_microsite'::text,
    'growth_landing'::text,
    'growth_tool'::text
  ]));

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

  -- Resolve broker: microsite slug → member; else referral code; else Naledi default.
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

  -- force_new=true so public Growth forms always create a Customer Area prospect (no silent possible_match hold).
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
      else '/broker/leads'
    end
  );
end $$;

revoke all on function public.growth_submit_enquiry(
  text, text, text, text, text, text, boolean, text, text, text, text, text, text, text, text, jsonb, text
) from public;
grant execute on function public.growth_submit_enquiry(
  text, text, text, text, text, text, boolean, text, text, text, text, text, text, text, text, jsonb, text
) to anon, authenticated;

-- Staff list of inbound Growth enquiries
create or replace function public.growth_list_inbound_enquiries(
  p_category text default 'sample',
  p_limit int default 50
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare tid uuid;
begin
  tid := (select app.tenant_id());
  if tid is null or not (select app.is_staff()) then
    raise exception using message = 'forbidden', detail = 'Staff only.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', e.id,
      'reference', e.reference,
      'first_names', e.first_names,
      'surname', e.surname,
      'phone', e.phone,
      'email', e.email,
      'interest', e.interest,
      'source', e.source,
      'growth_source', e.growth_source,
      'growth_page_path', e.growth_page_path,
      'growth_tool_slug', e.growth_tool_slug,
      'growth_campaign', e.growth_campaign,
      'growth_keyword', e.growth_keyword,
      'utm', e.utm,
      'attribution', e.attribution,
      'person_id', e.person_id,
      'customer_id', e.customer_id,
      'assigned_member_id', e.assigned_member_id,
      'created_at', e.created_at,
      'open_path', case when e.person_id is not null
        then '/broker/customers/people/' || e.person_id
        else '/broker/customers'
      end
    ) order by e.created_at desc)
    from (
      select * from sales_enquiries
      where tenant_id = tid
        and data_category = coalesce(nullif(trim(p_category), ''), 'sample')
        and source in ('growth_microsite', 'growth_landing', 'growth_tool')
      order by created_at desc
      limit greatest(1, least(coalesce(p_limit, 50), 200))
    ) e
  ), '[]'::jsonb);
end $$;

revoke all on function public.growth_list_inbound_enquiries(text, int) from public;
grant execute on function public.growth_list_inbound_enquiries(text, int) to authenticated;

commit;
