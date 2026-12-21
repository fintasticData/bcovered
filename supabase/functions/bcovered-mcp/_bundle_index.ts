// AUTO-BUNDLE for deploy — edit split sources, then rebuild.

import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'

export type Category = 'sample' | 'live'
export type Copilot = 'ar' | 'ava' | 'russ'
export type Owner = 'shared' | 'ava' | 'russ'

export interface Job {
  name: string
  title: string
  owner: Owner
  write: boolean
  lines: string[]
  description: string
  input: z.ZodObject<z.ZodRawShape>
  run: (db: SupabaseClient, category: Category, args: Record<string, unknown>) => Promise<unknown>
}

export const uuid = z.string().uuid()
export const key = z.string().min(8).max(200).describe('Idempotency key: the same key returns the original receipt instead of writing twice')
export const copilot = z.enum(['ar', 'ava', 'russ']).default('ar').describe('Copilot performing the action')
export const ALL_LINES = ['short_term_personal', 'short_term_commercial', 'individual_life', 'group_risk']
export const PEOPLE = ['short_term_personal', 'individual_life']
export const BUSINESS = ['short_term_commercial', 'group_risk']

export class JobError extends Error {
  constructor(public code: string, message: string) {
    super(message)
  }
}

export async function call(db: SupabaseClient, fn: string, args: Record<string, unknown>) {
  const { data, error } = await db.rpc(fn, args)
  if (error) {
    const known = ['forbidden', 'not_found', 'needs_input', 'category_mismatch', 'not_linked', 'validation']
    if (known.includes(error.message)) throw new JobError(error.message, error.details ?? error.message)
    if (error.code === '23503' && /_cat_fk|category/.test(`${error.message} ${error.details ?? ''}`)) {
      throw new JobError('category_mismatch', 'A linked record belongs to the other category. Sample and Live records cannot be linked.')
    }
    if (error.code === '23503') throw new JobError('not_found', 'A linked record does not exist in this category.')
    if (error.code === '42501') throw new JobError('forbidden', 'You are not permitted to do that.')
    throw new JobError('failed', error.message)
  }
  return data
}


export function coreJobs(): Job[] {
  return [
  {
    name: 'records.search',
    title: 'Search clients, accounts and policies',
    owner: 'shared',
    write: false,
    lines: ALL_LINES,
    description: 'Find clients, accounts and policies by exact client, account or policy number, full or partial name, or similar spelling.',
    input: z.object({
      query: z.string().min(2),
      kinds: z.array(z.enum(['client', 'account', 'policy'])).optional(),
      limit: z.number().int().min(1).max(25).optional(),
    }),
    run: (db, category, a) => call(db, 'copilot_search_records', { p_category: category, p_query: a.query, p_kinds: a.kinds ?? null, p_limit: a.limit ?? 8 }),
  },
  {
    name: 'records.overview',
    title: 'Client or account overview',
    owner: 'shared',
    write: false,
    lines: ALL_LINES,
    description: 'Linked accounts, people, policies, schemes, recent notes and open follow-ups for one client or account. scope narrows to people or business lines.',
    input: z.object({ record_type: z.enum(['client', 'account']), id: uuid, scope: z.enum(['all', 'people', 'business']).optional() }),
    run: (db, category, a) => call(db, 'copilot_record_overview', { p_category: category, p_record_type: a.record_type, p_id: a.id, p_scope: a.scope ?? 'all' }),
  },
  {
    name: 'client.create',
    title: 'Create a client',
    owner: 'shared',
    write: true,
    lines: ALL_LINES,
    description: 'Create a client (person) with a new client number, on an existing account or a new personal account. Returns possible duplicates instead of saving unless force is true.',
    input: z.object({
      first_names: z.string().min(1),
      surname: z.string().min(1),
      date_of_birth: z.string().date().optional(),
      account_id: uuid.optional(),
      force: z.boolean().optional(),
      idempotency_key: key,
      copilot,
    }),
    run: (db, category, a) =>
      call(db, 'copilot_create_client', {
        p_category: category, p_first_names: a.first_names, p_surname: a.surname, p_idempotency_key: a.idempotency_key, p_copilot: a.copilot,
        p_date_of_birth: a.date_of_birth ?? null, p_account_id: a.account_id ?? null, p_force: a.force ?? false,
      }),
  },
  {
    name: 'account.create',
    title: 'Create an account',
    owner: 'shared',
    write: true,
    lines: ALL_LINES,
    description: 'Create a personal or business account with a new account number, optionally linking its primary person.',
    input: z.object({ name: z.string().min(2), type: z.enum(['personal', 'commercial']), primary_person_id: uuid.optional(), idempotency_key: key, copilot }),
    run: (db, category, a) =>
      call(db, 'copilot_create_account', {
        p_category: category, p_name: a.name, p_type: a.type, p_idempotency_key: a.idempotency_key, p_copilot: a.copilot, p_primary_person_id: a.primary_person_id ?? null,
      }),
  },
  {
    name: 'business.create_client',
    title: 'Create a business client',
    owner: 'russ',
    write: true,
    lines: BUSINESS,
    description:
      'Create a commercial account and a discovery-status business profile from a business name. Returns possible duplicates unless force is true.',
    input: z.object({
      name: z.string().min(2),
      trading_name: z.string().min(2).optional(),
      industry_key: z.string().min(2).optional(),
      force: z.boolean().optional(),
      idempotency_key: key,
      copilot,
    }),
    run: (db, category, a) =>
      call(db, 'copilot_create_business_client', {
        p_category: category,
        p_name: a.name,
        p_idempotency_key: a.idempotency_key,
        p_copilot: a.copilot ?? 'russ',
        p_trading_name: a.trading_name ?? null,
        p_industry_key: a.industry_key ?? null,
        p_force: a.force ?? false,
      }),
  },
  {
    name: 'interaction.record',
    title: 'Record a note or interaction',
    owner: 'shared',
    write: true,
    lines: ALL_LINES,
    description: 'Save a note, call, meeting, email or callback request against a client, account and, where relevant, a policy. Returns the saved reference.',
    input: z.object({
      body: z.string().min(1),
      kind: z.enum(['note', 'call', 'meeting', 'email', 'callback_request']).optional(),
      person_id: uuid.optional(),
      customer_id: uuid.optional(),
      policy_id: uuid.optional(),
      subject_table: z.string().optional(),
      subject_id: uuid.optional(),
      idempotency_key: key,
      copilot,
    }),
    run: (db, category, a) =>
      call(db, 'copilot_record_interaction', {
        p_category: category, p_body: a.body, p_idempotency_key: a.idempotency_key, p_copilot: a.copilot, p_kind: a.kind ?? 'note',
        p_person_id: a.person_id ?? null, p_customer_id: a.customer_id ?? null, p_policy_id: a.policy_id ?? null,
        p_subject_table: a.subject_table ?? null, p_subject_id: a.subject_id ?? null,
      }),
  },
  {
    name: 'task.create',
    title: 'Create a follow-up',
    owner: 'shared',
    write: true,
    lines: ALL_LINES,
    description: 'Create a broker follow-up (for example a callback) against a client, account or policy. A due date is optional.',
    input: z.object({
      title: z.string().min(2),
      detail: z.string().optional(),
      due_date: z.string().optional(),
      person_id: uuid.optional(),
      customer_id: uuid.optional(),
      policy_id: uuid.optional(),
      idempotency_key: key,
      copilot,
    }),
    run: (db, category, a) =>
      call(db, 'copilot_create_task', {
        p_category: category, p_title: a.title, p_idempotency_key: a.idempotency_key, p_copilot: a.copilot, p_detail: a.detail ?? null,
        p_due_date: a.due_date ?? null, p_person_id: a.person_id ?? null, p_customer_id: a.customer_id ?? null, p_policy_id: a.policy_id ?? null,
      }),
  },
  {
    name: 'history.list',
    title: 'Client history',
    owner: 'shared',
    write: false,
    lines: ALL_LINES,
    description: 'Notes, follow-ups, policies and quote requests for a client or account in date order. Narrow by copilot (ava = people lines, russ = business lines) or record type.',
    input: z.object({
      person_id: uuid.optional(),
      customer_id: uuid.optional(),
      copilot: z.enum(['ava', 'russ']).optional(),
      record_type: z.enum(['interaction', 'task', 'policy', 'quote_request']).optional(),
      limit: z.number().int().min(1).max(200).optional(),
    }),
    run: (db, category, a) =>
      call(db, 'copilot_list_history', {
        p_category: category, p_person_id: a.person_id ?? null, p_customer_id: a.customer_id ?? null, p_copilot: a.copilot ?? null,
        p_record_type: a.record_type ?? null, p_limit: a.limit ?? 50,
      }),
  },
  {
    name: 'ava.policies.list',
    title: 'Personal policies',
    owner: 'ava',
    write: false,
    lines: PEOPLE,
    description: 'Motor, home, contents and individual life policies for a client or personal account, optionally filtered by cover type or status.',
    input: z.object({ person_id: uuid.optional(), customer_id: uuid.optional(), cover_type: z.string().optional(), status: z.string().optional() }),
    run: (db, category, a) =>
      call(db, 'copilot_list_policies', {
        p_category: category, p_person_id: a.person_id ?? null, p_customer_id: a.customer_id ?? null, p_copilot: 'ava', p_cover_type: a.cover_type ?? null, p_status: a.status ?? null,
      }),
  },
  {
    name: 'ava.policy.get',
    title: 'Policy detail',
    owner: 'ava',
    write: false,
    lines: PEOPLE,
    description: 'One policy with its parties and notes.',
    input: z.object({ policy_id: uuid }),
    run: (db, category, a) => call(db, 'copilot_get_policy', { p_category: category, p_policy_id: a.policy_id }),
  },
  {
    name: 'ava.quote_request.create',
    title: 'Create a personal quote request',
    owner: 'ava',
    write: true,
    lines: ['short_term_personal'],
    description: 'Capture a motor, home or contents quote request for a personal account. Creates a lead for the broker; no quote is sent to an insurer.',
    input: z.object({ customer_id: uuid, product_category: z.string().min(2), summary: z.string().optional(), person_id: uuid.optional(), idempotency_key: key }),
    run: (db, category, a) =>
      call(db, 'copilot_create_quote_request', {
        p_category: category, p_customer_id: a.customer_id, p_product_category: a.product_category, p_idempotency_key: a.idempotency_key, p_copilot: 'ava',
        p_summary: a.summary ?? null, p_person_id: a.person_id ?? null,
      }),
  },
  {
    name: 'ava.life_application.create',
    title: 'Create a life application',
    owner: 'ava',
    write: true,
    lines: ['individual_life'],
    description: 'Record an individual life application (status application submitted) for an existing client. Nothing is sent to an insurer.',
    input: z.object({ person_id: uuid, customer_id: uuid.optional(), premium_amount: z.number().positive().optional(), idempotency_key: key }),
    run: (db, category, a) =>
      call(db, 'copilot_create_life_application', {
        p_category: category, p_person_id: a.person_id, p_idempotency_key: a.idempotency_key, p_copilot: 'ava', p_customer_id: a.customer_id ?? null,
        p_premium_amount: a.premium_amount ?? null,
      }),
  },
  {
    name: 'ava.life_application.get',
    title: 'Latest life application',
    owner: 'ava',
    write: false,
    lines: ['individual_life'],
    description: "The client's latest life application or, if none is open, their latest life policy.",
    input: z.object({ person_id: uuid.optional(), customer_id: uuid.optional() }),
    run: (db, category, a) => call(db, 'copilot_get_life_application', { p_category: category, p_person_id: a.person_id ?? null, p_customer_id: a.customer_id ?? null }),
  },
  {
    name: 'russ.business.overview',
    title: 'Business account overview',
    owner: 'russ',
    write: false,
    lines: BUSINESS,
    description: 'Business profile, commercial policies, group schemes, notes and follow-ups for a business account.',
    input: z.object({ customer_id: uuid }),
    run: (db, category, a) => call(db, 'copilot_record_overview', { p_category: category, p_record_type: 'account', p_id: a.customer_id, p_scope: 'business' }),
  },
  {
    name: 'russ.policies.list',
    title: 'Business policies',
    owner: 'russ',
    write: false,
    lines: BUSINESS,
    description: 'Commercial and group risk policies for a business account.',
    input: z.object({ customer_id: uuid, cover_type: z.string().optional(), status: z.string().optional() }),
    run: (db, category, a) =>
      call(db, 'copilot_list_policies', { p_category: category, p_customer_id: a.customer_id, p_copilot: 'russ', p_cover_type: a.cover_type ?? null, p_status: a.status ?? null }),
  },
  {
    name: 'russ.renewals.list',
    title: 'List renewals due',
    owner: 'russ',
    write: false,
    lines: ['short_term_personal', 'short_term_commercial'],
    description: 'In-force policies with renewal or expiry dates within the window (default 90 days). Same source as /broker/renewals.',
    input: z.object({ within_days: z.number().int().min(1).max(366).optional() }),
    run: (db, category, a) =>
      call(db, 'pc_list_renewals', { p_within_days: a.within_days ?? 90, p_category: category }),
  },
  {
    name: 'russ.renewals.confirm',
    title: 'Confirm a renewal',
    owner: 'russ',
    write: true,
    lines: ['short_term_personal', 'short_term_commercial'],
    description:
      'Preview (dry_run) or execute renewal confirm: new policy version, premium rate, due transaction and best-effort commission. Requires broker approval before execute (dry_run=false).',
    input: z.object({
      policy_id: uuid.optional(),
      request_id: uuid.optional(),
      new_effective_at: z.string().optional(),
      new_premium: z.number().optional(),
      premium_frequency: z.enum(['monthly', 'quarterly', 'annually', 'single']).optional(),
      confirmation_source: z.string().optional(),
      dry_run: z.boolean().optional().describe('When true (default), return a preview without writing'),
      idempotency_key: key,
      copilot,
    }),
    run: async (db, category, a) => {
      const dry = a.dry_run !== false
      const policyId = (a.policy_id as string | undefined) ?? null
      const requestId = (a.request_id as string | undefined) ?? null
      if (!policyId && !requestId) throw new JobError('needs_input', 'Provide policy_id or request_id')
      if (dry) {
        const rows = (await call(db, 'pc_list_renewals', { p_within_days: 366, p_category: category })) as Array<Record<string, unknown>>
        const row = rows.find((r) => r.policy_id === policyId || r.id === policyId || r.open_renewal_request_id === requestId) ?? null
        return {
          outcome: 'preview',
          dry_run: true,
          summary: row
            ? `Would confirm renewal for ${row.policy_number ?? policyId} (premium ${row.premium_amount ?? 'current'})`
            : `Would confirm renewal for policy ${policyId ?? requestId}`,
          preview: {
            policy_id: policyId,
            request_id: requestId,
            new_effective_at: a.new_effective_at ?? row?.renewal_date ?? row?.expiry_date ?? null,
            new_premium: a.new_premium ?? row?.premium_amount ?? null,
            premium_frequency: a.premium_frequency ?? row?.premium_frequency ?? 'monthly',
            row,
          },
          next: 'Call again with dry_run=false and the same idempotency_key after broker approval.',
        }
      }
      return call(db, 'pc_confirm_renewal', {
        p_request_id: requestId,
        p_policy_id: policyId,
        p_new_effective_at: a.new_effective_at ?? null,
        p_new_premium: a.new_premium ?? null,
        p_premium_frequency: a.premium_frequency ?? null,
        p_confirmation_source: a.confirmation_source ?? 'russ',
        p_idempotency_key: a.idempotency_key,
        p_category: category,
      })
    },
  },
  {
    name: 'russ.scheme.overview',
    title: 'Group schemes',
    owner: 'russ',
    write: false,
    lines: ['group_risk'],
    description: "An employer's group benefit schemes with active member counts.",
    input: z.object({ customer_id: uuid }),
    run: async (db, category, a) => {
      const ov = (await call(db, 'copilot_record_overview', { p_category: category, p_record_type: 'account', p_id: a.customer_id, p_scope: 'business' })) as {
        account: unknown
        schemes: unknown[]
      }
      return { account: ov.account, schemes: ov.schemes }
    },
  },
  {
    name: 'russ.members.list',
    title: 'Scheme members',
    owner: 'russ',
    write: false,
    lines: ['group_risk'],
    description: 'Members of a group scheme with client numbers, status and cover.',
    input: z.object({ scheme_id: uuid }),
    run: (db, category, a) => call(db, 'copilot_scheme_members', { p_category: category, p_scheme_id: a.scheme_id }),
  },
]
}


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


// Franchise sales channel jobs (owned by Russ): franchisees and outlets, outlet staff and sellers, franchise enquiries,
// outlet performance by intake period and confirmed sales by outlet. Each job calls the same Postgres function the
// Franchise screen uses, as the signed-in broker in the request's category.
type Category = 'sample' | 'live'
type Call = (db: SupabaseClient, fn: string, args: Record<string, unknown>) => Promise<unknown>

export interface FranchiseJob {
  name: string
  title: string
  owner: 'russ'
  write: boolean
  lines: string[]
  description: string
  input: z.ZodObject<z.ZodRawShape>
  run: (db: SupabaseClient, category: Category, args: Record<string, unknown>) => Promise<unknown>
}

export function franchiseJobs(call: Call, key: z.ZodTypeAny, copilot: z.ZodTypeAny, lines: string[]): FranchiseJob[] {
  const uuid = z.string().uuid()
  const day = z.string().date()
  const opt = <T,>(v: T | undefined) => v ?? null
  const job = (j: Omit<FranchiseJob, 'owner' | 'lines'>): FranchiseJob => ({ ...j, owner: 'russ', lines })
  return [
    job({
      name: 'franchise.setup',
      title: 'Set up a franchisee and outlet',
      write: true,
      description:
        'Create or reopen a franchisee (partner business) and one outlet, save who receives its enquiries and whether the outlet refers to a broker or sells, and optionally invite the outlet manager. Returns the outlet customer code, /r/ link and manager invitation link. If the receiving broker name matches several team members, returns the choices.',
      input: z.object({
        partner_name: z.string().min(2).optional(),
        partner_id: uuid.optional(),
        outlet_name: z.string().min(2).optional(),
        service_area: z.string().optional(),
        receiving_member_id: uuid.optional(),
        receiving_member_name: z.string().optional(),
        sales_mode: z.enum(['refer', 'sell']).optional(),
        manager_name: z.string().optional(),
        manager_email: z.string().email().optional(),
        manager_phone: z.string().optional(),
        idempotency_key: key,
        copilot,
      }),
      run: (db, category, a) =>
        call(db, 'franchise_setup', {
          p_category: category, p_partner_name: opt(a.partner_name), p_idempotency_key: a.idempotency_key, p_outlet_name: opt(a.outlet_name),
          p_service_area: opt(a.service_area), p_receiving_member_id: opt(a.receiving_member_id), p_receiving_member_name: opt(a.receiving_member_name),
          p_sales_mode: opt(a.sales_mode), p_manager_name: opt(a.manager_name), p_manager_email: opt(a.manager_email), p_manager_phone: opt(a.manager_phone),
          p_partner_id: opt(a.partner_id), p_copilot: a.copilot,
        }),
    }),
    job({
      name: 'franchise.outlet.update',
      title: 'Update outlet routing',
      write: true,
      description: 'Change an outlet’s receiving broker, sales mode (refer or sell), name, area or status, or pause the franchisee. Enquiry credit already given never changes.',
      input: z.object({
        outlet_id: uuid,
        name: z.string().optional(),
        service_area: z.string().optional(),
        receiving_member_id: uuid.optional(),
        receiving_member_name: z.string().optional(),
        sales_mode: z.enum(['refer', 'sell']).optional(),
        status: z.enum(['active', 'paused']).optional(),
        partner_status: z.enum(['active', 'paused']).optional(),
        idempotency_key: key,
        copilot,
      }),
      run: (db, category, a) =>
        call(db, 'franchise_update_outlet', {
          p_category: category, p_outlet_id: a.outlet_id, p_idempotency_key: a.idempotency_key, p_name: opt(a.name), p_service_area: opt(a.service_area),
          p_receiving_member_id: opt(a.receiving_member_id), p_receiving_member_name: opt(a.receiving_member_name), p_sales_mode: opt(a.sales_mode),
          p_status: opt(a.status), p_partner_status: opt(a.partner_status), p_copilot: a.copilot,
        }),
    }),
    job({
      name: 'franchise.staff.invite',
      title: 'Invite outlet staff',
      write: true,
      description: 'Add an outlet manager or staff member with a personal referral code that credits the outlet, and issue their private sign-in invitation. Referral access only.',
      input: z.object({
        outlet_id: uuid,
        full_name: z.string().min(2),
        email: z.string().email().optional(),
        phone: z.string().optional(),
        outlet_role: z.enum(['manager', 'staff']).optional(),
        idempotency_key: key,
        copilot,
      }),
      run: (db, category, a) =>
        call(db, 'franchise_invite_staff', {
          p_category: category, p_outlet_id: a.outlet_id, p_full_name: a.full_name, p_idempotency_key: a.idempotency_key, p_email: opt(a.email),
          p_phone: opt(a.phone), p_outlet_role: a.outlet_role ?? 'staff', p_copilot: a.copilot,
        }),
    }),
    job({
      name: 'franchise.seller.link',
      title: 'Authorise a seller at an outlet',
      write: true,
      description: 'Let an existing broker, sub-broker or agent sell at an outlet. In "sell" mode, enquiries under their outlet code are routed to them; the outlet keeps the credit.',
      input: z.object({ outlet_id: uuid, member_id: uuid.optional(), member_name: z.string().optional(), idempotency_key: key, copilot }),
      run: (db, category, a) =>
        call(db, 'franchise_link_seller', {
          p_category: category, p_outlet_id: a.outlet_id, p_idempotency_key: a.idempotency_key, p_member_id: opt(a.member_id), p_member_name: opt(a.member_name),
          p_copilot: a.copilot,
        }),
    }),
    job({
      name: 'franchise.list',
      title: 'Franchisees and outlets',
      write: false,
      description: 'Every franchisee with its outlets: code, link, area, receiving broker, sales mode, staff count, enquiries and sales.',
      input: z.object({}),
      run: (db, category) => call(db, 'franchise_list', { p_category: category }),
    }),
    job({
      name: 'franchise.outlet.get',
      title: 'Outlet detail',
      write: false,
      description: 'One outlet with its staff, sellers, invitation status and enquiry counts by stage.',
      input: z.object({ outlet_id: uuid }),
      run: (db, category, a) => call(db, 'franchise_outlet_detail', { p_category: category, p_outlet_id: a.outlet_id }),
    }),
    job({
      name: 'franchise.enquiries.grid',
      title: 'Franchise enquiries',
      write: false,
      description:
        'Enquiries that came through franchise outlets: outlet, client number or contact phone, handling broker, time received and stage. status=uncontacted lists enquiries nobody has contacted yet.',
      input: z.object({
        status: z.enum(['uncontacted', 'contacted', 'offered', 'sold']).optional(),
        outlet_id: uuid.optional(),
        partner_id: uuid.optional(),
        from: day.optional(),
        to: day.optional(),
        query: z.string().optional(),
        limit: z.number().int().min(1).max(500).optional(),
      }),
      run: (db, category, a) =>
        call(db, 'franchise_enquiry_grid', {
          p_category: category, p_status: opt(a.status), p_outlet_id: opt(a.outlet_id), p_partner_id: opt(a.partner_id), p_from: opt(a.from), p_to: opt(a.to),
          p_query: opt(a.query), p_limit: a.limit ?? 100,
        }),
    }),
    job({
      name: 'franchise.performance',
      title: 'Outlet performance',
      write: false,
      description:
        'For enquiries received in the intake period: per outlet and franchisee, enquiries, enquiries offered, enquiries sold and conversion (sold ÷ received). Each enquiry counts once per stage however many quotes it had.',
      input: z.object({ from: day.optional(), to: day.optional(), partner_id: uuid.optional() }),
      run: (db, category, a) => call(db, 'franchise_performance', { p_category: category, p_from: opt(a.from), p_to: opt(a.to), p_partner_id: opt(a.partner_id) }),
    }),
    job({
      name: 'franchise.sales',
      title: 'Sales by originating outlet',
      write: false,
      description: 'Confirmed sales in the sale-date period by originating outlet, with each sale’s enquiry reference, client number and seller.',
      input: z.object({ from: day.optional(), to: day.optional(), outlet_id: uuid.optional(), partner_id: uuid.optional() }),
      run: (db, category, a) =>
        call(db, 'franchise_sales', { p_category: category, p_from: opt(a.from), p_to: opt(a.to), p_outlet_id: opt(a.outlet_id), p_partner_id: opt(a.partner_id) }),
    }),
    job({
      name: 'franchise.client.attribution',
      title: 'Who referred, handled and sold',
      write: false,
      description: 'For one client: each enquiry with its originating franchisee and outlet, referring staff member, current handler and seller.',
      input: z.object({ person_id: uuid }),
      run: (db, category, a) => call(db, 'franchise_client_attribution', { p_category: category, p_person_id: a.person_id }),
    }),
    job({
      name: 'sales.team.find',
      title: 'Find a team member',
      write: false,
      description: 'Find brokers, sub-brokers and agents by name, first name, referral code or similar spelling.',
      input: z.object({ query: z.string().min(2) }),
      run: (db, category, a) => call(db, 'sales_find_member', { p_category: category, p_query: a.query }),
    }),
  ]
}


/** /ava-leads MCP jobs — owned by Ava. */
export function avaLeadsJobs(): Job[] {
  const job = (j: Omit<Job, 'owner' | 'lines'>): Job => ({ ...j, owner: 'ava', lines: ALL_LINES })
  return [
    job({
      name: 'ava.leads.get_status',
      title: 'Ava Leads status',
      write: false,
      description: 'Retrieve Ava Lead Intelligence engine, strategies, jobs and budgets.',
      input: z.object({}),
      run: (db, category) => call(db, 'ava_leads_get_status', { p_category: category }),
    }),
    job({
      name: 'ava.leads.configure_automation',
      title: 'Configure Ava Leads automation',
      write: true,
      description: 'Update master ON/OFF, modes, industries, regions, limits and budgets.',
      input: z.object({
        patch: z.record(z.string(), z.unknown()),
        idempotency_key: key.optional(),
        copilot,
      }),
      run: (db, category, a) => call(db, 'ava_leads_configure', { p_category: category, p_patch: a.patch }),
    }),
    job({
      name: 'ava.leads.pause_automation',
      title: 'Pause Ava Leads automation',
      write: true,
      description: 'Pause the engine or a named strategy.',
      input: z.object({
        strategy_key: z.string().optional(),
        pause_engine: z.boolean().optional(),
        copilot,
      }),
      run: async (db, category, a) => {
        if (a.pause_engine) {
          return call(db, 'ava_leads_configure', { p_category: category, p_patch: { master_enabled: false } })
        }
        if (a.strategy_key) {
          return call(db, 'ava_leads_set_strategy', {
            p_category: category,
            p_strategy_key: a.strategy_key,
            p_enabled: true,
            p_status: 'paused',
            p_operating_mode: null,
          })
        }
        return call(db, 'ava_leads_configure', { p_category: category, p_patch: { master_enabled: false } })
      },
    }),
    job({
      name: 'ava.leads.run_now',
      title: 'Run Ava Leads job now',
      write: true,
      description: 'On-demand start of market research, Fleet Hunter cycle, enrich or score jobs.',
      input: z.object({
        job_type: z.enum([
          'market_research',
          'fleet_hunter_cycle',
          'discover_businesses',
          'enrich_profiles',
          'score_and_propose',
        ]),
        strategy_key: z.string().optional(),
        idempotency_key: key.optional(),
        copilot,
      }),
      run: (db, category, a) =>
        call(db, 'ava_leads_create_job', {
          p_category: category,
          p_job_type: a.job_type,
          p_strategy_key: a.strategy_key ?? 'fleet_hunter',
          p_trigger_source: 'on_demand',
          p_inputs: {},
          p_idempotency_key: a.idempotency_key ?? null,
        }),
    }),
    job({
      name: 'ava.leads.get_morning_briefing',
      title: 'Morning briefing',
      write: false,
      description: 'Daily Ava Leads intelligence briefing for My Day.',
      input: z.object({}),
      run: (db, category) => call(db, 'ava_leads_get_morning_briefing', { p_category: category }),
    }),
    job({
      name: 'ava.leads.get_costs',
      title: 'Ava Leads costs',
      write: false,
      description: 'Research consumption and costs by day, month and strategy.',
      input: z.object({}),
      run: (db, category) => call(db, 'ava_leads_get_costs', { p_category: category }),
    }),
    job({
      name: 'ava.leads.list_prospects',
      title: 'List Ava Leads prospects',
      write: false,
      description: 'List researched prospects in the Prospect Pool.',
      input: z.object({
        strategy_key: z.string().optional(),
        min_score: z.number().optional(),
        limit: z.number().int().min(1).max(200).optional(),
      }),
      run: (db, category, a) =>
        call(db, 'ava_leads_list_prospects', {
          p_category: category,
          p_strategy_key: a.strategy_key ?? null,
          p_min_score: a.min_score ?? null,
          p_limit: a.limit ?? 50,
        }),
    }),
    job({
      name: 'ava.leads.score_prospect',
      title: 'Score prospect',
      write: true,
      description: 'Score opportunity attractiveness with transparent weighted components.',
      input: z.object({
        prospect_id: uuid,
        product_fit: z.number(),
        commercial_potential: z.number(),
        signal_strength: z.number(),
        timing: z.number(),
        evidence_quality: z.number(),
        profile_completeness: z.number(),
        copilot,
      }),
      run: (db, category, a) =>
        call(db, 'ava_leads_score_prospect', {
          p_category: category,
          p_prospect_id: a.prospect_id,
          p_components: {
            product_fit: a.product_fit,
            commercial_potential: a.commercial_potential,
            signal_strength: a.signal_strength,
            timing: a.timing,
            evidence_quality: a.evidence_quality,
            profile_completeness: a.profile_completeness,
          },
        }),
    }),
    job({
      name: 'ava.leads.contact_eligible',
      title: 'Contact eligibility check',
      write: false,
      description: 'Mandatory POPIA-aligned gate before any external outreach.',
      input: z.object({ prospect_id: uuid }),
      run: (db, category, a) =>
        call(db, 'ava_leads_contact_eligible', { p_category: category, p_prospect_id: a.prospect_id }),
    }),
    job({
      name: 'ava.leads.get_analytics',
      title: 'Ava Leads analytics',
      write: false,
      description: 'Conversion and cost analytics by strategy.',
      input: z.object({ days: z.number().int().min(1).max(90).optional() }),
      run: (db, category, a) => call(db, 'ava_leads_get_analytics', { p_category: category, p_days: a.days ?? 30 }),
    }),
    job({
      name: 'ava.leads.research_market_trends',
      title: 'Research market trends',
      write: true,
      description: 'Queue a market research job against the Research Source Registry.',
      input: z.object({ strategy_key: z.string().optional(), idempotency_key: key.optional(), copilot }),
      run: (db, category, a) =>
        call(db, 'ava_leads_create_job', {
          p_category: category,
          p_job_type: 'market_research',
          p_strategy_key: a.strategy_key ?? null,
          p_trigger_source: 'on_demand',
          p_inputs: {},
          p_idempotency_key: a.idempotency_key ?? null,
        }),
    }),
    job({
      name: 'ava.leads.identify_opportunities',
      title: 'Identify market opportunities',
      write: true,
      description: 'Queue opportunity identification from recent market signals.',
      input: z.object({ strategy_key: z.string().optional(), idempotency_key: key.optional(), copilot }),
      run: (db, category, a) =>
        call(db, 'ava_leads_create_job', {
          p_category: category,
          p_job_type: 'market_research',
          p_strategy_key: a.strategy_key ?? 'fleet_hunter',
          p_trigger_source: 'on_demand',
          p_inputs: { phase: 'opportunities' },
          p_idempotency_key: a.idempotency_key ?? null,
        }),
    }),
    job({
      name: 'ava.leads.discover_businesses',
      title: 'Discover businesses',
      write: true,
      description: 'Queue Fleet Hunter / discovery against open opportunities.',
      input: z.object({ strategy_key: z.string().optional(), idempotency_key: key.optional(), copilot }),
      run: (db, category, a) =>
        call(db, 'ava_leads_create_job', {
          p_category: category,
          p_job_type: 'fleet_hunter_cycle',
          p_strategy_key: a.strategy_key ?? 'fleet_hunter',
          p_trigger_source: 'on_demand',
          p_inputs: {},
          p_idempotency_key: a.idempotency_key ?? null,
        }),
    }),
    job({
      name: 'ava.leads.research_business',
      title: 'Research a business',
      write: true,
      description: 'Queue enrichment research for a specific prospect.',
      input: z.object({ prospect_id: uuid, idempotency_key: key.optional(), copilot }),
      run: (db, category, a) =>
        call(db, 'ava_leads_create_job', {
          p_category: category,
          p_job_type: 'enrich_profiles',
          p_strategy_key: 'fleet_hunter',
          p_trigger_source: 'on_demand',
          p_inputs: { prospect_id: a.prospect_id },
          p_idempotency_key: a.idempotency_key ?? null,
        }),
    }),
    job({
      name: 'ava.leads.enrich_profile',
      title: 'Enrich prospect profile',
      write: true,
      description: 'Queue progressive profile enrichment.',
      input: z.object({ strategy_key: z.string().optional(), idempotency_key: key.optional(), copilot }),
      run: (db, category, a) =>
        call(db, 'ava_leads_create_job', {
          p_category: category,
          p_job_type: 'enrich_profiles',
          p_strategy_key: a.strategy_key ?? 'fleet_hunter',
          p_trigger_source: 'on_demand',
          p_inputs: {},
          p_idempotency_key: a.idempotency_key ?? null,
        }),
    }),
    job({
      name: 'ava.leads.prepare_proposition',
      title: 'Prepare proposition',
      write: true,
      description: 'Queue scoring and internal proposition preparation.',
      input: z.object({ strategy_key: z.string().optional(), idempotency_key: key.optional(), copilot }),
      run: (db, category, a) =>
        call(db, 'ava_leads_create_job', {
          p_category: category,
          p_job_type: 'score_and_propose',
          p_strategy_key: a.strategy_key ?? 'fleet_hunter',
          p_trigger_source: 'on_demand',
          p_inputs: {},
          p_idempotency_key: a.idempotency_key ?? null,
        }),
    }),
    job({
      name: 'ava.leads.assign_prospect',
      title: 'Assign prospect',
      write: true,
      description: 'Allocate a researched prospect to a broker (marks broker_review stage).',
      input: z.object({ prospect_id: uuid, broker_user_id: uuid.optional(), copilot }),
      run: async (db, category, a) => {
        const { data, error } = await db
          .from('lead_prospects')
          .update({
            assigned_broker_id: a.broker_user_id ?? null,
            intelligence_stage: 'broker_review',
            updated_at: new Date().toISOString(),
          })
          .eq('id', a.prospect_id)
          .eq('data_category', category)
          .select('id, business_name, assigned_broker_id, intelligence_stage')
          .maybeSingle()
        if (error) throw error
        return data
      },
    }),
    job({
      name: 'ava.leads.convert_to_lead',
      title: 'Convert prospect to lead',
      write: true,
      description: 'Promote a qualified prospect into the CRM lead pipeline (customer + leads row). Outreach remains gated separately.',
      input: z.object({
        prospect_id: uuid,
        product_category: z.string().optional(),
        copilot,
      }),
      run: async (db, category, a) => {
        const eligible = await call(db, 'ava_leads_contact_eligible', {
          p_category: category,
          p_prospect_id: a.prospect_id,
        })
        const converted = await call(db, 'ava_leads_convert_to_lead', {
          p_category: category,
          p_prospect_id: a.prospect_id,
          p_product_category: a.product_category ?? 'Commercial motor',
        })
        return {
          ...converted,
          contact_gate: eligible,
          note: 'CRM lead created. External outreach still requires contact eligibility + approval.',
        }
      },
    }),
  ]
}


// B-Covered MCP server: the business jobs AR, Ava and Russ can run, exposed over MCP (Streamable HTTP).
import { Hono } from 'hono'
import { McpServer, StreamableHttpTransport } from 'mcp-lite'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
const VERSION = '1.3.0'

const JOBS: Job[] = [
  ...coreJobs(),
  ...salesJobs(),
  ...franchiseJobs(call, key, copilot, ALL_LINES),
  ...avaLeadsJobs(),
]

function serverFor(db: SupabaseClient, category: Category) {
  const mcp = new McpServer({ name: 'bcovered-mcp', version: VERSION, schemaAdapter: (schema) => z.toJSONSchema(schema as z.ZodType) })
  for (const job of JOBS) {
    mcp.tool(job.name, {
      title: job.title,
      description: job.description,
      inputSchema: job.input,
      _meta: { copilot: job.owner, write: job.write, lines: job.lines, category },
      handler: async (args: Record<string, unknown>) => {
        try {
          const data = await job.run(db, category, args)
          return { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: { ok: true, data, category } }
        } catch (e) {
          const code = e instanceof JobError ? e.code : 'failed'
          const message = e instanceof Error ? e.message : String(e)
          return { isError: true, content: [{ type: 'text', text: `${code}: ${message}` }], structuredContent: { ok: false, error: { code, message }, category } }
        }
      },
    })
  }
  return mcp
}

function dbFor(req: Request, category: Category) {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '', 'x-data-category': category } },
  })
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, accept, x-data-category, mcp-session-id, mcp-protocol-version',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Expose-Headers': 'mcp-session-id',
}

const app = new Hono().basePath('/bcovered-mcp')
app.options('*', () => new Response(null, { headers: CORS }))
app.get('/', (c) => c.json({ name: 'bcovered-mcp', version: VERSION, endpoints: { mcp: '/bcovered-mcp/mcp', health: '/bcovered-mcp/health' } }, 200, CORS))
app.get('/health', (c) =>
  c.json({ ok: true, version: VERSION, tools: JOBS.map((j) => ({ name: j.name, copilot: j.owner, write: j.write })) }, 200, CORS),
)
app.all('/mcp', async (c) => {
  const header = c.req.header('x-data-category')
  if (header !== 'sample' && header !== 'live') {
    return c.json({ error: 'Send x-data-category: sample or live. Every job is scoped to one category.' }, 400, CORS)
  }
  if (!c.req.header('Authorization')) return c.json({ error: 'Sign in first: send the broker access token as a Bearer token.' }, 401, CORS)
  const handler = new StreamableHttpTransport().bind(serverFor(dbFor(c.req.raw, header), header))
  const res = await handler(c.req.raw)
  const headers = new Headers(res.headers)
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v)
  return new Response(res.body, { status: res.status, headers })
})

Deno.serve(app.fetch)

