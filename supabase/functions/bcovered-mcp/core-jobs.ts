import { z } from 'zod'
import {
  type Job,
  uuid,
  key,
  copilot,
  ALL_LINES,
  PEOPLE,
  BUSINESS,
  JobError,
  call,
} from './shared.ts'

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
