-- Profile My items: the same insured_items register used by My Page.
-- Adding an item stores it as awaiting cover so quotes can use it.
-- Already insured items stay on the list.

create or replace function app.profile_item_label(p_type text, p_label text, p_details jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    nullif(trim(p_label), ''),
    case p_type
      when 'vehicle' then nullif(trim(concat_ws(' ', p_details ->> 'vehicleYear', p_details ->> 'vehicleMake', p_details ->> 'vehicleModel')), '')
      when 'contents' then 'Home contents'
      when 'building' then coalesce(nullif(trim(p_details ->> 'address'), ''), 'Building')
      when 'pet' then 'Pet'
      else 'Item'
    end,
    'Item'
  );
$$;

create or replace function app.profile_json_item(p_item public.insured_items)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_item.id,
    'itemType', p_item.item_type,
    'status', p_item.status,
    'label', app.profile_item_label(p_item.item_type, p_item.display_label, coalesce(p_item.details, '{}'::jsonb)),
    'details', coalesce(p_item.details, '{}'::jsonb)
  );
$$;

create or replace function app.profile_seed_my_items(p_customer uuid, p_person uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_answers jsonb := '{}'::jsonb;
  v_category text := 'live';
  v_tenant uuid := 'a0000000-0000-4000-8000-000000000001';
  v_item uuid;
  rec record;
begin
  if p_person is null then return; end if;

  select coalesce(data_category, 'live') into v_category from public.persons where id = p_person;
  select answers into v_answers from public.customer_profile_drafts where customer_id = p_customer;
  v_answers := coalesce(v_answers, '{}'::jsonb);

  if (v_answers ? 'vehicleMake' or v_answers ? 'vehicleYear')
     and not exists (
       select 1 from public.insured_items
        where person_id = p_person and data_category = v_category
          and item_type = 'vehicle' and status <> 'removed'
     ) then
    insert into public.insured_items (tenant_id, data_category, person_id, item_type, status, display_label, details)
    values (
      v_tenant, v_category, p_person, 'vehicle', 'awaiting_cover',
      app.profile_item_label('vehicle', null, v_answers),
      v_answers
    );
  elsif v_answers ? 'vehicleMake' then
    update public.insured_items
       set details = v_answers || coalesce(details, '{}'::jsonb),
           display_label = app.profile_item_label('vehicle', display_label, v_answers || coalesce(details, '{}'::jsonb)),
           updated_at = now()
     where id = (
       select id from public.insured_items
        where person_id = p_person and data_category = v_category
          and item_type = 'vehicle' and status = 'awaiting_cover'
          and coalesce(details ->> 'vehicleMake', '') = ''
        order by updated_at desc
        limit 1
     );
  end if;

  if (v_answers ? 'bedrooms' or v_answers ? 'areaType')
     and not exists (
       select 1 from public.insured_items
        where person_id = p_person and data_category = v_category
          and item_type = 'contents' and status <> 'removed'
     ) then
    insert into public.insured_items (tenant_id, data_category, person_id, item_type, status, display_label, details)
    values (v_tenant, v_category, p_person, 'contents', 'awaiting_cover', 'Home contents', v_answers);
  end if;

  if v_answers ? 'buildingValue'
     and not exists (
       select 1 from public.insured_items
        where person_id = p_person and data_category = v_category
          and item_type = 'building' and status <> 'removed'
     ) then
    insert into public.insured_items (tenant_id, data_category, person_id, item_type, status, display_label, details)
    values (
      v_tenant, v_category, p_person, 'building', 'awaiting_cover',
      app.profile_item_label('building', null, v_answers),
      v_answers
    );
  end if;

  for rec in
    select p.id, p.name, p.species, p.breed, p.insured_item_id, p.data_category
      from public.pets p
     where p.customer_id = p_customer
       and p.archived_at is null
  loop
    if rec.insured_item_id is not null
       and exists (
         select 1 from public.insured_items i
          where i.id = rec.insured_item_id and i.status <> 'removed'
       ) then
      continue;
    end if;

    insert into public.insured_items (tenant_id, data_category, person_id, item_type, status, display_label, details)
    values (
      v_tenant, v_category, p_person, 'pet', 'awaiting_cover', rec.name,
      jsonb_strip_nulls(jsonb_build_object(
        'pet_id', rec.id,
        'source', 'pets',
        'species', rec.species,
        'breed', rec.breed
      ))
    )
    returning id into v_item;

    update public.pets set insured_item_id = v_item, updated_at = now() where id = rec.id;
  end loop;
end;
$$;

create or replace function public.customer_profile_items()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client jsonb;
  v_customer uuid;
  v_person uuid;
  v_category text := 'live';
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  v_client := app.profile_identity();
  v_customer := (v_client ->> 'customer_id')::uuid;
  v_person := (v_client ->> 'person_id')::uuid;
  if v_customer is null then perform app.profile_fail('Open a customer profile to continue.'); end if;
  if v_person is null then return '[]'::jsonb; end if;

  perform app.profile_seed_my_items(v_customer, v_person);

  return coalesce((
    select jsonb_agg(app.profile_json_item(i) order by
      case i.status when 'covered' then 0 else 1 end,
      case i.item_type when 'vehicle' then 1 when 'contents' then 2 when 'building' then 3 when 'pet' then 4 else 5 end,
      i.display_label, i.created_at)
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
  ), '[]'::jsonb);
end;
$$;

create or replace function public.customer_profile_add_item(p_item_type text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client jsonb;
  v_person uuid;
  v_category text := 'live';
  v_item public.insured_items;
  v_label text;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if p_item_type not in ('vehicle', 'contents', 'building', 'equipment') then
    perform app.profile_fail('Choose what you want to add.');
  end if;
  v_client := app.profile_identity();
  v_person := (v_client ->> 'person_id')::uuid;
  if v_person is null then perform app.profile_fail('Open a customer profile to add an item.'); end if;
  select coalesce(data_category, 'live') into v_category from public.persons where id = v_person;

  v_label := case p_item_type
    when 'vehicle' then 'New vehicle'
    when 'contents' then 'Home contents'
    when 'building' then 'Building'
    else 'New item'
  end;

  insert into public.insured_items (tenant_id, data_category, person_id, item_type, status, display_label, details)
  values ('a0000000-0000-4000-8000-000000000001', v_category, v_person, p_item_type, 'awaiting_cover', v_label, '{}'::jsonb)
  returning * into v_item;

  return app.profile_json_item(v_item);
end;
$$;

create or replace function public.customer_profile_save_item(p_item_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client jsonb;
  v_customer uuid;
  v_person uuid;
  v_item public.insured_items;
  v_label text;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if p_item_id is null or p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    perform app.profile_fail('Please check the details and try again.');
  end if;
  v_client := app.profile_identity();
  v_customer := (v_client ->> 'customer_id')::uuid;
  v_person := (v_client ->> 'person_id')::uuid;
  if v_person is null then perform app.profile_fail('Open a customer profile to save details.'); end if;
  if not exists (
    select 1
      from public.insured_items i
     where i.id = p_item_id
       and i.status <> 'removed'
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
  ) then
    perform app.profile_fail('That item is not on your list.');
  end if;

  select * into v_item
    from public.insured_items
   where id = p_item_id
     and status <> 'removed';
  if v_item.id is null then perform app.profile_fail('That item is not on your list.'); end if;
  if v_item.item_type = 'pet' then perform app.profile_fail('Update this pet in My Pets.'); end if;

  v_label := case v_item.item_type
    when 'vehicle' then coalesce(
      nullif(trim(concat_ws(' ', p_answers ->> 'vehicleYear', p_answers ->> 'vehicleMake', p_answers ->> 'vehicleModel')), ''),
      v_item.display_label
    )
    when 'contents' then coalesce(nullif(trim(p_answers ->> 'address'), ''), 'Home contents')
    when 'building' then coalesce(nullif(trim(p_answers ->> 'address'), ''), v_item.display_label, 'Building')
    else coalesce(nullif(trim(p_answers ->> 'itemName'), ''), v_item.display_label, 'Item')
  end;

  update public.insured_items
     set details = coalesce(details, '{}'::jsonb) || p_answers,
         display_label = v_label,
         updated_at = now()
   where id = v_item.id
   returning * into v_item;

  if v_item.item_type in ('vehicle', 'contents', 'building') then
    insert into public.customer_profile_drafts (customer_id, tenant_id, answers)
    values (v_customer, 'a0000000-0000-4000-8000-000000000001', p_answers)
    on conflict (customer_id) do update
      set answers = public.customer_profile_drafts.answers || excluded.answers,
          updated_at = now();
  end if;

  return app.profile_json_item(v_item);
end;
$$;

create or replace function public.customer_profile_save_answers(p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client jsonb;
  v_customer uuid;
  v_person uuid;
  v_merged jsonb;
  v_category text := 'live';
  v_item uuid;
begin
  if auth.uid() is null then perform app.profile_fail('Sign in first.'); end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then perform app.profile_fail('Please check the details and try again.'); end if;
  v_client := app.profile_identity();
  v_customer := (v_client ->> 'customer_id')::uuid;
  v_person := (v_client ->> 'person_id')::uuid;
  if v_customer is null then perform app.profile_fail('Open a customer profile to save details.'); end if;

  insert into public.customer_profile_drafts (customer_id, tenant_id, answers)
  values (v_customer, 'a0000000-0000-4000-8000-000000000001', p_answers)
  on conflict (customer_id) do update
    set answers = public.customer_profile_drafts.answers || excluded.answers,
        updated_at = now()
  returning answers into v_merged;

  if v_person is not null then
    select coalesce(data_category, 'live') into v_category from public.persons where id = v_person;
    perform app.profile_seed_my_items(v_customer, v_person);

    if v_merged ? 'vehicleMake' or v_merged ? 'vehicleYear' then
      select id into v_item
        from public.insured_items
       where person_id = v_person and data_category = v_category
         and item_type = 'vehicle' and status = 'awaiting_cover'
       order by updated_at desc
       limit 1;
      if v_item is null then
        insert into public.insured_items (tenant_id, data_category, person_id, item_type, status, display_label, details)
        values (
          'a0000000-0000-4000-8000-000000000001', v_category, v_person, 'vehicle', 'awaiting_cover',
          app.profile_item_label('vehicle', null, v_merged), v_merged
        );
      else
        update public.insured_items
           set details = coalesce(details, '{}'::jsonb) || v_merged,
               display_label = app.profile_item_label('vehicle', null, v_merged),
               updated_at = now()
         where id = v_item;
      end if;
    end if;

    if v_merged ? 'address' then
      update public.insured_items
         set details = coalesce(details, '{}'::jsonb) || v_merged,
             display_label = case item_type
               when 'contents' then coalesce(nullif(trim(v_merged ->> 'address'), ''), display_label)
               else coalesce(nullif(trim(v_merged ->> 'address'), ''), display_label)
             end,
             updated_at = now()
       where person_id = v_person and data_category = v_category
         and item_type in ('contents', 'building')
         and status = 'awaiting_cover';
    end if;
  end if;

  return v_merged;
end;
$$;

revoke all on function app.profile_item_label(text, text, jsonb) from public, anon, authenticated;
revoke all on function app.profile_json_item(public.insured_items) from public, anon, authenticated;
revoke all on function app.profile_seed_my_items(uuid, uuid) from public, anon, authenticated;
revoke all on function public.customer_profile_items() from public, anon;
revoke all on function public.customer_profile_add_item(text) from public, anon;
revoke all on function public.customer_profile_save_item(uuid, jsonb) from public, anon;
revoke all on function public.customer_profile_save_answers(jsonb) from public, anon;

grant execute on function public.customer_profile_items() to authenticated;
grant execute on function public.customer_profile_add_item(text) to authenticated;
grant execute on function public.customer_profile_save_item(uuid, jsonb) to authenticated;
grant execute on function public.customer_profile_save_answers(jsonb) to authenticated;
