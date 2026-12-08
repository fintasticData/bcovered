-- Helpers so clients can hydrate booking fields without rewriting full page RPCs.
create or replace function public.pc_claim_booking_get(p_claim_id uuid, p_category text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  cat text := coalesce(nullif(p_category, ''), nullif(app.active_category(), 'denied'), 'sample');
  c claims%rowtype;
begin
  select * into c from claims where id = p_claim_id and data_category = cat;
  if not found then select * into c from claims where id = p_claim_id; end if;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'claim_id', c.id,
    'booking_confirmed_at', c.booking_confirmed_at,
    'booking_slot_label', c.booking_slot_label,
    'booking_confirmed_by', c.booking_confirmed_by
  );
end $$;

revoke all on function public.pc_claim_booking_get(uuid, text) from public, anon;
grant execute on function public.pc_claim_booking_get(uuid, text) to authenticated;

create or replace function public.customer_page_claims_json(p_person_id uuid, p_category text)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'reference', c.reference, 'status', c.status,
    'incident_type', c.incident_type, 'incident_at', c.incident_at,
    'next_action', c.next_action, 'customer_update', c.next_action,
    'booking_confirmed_at', c.booking_confirmed_at,
    'booking_slot_label', c.booking_slot_label
  ) order by c.updated_at desc), '[]'::jsonb)
  from claims c
  where c.person_id = p_person_id and c.data_category = p_category;
$$;

grant execute on function public.customer_page_claims_json(uuid, text) to authenticated;

notify pgrst, 'reload schema';
