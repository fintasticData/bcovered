-- Demo conversations for the BCovered tenant. Safe to re-run.

begin;

do $$
declare
  tenant uuid := 'a0000000-0000-4000-8000-000000000001';
  clinton uuid := 'e9fe3759-ee60-4cad-98e4-e073f0b551b3';
  thabo uuid := 'a0000000-0000-4000-8000-000000000201';
  naledi uuid := 'a0000000-0000-4000-8000-000000000202';
  lerato uuid := 'b0000000-0000-4000-8000-000000000001';
  claim uuid := 'e933d8f9-f6d8-48ee-9abb-fb13dbc6cb4e';
  dm_thabo uuid := 'd1000000-0000-4000-8000-000000000001';
  dm_naledi uuid := 'd1000000-0000-4000-8000-000000000002';
  grp uuid := 'd1000000-0000-4000-8000-000000000003';
  claim_chat uuid := 'd1000000-0000-4000-8000-000000000004';
  m1 uuid := 'd2000000-0000-4000-8000-000000000001';
  m2 uuid := 'd2000000-0000-4000-8000-000000000002';
  m3 uuid := 'd2000000-0000-4000-8000-000000000003';
  m4 uuid := 'd2000000-0000-4000-8000-000000000004';
  m5 uuid := 'd2000000-0000-4000-8000-000000000005';
  m6 uuid := 'd2000000-0000-4000-8000-000000000006';
  m7 uuid := 'd2000000-0000-4000-8000-000000000007';
  m8 uuid := 'd2000000-0000-4000-8000-000000000008';
  m9 uuid := 'd2000000-0000-4000-8000-000000000009';
  m10 uuid := 'd2000000-0000-4000-8000-000000000010';
begin
  if not exists (select 1 from public.app_users where id = clinton)
     or not exists (select 1 from public.app_users where id = thabo) then
    raise notice 'Demo chat users are not present; skip seed.';
    return;
  end if;

  insert into public.chat_conversations (
    id, tenant_id, data_category, kind, title, created_by, status, direct_key,
    last_message_at, last_message_preview, meta
  ) values
    (dm_thabo, tenant, 'live', 'direct', 'Thabo Nkosi', clinton, 'active',
     least(clinton::text, thabo::text) || ':' || greatest(clinton::text, thabo::text),
     now() - interval '12 minutes', 'Can we review the insured value on the Fortuner?',
     '{"demo":true}'::jsonb),
    (dm_naledi, tenant, 'live', 'broker', 'Naledi Mokoena', naledi, 'active',
     least(clinton::text, naledi::text) || ':' || greatest(clinton::text, naledi::text),
     now() - interval '2 hours', 'Your January renewal pack is ready to review.',
     '{"demo":true}'::jsonb),
    (grp, tenant, 'live', 'private_group', 'January renewals', clinton, 'active', null,
     now() - interval '40 minutes', 'Please keep policy numbers out of this group.',
     '{"demo":true}'::jsonb),
    (claim_chat, tenant, 'live', 'claim', 'Claim CLM-1002', clinton, 'active', null,
     now() - interval '25 minutes', 'Has the assessor been appointed?',
     '{"demo":true}'::jsonb)
  on conflict (id) do nothing;

  update public.chat_conversations
     set record_table = 'claims', record_id = claim
   where id = claim_chat;

  insert into public.chat_participants (conversation_id, user_id, role, status, last_read_at)
  values
    (dm_thabo, clinton, 'owner', 'active', now() - interval '1 day'),
    (dm_thabo, thabo, 'member', 'active', now() - interval '10 minutes'),
    (dm_naledi, clinton, 'member', 'active', now() - interval '3 hours'),
    (dm_naledi, naledi, 'owner', 'active', now()),
    (grp, clinton, 'owner', 'active', now() - interval '1 hour'),
    (grp, thabo, 'admin', 'active', now()),
    (grp, naledi, 'member', 'active', now()),
    (grp, lerato, 'member', 'active', now()),
    (claim_chat, clinton, 'owner', 'active', now() - interval '1 day'),
    (claim_chat, thabo, 'admin', 'active', now()),
    (claim_chat, naledi, 'member', 'active', now())
  on conflict (conversation_id, user_id) do nothing;

  insert into public.chat_messages (id, tenant_id, conversation_id, sender_id, body, kind, created_at)
  values
    (m1, tenant, dm_thabo, clinton, 'Hi Thabo, can we review the insured value of this vehicle?', 'text', now() - interval '3 hours'),
    (m2, tenant, dm_thabo, thabo, 'Yes. The current Fortuner value is on file. Send the latest retail estimate and I will check it with the insurer.', 'text', now() - interval '2 hours'),
    (m3, tenant, dm_thabo, clinton, 'Can we review the insured value on the Fortuner?', 'text', now() - interval '12 minutes'),
    (m4, tenant, dm_naledi, naledi, 'Your January renewal pack is ready to review. Open Quotes when you want to compare.', 'text', now() - interval '2 hours'),
    (m5, tenant, grp, clinton, 'January renewals — please keep personal policy numbers out of this group.', 'text', now() - interval '5 hours'),
    (m6, tenant, grp, naledi, 'Agreed. Use a private broker chat for anything that identifies a member or a policy.', 'text', now() - interval '4 hours'),
    (m7, tenant, grp, thabo, 'Please keep policy numbers out of this group.', 'text', now() - interval '40 minutes'),
    (m8, tenant, claim_chat, clinton, 'Has the assessor been appointed for CLM-1002?', 'text', now() - interval '6 hours'),
    (m9, tenant, claim_chat, thabo, 'The claim is awaiting evidence. I will confirm once the assessor is booked. A chat message does not change the claim.', 'text', now() - interval '90 minutes'),
    (m10, tenant, claim_chat, clinton, 'Has the assessor been appointed?', 'text', now() - interval '25 minutes')
  on conflict (id) do nothing;

  insert into public.chat_record_links (conversation_id, record_table, record_id)
  values (claim_chat, 'claims', claim)
  on conflict (conversation_id, record_table, record_id) do nothing;

  insert into public.chat_reactions (message_id, user_id, emoji)
  values (m2, clinton, '👍'), (m6, clinton, '👍'), (m9, clinton, '🙏')
  on conflict do nothing;

  insert into public.chat_receipts (message_id, user_id, delivered_at, read_at)
  select m.id, p.user_id, m.created_at,
         case
           when p.user_id = m.sender_id then m.created_at
           when p.user_id = clinton and m.id in (m3, m4, m7, m10) then null
           else m.created_at + interval '5 minutes'
         end
    from public.chat_messages m
    join public.chat_participants p on p.conversation_id = m.conversation_id
   where m.id in (m1,m2,m3,m4,m5,m6,m7,m8,m9,m10)
  on conflict do nothing;
end $$;

commit;
