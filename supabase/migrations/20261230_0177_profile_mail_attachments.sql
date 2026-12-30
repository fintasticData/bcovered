-- Profile files and mailbox attachments.
-- Customers can attach PDF/JPG/PNG files to mail, keep those files on items,
-- quotes and policies, and link a mail message to the same records.

create table if not exists public.mailbox_attachments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.organisations(id),
  message_id uuid not null references public.message_refs(id) on delete cascade,
  document_id uuid references public.customer_documents(id) on delete set null,
  bucket text not null default 'media-docs',
  storage_path text not null,
  file_name text not null,
  mime_type text,
  file_size bigint,
  created_at timestamptz not null default now(),
  unique (message_id, storage_path)
);

create index if not exists mailbox_attachments_message_idx
  on public.mailbox_attachments (message_id, created_at);
create index if not exists mailbox_attachments_path_idx
  on public.mailbox_attachments (storage_path);

create table if not exists public.profile_record_links (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default 'a0000000-0000-4000-8000-000000000001' references public.organisations(id),
  data_category text not null default 'live' check (data_category in ('sample', 'live')),
  person_id uuid not null,
  customer_id uuid,
  source_kind text not null check (source_kind in ('document', 'mail')),
  source_id uuid not null,
  target_kind text not null check (target_kind in ('item', 'quote', 'policy')),
  target_id uuid not null,
  created_at timestamptz not null default now(),
  created_by uuid,
  unique (person_id, source_kind, source_id, target_kind, target_id)
);

create index if not exists profile_record_links_target_idx
  on public.profile_record_links (person_id, target_kind, target_id, created_at desc);
create index if not exists profile_record_links_source_idx
  on public.profile_record_links (source_kind, source_id);

alter table public.mailbox_attachments enable row level security;
alter table public.profile_record_links enable row level security;

drop policy if exists mailbox_attachments_owner on public.mailbox_attachments;
create policy mailbox_attachments_owner on public.mailbox_attachments
  for select to authenticated
  using (
    exists (
      select 1
        from public.message_refs m
        join public.mailbox_instances i on i.id = m.mailbox_id
       where m.id = mailbox_attachments.message_id
         and (
           i.owner_id = (select auth.uid())
           or exists (
             select 1 from public.mailbox_members mm
              where mm.mailbox_id = i.id and mm.user_id = (select auth.uid())
           )
         )
    )
  );

drop policy if exists profile_record_links_owner on public.profile_record_links;
create policy profile_record_links_owner on public.profile_record_links
  for select to authenticated
  using (
    person_id in (
      select cp.person_id
        from public.customer_persons cp
       where cp.customer_id = app.my_customer_id()
         and cp.effective_to is null
    )
  );

revoke all on table public.mailbox_attachments from public, anon, authenticated;
revoke all on table public.profile_record_links from public, anon, authenticated;
grant select on table public.mailbox_attachments to authenticated;
grant select on table public.profile_record_links to authenticated;

create or replace function app.profile_owns_item(p_item uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.insured_items i
     where i.id = p_item
       and i.status <> 'removed'
       and (
         i.person_id = app.profile_person_id()
         or exists (
           select 1
             from public.customer_persons cp
             join public.customers c on c.id = cp.customer_id
            where cp.person_id = i.person_id
              and cp.effective_to is null
              and c.data_category = 'live'
              and lower(c.email) = lower(coalesce(app.profile_identity() ->> 'email', ''))
         )
       )
  );
$$;

create or replace function app.profile_owns_quote(p_quote uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.customer_quote_requests r
     where r.id = p_quote
       and r.customer_id = (app.profile_identity() ->> 'customer_id')::uuid
       and r.data_category = 'live'
  );
$$;

create or replace function app.profile_owns_policy(p_policy uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.policies p
     where p.id = p_policy
       and p.customer_id = (app.profile_identity() ->> 'customer_id')::uuid
       and coalesce(p.data_category, 'live') = 'live'
  );
$$;

create or replace function app.profile_owns_document(p_document uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.customer_documents d
     where d.id = p_document
       and d.person_id = app.profile_person_id()
       and d.customer_visible
  );
$$;

create or replace function app.profile_owns_message(p_message uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.message_refs m
      join public.mailbox_instances i on i.id = m.mailbox_id
     where m.id = p_message
       and i.owner_id = auth.uid()
  );
$$;

create or replace function app.profile_owns_target(p_kind text, p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_kind
    when 'item' then app.profile_owns_item(p_id)
    when 'quote' then app.profile_owns_quote(p_id)
    when 'policy' then app.profile_owns_policy(p_id)
    else false
  end;
$$;

revoke all on function app.profile_owns_item(uuid) from public, anon, authenticated;
revoke all on function app.profile_owns_quote(uuid) from public, anon, authenticated;
revoke all on function app.profile_owns_policy(uuid) from public, anon, authenticated;
revoke all on function app.profile_owns_document(uuid) from public, anon, authenticated;
revoke all on function app.profile_owns_message(uuid) from public, anon, authenticated;
revoke all on function app.profile_owns_target(text, uuid) from public, anon, authenticated;

drop function if exists public.customer_profile_register_document(text, text, text, bigint);

create or replace function public.customer_profile_register_document(
  p_storage_path text,
  p_file_name text,
  p_mime text,
  p_size bigint,
  p_notify boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client jsonb;
  v_customer uuid;
  v_person uuid;
  v_ext text;
  v_asset uuid;
  v_doc public.customer_documents;
  v_desk uuid;
  v_kind text;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  v_client := app.profile_identity();
  v_customer := (v_client ->> 'customer_id')::uuid;
  v_person := (v_client ->> 'person_id')::uuid;
  if v_person is null then perform app.profile_fail('Open a customer profile to upload documents.'); end if;
  if p_storage_path is null or p_storage_path not like ('a0000000-0000-4000-8000-000000000001/' || v_person::text || '/profile/%') then
    perform app.profile_fail('That upload path is not allowed.');
  end if;
  if p_size is null or p_size <= 0 or p_size > 10485760 then perform app.profile_fail('Each file must be 10 MB or smaller.'); end if;
  v_ext := lower(regexp_replace(coalesce(p_file_name, ''), '^.*\.', ''));
  if v_ext not in ('pdf', 'jpg', 'jpeg', 'png') then perform app.profile_fail('Use a PDF, JPG or PNG file.'); end if;
  if not exists (
    select 1 from storage.objects o
     where o.bucket_id = 'media-docs' and o.name = p_storage_path
  ) then
    perform app.profile_fail('The file did not finish uploading. Please try again.');
  end if;

  v_kind := case when v_ext = 'pdf' then 'document' else 'image' end;
  insert into public.media_assets (
    tenant_id, bucket, kind, purpose, file_name, mime_type, file_size, storage_path, owner_table, owner_id, uploaded_by
  ) values (
    'a0000000-0000-4000-8000-000000000001', 'media-docs', v_kind, 'profile_document',
    p_file_name, coalesce(p_mime, 'application/octet-stream'), p_size, p_storage_path, 'persons', v_person, auth.uid()
  ) returning id into v_asset;

  insert into public.customer_documents (
    tenant_id, data_category, person_id, media_asset_id, bucket, storage_path, title, original_filename,
    extension, mime_type, file_size, category, source, status, customer_visible, created_by, issued_at,
    scan_status, retain_until
  ) values (
    'a0000000-0000-4000-8000-000000000001', 'live', v_person, v_asset, 'media-docs', p_storage_path,
    'New document', p_file_name, v_ext, coalesce(p_mime, 'application/octet-stream'), p_size,
    'supporting', 'uploaded', 'issued', true, auth.uid(), now(),
    'unchecked', current_date + app.document_retention_days()
  ) returning * into v_doc;

  if coalesce(p_notify, true) then
    v_desk := app.ensure_desk_mailbox();
    perform app.desk_put(
      v_desk, 'doc-' || v_doc.id::text, coalesce((select email from public.app_users where id = auth.uid()), 'customer'),
      'Customer upload', 'Policy document uploaded',
      'A customer uploaded a policy document. Cover is not set yet. Scan status is unchecked.',
      'general', 'doc-' || v_doc.id::text, 'inbox', array['desk@mail.bcovered.co.za'],
      jsonb_build_object('kind', 'document', 'document_id', v_doc.id, 'customer_id', v_customer),
      false
    );
  end if;

  return jsonb_build_object(
    'id', v_doc.id, 'fileName', v_doc.original_filename, 'sizeBytes', v_doc.file_size,
    'addedAt', v_doc.created_at, 'cover', '', 'mimeType', v_doc.mime_type
  );
end;
$$;

create or replace function public.customer_profile_remove_document(p_document_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := app.profile_person_id();
  d public.customer_documents;
  v_keep boolean;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  select * into d from public.customer_documents
   where id = p_document_id and person_id = v_person and source = 'uploaded';
  if d.id is null then perform app.profile_fail('That document is not on your profile.'); end if;
  delete from public.profile_record_links
   where source_kind = 'document' and source_id = d.id and person_id = v_person;
  delete from public.customer_documents where id = d.id;
  select exists (
    select 1 from public.mailbox_attachments a where a.storage_path = d.storage_path
  ) or exists (
    select 1 from public.customer_documents other
     where other.storage_path = d.storage_path and other.id <> d.id
  ) into v_keep;
  if not v_keep then
    delete from public.media_assets where id = d.media_asset_id;
    delete from storage.objects where bucket_id = 'media-docs' and name = d.storage_path;
  end if;
end;
$$;

create or replace function public.profile_document_open(p_document_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.customer_documents;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if not app.profile_owns_document(p_document_id) then
    perform app.profile_fail('That file is not on your profile.');
  end if;
  select * into d from public.customer_documents where id = p_document_id;
  return jsonb_build_object('bucket', d.bucket, 'path', d.storage_path, 'fileName', d.original_filename, 'mimeType', d.mime_type);
end;
$$;

create or replace function public.profile_link_targets()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client jsonb;
  v_customer uuid;
  v_person uuid;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  v_client := app.profile_identity();
  v_customer := (v_client ->> 'customer_id')::uuid;
  v_person := (v_client ->> 'person_id')::uuid;
  if v_customer is null then perform app.profile_fail('Open a customer profile to continue.'); end if;

  return jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id,
        'label', app.profile_item_label(i.item_type, i.display_label, coalesce(i.details, '{}'::jsonb)),
        'itemType', i.item_type
      ) order by i.display_label)
        from public.insured_items i
       where i.status in ('awaiting_cover', 'covered', 'replaced')
         and (
           i.person_id = v_person
           or exists (
             select 1
               from public.customer_persons cp
               join public.customers c on c.id = cp.customer_id
              where cp.person_id = i.person_id
                and cp.effective_to is null
                and c.data_category = 'live'
                and lower(c.email) = lower(coalesce(v_client ->> 'email', ''))
           )
         )
    ), '[]'::jsonb),
    'quotes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'label', coalesce(nullif(r.reference, ''), r.cover_requested, 'Quote'),
        'cover', r.cover_requested
      ) order by r.created_at desc)
        from public.customer_quote_requests r
       where r.customer_id = v_customer
         and r.data_category = 'live'
    ), '[]'::jsonb),
    'policies', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'label', coalesce(nullif(p.policy_number, ''), nullif(p.reference, ''), p.cover_type, 'Policy'),
        'cover', p.cover_type,
        'insurer', ins.name
      ) order by p.created_at desc)
        from public.policies p
        left join public.insurers ins on ins.id = p.provider_id
       where p.customer_id = v_customer
         and coalesce(p.data_category, 'live') = 'live'
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.profile_record_workspace(p_target_kind text, p_target_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  v_person := app.profile_person_id();
  if v_person is null then perform app.profile_fail('Open a customer profile to continue.'); end if;
  if p_target_kind not in ('item', 'quote', 'policy') or p_target_id is null then
    perform app.profile_fail('Choose an item, quote or policy.');
  end if;
  if not app.profile_owns_target(p_target_kind, p_target_id) then
    perform app.profile_fail('That record is not on your profile.');
  end if;

  return jsonb_build_object(
    'files', coalesce((
      select jsonb_agg(jsonb_build_object(
        'linkId', l.id,
        'id', d.id,
        'fileName', d.original_filename,
        'sizeBytes', coalesce(d.file_size, 0),
        'addedAt', d.created_at,
        'mimeType', d.mime_type,
        'cover', coalesce(d.profile_cover, '')
      ) order by l.created_at desc)
        from public.profile_record_links l
        join public.customer_documents d on d.id = l.source_id
       where l.person_id = v_person
         and l.source_kind = 'document'
         and l.target_kind = p_target_kind
         and l.target_id = p_target_id
         and d.customer_visible
    ), '[]'::jsonb),
    'mail', coalesce((
      select jsonb_agg(jsonb_build_object(
        'linkId', l.id,
        'id', m.id,
        'title', coalesce(m.subject, 'Message'),
        'fromName', coalesce(m.from_name, m.from_address, 'BCovered'),
        'sentAt', m.received_at,
        'folder', coalesce(m.folder, 'inbox')
      ) order by m.received_at desc)
        from public.profile_record_links l
        join public.message_refs m on m.id = l.source_id
       where l.person_id = v_person
         and l.source_kind = 'mail'
         and l.target_kind = p_target_kind
         and l.target_id = p_target_id
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.profile_record_link(
  p_source_kind text,
  p_source_id uuid,
  p_target_kind text,
  p_target_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client jsonb;
  v_person uuid;
  v_customer uuid;
  v_id uuid;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  v_client := app.profile_identity();
  v_person := (v_client ->> 'person_id')::uuid;
  v_customer := (v_client ->> 'customer_id')::uuid;
  if v_person is null then perform app.profile_fail('Open a customer profile to continue.'); end if;
  if p_source_kind not in ('document', 'mail') or p_target_kind not in ('item', 'quote', 'policy') then
    perform app.profile_fail('Choose a file or message, then an item, quote or policy.');
  end if;
  if not app.profile_owns_target(p_target_kind, p_target_id) then
    perform app.profile_fail('That record is not on your profile.');
  end if;
  if p_source_kind = 'document' and not app.profile_owns_document(p_source_id) then
    perform app.profile_fail('That file is not on your profile.');
  end if;
  if p_source_kind = 'mail' and not app.profile_owns_message(p_source_id) then
    perform app.profile_fail('That message is not in your mailbox.');
  end if;

  insert into public.profile_record_links (
    person_id, customer_id, source_kind, source_id, target_kind, target_id, created_by
  ) values (
    v_person, v_customer, p_source_kind, p_source_id, p_target_kind, p_target_id, auth.uid()
  )
  on conflict (person_id, source_kind, source_id, target_kind, target_id) do update
    set created_at = public.profile_record_links.created_at
  returning id into v_id;

  return jsonb_build_object('id', v_id);
end;
$$;

create or replace function public.profile_record_unlink(p_link_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := app.profile_person_id();
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  delete from public.profile_record_links
   where id = p_link_id and person_id = v_person;
  if not found then perform app.profile_fail('That link is not on your profile.'); end if;
end;
$$;

create or replace function public.profile_source_links(p_source_kind text, p_source_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := app.profile_person_id();
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if p_source_kind not in ('document', 'mail') then
    perform app.profile_fail('Choose a file or message.');
  end if;
  if p_source_kind = 'document' and not app.profile_owns_document(p_source_id) then
    perform app.profile_fail('That file is not on your profile.');
  end if;
  if p_source_kind = 'mail' and not app.profile_owns_message(p_source_id) then
    perform app.profile_fail('That message is not in your mailbox.');
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', l.id,
      'targetKind', l.target_kind,
      'targetId', l.target_id
    ) order by l.created_at)
      from public.profile_record_links l
     where l.person_id = v_person
       and l.source_kind = p_source_kind
       and l.source_id = p_source_id
  ), '[]'::jsonb);
end;
$$;

create or replace function public.mailbox_attach_documents(p_source_message_id text, p_document_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid := app.profile_person_id();
  v_ids uuid[] := coalesce(p_document_ids, '{}');
  v_count int;
  rec record;
  v_doc_id uuid;
  d public.customer_documents;
  v_attached int := 0;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if v_person is null then perform app.profile_fail('Open a customer profile to attach files.'); end if;
  if length(trim(coalesce(p_source_message_id, ''))) = 0 then
    perform app.profile_fail('The message could not be matched.');
  end if;
  v_count := coalesce(array_length(v_ids, 1), 0);
  if v_count = 0 then return jsonb_build_object('attached', 0); end if;
  if v_count > 5 then perform app.profile_fail('You can attach up to 5 files.'); end if;

  if not exists (
    select 1 from public.message_refs m
     where m.sender_user_id = auth.uid()
       and m.source_message_id in (p_source_message_id, p_source_message_id || '-sent')
  ) then
    perform app.profile_fail('That message is not yours to attach files to.');
  end if;

  foreach v_doc_id in array v_ids loop
    select * into d from public.customer_documents
     where id = v_doc_id and person_id = v_person and customer_visible;
    if d.id is null then perform app.profile_fail('One of those files is not on your profile.'); end if;

    for rec in
      select m.id, m.tenant_id
        from public.message_refs m
       where m.sender_user_id = auth.uid()
         and m.source_message_id in (p_source_message_id, p_source_message_id || '-sent')
    loop
      insert into public.mailbox_attachments (
        tenant_id, message_id, document_id, bucket, storage_path, file_name, mime_type, file_size
      ) values (
        rec.tenant_id, rec.id, d.id, d.bucket, d.storage_path, d.original_filename, d.mime_type, d.file_size
      )
      on conflict (message_id, storage_path) do nothing;
      v_attached := v_attached + 1;
    end loop;

    update public.message_refs m
       set meta = coalesce(m.meta, '{}'::jsonb) || jsonb_build_object(
         'attachments', (
           select coalesce(jsonb_agg(a.file_name order by a.created_at), '[]'::jsonb)
             from public.mailbox_attachments a
            where a.message_id = m.id
         )
       )
     where m.sender_user_id = auth.uid()
       and m.source_message_id in (p_source_message_id, p_source_message_id || '-sent');
  end loop;

  return jsonb_build_object('attached', v_attached);
end;
$$;

create or replace function public.mailbox_attachments_list(p_message_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', a.id,
      'messageId', a.message_id,
      'documentId', a.document_id,
      'fileName', a.file_name,
      'mimeType', a.mime_type,
      'sizeBytes', coalesce(a.file_size, 0)
    ) order by a.created_at)
      from public.mailbox_attachments a
     where a.message_id = any (coalesce(p_message_ids, '{}'))
       and app.profile_owns_message(a.message_id)
  ), '[]'::jsonb);
end;
$$;

create or replace function public.mailbox_attachment_open(p_attachment_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.mailbox_attachments;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  select * into a from public.mailbox_attachments where id = p_attachment_id;
  if a.id is null or not app.profile_owns_message(a.message_id) then
    perform app.profile_fail('That attachment is not in your mailbox.');
  end if;
  return jsonb_build_object(
    'bucket', a.bucket,
    'path', a.storage_path,
    'fileName', a.file_name,
    'mimeType', a.mime_type,
    'documentId', a.document_id
  );
end;
$$;

create or replace function public.mailbox_save_attachment(p_attachment_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.mailbox_attachments;
  v_person uuid := app.profile_person_id();
  v_existing public.customer_documents;
  v_asset uuid;
  v_doc public.customer_documents;
  v_ext text;
  v_kind text;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if v_person is null then perform app.profile_fail('Open a customer profile to save files.'); end if;
  select * into a from public.mailbox_attachments where id = p_attachment_id;
  if a.id is null or not app.profile_owns_message(a.message_id) then
    perform app.profile_fail('That attachment is not in your mailbox.');
  end if;

  select * into v_existing
    from public.customer_documents
   where person_id = v_person
     and storage_path = a.storage_path
     and customer_visible
   limit 1;
  if v_existing.id is not null then
    return jsonb_build_object(
      'id', v_existing.id, 'fileName', v_existing.original_filename, 'sizeBytes', v_existing.file_size,
      'addedAt', v_existing.created_at, 'cover', coalesce(v_existing.profile_cover, ''), 'mimeType', v_existing.mime_type
    );
  end if;

  if a.document_id is not null and app.profile_owns_document(a.document_id) then
    select * into v_existing from public.customer_documents where id = a.document_id;
    return jsonb_build_object(
      'id', v_existing.id, 'fileName', v_existing.original_filename, 'sizeBytes', v_existing.file_size,
      'addedAt', v_existing.created_at, 'cover', coalesce(v_existing.profile_cover, ''), 'mimeType', v_existing.mime_type
    );
  end if;

  v_ext := lower(regexp_replace(coalesce(a.file_name, ''), '^.*\.', ''));
  v_kind := case when v_ext = 'pdf' then 'document' else 'image' end;
  insert into public.media_assets (
    tenant_id, bucket, kind, purpose, file_name, mime_type, file_size, storage_path, owner_table, owner_id, uploaded_by
  ) values (
    'a0000000-0000-4000-8000-000000000001', a.bucket, v_kind, 'profile_document',
    a.file_name, coalesce(a.mime_type, 'application/octet-stream'), coalesce(a.file_size, 0), a.storage_path, 'persons', v_person, auth.uid()
  ) returning id into v_asset;

  insert into public.customer_documents (
    tenant_id, data_category, person_id, media_asset_id, bucket, storage_path, title, original_filename,
    extension, mime_type, file_size, category, source, status, customer_visible, created_by, issued_at,
    scan_status, retain_until
  ) values (
    'a0000000-0000-4000-8000-000000000001', 'live', v_person, v_asset, a.bucket, a.storage_path,
    a.file_name, a.file_name, coalesce(nullif(v_ext, ''), 'bin'), coalesce(a.mime_type, 'application/octet-stream'),
    coalesce(a.file_size, 0), 'supporting', 'uploaded', 'issued', true, auth.uid(), now(),
    'unchecked', current_date + app.document_retention_days()
  ) returning * into v_doc;

  update public.mailbox_attachments set document_id = coalesce(document_id, v_doc.id) where id = a.id;

  return jsonb_build_object(
    'id', v_doc.id, 'fileName', v_doc.original_filename, 'sizeBytes', v_doc.file_size,
    'addedAt', v_doc.created_at, 'cover', '', 'mimeType', v_doc.mime_type
  );
end;
$$;

-- Allow a recipient to keep their own document row for a received file.
alter table public.customer_documents drop constraint if exists customer_documents_tenant_id_storage_path_key;
create unique index if not exists customer_documents_person_path_uidx
  on public.customer_documents (tenant_id, person_id, storage_path);

revoke all on function public.customer_profile_register_document(text, text, text, bigint, boolean) from public, anon;
revoke all on function public.customer_profile_remove_document(uuid) from public, anon;
revoke all on function public.profile_document_open(uuid) from public, anon;
revoke all on function public.profile_link_targets() from public, anon;
revoke all on function public.profile_record_workspace(text, uuid) from public, anon;
revoke all on function public.profile_record_link(text, uuid, text, uuid) from public, anon;
revoke all on function public.profile_record_unlink(uuid) from public, anon;
revoke all on function public.profile_source_links(text, uuid) from public, anon;
revoke all on function public.mailbox_attach_documents(text, uuid[]) from public, anon;
revoke all on function public.mailbox_attachments_list(uuid[]) from public, anon;
revoke all on function public.mailbox_attachment_open(uuid) from public, anon;
revoke all on function public.mailbox_save_attachment(uuid) from public, anon;

grant execute on function public.customer_profile_register_document(text, text, text, bigint, boolean) to authenticated;
grant execute on function public.customer_profile_remove_document(uuid) to authenticated;
grant execute on function public.profile_document_open(uuid) to authenticated;
grant execute on function public.profile_link_targets() to authenticated;
grant execute on function public.profile_record_workspace(text, uuid) to authenticated;
grant execute on function public.profile_record_link(text, uuid, text, uuid) to authenticated;
grant execute on function public.profile_record_unlink(uuid) to authenticated;
grant execute on function public.profile_source_links(text, uuid) to authenticated;
grant execute on function public.mailbox_attach_documents(text, uuid[]) to authenticated;
grant execute on function public.mailbox_attachments_list(uuid[]) to authenticated;
grant execute on function public.mailbox_attachment_open(uuid) to authenticated;
grant execute on function public.mailbox_save_attachment(uuid) to authenticated;
