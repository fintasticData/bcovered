-- Customer document register: metadata in Postgres, files in media-docs / media_assets.
-- Brokers save generated schedules/reports; customers see only customer_visible issued docs.

-- ------------------------------------------------------------------ table
create table if not exists public.customer_documents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  data_category text not null check (data_category in ('sample','live')),
  person_id uuid not null,
  policy_id uuid,
  claim_id uuid,
  business_site_id uuid,
  media_asset_id uuid not null references public.media_assets(id),
  bucket text not null default 'media-docs',
  storage_path text not null,
  title text not null,
  original_filename text not null,
  extension text not null,
  mime_type text not null,
  file_size bigint,
  category text not null check (category in (
    'policy_wording','policy_schedule','policy_pack','claim_report','claims_register',
    'evidence','supporting','other'
  )),
  source text not null check (source in ('generated','uploaded','insurer','archived_issue')),
  document_date date,
  version_label text,
  policy_version_id uuid,
  status text not null check (status in ('draft','issued')),
  customer_visible boolean not null default false,
  created_by uuid references public.app_users(id),
  issued_at timestamptz,
  issued_by uuid references public.app_users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, storage_path),
  unique (id, data_category),
  foreign key (person_id, data_category) references public.persons (id, data_category)
);

create index if not exists customer_documents_person_idx
  on public.customer_documents (tenant_id, data_category, person_id, created_at desc);
create index if not exists customer_documents_policy_idx
  on public.customer_documents (tenant_id, data_category, policy_id)
  where policy_id is not null;
create index if not exists customer_documents_claim_idx
  on public.customer_documents (tenant_id, data_category, claim_id)
  where claim_id is not null;
create index if not exists customer_documents_category_idx
  on public.customer_documents (tenant_id, data_category, category, status);

comment on table public.customer_documents is
  'Searchable register of customer files; blobs live in media-docs via media_assets.';

-- Wording link on policy (insurer-supplied PDF)
alter table public.policies
  add column if not exists wording_document_id uuid references public.customer_documents(id);

comment on column public.policies.wording_document_id is
  'Linked insurer policy wording document for packs; null when unavailable.';

-- Optional claimed amount for reports / registers
alter table public.claims
  add column if not exists amount_claimed numeric;

-- ------------------------------------------------------------------ RLS
alter table public.customer_documents enable row level security;

drop policy if exists customer_documents_staff_select on public.customer_documents;
drop policy if exists customer_documents_staff_write on public.customer_documents;
drop policy if exists customer_documents_customer_select on public.customer_documents;

create policy customer_documents_staff_select on public.customer_documents
  for select to authenticated
  using (
    app.is_platform_staff()
    or (
      tenant_id = app.tenant_id()
      and app.is_staff()
      and data_category = app.active_category()
      and (not app.book_restricted() or app.can_see_person(person_id))
    )
  );

create policy customer_documents_staff_write on public.customer_documents
  for all to authenticated
  using (
    app.is_platform_staff()
    or (
      tenant_id = app.tenant_id()
      and app.is_staff()
      and data_category = app.active_category()
    )
  )
  with check (
    app.is_platform_staff()
    or (
      tenant_id = app.tenant_id()
      and app.is_staff()
      and data_category = app.active_category()
    )
  );

create policy customer_documents_customer_select on public.customer_documents
  for select to authenticated
  using (
    customer_visible = true
    and data_category = app.active_category()
    and person_id in (
      select cp.person_id from public.customer_persons cp where cp.customer_id = app.my_customer_id()
    )
  );

-- ------------------------------------------------------------------ helpers
create or replace function app.can_access_customer_document(p_doc_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  d public.customer_documents%rowtype;
begin
  if auth.uid() is null then
    return false;
  end if;
  if app.is_platform_staff() then
    return true;
  end if;
  select * into d from public.customer_documents where id = p_doc_id;
  if not found then
    return false;
  end if;
  if app.is_staff() and d.tenant_id = app.tenant_id() and d.data_category = app.active_category() then
    return not app.book_restricted() or app.can_see_person(d.person_id);
  end if;
  if d.customer_visible
     and d.data_category = app.active_category()
     and d.person_id in (
       select cp.person_id from public.customer_persons cp where cp.customer_id = app.my_customer_id()
     ) then
    return true;
  end if;
  return false;
end $$;

revoke all on function app.can_access_customer_document(uuid) from public, anon;
grant execute on function app.can_access_customer_document(uuid) to authenticated;

-- ------------------------------------------------------------------ RPCs
create or replace function public.pc_list_customer_documents(
  p_person_id uuid default null,
  p_policy_id uuid default null,
  p_claim_id uuid default null,
  p_category text default null,
  p_query text default null,
  p_customer_visible_only boolean default false
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  tid uuid := app.tenant_id();
  cat text := app.active_category();
  is_cust boolean := app.my_customer_id() is not null and not app.is_staff();
  q text := nullif(trim(coalesce(p_query, '')), '');
begin
  if auth.uid() is null then
    raise exception using message = 'forbidden', detail = 'Sign in required.';
  end if;
  if not app.is_platform_staff() and not app.is_staff() and not is_cust then
    raise exception using message = 'forbidden', detail = 'Not authorised.';
  end if;

  return jsonb_build_object(
    'rows', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at desc)
      from (
        select
          d.id,
          d.tenant_id,
          d.data_category,
          d.person_id,
          d.policy_id,
          d.claim_id,
          d.business_site_id,
          d.media_asset_id,
          d.bucket,
          d.storage_path,
          d.title,
          d.original_filename,
          d.extension,
          d.mime_type,
          d.file_size,
          d.category,
          d.source,
          d.document_date,
          d.version_label,
          d.policy_version_id,
          d.status,
          d.customer_visible,
          d.created_by,
          d.issued_at,
          d.issued_by,
          d.created_at,
          d.updated_at,
          p.policy_number,
          c.reference as claim_reference,
          trim(both from coalesce(per.first_names,'') || ' ' || coalesce(per.surname,'')) as customer_name
        from public.customer_documents d
        left join public.policies p on p.id = d.policy_id and p.data_category = d.data_category
        left join public.claims c on c.id = d.claim_id and c.data_category = d.data_category
        left join public.persons per on per.id = d.person_id and per.data_category = d.data_category
        where d.data_category = cat
          and (
            app.is_platform_staff()
            or (app.is_staff() and d.tenant_id = tid and (not app.book_restricted() or app.can_see_person(d.person_id)))
            or (
              is_cust
              and d.customer_visible
              and d.person_id in (
                select cp.person_id from public.customer_persons cp where cp.customer_id = app.my_customer_id()
              )
            )
          )
          and (p_person_id is null or d.person_id = p_person_id)
          and (p_policy_id is null or d.policy_id = p_policy_id)
          and (p_claim_id is null or d.claim_id = p_claim_id)
          and (p_category is null or d.category = p_category)
          and (not p_customer_visible_only or d.customer_visible = true)
          and (
            q is null
            or d.title ilike '%'||q||'%'
            or d.original_filename ilike '%'||q||'%'
            or d.category ilike '%'||q||'%'
            or coalesce(d.version_label,'') ilike '%'||q||'%'
          )
      ) x
    ), '[]'::jsonb)
  );
end $$;

revoke all on function public.pc_list_customer_documents(uuid, uuid, uuid, text, text, boolean) from public, anon;
grant execute on function public.pc_list_customer_documents(uuid, uuid, uuid, text, text, boolean) to authenticated;

create or replace function public.pc_register_customer_document(
  p_person_id uuid,
  p_media_asset_id uuid,
  p_title text,
  p_category text,
  p_source text,
  p_status text default 'draft',
  p_customer_visible boolean default false,
  p_policy_id uuid default null,
  p_claim_id uuid default null,
  p_business_site_id uuid default null,
  p_document_date date default null,
  p_version_label text default null,
  p_policy_version_id uuid default null,
  p_issued boolean default false,
  p_link_as_wording boolean default false
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  tid uuid := app.tenant_id();
  cat text := app.active_category();
  asset public.media_assets%rowtype;
  existing public.customer_documents%rowtype;
  row public.customer_documents%rowtype;
  ext text;
  fname text;
  replayed boolean := false;
begin
  if auth.uid() is null or not app.is_staff() or tid is null then
    raise exception using message = 'forbidden', detail = 'Only brokerage staff can register documents.';
  end if;
  if p_person_id is null or p_media_asset_id is null then
    raise exception using message = 'needs_input', detail = 'Person and media asset are required.';
  end if;
  if p_category is null or p_category not in (
    'policy_wording','policy_schedule','policy_pack','claim_report','claims_register',
    'evidence','supporting','other'
  ) then
    raise exception using message = 'needs_input', detail = 'Invalid document category.';
  end if;

  select * into asset from public.media_assets where id = p_media_asset_id and tenant_id = tid;
  if not found then
    raise exception using message = 'not_found', detail = 'Media asset not found.';
  end if;

  -- Idempotent: same storage path → update metadata, do not duplicate
  select * into existing
  from public.customer_documents
  where tenant_id = tid and storage_path = asset.storage_path
  limit 1;
  replayed := found;

  fname := coalesce(nullif(trim(asset.file_name), ''), 'document.pdf');
  ext := lower(coalesce(nullif(substring(fname from '\.([^.]+)$'), ''), 'pdf'));

  if replayed then
    update public.customer_documents set
      title = coalesce(nullif(trim(p_title), ''), existing.title),
      category = p_category,
      source = coalesce(nullif(trim(p_source), ''), existing.source),
      status = case when p_issued or p_status = 'issued' then 'issued' else coalesce(nullif(p_status,''), existing.status) end,
      customer_visible = coalesce(p_customer_visible, existing.customer_visible),
      policy_id = coalesce(p_policy_id, existing.policy_id),
      claim_id = coalesce(p_claim_id, existing.claim_id),
      business_site_id = coalesce(p_business_site_id, existing.business_site_id),
      document_date = coalesce(p_document_date, existing.document_date),
      version_label = coalesce(p_version_label, existing.version_label),
      policy_version_id = coalesce(p_policy_version_id, existing.policy_version_id),
      issued_at = case when p_issued or p_status = 'issued' then coalesce(existing.issued_at, now()) else existing.issued_at end,
      issued_by = case when p_issued or p_status = 'issued' then coalesce(existing.issued_by, auth.uid()) else existing.issued_by end,
      updated_at = now()
    where id = existing.id
    returning * into row;
  else
    insert into public.customer_documents (
      tenant_id, data_category, person_id, policy_id, claim_id, business_site_id,
      media_asset_id, bucket, storage_path, title, original_filename, extension, mime_type, file_size,
      category, source, document_date, version_label, policy_version_id, status, customer_visible,
      created_by, issued_at, issued_by
    ) values (
      tid, cat, p_person_id, p_policy_id, p_claim_id, p_business_site_id,
      asset.id, asset.bucket, asset.storage_path,
      coalesce(nullif(trim(p_title), ''), fname),
      fname, ext, coalesce(asset.mime_type, 'application/octet-stream'), asset.file_size,
      p_category, coalesce(nullif(trim(p_source), ''), 'uploaded'),
      p_document_date, p_version_label, p_policy_version_id,
      case when p_issued or p_status = 'issued' then 'issued' else coalesce(nullif(p_status,''), 'draft') end,
      coalesce(p_customer_visible, false),
      auth.uid(),
      case when p_issued or p_status = 'issued' then now() else null end,
      case when p_issued or p_status = 'issued' then auth.uid() else null end
    )
    returning * into row;
  end if;

  if p_link_as_wording and p_policy_id is not null then
    update public.policies
    set wording_document_id = row.id, updated_at = now()
    where id = p_policy_id and data_category = cat and tenant_id = tid;
  end if;

  return jsonb_build_object(
    'outcome', 'ok',
    'document_id', row.id,
    'title', row.title,
    'status', row.status,
    'category', row.category,
    'customer_visible', row.customer_visible,
    'storage_path', row.storage_path,
    'bucket', row.bucket,
    'person_id', row.person_id,
    'policy_id', row.policy_id,
    'claim_id', row.claim_id,
    'replayed', replayed
  );
end $$;

revoke all on function public.pc_register_customer_document(
  uuid, uuid, text, text, text, text, boolean, uuid, uuid, uuid, date, text, uuid, boolean, boolean
) from public, anon;
grant execute on function public.pc_register_customer_document(
  uuid, uuid, text, text, text, text, boolean, uuid, uuid, uuid, date, text, uuid, boolean, boolean
) to authenticated;

create or replace function public.pc_authorize_document_access(p_document_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  d public.customer_documents%rowtype;
begin
  if auth.uid() is null then
    raise exception using message = 'forbidden', detail = 'Sign in required.';
  end if;
  if not app.can_access_customer_document(p_document_id) then
    raise exception using message = 'forbidden', detail = 'You cannot access this document.';
  end if;
  select * into d from public.customer_documents where id = p_document_id;
  return jsonb_build_object(
    'document_id', d.id,
    'bucket', d.bucket,
    'storage_path', d.storage_path,
    'mime_type', d.mime_type,
    'original_filename', d.original_filename,
    'title', d.title,
    'category', d.category,
    'status', d.status,
    'customer_visible', d.customer_visible,
    'expires_in_seconds', 3600
  );
end $$;

revoke all on function public.pc_authorize_document_access(uuid) from public, anon;
grant execute on function public.pc_authorize_document_access(uuid) to authenticated;

create or replace function public.pc_set_policy_wording(
  p_policy_id uuid,
  p_document_id uuid default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  tid uuid := app.tenant_id();
  cat text := app.active_category();
  d public.customer_documents%rowtype;
begin
  if auth.uid() is null or not app.is_staff() then
    raise exception using message = 'forbidden', detail = 'Staff only.';
  end if;
  if p_document_id is not null then
    select * into d from public.customer_documents
    where id = p_document_id and tenant_id = tid and data_category = cat;
    if not found then
      raise exception using message = 'not_found', detail = 'Document not found.';
    end if;
    if d.category <> 'policy_wording' then
      update public.customer_documents set category = 'policy_wording', updated_at = now() where id = d.id;
    end if;
  end if;
  update public.policies
  set wording_document_id = p_document_id, updated_at = now()
  where id = p_policy_id and tenant_id = tid and data_category = cat;
  if not found then
    raise exception using message = 'not_found', detail = 'Policy not found.';
  end if;
  return jsonb_build_object(
    'outcome', 'ok',
    'policy_id', p_policy_id,
    'wording_document_id', p_document_id,
    'wording_available', p_document_id is not null
  );
end $$;

revoke all on function public.pc_set_policy_wording(uuid, uuid) from public, anon;
grant execute on function public.pc_set_policy_wording(uuid, uuid) to authenticated;

-- Extend pc_policy_detail to expose wording_document_id when function exists
-- Soft patch: helper RPC for wording status
create or replace function public.pc_policy_wording_status(p_policy_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  tid uuid := app.tenant_id();
  cat text := app.active_category();
  wid uuid;
  d public.customer_documents%rowtype;
begin
  if auth.uid() is null then
    raise exception using message = 'forbidden';
  end if;
  select wording_document_id into wid
  from public.policies
  where id = p_policy_id
    and data_category = cat
    and (app.is_platform_staff() or tenant_id = tid or (
      id in (
        select pc.policy_id from public.policy_cover pc
        where pc.person_id in (
          select cp.person_id from public.customer_persons cp where cp.customer_id = app.my_customer_id()
        )
      )
    ));
  if wid is null then
    return jsonb_build_object('wording_available', false, 'wording_document_id', null);
  end if;
  select * into d from public.customer_documents where id = wid;
  if not found then
    return jsonb_build_object('wording_available', false, 'wording_document_id', wid);
  end if;
  if app.is_staff() or app.is_platform_staff() or (d.customer_visible and app.can_access_customer_document(d.id)) then
    return jsonb_build_object(
      'wording_available', true,
      'wording_document_id', d.id,
      'title', d.title,
      'bucket', d.bucket,
      'storage_path', d.storage_path,
      'mime_type', d.mime_type
    );
  end if;
  return jsonb_build_object('wording_available', false, 'wording_document_id', null);
end $$;

revoke all on function public.pc_policy_wording_status(uuid) from public, anon;
grant execute on function public.pc_policy_wording_status(uuid) to authenticated;
