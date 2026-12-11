-- Universal Operations: persistent actionable work collections + job link.

begin;

create table if not exists public.work_collections (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  owner_id uuid not null,
  name text not null,
  collection_kind text not null
    check (collection_kind in ('saved','live','generated','imported')),
  entity_type text not null,
  source jsonb not null default '{}'::jsonb,
  filters jsonb not null default '{}'::jsonb,
  record_refs jsonb not null default '[]'::jsonb,
  membership_mode text not null
    check (membership_mode in ('snapshot','live')),
  data_category text not null
    check (data_category in ('sample','live')),
  execution_history jsonb not null default '[]'::jsonb,
  metrics jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists work_collections_tenant_owner_idx
  on public.work_collections (tenant_id, owner_id, updated_at desc);

create index if not exists work_collections_entity_idx
  on public.work_collections (tenant_id, data_category, entity_type);

alter table public.automation_jobs
  add column if not exists collection_id uuid references public.work_collections(id) on delete set null;

create index if not exists automation_jobs_collection_idx
  on public.automation_jobs (collection_id)
  where collection_id is not null;

alter table public.work_collections enable row level security;

drop policy if exists work_collections_tenant on public.work_collections;
create policy work_collections_tenant on public.work_collections
  for all
  using (
    tenant_id in (
      select m.tenant_id from public.organisation_memberships m
      where m.user_id = auth.uid() and m.status = 'active'
    )
  )
  with check (
    tenant_id in (
      select m.tenant_id from public.organisation_memberships m
      where m.user_id = auth.uid() and m.status = 'active'
    )
    and (
      data_category = 'sample'
      or (select app.tenant_operational())
      or (select app.is_platform_staff())
    )
  );

grant select, insert, update, delete on public.work_collections to authenticated;

-- ------------------------------------------------------------------ RPCs
create or replace function public.work_collection_list(
  p_category text default null,
  p_entity_type text default null,
  p_limit int default 50
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  cat text := coalesce(nullif(p_category, ''), app.active_category());
  t uuid := app.tenant_id();
  lim int := least(greatest(coalesce(p_limit, 50), 1), 200);
begin
  if auth.uid() is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return coalesce(
    (
      select jsonb_agg(row_to_json(c)::jsonb order by c.updated_at desc)
      from (
        select id, tenant_id, owner_id, name, collection_kind, entity_type,
               source, filters, record_refs, membership_mode, data_category,
               execution_history, metrics, created_at, updated_at,
               jsonb_array_length(coalesce(record_refs, '[]'::jsonb)) as record_count
        from public.work_collections
        where tenant_id = t
          and data_category = cat
          and (p_entity_type is null or entity_type = p_entity_type)
        order by updated_at desc
        limit lim
      ) c
    ),
    '[]'::jsonb
  );
end;
$$;

create or replace function public.work_collection_get(p_id uuid, p_category text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  cat text := coalesce(nullif(p_category, ''), app.active_category());
  t uuid := app.tenant_id();
  row public.work_collections;
begin
  if auth.uid() is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into row from public.work_collections
  where id = p_id and tenant_id = t and data_category = cat;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return row_to_json(row)::jsonb || jsonb_build_object(
    'record_count', jsonb_array_length(coalesce(row.record_refs, '[]'::jsonb))
  );
end;
$$;

create or replace function public.work_collection_create(
  p_name text,
  p_collection_kind text,
  p_entity_type text,
  p_membership_mode text default 'snapshot',
  p_source jsonb default '{}'::jsonb,
  p_filters jsonb default '{}'::jsonb,
  p_record_refs jsonb default '[]'::jsonb,
  p_category text default null,
  p_metrics jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  cat text := coalesce(nullif(p_category, ''), app.active_category());
  t uuid := app.tenant_id();
  row public.work_collections;
begin
  if auth.uid() is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if cat = 'live' and not (app.tenant_operational() or app.is_platform_staff()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.work_collections (
    tenant_id, owner_id, name, collection_kind, entity_type,
    source, filters, record_refs, membership_mode, data_category, metrics
  ) values (
    t, auth.uid(), trim(p_name), p_collection_kind, p_entity_type,
    coalesce(p_source, '{}'::jsonb), coalesce(p_filters, '{}'::jsonb),
    coalesce(p_record_refs, '[]'::jsonb), coalesce(p_membership_mode, 'snapshot'),
    cat, coalesce(p_metrics, '{}'::jsonb)
  )
  returning * into row;
  return row_to_json(row)::jsonb || jsonb_build_object(
    'record_count', jsonb_array_length(coalesce(row.record_refs, '[]'::jsonb))
  );
end;
$$;

create or replace function public.work_collection_update_members(
  p_id uuid,
  p_mode text, -- append | replace | remove
  p_record_refs jsonb,
  p_category text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  cat text := coalesce(nullif(p_category, ''), app.active_category());
  t uuid := app.tenant_id();
  row public.work_collections;
  existing jsonb;
  incoming jsonb := coalesce(p_record_refs, '[]'::jsonb);
begin
  if auth.uid() is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into row from public.work_collections
  where id = p_id and tenant_id = t and data_category = cat
  for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  existing := coalesce(row.record_refs, '[]'::jsonb);
  if p_mode = 'replace' then
    existing := incoming;
  elsif p_mode = 'append' then
    existing := (
      select coalesce(jsonb_agg(elem), '[]'::jsonb)
      from (
        select distinct on (x->>'id') x as elem
        from (
          select jsonb_array_elements(existing) as x
          union all
          select jsonb_array_elements(incoming) as x
        ) u
        order by x->>'id'
      ) d
    );
  elsif p_mode = 'remove' then
    existing := (
      select coalesce(jsonb_agg(x), '[]'::jsonb)
      from jsonb_array_elements(existing) x
      where not exists (
        select 1 from jsonb_array_elements(incoming) y
        where y->>'id' = x->>'id'
      )
    );
  else
    raise exception 'invalid_mode' using errcode = '22023';
  end if;
  update public.work_collections
  set record_refs = existing, updated_at = now()
  where id = row.id
  returning * into row;
  return row_to_json(row)::jsonb || jsonb_build_object(
    'record_count', jsonb_array_length(coalesce(row.record_refs, '[]'::jsonb))
  );
end;
$$;

create or replace function public.work_collection_attach_job(
  p_collection_id uuid,
  p_job_id uuid,
  p_category text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  cat text := coalesce(nullif(p_category, ''), app.active_category());
  t uuid := app.tenant_id();
  coll public.work_collections;
  hist jsonb;
begin
  if auth.uid() is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into coll from public.work_collections
  where id = p_collection_id and tenant_id = t and data_category = cat
  for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  update public.automation_jobs
  set collection_id = p_collection_id, updated_at = now()
  where id = p_job_id and tenant_id = t and data_category = cat;
  if not found then
    raise exception 'job_not_found' using errcode = 'P0002';
  end if;
  hist := coalesce(coll.execution_history, '[]'::jsonb) || jsonb_build_array(
    jsonb_build_object('job_id', p_job_id, 'attached_at', now())
  );
  update public.work_collections
  set execution_history = hist, updated_at = now()
  where id = coll.id
  returning * into coll;
  return jsonb_build_object('collection_id', coll.id, 'job_id', p_job_id, 'ok', true);
end;
$$;

revoke all on function public.work_collection_list(text, text, int) from public, anon;
revoke all on function public.work_collection_get(uuid, text) from public, anon;
revoke all on function public.work_collection_create(text, text, text, text, jsonb, jsonb, jsonb, text, jsonb) from public, anon;
revoke all on function public.work_collection_update_members(uuid, text, jsonb, text) from public, anon;
revoke all on function public.work_collection_attach_job(uuid, uuid, text) from public, anon;

grant execute on function public.work_collection_list(text, text, int) to authenticated;
grant execute on function public.work_collection_get(uuid, text) to authenticated;
grant execute on function public.work_collection_create(text, text, text, text, jsonb, jsonb, jsonb, text, jsonb) to authenticated;
grant execute on function public.work_collection_update_members(uuid, text, jsonb, text) to authenticated;
grant execute on function public.work_collection_attach_job(uuid, uuid, text) to authenticated;

commit;
