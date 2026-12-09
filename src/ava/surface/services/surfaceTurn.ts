import { findCapability } from '../data/capabilityRegistry'
import { validateSurfaceSpec } from '../engine/validateSpec'
import type { BulkJob, SurfacePrefs, SurfaceSpec, SurfaceObjectSpec } from '../types/surfaceSpec'
import {
  DEMO_CUSTOMERS,
  DEMO_ITEMS,
  DEMO_POLICIES,
  DEMO_RENEWALS,
  attentionKpis,
  overinsuredItems,
  zar,
} from './demoData'
import { createBulkPreview, executeBulkJob, requestBulkApproval } from './bulkFramework'
import { buildAudienceMyDay } from '@/growth/amazenga/growthMyDay'

export type SurfaceTurnInput = {
  text: string
  role: string
  prefs: SurfacePrefs
  selectedIds: string[]
  filters: Record<string, string>
  environment: 'demo' | 'live'
  lastBulkJobId?: string | null
}

export type SurfaceTurnResult = {
  reply: string
  spec: SurfaceSpec
  provenanceNotes: string[]
  selectedIds?: string[]
  filters?: Record<string, string>
  bulkJob?: BulkJob
  saveWorkspaceTitle?: string
  openPursuitTitle?: string
  unavailable?: string
}

function corr() {
  return `sf-${Date.now().toString(36)}`
}

function wrap(partial: Omit<SurfaceSpec, 'version'> & { objects: SurfaceObjectSpec[] }): SurfaceSpec {
  const raw = { version: 1 as const, correlationId: corr(), ...partial }
  const v = validateSurfaceSpec(raw)
  if (v.ok) return v.spec
  return v.sanitized ?? { version: 1, objects: [], summary: v.errors.join('; ') }
}

function capabilityGate(key: string, environment: 'demo' | 'live'): string | null {
  const cap = findCapability(key)
  if (!cap) return `Capability ${key} is not registered.`
  if (!cap.available) return `Capability ${key} is unavailable: ${cap.gap ?? 'not implemented'}.`
  if (environment === 'live' && cap.execution === 'browser_demo') {
    return `Capability ${key} is demo-only. Live connectivity requires explicit configuration — refusing silent fallback.`
  }
  return null
}

function dayGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning. What shall we accomplish?'
  if (hour < 17) return 'Good afternoon. What shall we accomplish?'
  return 'Good evening. What shall we accomplish?'
}

function myDaySpec(role: string, audience: 'broker' | 'customer' = 'broker'): SurfaceTurnResult {
  const spec = buildAudienceMyDay(audience, role)
  const greeting =
    ((spec.objects.find((o) => o.component === 'my_day')?.payload as { greeting?: string } | undefined)?.greeting) ??
    dayGreeting()
  return {
    reply:
      audience === 'customer'
        ? `${greeting} Here is your personal day — renewals and decisions.`
        : `${greeting} Growth Radar is on your board: inbound enquiries become customers, alongside renewals and follow-ups.`,
    provenanceNotes:
      audience === 'customer'
        ? ['Customer audience — Growth acquisition tools hidden']
        : [
            'Growth Radar KPIs are sample aggregates',
            'Inbound Growth rows map to Customer Area prospects',
            'Revalue table remains demo',
          ],
    spec: wrap({
      title: spec.title,
      summary: spec.summary,
      objects: spec.objects,
      suggestedQuestions: spec.suggestedQuestions,
    }),
  }
}

export function runSurfaceTurn(input: SurfaceTurnInput): SurfaceTurnResult {
  const lower = input.text.trim().toLowerCase()
  const env = input.environment

  if (!lower || /^(hi|hello|good morning|my day|home|start)$/i.test(lower)) {
    const audience = /customer/.test(input.role) ? 'customer' : 'broker'
    return myDaySpec(input.role, audience)
  }

  // Level 1 — customers
  if (/show (me )?my customers|list customers|show customers\b/.test(lower) && !/multiple|more than|chart|premium/.test(lower)) {
    const gate = capabilityGate('surface.customers.list', env)
    if (gate) return unavailable(gate)
    const rows = DEMO_CUSTOMERS.filter((c) => c.policies > 0 || c.kind === 'business')
    return {
      reply: `Here are ${rows.length} customers in your demo book.`,
      provenanceNotes: ['verified · demo sample book'],
      spec: wrap({
        title: 'Customers',
        objects: [
          {
            instanceId: 'cust-grid',
            component: 'flexible_grid',
            dataRef: 'customers',
            provenance: 'verified',
            selectable: true,
            expandable: true,
            rowKey: 'id',
            columns: ['name', 'kind', 'policies', 'monthlyPremium'],
            payload: {
              rows: rows.map((c) => ({
                id: c.id,
                name: c.name,
                kind: c.kind,
                policies: c.policies,
                monthlyPremium: zar(c.monthlyPremium),
                detail: c.attention ?? `${c.vehicles} vehicle(s)`,
              })),
            },
            actions: [
              { id: 'multi', label: 'With multiple policies', tool: 'local', args: { utter: 'Show customers with multiple policies' } },
            ],
          },
        ],
        suggestedQuestions: ['Show customers with multiple policies', "Show Priya's policies", 'Add their monthly premiums'],
      }),
    }
  }

  // Level 2 — multiple policies
  if (/multiple polic|more than one polic|more than \d+ polic/.test(lower)) {
    const gate = capabilityGate('surface.customers.multi_policy', env)
    if (gate) return unavailable(gate)
    const rows = DEMO_CUSTOMERS.filter((c) => c.policies > 1)
    return {
      reply: `${rows.length} customers have more than one policy.`,
      provenanceNotes: ['verified · relationship traversal person→policy_cover'],
      filters: { minPolicies: '2' },
      spec: wrap({
        title: 'Customers · multiple policies',
        objects: [
          {
            instanceId: 'multi-grid',
            component: 'flexible_grid',
            dataRef: 'customers-multi',
            provenance: 'verified',
            selectable: true,
            expandable: true,
            rowKey: 'id',
            columns: ['name', 'policies', 'vehicles', 'monthlyPremium'],
            payload: {
              rows: rows.map((c) => ({
                id: c.id,
                name: c.name,
                policies: c.policies,
                vehicles: c.vehicles,
                monthlyPremium: zar(c.monthlyPremium),
                detail: c.attention ?? 'Open policies',
              })),
            },
          },
        ],
        suggestedQuestions: ['Add their monthly premiums', 'Show this as a chart instead', 'Compare this with last month'],
      }),
    }
  }

  // Level 3 — add premiums (aggregation already on grid; reinforce)
  if (/add (their |the )?monthly premiums|monthly premium/.test(lower) && !/chart/.test(lower)) {
    const rows = DEMO_CUSTOMERS.filter((c) => c.policies > 1)
    const total = rows.reduce((s, c) => s + c.monthlyPremium, 0)
    return {
      reply: `Monthly premiums included. Combined premium for this set: ${zar(total)}.`,
      provenanceNotes: ['calculated · sum of demo monthlyPremium'],
      spec: wrap({
        title: 'Premiums',
        objects: [
          {
            instanceId: 'kpi-prem',
            component: 'kpi_strip',
            dataRef: 'premium-kpi',
            provenance: 'calculated',
            payload: {
              kpis: [
                { id: 'count', label: 'Customers', value: rows.length },
                { id: 'total', label: 'Combined monthly', value: zar(total) },
              ],
            },
          },
          {
            instanceId: 'prem-grid',
            component: 'flexible_grid',
            dataRef: 'premiums',
            provenance: 'verified',
            selectable: true,
            rowKey: 'id',
            columns: ['name', 'policies', 'monthlyPremium', 'lastMonthPremium'],
            payload: {
              rows: rows.map((c) => ({
                id: c.id,
                name: c.name,
                policies: c.policies,
                monthlyPremium: zar(c.monthlyPremium),
                lastMonthPremium: zar(c.lastMonthPremium),
              })),
            },
          },
        ],
        suggestedQuestions: ['Show this as a chart instead', 'Compare this with last month'],
      }),
    }
  }

  // Level 4 — chart
  if (/as a chart|show .*chart|chart instead/.test(lower)) {
    const gate = capabilityGate('surface.analytics.premium_chart', env)
    if (gate) return unavailable(gate)
    const rows = DEMO_CUSTOMERS.filter((c) => c.policies > 0)
    return {
      reply: 'Rendered as a chart using the same underlying customer set.',
      provenanceNotes: ['calculated · chart from demo premiums'],
      spec: wrap({
        title: 'Premium distribution',
        layoutHint: input.prefs.layout,
        objects: [
          {
            instanceId: 'chart-prem',
            component: 'chart_bar',
            dataRef: 'premium-chart',
            provenance: 'calculated',
            payload: {
              title: 'Monthly premium by customer',
              points: rows.map((c) => ({ id: c.id, label: c.name.split(' ')[0], value: c.monthlyPremium })),
            },
          },
        ],
        suggestedQuestions: ['Compare this with last month', 'Who requires my attention and why?'],
      }),
    }
  }

  // Level 5 — compare last month
  if (/compare .*last month|last month/.test(lower)) {
    const rows = DEMO_CUSTOMERS.filter((c) => c.policies > 0 && c.monthlyPremium !== c.lastMonthPremium)
    return {
      reply: 'Compared current vs last month premiums for customers with a change.',
      provenanceNotes: ['calculated · demo month-over-month'],
      spec: wrap({
        title: 'vs last month',
        objects: [
          {
            instanceId: 'cmp',
            component: 'comparison_table',
            dataRef: 'mom',
            provenance: 'calculated',
            payload: {
              columns: [
                { id: 'now', label: 'This month' },
                { id: 'prev', label: 'Last month' },
              ],
              rows: rows.map((c) => ({
                id: c.id,
                label: c.name,
                values: { now: zar(c.monthlyPremium), prev: zar(c.lastMonthPremium) },
                delta: zar(c.monthlyPremium - c.lastMonthPremium),
              })),
            },
          },
        ],
      }),
    }
  }

  // Policies for customer
  if (/polic(y|ies)/.test(lower) && /(priya|sipho|nomsa|pieter|mpho|customer)/.test(lower)) {
    const gate = capabilityGate('surface.policies.for_customer', env)
    if (gate) return unavailable(gate)
    const who =
      DEMO_CUSTOMERS.find((c) => lower.includes(c.name.split(' ')[0].toLowerCase())) ??
      DEMO_CUSTOMERS.find((c) => c.id === 'c-priya')!
    const policies = DEMO_POLICIES.filter((p) => p.customerId === who.id)
    const items = DEMO_ITEMS.filter((i) => i.customerId === who.id)
    return {
      reply: `${who.name} has ${policies.length} polic(y/ies). Expand a row for insured items.`,
      provenanceNotes: ['verified · demo policies + items'],
      selectedIds: [who.id],
      spec: wrap({
        title: `${who.name} · policies`,
        objects: [
          {
            instanceId: 'pol-grid',
            component: 'flexible_grid',
            dataRef: `policies:${who.id}`,
            provenance: 'verified',
            expandable: true,
            selectable: true,
            rowKey: 'id',
            columns: ['product', 'status', 'monthlyPremium', 'basicExcess'],
            payload: {
              rows: policies.map((p) => ({
                id: p.id,
                product: p.product,
                status: p.status,
                monthlyPremium: zar(p.monthlyPremium),
                basicExcess: zar(p.basicExcess),
                detail: items
                  .filter((i) => i.policyId === p.id)
                  .map((i) => `${i.label} · insured ${zar(i.insuredValue)}`)
                  .join(' · ') || 'No linked demo items',
              })),
            },
          },
          {
            instanceId: 'rel',
            component: 'relationship_map',
            dataRef: `rel:${who.id}`,
            provenance: 'verified',
            payload: {
              center: who.name,
              edges: [
                { to: 'policies', count: policies.length },
                { to: 'insured_items', count: items.length },
              ],
            },
          },
        ],
      }),
    }
  }

  // Renewals
  if (/upcoming renewals|renewals|renewal calls|needs? a call/.test(lower)) {
    const gate = capabilityGate('surface.renewals.upcoming', env)
    if (gate) return unavailable(gate)
    return {
      reply: `${DEMO_RENEWALS.length} renewals need attention in the demo horizon.`,
      provenanceNotes: ['verified · demo renewals'],
      spec: wrap({
        title: 'Upcoming renewals',
        objects: [
          {
            instanceId: 'ren-grid',
            component: 'flexible_grid',
            dataRef: 'renewals',
            provenance: 'verified',
            selectable: true,
            expandable: true,
            rowKey: 'id',
            columns: ['customerName', 'product', 'dueInDays', 'reason'],
            payload: {
              rows: DEMO_RENEWALS.map((r) => ({
                id: r.id,
                customerName: r.customerName,
                product: r.product,
                dueInDays: r.dueInDays,
                reason: r.reason,
                detail: r.reason,
              })),
            },
            actions: [
              { id: 'bulk-sel', label: 'Select for bulk review', tool: 'local', args: { utter: 'Select filtered renewals for bulk review' }, bulk: true },
            ],
          },
        ],
      }),
    }
  }

  // Overinsured / revalue review
  if (/overinsured|more than.*(market|estimated)|outdated insured|review (overinsured|items)|insured value/.test(lower)) {
    const gate = capabilityGate('surface.valuations.overinsured', env)
    if (gate) return unavailable(gate)
    const rows = overinsuredItems()
    const savings = rows.reduce((s, r) => s + r.potentialMonthlySaving, 0)
    return {
      reply: `Found ${rows.length} items where insured value exceeds estimated market value. Potential monthly saving ≈ ${zar(savings)}.`,
      provenanceNotes: ['estimate · demo valuations', 'Live insured_item_valuations may be empty — demo fixtures used explicitly'],
      selectedIds: rows.map((r) => r.id),
      spec: wrap({
        title: 'Over-insured items',
        objects: [
          {
            instanceId: 'kpi-save',
            component: 'kpi_strip',
            dataRef: 'savings',
            provenance: 'estimate',
            payload: {
              kpis: [
                { id: 'n', label: 'Exceptions', value: rows.length },
                { id: 's', label: 'Est. monthly saving', value: zar(savings) },
              ],
            },
          },
          {
            instanceId: 'ov-grid',
            component: 'flexible_grid',
            dataRef: 'overinsured',
            provenance: 'estimate',
            selectable: true,
            expandable: true,
            rowKey: 'id',
            columns: ['customerName', 'label', 'insuredValue', 'estimatedMarketValue', 'difference'],
            payload: {
              rows: rows.map((r) => ({
                id: r.id,
                customerName: r.customerName,
                label: r.label,
                insuredValue: zar(r.insuredValue),
                estimatedMarketValue: zar(r.estimatedMarketValue),
                difference: zar(r.difference),
                detail: `Review: ${r.review} · est. saving ${zar(r.potentialMonthlySaving)}/mo`,
              })),
            },
          },
          {
            instanceId: 'bulk-bar',
            component: 'bulk_selection_bar',
            dataRef: 'overinsured-bulk',
            provenance: 'recommendation',
            payload: { selectedCount: rows.length, label: 'items' },
            actions: [
              {
                id: 'prep',
                label: 'Prepare endorsements',
                capabilityKey: 'surface.valuations.prepare_endorsements',
                tool: 'local',
                args: { utter: 'Prepare endorsements for the selected vehicles' },
                requiresApproval: true,
                bulk: true,
                primary: true,
              },
            ],
          },
        ],
      }),
    }
  }

  // Bulk select renewals
  if (/select .*bulk|bulk review/.test(lower)) {
    const ids = DEMO_RENEWALS.filter((r) => r.dueInDays <= 30).map((r) => r.id)
    return {
      reply: `Selected ${ids.length} renewals due within 30 days for bulk review.`,
      provenanceNotes: ['verified · filter-based selection'],
      selectedIds: ids,
      filters: { dueWithinDays: '30' },
      spec: wrap({
        title: 'Bulk renewal selection',
        objects: [
          {
            instanceId: 'bulk-bar',
            component: 'bulk_selection_bar',
            dataRef: 'ren-bulk',
            payload: { selectedCount: ids.length, label: 'renewals' },
            actions: [
              { id: 'prep', label: 'Prepare actions', tool: 'local', args: { utter: 'Prepare the necessary actions' }, requiresApproval: true, bulk: true },
            ],
          },
          {
            instanceId: 'ren-sel',
            component: 'record_list',
            dataRef: 'ren-sel-list',
            provenance: 'verified',
            selectable: true,
            payload: {
              rows: DEMO_RENEWALS.filter((r) => ids.includes(r.id)).map((r) => ({
                id: r.id,
                label: r.customerName,
                detail: r.reason,
              })),
            },
          },
        ],
      }),
    }
  }

  // Prepare endorsements / necessary actions
  if (/prepare (the )?(necessary )?actions|prepare (bulk )?revalue|prepare endorsements|bulk revalue/.test(lower)) {
    const gate = capabilityGate('surface.valuations.prepare_endorsements', env)
    if (gate) return unavailable(gate)
    const rows = overinsuredItems().filter((r) => !input.selectedIds.length || input.selectedIds.includes(r.id))
    const preview = createBulkPreview({
      capabilityKey: 'surface.valuations.prepare_endorsements',
      title: 'Bulk revalue endorsements',
      idempotencyKey: `revalue-${rows.map((r) => r.id).sort().join(',')}`,
      dryRun: true,
      records: rows.map((r) => ({
        id: r.id,
        label: `${r.customerName} · ${r.label}`,
        preview: {
          from: r.insuredValue,
          to: r.estimatedMarketValue,
          saving: r.potentialMonthlySaving,
        },
      })),
    })
    if ('error' in preview) {
      return unavailable(preview.error)
    }
    const approved = requestBulkApproval(preview.id)
    if ('error' in approved) return unavailable(approved.error)

    return {
      reply: 'Prepared endorsement proposals. Review the financial impact, then approve to execute (demo writes only).',
      provenanceNotes: ['recommendation · dry-run preview', 'Level-4 approval required'],
      bulkJob: approved,
      openPursuitTitle: 'Vehicle revalue · bulk endorsements',
      spec: wrap({
        title: 'Endorsement preview',
        objects: [
          {
            instanceId: 'explain',
            component: 'explanation',
            dataRef: 'endorsement-explain',
            provenance: 'recommendation',
            payload: {
              text: approved.summary,
            },
          },
          {
            instanceId: 'approval',
            component: 'approval_card',
            dataRef: `bulk:${approved.id}`,
            provenance: 'recommendation',
            payload: {
              jobId: approved.id,
              title: approved.title,
              level: 4,
              body: `${approved.records.length} draft endorsements ready. Demo mode will not touch production.`,
            },
            actions: [
              {
                id: 'approve',
                label: 'Approve and execute',
                capabilityKey: 'surface.valuations.prepare_endorsements',
                tool: 'local',
                args: { utter: 'Apply these to the selected customers', approve: true },
                requiresApproval: true,
                primary: true,
              },
              { id: 'cancel', label: 'Cancel', tool: 'local', args: { utter: 'Cancel bulk job' } },
            ],
          },
          {
            instanceId: 'cmp-vals',
            component: 'comparison_table',
            dataRef: 'val-cmp',
            provenance: 'estimate',
            payload: {
              columns: [
                { id: 'current', label: 'Current value' },
                { id: 'proposed', label: 'Proposed value' },
              ],
              rows: rows.map((r) => ({
                id: r.id,
                label: r.label,
                values: { current: zar(r.insuredValue), proposed: zar(r.estimatedMarketValue) },
                delta: zar(-(r.insuredValue - r.estimatedMarketValue)),
              })),
            },
          },
        ],
      }),
    }
  }

  // Apply / approve execute
  if (/apply these|approve and execute|execute (the )?(bulk|endorsements)|approved?$/.test(lower)) {
    const jobId = input.lastBulkJobId
    if (!jobId) {
      return unavailable('No bulk job awaiting approval. Prepare endorsements first.')
    }
    const result = executeBulkJob(jobId, true)
    if ('error' in result) return unavailable(result.error)
    return {
      reply: result.summary ?? 'Bulk execution finished.',
      provenanceNotes: ['verified · demo execution receipt', 'Production data untouched'],
      bulkJob: result,
      spec: wrap({
        title: 'Execution results',
        objects: [
          {
            instanceId: 'progress',
            component: 'progress_status',
            dataRef: `bulk-result:${result.id}`,
            provenance: 'verified',
            payload: {
              jobId: result.id,
              status: result.status,
              summary: result.summary,
              records: result.records,
            },
          },
        ],
        suggestedQuestions: ['Save this as my Monday workspace', 'Create a new workspace for my renewal team'],
      }),
    }
  }

  if (/cancel bulk/.test(lower)) {
    return {
      reply: 'Say which job to cancel from the approval card, or prepare a new preview.',
      provenanceNotes: [],
      spec: wrap({
        objects: [
          {
            instanceId: 'empty',
            component: 'empty_state',
            dataRef: 'cancel',
            payload: { message: 'Open the approval card and use Cancel, or start a new bulk preview.' },
          },
        ],
      }),
    }
  }

  // Attention
  if (/attention|why\?|who requires/.test(lower)) {
    const gate = capabilityGate('surface.attention.why', env)
    if (gate) return unavailable(gate)
    const k = attentionKpis()
    return {
      reply: 'Here is who needs you and why — verified queues plus recommendations.',
      provenanceNotes: ['verified · demo queues', 'recommendation · prioritisation narrative'],
      spec: wrap({
        title: 'Attention',
        layoutHint: 'executive',
        objects: [
          {
            instanceId: 'att-kpi',
            component: 'kpi_strip',
            dataRef: 'att-kpi',
            provenance: 'calculated',
            payload: {
              kpis: [
                { id: 'fu', label: 'Follow-ups', value: k.followUps },
                { id: 'rn', label: 'Renewals', value: k.renewals },
                { id: 'cl', label: 'Open claims', value: k.openClaims },
                { id: 'ap', label: 'Approvals', value: k.approvals },
              ],
            },
          },
          {
            instanceId: 'att-rec',
            component: 'recommendation',
            dataRef: 'att-rec',
            provenance: 'recommendation',
            payload: {
              text: 'Prioritise Sipho (quote expires today), then Priya (excess + sum insured), then Nomsa (claim evidence).',
            },
          },
          {
            instanceId: 'att-list',
            component: 'record_list',
            dataRef: 'att-list',
            provenance: 'verified',
            payload: {
              rows: DEMO_CUSTOMERS.filter((c) => c.attention).map((c) => ({
                id: c.id,
                label: c.name,
                detail: c.attention,
              })),
            },
          },
        ],
        suggestedQuestions: ['Prepare the necessary actions', 'Retrieve upcoming renewals'],
      }),
    }
  }

  // Save workspace
  if (/save (this|it) as|save .*workspace|monday workspace/.test(lower)) {
    const gate = capabilityGate('surface.workspace.save', env)
    if (gate) return unavailable(gate)
    const titleMatch = input.text.match(/as (?:my )?(.+)$/i)
    const title = titleMatch?.[1]?.replace(/\.$/, '') ?? 'Saved workspace'
    return {
      reply: `Saved workspace “${title}” with conversation, filters and selection intact.`,
      provenanceNotes: ['verified · local surface snapshot'],
      saveWorkspaceTitle: title,
      spec: wrap({
        title: 'Workspace saved',
        objects: [
          {
            instanceId: 'saved',
            component: 'explanation',
            dataRef: 'saved',
            provenance: 'verified',
            payload: { text: `Workspace “${title}” stored. Reopen from Saved views.` },
          },
        ],
      }),
    }
  }

  // New composite workspace
  if (/new workspace|renewal team|create .*workspace/.test(lower)) {
    return {
      reply: 'Opened a composite renewal-team workspace from your request — no new application route required.',
      provenanceNotes: ['recommendation · composed from registered components'],
      openPursuitTitle: 'Renewal team workspace',
      filters: { team: 'renewals' },
      spec: wrap({
        title: 'Renewal team',
        layoutHint: 'canvas',
        objects: [
          {
            instanceId: 'team-kpi',
            component: 'kpi_strip',
            dataRef: 'team-kpi',
            provenance: 'calculated',
            payload: {
              kpis: [
                { id: 'due', label: 'Due 30d', value: DEMO_RENEWALS.filter((r) => r.dueInDays <= 30).length },
                { id: 'ov', label: 'Value exceptions', value: overinsuredItems().length },
              ],
            },
          },
          {
            instanceId: 'team-ren',
            component: 'flexible_grid',
            dataRef: 'team-ren',
            provenance: 'verified',
            selectable: true,
            layoutHint: 'half',
            columns: ['customerName', 'dueInDays', 'reason'],
            rowKey: 'id',
            payload: {
              rows: DEMO_RENEWALS.map((r) => ({
                id: r.id,
                customerName: r.customerName,
                dueInDays: r.dueInDays,
                reason: r.reason,
              })),
            },
          },
          {
            instanceId: 'team-ov',
            component: 'flexible_grid',
            dataRef: 'team-ov',
            provenance: 'estimate',
            selectable: true,
            layoutHint: 'half',
            columns: ['label', 'difference'],
            rowKey: 'id',
            payload: {
              rows: overinsuredItems().map((r) => ({
                id: r.id,
                label: r.label,
                difference: zar(r.difference),
                detail: r.customerName,
              })),
            },
          },
        ],
      }),
    }
  }

  // Criteria combo example
  if (/more than two vehicles|paying too much|renew next month/.test(lower)) {
    const rows = DEMO_CUSTOMERS.filter((c) => c.vehicles > 2 || (c.vehicles >= 2 && (c.renewsInDays ?? 99) <= 40))
    return {
      reply: 'Composed a workspace for multi-vehicle customers near renewal who may be overpaying — no permanent page was built for this question.',
      provenanceNotes: ['calculated · composed filters', 'estimate · “paying too much” uses demo premium deltas'],
      spec: wrap({
        title: 'Composite criteria',
        objects: [
          {
            instanceId: 'combo-exp',
            component: 'explanation',
            dataRef: 'combo',
            provenance: 'recommendation',
            payload: {
              text: 'Matched customers with multiple vehicles and renewals in the near horizon. Premium pressure flagged where month-on-month increased.',
            },
          },
          {
            instanceId: 'combo-grid',
            component: 'flexible_grid',
            dataRef: 'combo-cust',
            provenance: 'calculated',
            selectable: true,
            expandable: true,
            rowKey: 'id',
            columns: ['name', 'vehicles', 'renewsInDays', 'monthlyPremium'],
            payload: {
              rows: (rows.length ? rows : DEMO_CUSTOMERS.filter((c) => c.vehicles >= 2)).map((c) => ({
                id: c.id,
                name: c.name,
                vehicles: c.vehicles,
                renewsInDays: c.renewsInDays ?? '—',
                monthlyPremium: zar(c.monthlyPremium),
                detail: c.attention ?? 'Review fleet values',
              })),
            },
          },
          {
            instanceId: 'combo-chart',
            component: 'chart_bar',
            dataRef: 'combo-chart',
            provenance: 'calculated',
            payload: {
              title: 'Premium vs last month',
              points: DEMO_CUSTOMERS.filter((c) => c.vehicles >= 2).map((c) => ({
                id: c.id,
                label: c.name.split(' ')[0],
                value: c.monthlyPremium - c.lastMonthPremium,
              })),
            },
          },
        ],
      }),
    }
  }

  return {
    reply: "I can work with registered Surface capabilities — try customers, renewals, over-insured values, attention, charts, bulk endorsements, or save workspace. I will not invent unregistered actions.",
    provenanceNotes: [],
    spec: wrap({
      objects: [
        {
          instanceId: 'help',
          component: 'recommendation',
          dataRef: 'help',
          provenance: 'recommendation',
          payload: {
            text: 'Ask for something you want to accomplish. I will compose a workspace from registered components and capabilities.',
          },
          actions: [
            { id: 'c', label: 'Customers', tool: 'local', args: { utter: 'Show my customers' } },
            { id: 'r', label: 'Renewals', tool: 'local', args: { utter: 'Retrieve upcoming renewals' } },
            { id: 'v', label: 'Over-insured', tool: 'local', args: { utter: 'Identify vehicles insured for more than market value' } },
            { id: 'a', label: 'Attention', tool: 'local', args: { utter: 'Who requires my attention and why?' } },
          ],
        },
      ],
      suggestedQuestions: [
        'Show my customers',
        'Show customers with multiple policies',
        'Retrieve upcoming renewals',
        'Identify vehicles insured for more than market value',
      ],
    }),
  }
}

function unavailable(message: string): SurfaceTurnResult {
  return {
    reply: message,
    provenanceNotes: [],
    unavailable: message,
    spec: wrap({
      objects: [
        {
          instanceId: 'unavail',
          component: 'error_state',
          dataRef: 'unavailable',
          state: 'error',
          payload: { message },
          unavailableReason: message,
        },
      ],
    }),
  }
}

export function buildStartupMyDay(role: string, audience: 'broker' | 'customer' = 'broker'): SurfaceTurnResult {
  return myDaySpec(role, audience)
}
