// Franchise sales channel jobs (owned by Russ): franchisees and outlets, outlet staff and sellers, franchise enquiries,
// outlet performance by intake period and confirmed sales by outlet. Each job calls the same Postgres function the
// Franchise screen uses, as the signed-in broker in the request's category.
import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'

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
      description: '',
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
      description: '',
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
      description: '',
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
      description: '',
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
      description: '',
      input: z.object({}),
      run: (db, category) => call(db, 'franchise_list', { p_category: category }),
    }),
    job({
      name: 'franchise.outlet.get',
      title: 'Outlet detail',
      write: false,
      description: '',
      input: z.object({ outlet_id: uuid }),
      run: (db, category, a) => call(db, 'franchise_outlet_detail', { p_category: category, p_outlet_id: a.outlet_id }),
    }),
    job({
      name: 'franchise.enquiries.grid',
      title: 'Franchise enquiries',
      write: false,
      description: '',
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
      description: '',
      input: z.object({ from: day.optional(), to: day.optional(), partner_id: uuid.optional() }),
      run: (db, category, a) => call(db, 'franchise_performance', { p_category: category, p_from: opt(a.from), p_to: opt(a.to), p_partner_id: opt(a.partner_id) }),
    }),
    job({
      name: 'franchise.sales',
      title: 'Sales by originating outlet',
      write: false,
      description: '',
      input: z.object({ from: day.optional(), to: day.optional(), outlet_id: uuid.optional(), partner_id: uuid.optional() }),
      run: (db, category, a) =>
        call(db, 'franchise_sales', { p_category: category, p_from: opt(a.from), p_to: opt(a.to), p_outlet_id: opt(a.outlet_id), p_partner_id: opt(a.partner_id) }),
    }),
    job({
      name: 'franchise.client.attribution',
      title: 'Who referred, handled and sold',
      write: false,
      description: '',
      input: z.object({ person_id: uuid }),
      run: (db, category, a) => call(db, 'franchise_client_attribution', { p_category: category, p_person_id: a.person_id }),
    }),
    job({
      name: 'sales.team.find',
      title: 'Find a team member',
      write: false,
      description: '',
      input: z.object({ query: z.string().min(2) }),
      run: (db, category, a) => call(db, 'sales_find_member', { p_category: category, p_query: a.query }),
    }),
  ]
}
