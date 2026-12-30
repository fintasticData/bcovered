-- Visible unread mail count for the signed-in member, with the mail-alert setting.

create or replace function public.profile_unread_mail()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_mb public.mailbox_instances;
  v_count int := 0;
  v_on boolean := true;
  v_customer uuid;
  v_client jsonb;
begin
  if uid is null then perform app.profile_fail('Sign in first.'); end if;
  select * into v_mb
    from public.mailbox_instances
   where owner_id = uid and kind = 'provisioned'
   limit 1;
  if v_mb.id is not null then
    select count(*)::int into v_count
      from public.message_refs
     where mailbox_id = v_mb.id
       and coalesce(folder, 'inbox') = 'inbox'
       and read_at is null;
  end if;
  v_client := app.profile_identity();
  v_customer := (v_client ->> 'customer_id')::uuid;
  if v_customer is not null then
    select coalesce(mail_alerts, true) into v_on
      from public.customer_profile_prefs
     where customer_id = v_customer;
  end if;
  return jsonb_build_object('unread', coalesce(v_count, 0), 'mailAlerts', coalesce(v_on, true));
end;
$$;

revoke all on function public.profile_unread_mail() from public, anon;
grant execute on function public.profile_unread_mail() to authenticated;
