import type { StepResult, TurnContext, TurnResult } from '@/copilot/api'
import type { DataCategory } from '@/lib/supabase/category'
import type { ActiveRecordRef, DeskOp, ObjectDescriptor, PermittedAction } from '../types'
import { claimsFollowupFixture, documentsFixture, endorsementsFixture, valuationsFixture } from './starterPacks'
import { listNeedsCallToday } from './renewalJourney'
import { classifyViewIntent, queryBrokerLeads, type ViewDomain } from './leadsBook'
import { finishRun, startRun } from './runLog'
import { resolveCapabilities } from './availability'

export type PendingActivity = {
  kind: 'build_view'
  source: 'chip' | 'plus' | 'speech' | 'text'
  startedAt: string
}

export type OpenViewSource = 'chip' | 'text' | 'flash' | 'fallback'

export interface OpenViewInput {
  text: string
  category: DataCategory
  context: TurnContext
  threadId: string
  role: string
  actorName: string
  actorUserId: string
  tenantScope: string
  selected: ActiveRecordRef | null
  displayedOrder: string[]
  pendingActivity: PendingActivity | null
  source: OpenViewSource
  modelId?: string | null
  /** Explicit domain from chip (skips text classify). */
  domain?: ViewDomain | 'build_view'
  filter?: 'all' | 'due_today' | 'overdue'
  groupByStage?: boolean
  environmentLabel?: string
}

export interface OpenViewOutput extends TurnResult {
  objects: ObjectDescriptor[]
  actions: PermittedAction[]
  selected: ActiveRecordRef | null
  displayedOrder: string[]
  correlation_id: string
  deskOps?: DeskOp[]
  clearPending?: boolean
  setPending?: PendingActivity | null
  modelUsed?: string | null
  tabTitle?: string
  component?: string
  outcome: 'opened' | 'empty' | 'denied' | 'failed' | 'needs_choice' | 'blocked'
}

function step(
  partial: {
    clause: string
    status: StepResult['status']
    title: string
    summary: string
    job?: StepResult['job']
    data?: unknown
    receipt?: StepResult['receipt']
    input?: StepResult['input']
    error?: StepResult['error']
  },
  category: DataCategory,
): StepResult {
  return {
    index: 0,
    intent: 'overview',
    handled_by: 'ava',
    handed_off: false,
    category,
    links: [],
    job: partial.job ?? null,
    clause: partial.clause,
    status: partial.status,
    title: partial.title,
    summary: partial.summary,
    data: partial.data,
    receipt: partial.receipt,
    input: partial.input,
    error: partial.error,
  }
}

function domainActions(): PermittedAction[] {
  return [
    { id: 'view-leads', label: 'Leads', tool: 'ava.workspace.open_view', args: { domain: 'leads' } },
    { id: 'view-renewals', label: 'Renewals', tool: 'ava.workspace.open_view', args: { domain: 'renewals' } },
    { id: 'view-claims', label: 'Claims', tool: 'ava.workspace.open_view', args: { domain: 'claims' } },
    { id: 'view-quotes', label: 'Quotes', tool: 'ava.workspace.open_view', args: { domain: 'quotes' } },
  ]
}

function canOpenLeads(role: string): boolean {
  return ['broker', 'manager', 'admin', 'visitor'].includes(role)
}

export function openView(input: OpenViewInput): OpenViewOutput | null {
  const pending = input.pendingActivity?.kind === 'build_view'
  const domain = input.domain ?? classifyViewIntent(input.text, pending)
  if (!domain) return null

  const correlation_id = crypto.randomUUID()
  const modelUsed = input.source === 'flash' ? input.modelId ?? 'flash' : input.source === 'chip' ? 'chip' : input.source === 'fallback' ? 'fallback' : 'text'

  if (domain === 'build_view') {
    const run = startRun({
      correlation_id,
      thread_id: input.threadId,
      actor: input.actorName,
      operation: 'ava.workspace.build_view',
      tenant_scope: input.tenantScope,
      category: input.category,
    })
    finishRun(run.id, {
      status: 'completed',
      result_count: 0,
      steps: [
        { label: 'pending_activity', status: 'completed', detail: 'build_view' },
        { label: `source:${input.source}`, status: 'completed', detail: modelUsed },
      ],
    })
    return {
      copilot: 'ava',
      category: input.category,
      reply: 'Which work should this view focus on?',
      steps: [
        step(
          {
            clause: input.text,
            status: 'needs_choice',
            title: 'Build a view',
            summary: 'Choose a domain',
            job: 'ava.workspace.open_view' as StepResult['job'],
            input: { field: 'domain', label: 'Domain' },
          },
          input.category,
        ),
      ],
      context: input.context,
      objects: [],
      actions: domainActions(),
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id,
      setPending: { kind: 'build_view', source: input.source === 'chip' ? 'chip' : 'text', startedAt: new Date().toISOString() },
      clearPending: false,
      modelUsed,
      outcome: 'needs_choice',
    }
  }

  const caps = resolveCapabilities({ role: input.role, category: input.category })
  const openCap = caps.find((c) => c.capability_key === 'ava.workspace.open_view')
  if (openCap && !openCap.entitled) {
    return {
      copilot: 'ava',
      category: input.category,
      reply: 'Opening that view is not available for your role.',
      steps: [step({ clause: input.text, status: 'refused', title: 'View denied', summary: domain, error: { code: 'permission', message: 'Not entitled' } }, input.category)],
      context: input.context,
      objects: [],
      actions: [],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id,
      clearPending: true,
      modelUsed,
      outcome: 'denied',
    }
  }

  if (domain === 'leads') {
    if (!canOpenLeads(input.role) && input.role === 'customer') {
      return {
        copilot: 'ava',
        category: input.category,
        reply: 'Lead follow-ups are a broker workspace. You can review your renewal or open requests instead.',
        steps: [step({ clause: input.text, status: 'refused', title: 'Leads', summary: 'customer role' }, input.category)],
        context: input.context,
        objects: [],
        actions: [
          { id: 'my-renewal', label: 'Review my renewal', tool: 'ava.renewals.compare_motor' },
        ],
        selected: input.selected,
        displayedOrder: input.displayedOrder,
        correlation_id,
        clearPending: true,
        modelUsed,
        outcome: 'denied',
      }
    }

    const run = startRun({
      correlation_id,
      thread_id: input.threadId,
      actor: input.actorName,
      operation: 'ava.workspace.open_view',
      tenant_scope: input.tenantScope,
      category: input.category,
    })

    const result = queryBrokerLeads({
      filter: input.filter ?? 'all',
      groupByStage: input.groupByStage ?? false,
      actorUserId: input.actorUserId,
      dataMode: input.category,
    })

    if (!result.ok) {
      finishRun(run.id, {
        status: 'failed',
        error_safe: result.error,
        steps: [
          { label: 'open_view:leads', status: 'failed', detail: result.error },
          { label: `model:${modelUsed}`, status: 'completed' },
        ],
      })
      return {
        copilot: 'ava',
        category: input.category,
        reply: result.message,
        steps: [
          step(
            {
              clause: input.text,
              status: 'failed',
              title: 'Leads unavailable',
              summary: result.error,
              job: 'ava.workspace.open_view' as StepResult['job'],
              error: { code: result.error, message: result.message },
            },
            input.category,
          ),
        ],
        context: input.context,
        objects: [
          {
            instanceId: `leads-error-${correlation_id.slice(0, 8)}`,
            component: 'leads_followup_grid',
            dataRef: 'leads-book',
            freshness: 'live',
            payload: { ...result, rows: [] },
            accessOk: false,
            unavailableReason: result.message,
            boardScope: 'queue',
          },
        ],
        actions: [
          { id: 'retry-leads', label: 'Retry', tool: 'ava.workspace.open_view', args: { domain: 'leads' } },
          { id: 'change-scope', label: 'Change scope', tool: 'ava.workspace.build_view' },
        ],
        selected: input.selected,
        displayedOrder: input.displayedOrder,
        correlation_id,
        deskOps: [{ type: 'ensure_queue_tab', title: 'Leads', matchTitle: true, refresh: true }],
        clearPending: true,
        modelUsed,
        tabTitle: 'Leads',
        component: 'leads_followup_grid',
        outcome: result.error === 'permission_denied' ? 'denied' : 'failed',
      }
    }

    finishRun(run.id, {
      status: 'completed',
      result_count: result.rows.length,
      steps: [
        { label: 'open_view:leads', status: 'completed', detail: `rows=${result.rows.length}` },
        { label: `source:${input.source}`, status: 'completed', detail: modelUsed },
        { label: 'component:leads_followup_grid', status: 'completed' },
      ],
    })

    const empty = result.rows.length === 0
    return {
      copilot: 'ava',
      category: input.category,
      reply: empty
        ? 'Leads opened — no follow-ups match this scope. Clear filters or change scope.'
        : `Opened Lead follow-ups · ${result.rows.length} in your broker book.`,
      steps: [
        step(
          {
            clause: input.text,
            status: 'retrieved',
            title: 'Lead follow-ups',
            summary: empty ? 'zero rows' : `${result.rows.length} leads`,
            job: 'ava.workspace.open_view' as StepResult['job'],
            data: {
              domain: 'leads',
              rowCount: result.rows.length,
              filter: result.filter,
              dataMode: result.dataMode,
              refreshedAt: result.refreshedAt,
              model: modelUsed,
            },
          },
          input.category,
        ),
      ],
      context: input.context,
      objects: [
        {
          instanceId: `leads-grid-${correlation_id.slice(0, 8)}`,
          component: 'leads_followup_grid',
          dataRef: 'leads-book',
          freshness: 'live',
          payload: result,
          accessOk: true,
          boardScope: 'queue',
          columns: ['stage', 'owner', 'nextContact', 'dueDate'],
          commands: ['sort', 'filter', 'select'],
        },
      ],
      actions: empty
        ? [
            { id: 'clear-filters', label: 'Clear filters', tool: 'ava.workspace.open_view', args: { domain: 'leads', filter: 'all' } },
            { id: 'change-scope', label: 'Change scope', tool: 'ava.workspace.build_view' },
          ]
        : [
            { id: 'due-today', label: 'Due today', tool: 'ava.workspace.open_view', args: { domain: 'leads', filter: 'due_today' } },
            { id: 'group-stage', label: 'Group by stage', tool: 'ava.workspace.open_view', args: { domain: 'leads', groupByStage: true } },
            { id: 'save-view', label: 'Save view', tool: 'ava.workspace.save_template' },
          ],
      selected: input.selected,
      displayedOrder: result.rows.map((r) => r.id),
      correlation_id,
      deskOps: [
        { type: 'set_environment', label: input.environmentLabel ?? 'Browser · Demo' },
        { type: 'ensure_queue_tab', title: 'Leads', matchTitle: true, refresh: true },
      ],
      clearPending: true,
      modelUsed,
      tabTitle: 'Leads',
      component: 'leads_followup_grid',
      outcome: empty ? 'empty' : 'opened',
    }
  }

  if (domain === 'renewals') {
    const { rows } = listNeedsCallToday()
    const correlation = crypto.randomUUID()
    return {
      copilot: 'ava',
      category: input.category,
      reply: `Opened renewals call list · ${rows.length} due.`,
      steps: [step({ clause: input.text, status: 'retrieved', title: 'Renewals', summary: `${rows.length} calls`, job: 'ava.renewals.needs_call' as StepResult['job'] }, input.category)],
      context: input.context,
      objects: [
        {
          instanceId: `renewals-${correlation.slice(0, 8)}`,
          component: 'renewals_call_grid',
          dataRef: 'needs-call',
          freshness: 'live',
          payload: { rows, refreshedAt: new Date().toISOString(), sourceMode: 'Demo · renewals book' },
          accessOk: true,
          boardScope: 'queue',
        },
      ],
      actions: [],
      selected: input.selected,
      displayedOrder: rows.map((r) => r.id),
      correlation_id: correlation,
      deskOps: [{ type: 'ensure_queue_tab', title: 'Renewals', matchTitle: true, refresh: true }],
      clearPending: true,
      modelUsed,
      tabTitle: 'Renewals',
      component: 'renewals_call_grid',
      outcome: rows.length ? 'opened' : 'empty',
    }
  }

  if (domain === 'claims') {
    const fixture = claimsFollowupFixture()
    const correlation = crypto.randomUUID()
    return {
      copilot: 'ava',
      category: input.category,
      reply: `Claims follow-up: ${fixture.rows.length} items.`,
      steps: [step({ clause: input.text, status: 'retrieved', title: 'Claims', summary: fixture.label }, input.category)],
      context: input.context,
      objects: [
        {
          instanceId: `claims-${correlation.slice(0, 8)}`,
          component: 'claims_followup_grid',
          dataRef: 'claims-followup',
          freshness: 'snapshot',
          payload: fixture,
          accessOk: true,
          boardScope: 'queue',
          unavailableReason: fixture.capabilityAvailable ? undefined : `Action ${fixture.unavailableAction} not available in Demo`,
        },
      ],
      actions: [],
      selected: input.selected,
      displayedOrder: fixture.rows.map((r) => r.id),
      correlation_id: correlation,
      deskOps: [{ type: 'ensure_queue_tab', title: 'Claims follow-up', matchTitle: true }],
      clearPending: true,
      modelUsed,
      tabTitle: 'Claims follow-up',
      component: 'claims_followup_grid',
      outcome: 'opened',
    }
  }

  if (domain === 'quotes') {
    return {
      copilot: 'ava',
      category: input.category,
      reply: 'Quote comparison opens from a selected renewal or lead. Pick a client on the board, or open Renewals first.',
      steps: [step({ clause: input.text, status: 'needs_input', title: 'Quotes', summary: 'select a client' }, input.category)],
      context: input.context,
      objects: [],
      actions: [
        { id: 'view-renewals', label: 'Renewals', tool: 'ava.workspace.open_view', args: { domain: 'renewals' } },
        { id: 'view-leads', label: 'Leads', tool: 'ava.workspace.open_view', args: { domain: 'leads' } },
      ],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id,
      clearPending: true,
      modelUsed,
      outcome: 'needs_choice',
    }
  }

  if (domain === 'endorsements' || domain === 'documents' || domain === 'valuations') {
    const fixture =
      domain === 'endorsements' ? endorsementsFixture() : domain === 'documents' ? documentsFixture() : valuationsFixture()
    const component =
      domain === 'endorsements' ? 'endorsements_grid' : domain === 'documents' ? 'documents_grid' : 'valuations_grid'
    const title = domain === 'endorsements' ? 'Policy changes' : domain === 'documents' ? 'Documents' : 'Item valuations'
    const correlation = crypto.randomUUID()
    const writeGap = 'writeAvailable' in fixture && fixture.writeAvailable === false
    return {
      copilot: 'ava',
      category: input.category,
      reply: writeGap
        ? `Opened ${title} (read view). Preparing a change draft is labelled unavailable until the provider is connected.`
        : `Opened ${title} · ${fixture.rows.length} item(s).`,
      steps: [step({ clause: input.text, status: 'retrieved', title, summary: `${fixture.rows.length} rows` }, input.category)],
      context: input.context,
      objects: [
        {
          instanceId: `${domain}-${correlation.slice(0, 8)}`,
          component,
          dataRef: domain,
          freshness: 'snapshot',
          payload: fixture,
          accessOk: true,
          boardScope: 'queue',
          unavailableReason: writeGap ? `Action ${(fixture as { unavailableAction?: string }).unavailableAction} not available in Demo` : undefined,
        },
      ],
      actions: [],
      selected: input.selected,
      displayedOrder: fixture.rows.map((r) => r.id),
      correlation_id: correlation,
      deskOps: [{ type: 'ensure_queue_tab', title, matchTitle: true }],
      clearPending: true,
      modelUsed,
      tabTitle: title,
      component,
      outcome: fixture.rows.length ? 'opened' : 'empty',
    }
  }

  return null
}

/** Flash / fallback: authorised view choices when interpret fails. */
export function viewChoiceFallback(input: Omit<OpenViewInput, 'domain' | 'source'> & { reason: string }): OpenViewOutput {
  return {
    copilot: 'ava',
    category: input.category,
    reply: `${input.reason} Choose a supported view to continue — your work is preserved.`,
    steps: [
      step(
        {
          clause: input.text,
          status: 'needs_choice',
          title: 'Choose a view',
          summary: input.reason,
          input: { field: 'domain', label: 'Domain' },
        },
        input.category,
      ),
    ],
    context: input.context,
    objects: [],
    actions: domainActions(),
    selected: input.selected,
    displayedOrder: input.displayedOrder,
    correlation_id: crypto.randomUUID(),
    clearPending: false,
    setPending: input.pendingActivity ?? { kind: 'build_view', source: 'text', startedAt: new Date().toISOString() },
    modelUsed: 'fallback',
    outcome: 'needs_choice',
  }
}
