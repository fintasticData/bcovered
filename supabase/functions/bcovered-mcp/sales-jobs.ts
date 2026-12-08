import { z } from 'zod'
import { type Job, uuid, key, copilot, ALL_LINES, call } from './shared.ts'

// The broker sales book: the same database functions the My workspace buttons call.
export function salesJobs(): Job[] {
  const job = (j: Omit<Job, 'owner' | 'lines'>): Job => ({ ...j, owner: 'shared', lines: ALL_LINES })
  const opt = <T,>(v: T | undefined) => v ?? null
  return [
    job({
      name: 'sales.workspace.setup',
      title: 'Set up or reopen my brokerage workspace',
      write: true,
      description: 'Create the signed-in broker’s brokerage workspace, or reopen the one they already have, and return their customer referral code. Repeating it never creates a second workspace.',
      input: z.object({ brokerage_name: z.string().min(2).optional(), full_name: z.string().optional(), phone: z.string().optional(), service_area: z.string().optional() }),
      run: (db, _category, a) =>
        call(db, 'sales_setup_workspace', { p_brokerage_name: opt(a.brokerage_name), p_full_name: opt(a.full_name), p_phone: opt(a.phone), p_service_area: opt(a.service_area) }),
    }),
    job({
      name: 'sales.profile',
      title: 'My sales profile',
      write: false,
      description: 'The signed-in user’s brokerage, sales role, referral code and whether Live is open.',
      input: z.object({}),
      run: (db) => call(db, 'sales_my_profile', {}),
    }),
    job({
      name: 'sales.team.invite',
      title: 'Invite a sub-broker or agent',
      write: true,
      description: 'Find or invite a team member under the current brokerage with their role and service area. Returns their customer referral code and invitation status; a repeat request returns the existing member.',
      input: z.object({
        full_name: z.string().min(2).optional(),
        role: z.enum(['sub_broker', 'agent']),
        email: z.string().email().optional(),
        phone: z.string().optional(),
        service_area: z.string().optional(),
        idempotency_key: key,
        copilot,
      }),
      run: (db, category, a) =>
        call(db, 'sales_invite_member', {
          p_category: category, p_full_name: opt(a.full_name), p_role: a.role, p_idempotency_key: a.idempotency_key, p_email: opt(a.email),
          p_phone: opt(a.phone), p_service_area: opt(a.service_area), p_copilot: a.copilot,
        }),
    }),
    job({
      name: 'sales.team.list',
      title: 'Team and referral codes',
      write: false,
      description: 'Brokers, sub-brokers and agents in the brokerage with roles, service areas, invitation status, referral codes and client counts.',
      input: z.object({}),
      run: (db, category) => call(db, 'sales_list_team', { p_category: category }),
    }),
    job({
      name: 'sales.team.invite_link',
      title: 'Private team invitation link',
      write: true,
      description: 'Issue a fresh private invitation link for a team member who has not joined yet (the previous link stops working).',
      input: z.object({ member_id: uuid }),
      run: (db, category, a) => call(db, 'sales_invite_link', { p_category: category, p_member_id: a.member_id }),
    }),
    job({
      name: 'sales.enquiry.capture',
      title: 'Load a prospect or enquiry',
      write: true,
      description: 'Record an enquiry against a referral code (or the caller), check the brokerage for an existing contact and link or create the prospect. Returns possible duplicates unless force_new or link_person_id is given.',
      input: z.object({
        first_names: z.string().min(1),
        surname: z.string().min(1),
        phone: z.string().optional(),
        email: z.string().optional(),
        interest: z.string().optional(),
        note: z.string().optional(),
        referral_code: z.string().optional(),
        assign_member_id: uuid.optional(),
        link_person_id: uuid.optional(),
        force_new: z.boolean().optional(),
        idempotency_key: key,
        copilot,
      }),
      run: (db, category, a) =>
        call(db, 'sales_capture_enquiry', {
          p_category: category, p_first_names: a.first_names, p_surname: a.surname, p_idempotency_key: a.idempotency_key, p_phone: opt(a.phone),
          p_email: opt(a.email), p_interest: opt(a.interest), p_note: opt(a.note), p_referral_code: opt(a.referral_code), p_source: 'copilot',
          p_assign_member_id: opt(a.assign_member_id), p_link_person_id: opt(a.link_person_id), p_force_new: a.force_new ?? false, p_copilot: a.copilot,
        }),
    }),
    job({
      name: 'sales.book.grid',
      title: 'Client grid',
      write: false,
      description: 'Clients and prospects with client number, assigned person, referrer, stage, last communication and next follow-up. Filter by mine/team, a team member (assigned or referred), stage or search text.',
      input: z.object({
        scope: z.enum(['mine', 'team']).optional(),
        member_id: uuid.optional(),
        stage: z.enum(['new_enquiry', 'offer_sent', 'accepted', 'sold', 'client']).optional(),
        query: z.string().optional(),
        limit: z.number().int().min(1).max(500).optional(),
      }),
      run: (db, category, a) =>
        call(db, 'sales_book_grid', { p_category: category, p_scope: a.scope ?? 'team', p_member_id: opt(a.member_id), p_stage: opt(a.stage), p_query: opt(a.query), p_limit: a.limit ?? 100 }),
    }),
    job({
      name: 'sales.client.record',
      title: 'Client sales record',
      write: false,
      description: 'One client’s details, assignment, original referral, enquiries, offers, sales, communications timeline and open follow-ups.',
      input: z.object({ person_id: uuid }),
      run: (db, category, a) => call(db, 'sales_client_record', { p_category: category, p_person_id: a.person_id }),
    }),
    job({
      name: 'sales.client.reassign',
      title: 'Reassign a client',
      write: true,
      description: 'Broker only: move a client to another team member. The original referrer is kept.',
      input: z.object({ person_id: uuid, member_id: uuid, reason: z.string().optional(), idempotency_key: key, copilot }),
      run: (db, category, a) =>
        call(db, 'sales_reassign_client', { p_category: category, p_person_id: a.person_id, p_member_id: a.member_id, p_idempotency_key: a.idempotency_key, p_reason: opt(a.reason), p_copilot: a.copilot }),
    }),
    job({
      name: 'sales.offer.create',
      title: 'Create an offer',
      write: true,
      description: 'Create an offer for a client from a saved quote option, or from insurer, product, premium and frequency. If several quotes qualify and none is chosen, returns the choices.',
      input: z.object({
        person_id: uuid,
        quote_option_id: uuid.optional(),
        insurer_name: z.string().optional(),
        product: z.string().optional(),
        premium_amount: z.number().positive().optional(),
        premium_frequency: z.enum(['monthly', 'quarterly', 'annually', 'single']).optional(),
        notes: z.string().optional(),
        idempotency_key: key,
        copilot,
      }),
      run: (db, category, a) =>
        call(db, 'sales_create_offer', {
          p_category: category, p_person_id: a.person_id, p_idempotency_key: a.idempotency_key, p_quote_option_id: opt(a.quote_option_id),
          p_insurer_name: opt(a.insurer_name), p_product: opt(a.product), p_premium_amount: opt(a.premium_amount),
          p_premium_frequency: a.premium_frequency ?? 'monthly', p_notes: opt(a.notes), p_copilot: a.copilot,
        }),
    }),
    job({
      name: 'sales.offer.message',
      title: 'Customer offer message',
      write: false,
      description: 'The customer-facing summary of an offer, ready to copy or send by WhatsApp or email.',
      input: z.object({ offer_id: uuid }),
      run: (db, category, a) => call(db, 'sales_offer_message', { p_category: category, p_offer_id: a.offer_id }),
    }),
    job({
      name: 'sales.offer.sent',
      title: 'Log an offer as sent',
      write: true,
      description: 'Record that the broker sent the offer (WhatsApp, email, call, in person) and log the communication against the client and offer.',
      input: z.object({ offer_id: uuid, channel: z.enum(['whatsapp', 'email', 'call', 'in_person', 'other']), note: z.string().optional(), idempotency_key: key, copilot }),
      run: (db, category, a) =>
        call(db, 'sales_mark_offer_sent', { p_category: category, p_offer_id: a.offer_id, p_idempotency_key: a.idempotency_key, p_channel: a.channel, p_note: opt(a.note), p_copilot: a.copilot }),
    }),
    job({
      name: 'sales.offer.accept',
      title: 'Record acceptance',
      write: true,
      description: 'Mark an offer accepted with the date and create a follow-up to confirm cover with the insurer.',
      input: z.object({ offer_id: uuid, accepted_on: z.string().date().optional(), note: z.string().optional(), idempotency_key: key, copilot }),
      run: (db, category, a) =>
        call(db, 'sales_record_acceptance', { p_category: category, p_offer_id: a.offer_id, p_idempotency_key: a.idempotency_key, p_accepted_on: opt(a.accepted_on), p_note: opt(a.note), p_copilot: a.copilot }),
    }),
    job({
      name: 'sales.sale.record',
      title: 'Record a sale',
      write: true,
      description: 'Once the insurer has confirmed cover: record the policy or confirmation reference and start date, mark the offer sold and convert the prospect to a client. Recorded once per offer.',
      input: z.object({ offer_id: uuid, insurer_reference: z.string().min(2).optional(), cover_start_date: z.string().date().optional(), idempotency_key: key, copilot }),
      run: (db, category, a) =>
        call(db, 'sales_record_sale', {
          p_category: category, p_offer_id: a.offer_id, p_idempotency_key: a.idempotency_key, p_insurer_reference: opt(a.insurer_reference),
          p_cover_start_date: opt(a.cover_start_date), p_copilot: a.copilot,
        }),
    }),
    job({
      name: 'sales.comms.log',
      title: 'Log a communication',
      write: true,
      description: 'Log a call, WhatsApp, email, meeting or note with direction and a short summary on the client, optionally linked to an offer.',
      input: z.object({
        person_id: uuid,
        kind: z.enum(['call', 'whatsapp', 'email', 'meeting', 'note']),
        body: z.string().min(1),
        direction: z.enum(['outbound', 'inbound', 'internal']).optional(),
        offer_id: uuid.optional(),
        occurred_at: z.string().optional(),
        idempotency_key: key,
        copilot,
      }),
      run: (db, category, a) =>
        call(db, 'sales_log_communication', {
          p_category: category, p_person_id: a.person_id, p_kind: a.kind, p_body: a.body, p_idempotency_key: a.idempotency_key,
          p_direction: a.direction ?? 'outbound', p_offer_id: opt(a.offer_id), p_occurred_at: opt(a.occurred_at), p_copilot: a.copilot,
        }),
    }),
    job({
      name: 'sales.followup.create',
      title: 'Create a dated follow-up',
      write: true,
      description: 'A follow-up assigned to the signed-in user for a client, optionally linked to an offer.',
      input: z.object({ person_id: uuid, title: z.string().min(2), due_date: z.string().optional(), offer_id: uuid.optional(), detail: z.string().optional(), idempotency_key: key, copilot }),
      run: (db, category, a) =>
        call(db, 'sales_create_follow_up', {
          p_category: category, p_person_id: a.person_id, p_title: a.title, p_idempotency_key: a.idempotency_key, p_due_date: opt(a.due_date),
          p_offer_id: opt(a.offer_id), p_detail: opt(a.detail), p_copilot: a.copilot,
        }),
    }),
    job({
      name: 'pc.claim.create',
      title: 'Report a claim / incident',
      write: true,
      description: 'Create a short-term claim for a client from incident date, type, description and optional policy/items. Same write path as the Report incident form.',
      input: z.object({
        person_id: uuid,
        incident_at: z.string().min(8),
        incident_time_unknown: z.boolean().optional(),
        incident_type: z.string().min(2),
        description: z.string().min(20),
        policy_id: uuid.optional(),
        item_ids: z.array(uuid).optional(),
        idempotency_key: key,
        copilot,
      }),
      run: (db, category, a) =>
        call(db, 'pc_create_claim', {
          p_category: category,
          p_person_id: a.person_id,
          p_policy_id: opt(a.policy_id),
          p_incident_at: a.incident_at,
          p_incident_time_unknown: a.incident_time_unknown ?? true,
          p_incident_type: a.incident_type,
          p_description: a.description,
          p_item_ids: a.item_ids ?? [],
          p_idempotency_key: a.idempotency_key,
        }),
    }),
    job({
      name: 'sales.referral.funnel',
      title: 'Referral funnel',
      write: false,
      description: 'For each team member: enquiries from their referral code, prospects, clients with offers, offers sent, accepted and sold. Live totals only count Live sales.',
      input: z.object({}),
      run: (db, category) => call(db, 'sales_referral_funnel', { p_category: category }),
    }),
  ]
}
