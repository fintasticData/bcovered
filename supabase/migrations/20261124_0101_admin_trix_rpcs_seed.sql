-- Admin Trix: sample work seed, advance/grant/suspend/transfer RPCs, transition follow-ups.

create table if not exists public.admin_transition_rules (
  id uuid primary key default gen_random_uuid(),
  work_type text not null,
  from_stop_id text not null,
  trigger_event text not null default 'advance',
  child_work_type text,
  child_title text,
  relation text not null default 'follow_up',
  required boolean not null default false,
  duplicate_key text,
  created_at timestamptz not null default now()
);
create unique index if not exists admin_transition_rules_dup_uidx
  on public.admin_transition_rules (work_type, from_stop_id, trigger_event, duplicate_key)
  where duplicate_key is not null;

create table if not exists public.admin_followup_jobs (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.admin_work_items(id) on delete cascade,
  rule_id uuid references public.admin_transition_rules(id),
  idempotency_key text not null unique,
  status text not null default 'pending'
    check (status in ('pending','done','failed')),
  error text,
  attempts int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.admin_transition_rules enable row level security;
alter table public.admin_followup_jobs enable row level security;

drop policy if exists admin_transition_rules_select on public.admin_transition_rules;
create policy admin_transition_rules_select on public.admin_transition_rules
  for select to authenticated using (app.is_platform_staff() or exists (select 1 from app.admin_roots_for(auth.uid())));

drop policy if exists admin_followup_jobs_select on public.admin_followup_jobs;
create policy admin_followup_jobs_select on public.admin_followup_jobs
  for select to authenticated
  using (
    exists (
      select 1 from admin_work_items w
      where w.id = work_id
        and (w.org_node_id is null or app.in_admin_scope(w.org_node_id, true) or app.is_platform_staff())
    )
  );

-- Scope profile for UI
create or replace function public.admin_trix_my_scope()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  roots jsonb;
  is_plat boolean;
begin
  if uid is null then
    return jsonb_build_object('signed_in', false, 'can_access', false);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'name', n.name, 'kind', n.kind)), '[]'::jsonb)
  into roots
  from app.admin_roots_for(uid) r
  join org_nodes n on n.id = r.root_id;
  is_plat := exists (
    select 1 from platform_staff ps
    where ps.user_id = uid and ps.role = 'platform_admin' and ps.revoked_at is null
  );
  return jsonb_build_object(
    'signed_in', true,
    'can_access', jsonb_array_length(roots) > 0 or is_plat,
    'is_platform', is_plat,
    'roots', roots
  );
end;
$$;
revoke all on function public.admin_trix_my_scope() from public, anon;
grant execute on function public.admin_trix_my_scope() to authenticated;

-- Enrich list with branch name
create or replace function public.admin_trix_list(
  p_include_descendants boolean default true,
  p_branch_node_id uuid default null,
  p_category text default 'sample'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  rows jsonb;
begin
  if uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if not exists (select 1 from app.admin_roots_for(uid))
     and not exists (
       select 1 from platform_staff ps
       where ps.user_id = uid and ps.role = 'platform_admin' and ps.revoked_at is null
     ) then
    raise exception 'No admin authority' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(x.obj order by x.updated_at desc), '[]'::jsonb)
  into rows
  from (
    select
      w.updated_at,
      jsonb_build_object(
        'id', w.id,
        'work_type', w.work_type,
        'subject_label', w.subject_label,
        'title', w.title,
        'owner_user_id', w.owner_user_id,
        'owner_label', coalesce(w.facts->>'owner_label', 'System Admin'),
        'current_stop', w.current_stop,
        'stages', w.stages,
        'blocked_stops', w.blocked_stops,
        'outcome', w.outcome,
        'parent_work_id', w.parent_work_id,
        'source_ref', w.source_ref,
        'facts', w.facts,
        'data_category', w.data_category,
        'org_node_id', w.org_node_id,
        'branch', coalesce(n.name, w.facts->>'branch'),
        'next_action', w.facts->>'next_action',
        'updated_at', w.updated_at
      ) as obj
    from admin_work_items w
    left join org_nodes n on n.id = w.org_node_id
    where w.data_category = coalesce(nullif(p_category, ''), 'sample')
      and (
        w.org_node_id is null
        or app.in_admin_scope(w.org_node_id, p_include_descendants)
        or exists (
          select 1 from platform_staff ps
          where ps.user_id = uid and ps.role = 'platform_admin' and ps.revoked_at is null
        )
      )
      and (
        p_branch_node_id is null
        or w.org_node_id = p_branch_node_id
        or (p_include_descendants and w.org_node_id in (select id from app.org_node_descendants(p_branch_node_id)))
      )
  ) x;
  return jsonb_build_object('items', rows);
end;
$$;

-- Run transition rules after a successful advance
create or replace function app.admin_run_transition_rules(
  p_work_id uuid,
  p_from_stop_id text,
  p_event text,
  p_idempotency_base text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  w admin_work_items%rowtype;
  r admin_transition_rules%rowtype;
  child_id uuid;
  job_key text;
  created int := 0;
begin
  select * into w from admin_work_items where id = p_work_id;
  if not found then return jsonb_build_object('created', 0); end if;

  for r in
    select * from admin_transition_rules
    where work_type = w.work_type
      and from_stop_id = p_from_stop_id
      and trigger_event = p_event
  loop
    job_key := p_idempotency_base || ':' || r.id::text;
    if exists (select 1 from admin_followup_jobs where idempotency_key = job_key and status = 'done') then
      continue;
    end if;

    insert into admin_followup_jobs (work_id, rule_id, idempotency_key, status, attempts)
    values (p_work_id, r.id, job_key, 'pending', 1)
    on conflict (idempotency_key) do update
      set attempts = admin_followup_jobs.attempts + 1,
          updated_at = now()
    where admin_followup_jobs.status <> 'done';

    if r.child_work_type is not null then
      if r.duplicate_key is not null and exists (
        select 1 from admin_work_related rel
        where rel.work_id = p_work_id
          and rel.related_kind = 'child_work'
          and rel.related_id = r.duplicate_key
      ) then
        update admin_followup_jobs set status = 'done', updated_at = now() where idempotency_key = job_key;
        continue;
      end if;

      child_id := gen_random_uuid();
      insert into admin_work_items (
        id, tenant_id, org_node_id, work_type, subject_label, title,
        owner_user_id, current_stop, stages, source_ref, facts, parent_work_id, data_category
      )
      values (
        child_id,
        w.tenant_id,
        w.org_node_id,
        r.child_work_type,
        w.subject_label,
        coalesce(r.child_title, r.child_work_type),
        w.owner_user_id,
        0,
        '[{"id":"requested","label":"Requested"},{"id":"received","label":"Received"},{"id":"accepted","label":"Accepted"}]'::jsonb,
        w.source_ref || jsonb_build_object('parentWorkId', w.id::text),
        jsonb_build_object(
          'owner_label', w.facts->>'owner_label',
          'branch', w.facts->>'branch',
          'next_action', 'Request documents',
          'required', case when r.required then 'yes' else 'no' end,
          'automation', 'transition_rule'
        ),
        w.id,
        w.data_category
      );

      insert into admin_work_related (work_id, stop_id, related_kind, related_id, label, required, status)
      values (
        w.id,
        p_from_stop_id,
        'child_work',
        coalesce(r.duplicate_key, child_id::text),
        coalesce(r.child_title, 'Follow-up'),
        r.required,
        'open'
      )
      on conflict (work_id, related_kind, related_id) do nothing;

      created := created + 1;
    end if;

    update admin_followup_jobs set status = 'done', updated_at = now() where idempotency_key = job_key;
  end loop;

  return jsonb_build_object('created', created);
end;
$$;

create or replace function public.admin_trix_advance(
  p_work_id uuid,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  w admin_work_items%rowtype;
  from_idx int;
  from_stop_id text;
  v_stages jsonb;
  stage_count int;
  key text;
  auto jsonb;
begin
  if uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  select * into w from admin_work_items where id = p_work_id for update;
  if not found then raise exception 'Work not found' using errcode = 'P0002'; end if;
  if w.org_node_id is not null
     and not app.in_admin_scope(w.org_node_id, true)
     and not exists (select 1 from platform_staff ps where ps.user_id = uid and ps.role = 'platform_admin' and ps.revoked_at is null) then
    raise exception 'Out of scope' using errcode = '42501';
  end if;
  if w.outcome is not null then
    return jsonb_build_object('ok', true, 'duplicate', true, 'item', to_jsonb(w));
  end if;

  key := coalesce(nullif(p_idempotency_key, ''), 'advance:' || p_work_id::text || ':' || w.current_stop::text);
  if exists (select 1 from admin_work_transitions where idempotency_key = key) then
    select * into w from admin_work_items where id = p_work_id;
    return jsonb_build_object('ok', true, 'duplicate', true, 'item', to_jsonb(w));
  end if;

  v_stages := w.stages;
  stage_count := jsonb_array_length(v_stages);
  from_idx := w.current_stop;
  from_stop_id := v_stages->from_idx->>'id';

  if from_idx >= stage_count - 1 then
    return jsonb_build_object('ok', true, 'item', to_jsonb(w), 'message', 'Already at terminal stop');
  end if;

  insert into admin_work_transitions (work_id, from_stop, to_stop, actor_user_id, idempotency_key)
  values (p_work_id, from_idx, from_idx + 1, uid, key);

  update admin_work_items
  set current_stop = from_idx + 1,
      facts = facts || jsonb_build_object(
        'lastActor', uid::text,
        'lastTransitionAt', now(),
        'next_action', case when from_idx + 1 >= stage_count - 1 then '-' else coalesce(facts->>'next_action', v_stages->(from_idx+1)->>'label') end
      ),
      updated_at = now()
  where id = p_work_id;

  auto := app.admin_run_transition_rules(p_work_id, from_stop_id, 'advance', key);

  select * into w from admin_work_items where id = p_work_id;
  return jsonb_build_object('ok', true, 'duplicate', false, 'item', to_jsonb(w), 'automation', auto);
end;
$$;
revoke all on function public.admin_trix_advance(uuid, text) from public, anon;
grant execute on function public.admin_trix_advance(uuid, text) to authenticated;

create or replace function public.admin_trix_grant_delegation(
  p_work_id uuid,
  p_grantee_user_id uuid default null,
  p_authority_root_id uuid default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  w admin_work_items%rowtype;
  root_id uuid;
  grantee uuid;
  key text;
  grant_id uuid;
  from_stop_id text;
  auto jsonb;
begin
  if uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if uid = p_grantee_user_id then
    raise exception 'Cannot self-escalate' using errcode = '42501';
  end if;

  select * into w from admin_work_items where id = p_work_id for update;
  if not found then raise exception 'Work not found' using errcode = 'P0002'; end if;
  if w.work_type <> 'admin_delegation' then
    raise exception 'Not a delegation work item' using errcode = '22023';
  end if;

  -- Must be at Confirm scope (index 1)
  if w.current_stop <> 1 then
    raise exception 'Grant only at Confirm scope' using errcode = '22023';
  end if;

  root_id := coalesce(
    p_authority_root_id,
    nullif(w.source_ref->>'authorityRoot', '')::uuid,
    w.org_node_id
  );
  if root_id is null then raise exception 'Authority root required' using errcode = '22023'; end if;

  if not app.in_admin_scope(root_id, true)
     and not exists (select 1 from platform_staff ps where ps.user_id = uid and ps.role = 'platform_admin' and ps.revoked_at is null) then
    raise exception 'Cannot delegate beyond grantor authority' using errcode = '42501';
  end if;

  key := coalesce(nullif(p_idempotency_key, ''), 'grant:' || p_work_id::text);
  if exists (select 1 from admin_work_transitions where idempotency_key = key || ':transition')
     or exists (select 1 from admin_authority_grants where idempotency_key = key) then
    select * into w from admin_work_items where id = p_work_id;
    return jsonb_build_object('ok', true, 'duplicate', true, 'item', to_jsonb(w));
  end if;

  grantee := coalesce(p_grantee_user_id, nullif(w.source_ref->>'userId', '')::uuid);
  -- Sample journeys may lack a real auth user; record grant when grantee exists, else facts-only.
  if grantee is not null and exists (select 1 from auth.users where id = grantee) then
    insert into admin_authority_grants (
      id, user_id, role, authority_root_id, granted_by, effective_from, idempotency_key
    ) values (
      gen_random_uuid(), grantee, 'system_admin', root_id, uid, current_date, key
    )
    returning id into grant_id;
  else
    grant_id := gen_random_uuid();
  end if;

  update admin_work_items
  set facts = facts || jsonb_build_object(
    'grantId', coalesce(grant_id::text, key),
    'grantor', uid::text,
    'grantedAt', now(),
    'next_action', '-'
  ),
  updated_at = now()
  where id = p_work_id;

  insert into admin_work_related (work_id, stop_id, related_kind, related_id, label, status)
  values (p_work_id, 'confirm_scope', 'authority_grant', coalesce(grant_id::text, key), 'Effective access assignment', 'granted')
  on conflict (work_id, related_kind, related_id) do nothing;

  from_stop_id := w.stages->w.current_stop->>'id';
  insert into admin_work_transitions (work_id, from_stop, to_stop, actor_user_id, idempotency_key)
  values (p_work_id, w.current_stop, jsonb_array_length(w.stages) - 1, uid, key || ':transition')
  on conflict (idempotency_key) do nothing;

  update admin_work_items
  set current_stop = jsonb_array_length(stages) - 1, updated_at = now()
  where id = p_work_id;

  auto := app.admin_run_transition_rules(p_work_id, from_stop_id, 'grant', key);

  select * into w from admin_work_items where id = p_work_id;
  return jsonb_build_object('ok', true, 'duplicate', false, 'grant_id', grant_id, 'item', to_jsonb(w), 'automation', auto);
end;
$$;
revoke all on function public.admin_trix_grant_delegation(uuid, uuid, uuid, text) from public, anon;
grant execute on function public.admin_trix_grant_delegation(uuid, uuid, uuid, text) to authenticated;

create or replace function public.admin_trix_suspend_membership(
  p_work_id uuid,
  p_reason text,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  w admin_work_items%rowtype;
  key text;
begin
  if uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Reason required' using errcode = '22023'; end if;

  select * into w from admin_work_items where id = p_work_id for update;
  if not found then raise exception 'Work not found' using errcode = 'P0002'; end if;
  if w.work_type <> 'membership_suspension' then
    raise exception 'Not a membership suspension item' using errcode = '22023';
  end if;
  if w.org_node_id is not null and not app.in_admin_scope(w.org_node_id, true)
     and not exists (select 1 from platform_staff ps where ps.user_id = uid and ps.role = 'platform_admin' and ps.revoked_at is null) then
    raise exception 'Out of scope' using errcode = '42501';
  end if;

  key := coalesce(nullif(p_idempotency_key, ''), 'suspend:' || p_work_id::text);
  if exists (select 1 from admin_work_transitions where idempotency_key = key) then
    select * into w from admin_work_items where id = p_work_id;
    return jsonb_build_object('ok', true, 'duplicate', true, 'item', to_jsonb(w));
  end if;

  insert into admin_work_transitions (work_id, from_stop, to_stop, actor_user_id, evidence_ref, idempotency_key)
  values (p_work_id, w.current_stop, jsonb_array_length(w.stages) - 1, uid, p_reason, key);

  update admin_work_items
  set current_stop = jsonb_array_length(stages) - 1,
      facts = facts || jsonb_build_object(
        'suspendReason', p_reason,
        'suspendedAt', now(),
        'target', coalesce(facts->>'target', 'membership'),
        'next_action', '-'
      ),
      updated_at = now()
  where id = p_work_id;

  insert into audit_events (tenant_id, actor_type, actor_id, action, entity_table, entity_id, actor_scope)
  values (
    w.tenant_id, 'user', uid::text, 'admin.membership_suspended', 'admin_work_items', p_work_id, 'platform'
  );

  select * into w from admin_work_items where id = p_work_id;
  return jsonb_build_object('ok', true, 'duplicate', false, 'item', to_jsonb(w));
end;
$$;
revoke all on function public.admin_trix_suspend_membership(uuid, text, text) from public, anon;
grant execute on function public.admin_trix_suspend_membership(uuid, text, text) to authenticated;

create or replace function public.admin_trix_transfer_client(
  p_work_id uuid,
  p_effective_date date,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  w admin_work_items%rowtype;
  key text;
begin
  if uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  select * into w from admin_work_items where id = p_work_id for update;
  if not found then raise exception 'Work not found' using errcode = 'P0002'; end if;
  if w.work_type <> 'client_transfer' then
    raise exception 'Not a client transfer item' using errcode = '22023';
  end if;

  key := coalesce(nullif(p_idempotency_key, ''), 'transfer:' || p_work_id::text || ':' || p_effective_date::text);
  if exists (select 1 from admin_work_transitions where idempotency_key = key) then
    select * into w from admin_work_items where id = p_work_id;
    return jsonb_build_object('ok', true, 'duplicate', true, 'item', to_jsonb(w));
  end if;

  insert into admin_work_transitions (work_id, from_stop, to_stop, actor_user_id, evidence_ref, idempotency_key)
  values (p_work_id, w.current_stop, jsonb_array_length(w.stages) - 1, uid, p_effective_date::text, key);

  update admin_work_items
  set current_stop = jsonb_array_length(stages) - 1,
      facts = facts || jsonb_build_object(
        'effectiveDate', p_effective_date,
        'transferredAt', now(),
        'clientIdUnchanged', true,
        'next_action', '-'
      ),
      updated_at = now()
  where id = p_work_id;

  insert into admin_work_related (work_id, stop_id, related_kind, related_id, label, status)
  values
    (p_work_id, 'handover', 'assignment_prior', coalesce(w.facts->>'fromBroker', 'prior'), 'Prior servicing broker', 'ended'),
    (p_work_id, 'handover', 'assignment_successor', coalesce(w.facts->>'toBroker', 'successor'), 'New servicing broker', 'active')
  on conflict (work_id, related_kind, related_id) do nothing;

  select * into w from admin_work_items where id = p_work_id;
  return jsonb_build_object('ok', true, 'duplicate', false, 'item', to_jsonb(w));
end;
$$;
revoke all on function public.admin_trix_transfer_client(uuid, date, text) from public, anon;
grant execute on function public.admin_trix_transfer_client(uuid, date, text) to authenticated;

-- Transition rules: evidence follow-up when leaving verified on broker onboarding
insert into admin_transition_rules (id, work_type, from_stop_id, trigger_event, child_work_type, child_title, relation, required, duplicate_key)
values
  ('c0000000-0000-4000-8000-00000000f001', 'broker_onboarding', 'verified', 'advance', 'broker_onboarding', 'Evidence follow-up · proof of appointment', 'follow_up', true, 'evidence-required'),
  ('c0000000-0000-4000-8000-00000000f002', 'admin_delegation', 'confirm_scope', 'grant', null, null, 'grant_link', false, 'grant-only')
on conflict (id) do nothing;

-- Sample work seed (stable IDs)
do $$
declare
  v_org uuid := 'a0000000-0000-4000-8000-000000000001';
  v_benoni uuid := 'c0000000-0000-4000-8000-00000000a011';
  v_sandton uuid := 'c0000000-0000-4000-8000-00000000a021';
  v_uid uuid := 'e9fe3759-ee60-4cad-98e4-e073f0b551b3';
begin
  if not exists (select 1 from org_nodes where id = v_benoni) then return; end if;

  insert into admin_work_items (id, tenant_id, org_node_id, work_type, subject_label, title, owner_user_id, current_stop, stages, source_ref, facts, data_category) values
  ('c0000000-0000-4000-8000-00000000b001', v_org, v_benoni, 'broker_onboarding', 'Yusuf Khan', 'Broker onboarding', v_uid, 2,
    '[{"id":"invited","label":"Invited"},{"id":"verified","label":"Verified"},{"id":"assign_team","label":"Assign team"},{"id":"active","label":"Active"}]'::jsonb,
    '{"personId":"sample-yusuf"}'::jsonb,
    '{"owner_label":"Naledi Khumalo","branch":"Benoni","next_action":"Assign team","brokerage":"East Rand Cover"}'::jsonb, 'sample'),
  ('c0000000-0000-4000-8000-00000000b002', v_org, v_benoni, 'admin_delegation', 'Naledi Khumalo', 'Admin delegation', v_uid, 1,
    '[{"id":"nominated","label":"Nominated"},{"id":"confirm_scope","label":"Confirm scope"},{"id":"granted","label":"Granted"}]'::jsonb,
    '{"authorityRoot":"c0000000-0000-4000-8000-00000000a011"}'::jsonb,
    '{"owner_label":"Clinton Reddy","branch":"Benoni","next_action":"Review scope","authorityRoot":"Benoni branch","includeDescendants":"yes"}'::jsonb, 'sample'),
  ('c0000000-0000-4000-8000-00000000b003', v_org, v_benoni, 'client_transfer', 'Mokoena Logistics', 'Client transfer', v_uid, 2,
    '[{"id":"requested","label":"Requested"},{"id":"review","label":"Review"},{"id":"handover","label":"Handover"},{"id":"transferred","label":"Transferred"}]'::jsonb,
    '{"businessProfileId":"sample-mokoena"}'::jsonb,
    '{"owner_label":"Thabo Dlamini","branch":"Benoni","next_action":"Review handover","fromBroker":"Ayanda Nkosi","toBroker":"Thabo Dlamini","effectiveDate":"2026-12-01"}'::jsonb, 'sample'),
  ('c0000000-0000-4000-8000-00000000b004', v_org, v_benoni, 'team_setup', 'East Rand Team', 'Team setup', v_uid, 1,
    '[{"id":"created","label":"Created"},{"id":"appoint_lead","label":"Appoint lead"},{"id":"ready","label":"Ready"}]'::jsonb,
    '{"teamId":"team-east-rand"}'::jsonb,
    '{"owner_label":"Naledi Khumalo","branch":"Benoni","next_action":"Appoint lead"}'::jsonb, 'sample'),
  ('c0000000-0000-4000-8000-00000000b005', v_org, v_benoni, 'membership_suspension', 'Sam Jacobs', 'Membership suspension', v_uid, 1,
    '[{"id":"requested","label":"Requested"},{"id":"review_impact","label":"Review impact"},{"id":"suspended","label":"Suspended"}]'::jsonb,
    '{"membershipId":"mem-sam-benoni"}'::jsonb,
    '{"owner_label":"Naledi Khumalo","branch":"Benoni","next_action":"Review impact","target":"Benoni membership only","otherMembership":"Sandton membership remains active"}'::jsonb, 'sample'),
  ('c0000000-0000-4000-8000-00000000b006', v_org, v_sandton, 'deletion', 'Unused invitation', 'Deletion', v_uid, 1,
    '[{"id":"requested","label":"Requested"},{"id":"check_links","label":"Check links"},{"id":"deleted","label":"Deleted"}]'::jsonb,
    '{"invitationId":"inv-unused-01"}'::jsonb,
    '{"owner_label":"Clinton Reddy","branch":"Sandton","next_action":"Check links"}'::jsonb, 'sample'),
  ('c0000000-0000-4000-8000-00000000b007', v_org, v_sandton, 'broker_onboarding', 'Lerato Molefe', 'Broker onboarding', v_uid, 1,
    '[{"id":"invited","label":"Invited"},{"id":"verified","label":"Verified"},{"id":"assign_team","label":"Assign team"},{"id":"active","label":"Active"}]'::jsonb,
    '{"personId":"sample-lerato"}'::jsonb,
    '{"owner_label":"Thabo Dlamini","branch":"Sandton","next_action":"Verify documents"}'::jsonb, 'sample'),
  ('c0000000-0000-4000-8000-00000000b008', v_org, v_sandton, 'admin_delegation', 'Pieter Botha', 'Admin delegation', v_uid, 0,
    '[{"id":"nominated","label":"Nominated"},{"id":"confirm_scope","label":"Confirm scope"},{"id":"granted","label":"Granted"}]'::jsonb,
    '{"authorityRoot":"c0000000-0000-4000-8000-00000000a021"}'::jsonb,
    '{"owner_label":"Clinton Reddy","branch":"Sandton","next_action":"Confirm nomination"}'::jsonb, 'sample'),
  ('c0000000-0000-4000-8000-00000000b009', v_org, v_sandton, 'client_transfer', 'Ubuntu Foods', 'Client transfer', v_uid, 1,
    '[{"id":"requested","label":"Requested"},{"id":"review","label":"Review"},{"id":"handover","label":"Handover"},{"id":"transferred","label":"Transferred"}]'::jsonb,
    '{"businessProfileId":"sample-ubuntu"}'::jsonb,
    '{"owner_label":"Thabo Dlamini","branch":"Sandton","next_action":"Review"}'::jsonb, 'sample'),
  ('c0000000-0000-4000-8000-00000000b00a', v_org, v_sandton, 'team_setup', 'Sandton Retail Team', 'Team setup', v_uid, 0,
    '[{"id":"created","label":"Created"},{"id":"appoint_lead","label":"Appoint lead"},{"id":"ready","label":"Ready"}]'::jsonb,
    '{"teamId":"team-sandton-retail"}'::jsonb,
    '{"owner_label":"Clinton Reddy","branch":"Sandton","next_action":"Appoint lead"}'::jsonb, 'sample'),
  ('c0000000-0000-4000-8000-00000000b00b', v_org, null, 'ownership_assignment', 'Unassigned person · Zanele Dube', 'Ownership assignment', v_uid, 0,
    '[{"id":"unassigned","label":"Unassigned"},{"id":"propose_branch","label":"Propose branch"},{"id":"assigned","label":"Assigned"}]'::jsonb,
    '{"personId":"sample-zanele"}'::jsonb,
    '{"owner_label":"Clinton Reddy","next_action":"Assign owning branch","note":"No owning branch"}'::jsonb, 'sample'),
  ('c0000000-0000-4000-8000-00000000b00c', v_org, v_benoni, 'broker_onboarding', 'Yusuf Khan · proof of appointment', 'Evidence follow-up', v_uid, 0,
    '[{"id":"requested","label":"Requested"},{"id":"received","label":"Received"},{"id":"accepted","label":"Accepted"}]'::jsonb,
    '{"personId":"sample-yusuf","parentWorkId":"c0000000-0000-4000-8000-00000000b001"}'::jsonb,
    '{"owner_label":"Naledi Khumalo","branch":"Benoni","next_action":"Request documents","required":"yes"}'::jsonb, 'sample')
  on conflict (id) do update set
    subject_label = excluded.subject_label,
    title = excluded.title,
    facts = excluded.facts,
    updated_at = now();

  update admin_work_items
  set parent_work_id = 'c0000000-0000-4000-8000-00000000b001'
  where id = 'c0000000-0000-4000-8000-00000000b00c';
end $$;
