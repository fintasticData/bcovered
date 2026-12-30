-- Include already insured items that belong to the same signed-in customer email.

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

  select * into v_item from public.insured_items where id = p_item_id and status <> 'removed';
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

revoke all on function public.customer_profile_items() from public, anon;
revoke all on function public.customer_profile_save_item(uuid, jsonb) from public, anon;
grant execute on function public.customer_profile_items() to authenticated;
grant execute on function public.customer_profile_save_item(uuid, jsonb) to authenticated;
