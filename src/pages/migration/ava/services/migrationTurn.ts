import type { StepResult, TurnContext, TurnResult } from '@/copilot/api'
import type { DataCategory } from '@/lib/supabase/category'
import { compactCapabilityIndex, resolveCapabilities } from './availability'
import {
  alternativesForRenewal,
  compareMotorRenewal,
  dismissPreparedOffer,
  getActiveLayout,
  getActiveThemeId,
  getCaseSnapshot,
  getPoloFixture,
  listNeedsCallToday,
  patchPanelWidth,
  prepareOptionForClient,
  prepareRenewalCallView,
  requestBrokerOption,
  saveActiveLayout,
  saveRenewalCallView,
  sendOptionForDecision,
  setActiveTheme,
} from './renewalJourney'
import { assertCaseAccess, getClientVisibleOffer } from './caseStore'
import { finishRun, startRun } from './runLog'
import {
  archiveTheme,
  createBatch,
  getTheme,
  listThemes,
  patchTheme,
  restoreTheme,
  seedStarters,
  suggestThemes,
  warmerVariant,
  type ThemeItemInput,
} from './themeCatalogue'
import type { ActiveRecordRef, DeskOp, ObjectDescriptor, PermittedAction } from '../types'
import {
  applyWorkspaceTemplate,
  listFavourites,
  pinCase,
  resolveDefaultTemplate,
  saveReusableView,
  setWorkspaceDefault,
  useSessionArrangement,
} from './viewTemplates'
import { alternativesForClient, getRenewalClient, listRenewalClients, resolvePendingForCase } from './multiClientRenewals'
import {
  buildStarterPackDraft,
  claimsFollowupFixture,
  listDraftStarterPacks,
  listPublishedStarterPacks,
  publishStarterPack,
  setPackAsBrokerageDefault,
} from './starterPacks'
import { openView, type OpenViewSource, type PendingActivity } from './openView'
import type { ViewDomain } from './leadsBook'
import { isClientOverviewIntent, queryClientOverview } from './clientOverview'
import { runCalculatorUtterance } from '@/calculators/ava'

export interface MigrationTurnInput {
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
  /** Last suggested theme drafts (suggest ten) — not yet saved */
  draftThemes?: ThemeItemInput[]
  lastThemeListIds?: string[]
  activeTabId?: string | null
  environmentLabel?: string
  pendingActivity?: PendingActivity | null
  viewSource?: OpenViewSource
  viewDomain?: ViewDomain | 'build_view'
  viewFilter?: 'all' | 'due_today' | 'overdue'
  viewGroupByStage?: boolean
  modelId?: string | null
}

export interface MigrationTurnOutput extends TurnResult {
  objects: ObjectDescriptor[]
  actions: PermittedAction[]
  selected: ActiveRecordRef | null
  displayedOrder: string[]
  draftThemes?: ThemeItemInput[]
  lastThemeListIds?: string[]
  correlation_id: string
  deskOps?: DeskOp[]
  clearPending?: boolean
  setPending?: PendingActivity | null
  modelUsed?: string | null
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
    links?: StepResult['links']
    subject?: StepResult['subject']
  },
  category: DataCategory,
  index = 0,
): StepResult {
  const { job, links, ...rest } = partial
  return {
    index,
    intent: 'overview',
    handled_by: 'ava',
    handed_off: false,
    category,
    links: links ?? [],
    job: job ?? null,
    ...rest,
  }
}

function runTool<T>(
  input: MigrationTurnInput,
  operation: string,
  fn: () => T,
): { result: T; correlation_id: string; runId: string } {
  const correlation_id = crypto.randomUUID()
  const run = startRun({
    correlation_id,
    thread_id: input.threadId,
    actor: input.actorName,
    operation,
    tenant_scope: input.tenantScope,
    category: input.category,
  })
  try {
    const result = fn()
    finishRun(run.id, {
      status: 'completed',
      result_count: Array.isArray(result) ? result.length : 1,
      steps: [{ label: operation, status: 'completed' }],
    })
    return { result, correlation_id, runId: run.id }
  } catch (e) {
    finishRun(run.id, {
      status: 'failed',
      error_safe: (e as Error).message,
      steps: [{ label: operation, status: 'failed', detail: (e as Error).message }],
    })
    throw e
  }
}

/** Local migration Ava router for proof utterances; falls through with null for generic copilot. */
export function migrationTurn(input: MigrationTurnInput): MigrationTurnOutput | null {
  const text = input.text.trim()
  const lower = text.toLowerCase()
  const category = input.category
  const caps = resolveCapabilities({ role: input.role, category })

  // View protocol — chips / pending build_view / lead-oriented paraphrases
  const viewed = openView({
    text,
    category,
    context: input.context,
    threadId: input.threadId,
    role: input.role,
    actorName: input.actorName,
    actorUserId: input.actorUserId,
    tenantScope: input.tenantScope,
    selected: input.selected,
    displayedOrder: input.displayedOrder,
    pendingActivity: input.pendingActivity ?? null,
    source: input.viewSource ?? (input.viewDomain ? 'chip' : 'text'),
    domain: input.viewDomain,
    filter: input.viewFilter,
    groupByStage: input.viewGroupByStage,
    modelId: input.modelId,
    environmentLabel: input.environmentLabel,
  })
  if (viewed) {
    return {
      copilot: viewed.copilot,
      category: viewed.category,
      reply: viewed.reply,
      steps: viewed.steps,
      context: viewed.context,
      objects: viewed.objects,
      actions: viewed.actions,
      selected: viewed.selected,
      displayedOrder: viewed.displayedOrder,
      correlation_id: viewed.correlation_id,
      deskOps: viewed.deskOps,
      clearPending: viewed.clearPending,
      setPending: viewed.setPending,
      modelUsed: viewed.modelUsed,
    }
  }

  const calculatorTurn = runCalculatorUtterance({
    text,
    role: input.role,
    category,
    confirm: /yes,? save this calculation|yes,? share this calculation/i.test(text),
  })
  if (calculatorTurn) {
    const { result, correlation_id } = runTool(input, calculatorTurn.capability, () => calculatorTurn)
    return {
      copilot: 'ava',
      category,
      reply: result.reply,
      steps: [step({ clause: text, status: result.needsConfirmation ? 'needs_input' : 'retrieved', title: 'Calculator', summary: result.reply }, category)],
      context: input.context,
      objects: [],
      actions: result.needsConfirmation
        ? [{ id: 'confirm-calc', label: result.needsConfirmation === 'save' ? 'Confirm save' : 'Confirm share', tool: calculatorTurn.capability }]
        : [{ id: 'open-calculators', label: 'Open calculators', tool: 'calculators.list' }],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id,
    }
  }

  if (/what can you do/i.test(text) || /what (are|is) (you|ava) (able|able to)|capabilities here/i.test(lower)) {
    const index = compactCapabilityIndex(caps)
    const correlation_id = crypto.randomUUID()
    return {
      copilot: 'ava',
      category,
      reply: index,
      steps: [
        step(
          {
            clause: text,
            status: 'retrieved',
            title: 'Chat vs Work',
            summary: 'Chat answers here; Work opens on the board in this Ava area.',
            job: null,
            data: { capabilities: caps.filter((c) => c.entitled) },
          },
          category,
        ),
      ],
      context: input.context,
      objects: [],
      actions: caps
        .filter((c) => c.entitled && c.enabled && c.family !== 'appearance')
        .slice(0, 4)
        .map((c) => ({ id: c.capability_key, label: c.business_name, tool: c.handler_name })),
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id,
    }
  }

  if (isClientOverviewIntent(text)) {
    const overview = queryClientOverview({ selected: input.selected, actorUserId: input.actorUserId, text })
    const operation = overview.ok ? overview.handler : 'records.overview'
    const { result, correlation_id } = runTool(input, operation, () => overview)
    if (!result.ok) {
      if (result.error === 'needs_selection') {
        return {
          copilot: 'ava',
          category,
          reply: result.message,
          steps: [
            step(
              {
                clause: text,
                status: 'needs_input',
                title: 'Select a client',
                summary: result.message,
                job: 'records.overview',
                input: { field: 'subject', label: 'Client on the board' },
              },
              category,
            ),
          ],
          context: input.context,
          objects: [],
          actions: [
            { id: 'open-leads', label: 'Open leads', tool: 'ava.workspace.open_view', args: { domain: 'leads' } },
            { id: 'open-activity', label: 'MCP activity', tool: 'mcp.activity' },
          ],
          selected: input.selected,
          displayedOrder: input.displayedOrder,
          correlation_id,
        }
      }
      return fail(input, text, result.message, correlation_id)
    }
    const caseRef = {
      id: result.subjectId,
      label: result.subjectLabel,
      kind: result.recordKind === 'renewal' ? ('renewal' as const) : ('lead' as const),
      dataRef: result.subjectId,
    }
    const obj: ObjectDescriptor = {
      instanceId: crypto.randomUUID(),
      component: 'client_overview',
      dataRef: result.subjectId,
      freshness: 'snapshot',
      commands: ['select'],
      payload: result,
      accessOk: true,
      boardScope: 'case',
      caseId: result.subjectId,
    }
    return {
      copilot: 'ava',
      category,
      reply: `${result.summary} Details are on the Work board.`,
      steps: [
        step(
          {
            clause: text,
            status: 'retrieved',
            title: result.subjectLabel,
            summary: result.summary,
            job: result.handler,
            data: result,
            links: result.openPath ? [{ label: 'Open record', to: result.openPath }] : [],
          },
          category,
        ),
      ],
      context: input.context,
      objects: [obj],
      actions: [
        ...(result.openPath
          ? [{ id: 'open-record', label: 'Open record', tool: 'desk.open_lead', args: { path: result.openPath } }]
          : []),
        {
          id: 'next-0',
          label: result.nextActions[0] ?? 'Open related view',
          tool: 'ava.workspace.open_view',
          args: { domain: result.recordKind === 'lead' ? 'leads' : 'renewals' },
        },
        { id: 'open-activity', label: 'MCP activity', tool: 'mcp.activity' },
      ],
      selected: input.selected ?? caseRef,
      displayedOrder: input.displayedOrder.includes(result.subjectId)
        ? input.displayedOrder
        : [...input.displayedOrder, result.subjectId],
      correlation_id,
      deskOps: [{ type: 'open_or_focus_case', caseRef, title: result.subjectLabel }],
    }
  }

  if (/who is priya|who.?s priya|priya naidoo/i.test(lower) && !/prepare|send|find alternatives|what do we know|spice|café|cafe|overview/i.test(lower)) {
    return {
      copilot: 'ava',
      category,
      reply:
        'Priya Naidoo is the demo customer on the VW Polo motor renewal (CL-S1001). Demo as “Priya Naidoo” under the Ava motor renewal group — her Work path is compare renewal → ask broker for the old excess → later see the offer Lerato sends. She is not the Spice Café commercial prospect.',
      steps: [step({ clause: text, status: 'retrieved', title: 'Who is Priya', summary: 'Ava renewal customer' }, category)],
      context: input.context,
      objects: [],
      actions: [{ id: 'compare', label: 'Compare Polo renewal', tool: 'ava.renewals.compare_motor' }],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id: crypto.randomUUID(),
    }
  }

  if (/premium went up|what changed on my polo|polo\?/i.test(lower)) {
    const { result, correlation_id } = runTool(input, 'ava.renewals.compare_motor', () => compareMotorRenewal('polo'))
    if (!result.ok) {
      return fail(input, text, result.error, correlation_id)
    }
    const obj: ObjectDescriptor = {
      instanceId: crypto.randomUUID(),
      component: 'renewal_comparison',
      dataRef: result.fixture.id,
      freshness: 'snapshot',
      commands: ['select'],
      payload: result,
      accessOk: true,
      boardScope: 'case',
      caseId: result.fixture.id,
    }
    return {
      copilot: 'ava',
      category,
      reply: result.narrative,
      steps: [
        step(
          {
            clause: text,
            status: 'retrieved',
            title: 'Motor renewal comparison',
            summary: result.narrative,
            job: 'ava.renewals.compare_motor' as StepResult['job'],
            data: result,
          },
          category,
        ),
      ],
      context: input.context,
      objects: [obj],
      actions: [
        {
          id: 'ask-broker-5k',
          label: 'Ask broker for R5,000 excess',
          tool: 'ava.tasks.request_broker_option',
          args: { requestedExcess: 5000 },
        },
      ],
      selected: {
        id: result.fixture.id,
        label: `${result.fixture.clientName.split(' ').pop()} · Polo renewal`,
        kind: 'renewal',
        dataRef: result.fixture.id,
      },
      displayedOrder: [result.fixture.id],
      correlation_id,
    }
  }

  if (/ask my broker|r5[, ]?000 basic excess|option with a r5|option with my old excess/i.test(lower)) {
    const fixture = getPoloFixture()
    const requestedExcess = /old excess/i.test(lower) ? fixture.current.basicExcess : 5000
    const { result, correlation_id } = runTool(input, 'ava.tasks.request_broker_option', () =>
      requestBrokerOption({
        renewalId: fixture.renewalId,
        requestedExcess,
        premiumCeiling: null,
        originalRequest: text,
        organisationId: input.tenantScope,
        correlationId: null,
      }),
    )
    if (!result.ok) return fail(input, text, result.error, correlation_id)
    const collapsedComparison: ObjectDescriptor = {
      instanceId: 'cmp-polo-collapsed',
      component: 'renewal_comparison',
      dataRef: fixture.id,
      freshness: 'snapshot',
      payload: { ...compareMotorRenewal('polo'), collapsed: true },
      accessOk: true,
      boardScope: 'case',
      caseId: fixture.id,
    }
    const obj: ObjectDescriptor = {
      instanceId: crypto.randomUUID(),
      component: 'broker_task_card',
      dataRef: fixture.id,
      freshness: 'live',
      payload: {
        taskId: result.taskId,
        reused: result.reused,
        requestedExcess,
        vehicle: result.fixture.shortVehicleLabel,
        status: result.status,
        label: 'Demo sample task',
        clientName: result.fixture.clientName,
        assignedBroker: result.assignedBroker,
      },
      accessOk: true,
      boardScope: 'case',
      caseId: fixture.id,
    }
    return {
      copilot: 'ava',
      category,
      reply: result.reused
        ? `I’ve asked ${result.assignedBroker} again — reusing request ${result.taskId} for a R${requestedExcess.toLocaleString('en-ZA')} basic excess. Status: Awaiting broker.`
        : `I’ve asked ${result.assignedBroker} to find an option with a R${requestedExcess.toLocaleString('en-ZA')} basic excess.`,
      steps: [
        step(
          {
            clause: text,
            status: 'saved',
            title: result.reused ? 'Broker task reused' : 'Broker task created',
            summary: `Task ${result.taskId}`,
            job: 'ava.tasks.request_broker_option' as StepResult['job'],
            receipt: {
              reference: result.taskId,
              record_type: 'task',
              summary: `Broker option request · R${requestedExcess.toLocaleString('en-ZA')} excess`,
              open_path: '/ava/desk',
              replayed: result.reused,
              category,
            },
            data: result,
          },
          category,
        ),
      ],
      context: input.context,
      objects: [collapsedComparison, obj],
      actions: [],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id,
    }
  }

  if (/how much more.*(per year|a year|annually)|per year\??$/i.test(lower)) {
    const cmp = compareMotorRenewal('polo')
    if (!cmp.ok) return fail(input, text, cmp.error, crypto.randomUUID())
    const monthly = cmp.premiumDelta
    const yearly = monthly * 12
    return {
      copilot: 'ava',
      category,
      reply: `That is ${monthly >= 0 ? '+' : ''}R${monthly.toLocaleString('en-ZA')} per month, or R${yearly.toLocaleString('en-ZA')} over twelve months — based on the selected comparison. Layout unchanged.`,
      steps: [
        step(
          {
            clause: text,
            status: 'retrieved',
            title: 'Annualised premium change',
            summary: `R${yearly.toLocaleString('en-ZA')} / year`,
            data: { monthly, yearly, source: input.selected?.id ?? cmp.fixture.id },
          },
          category,
        ),
      ],
      context: input.context,
      objects: [],
      actions: [],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id: crypto.randomUUID(),
    }
  }

  if (/open priya.*(new tab|tab)|priya.?s renewal in a new tab/i.test(lower)) {
    const fixture = getPoloFixture()
    const caseRef = {
      id: fixture.id,
      label: `${fixture.clientName} · ${fixture.shortVehicleLabel}`,
      kind: 'renewal' as const,
      dataRef: fixture.id,
    }
    const forceDuplicate = /duplicate|another tab|second tab/i.test(lower)
    return {
      copilot: 'ava',
      category,
      reply: forceDuplicate
        ? `Opened another tab for ${fixture.clientName}.`
        : `Opened ${fixture.clientName}'s renewal in a case tab. Returning to the list restores its working state; asking again focuses this tab.`,
      steps: [step({ clause: text, status: 'retrieved', title: 'Case tab', summary: caseRef.label }, category)],
      context: input.context,
      objects: [],
      actions: [],
      selected: { id: caseRef.id, label: caseRef.label, kind: 'renewal', dataRef: caseRef.dataRef },
      displayedOrder: input.displayedOrder,
      correlation_id: crypto.randomUUID(),
      deskOps: [{ type: 'open_or_focus_case', caseRef, title: `${fixture.clientName.split(' ').pop()} renewal`, forceDuplicate }],
    }
  }

  if (/keep the list visible|split.*(list|queue)|list visible while/i.test(lower)) {
    return {
      copilot: 'ava',
      category,
      reply:
        'Split the active tab into a queue and a detail pane. Selecting the next client refreshes every dependent panel. Opening a new tab is different — that keeps a separate case surface.',
      steps: [step({ clause: text, status: 'saved', title: 'Split desk', summary: 'queue + detail' }, category)],
      context: input.context,
      objects: [],
      actions: [],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id: crypto.randomUUID(),
      deskOps: [{ type: 'ensure_queue_tab', title: 'My call list' }, { type: 'split_active' }],
    }
  }

  if (/undo (the )?layout|undo that resize/i.test(lower)) {
    return {
      copilot: 'ava',
      category,
      reply: 'Reverted the last layout change. Chat, drag and keyboard resize share the same undo stack.',
      steps: [step({ clause: text, status: 'saved', title: 'Layout undo', summary: 'previous layout' }, category)],
      context: input.context,
      objects: [],
      actions: [],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id: crypto.randomUUID(),
      deskOps: [{ type: 'undo_layout' }],
    }
  }

  if (/need(s)? a call today|which renewals need|my call list|start my day/i.test(lower)) {
    if (input.role === 'customer') {
      return fail(input, text, 'Renewals needing a call is available to brokers.', crypto.randomUUID())
    }
    const { result, correlation_id } = runTool(input, 'ava.renewals.needs_call', () => listNeedsCallToday())
    const priya = result.rows.find((r) => r.isPolo)
    const obj: ObjectDescriptor = {
      instanceId: 'renewals-call-grid',
      component: 'renewals_call_grid',
      dataRef: 'renewals-needs-call',
      freshness: 'live',
      columns: ['client', 'vehicle', 'reason', 'dueDate', 'nextAction'],
      rowKey: 'id',
      expandType: 'polo_request',
      commands: ['sort', 'filter', 'expand', 'select'],
      payload: result,
      accessOk: true,
      boardScope: 'queue',
      caseId: null,
    }
    const def = resolveDefaultTemplate({
      roleKey: input.role,
      taskKey: 'morning_call_list',
      userId: input.actorUserId,
      tenantId: input.tenantScope,
    })
    return {
      copilot: 'ava',
      category,
      reply: priya?.customerRequestText
        ? `Three renewals need a call. Priya has asked for a lower excess.${def ? ` Using default “${def.template.name}”.` : ''}`
        : `${result.rows.length} renewals need a call today (${result.label}). Expand a row for the request detail.`,
      steps: [
        step(
          {
            clause: text,
            status: 'retrieved',
            title: 'Renewals needing a call',
            summary: `${result.rows.length} rows`,
            job: 'ava.renewals.needs_call' as StepResult['job'],
            data: result,
          },
          category,
        ),
      ],
      context: input.context,
      objects: [obj],
      actions: [],
      selected: input.selected,
      displayedOrder: result.rows.map((r) => r.id),
      correlation_id,
      deskOps: [{ type: 'ensure_queue_tab', title: 'My call list', refresh: true }],
    }
  }

  if (/alternatives for this|get alternatives|side by side|african sunset.*excess|use african sunset.*option/i.test(lower)) {
    const selectedId =
      input.selected?.dataRef ??
      (/polo|old excess|african sunset|priya|naidoo/i.test(lower) ? getPoloFixture().id : null)
    if (!selectedId || (/this one|this client|this renewal/i.test(lower) && !input.selected && !/polo|priya|naidoo|old excess/i.test(lower))) {
      return {
        copilot: 'ava',
        category,
        reply: 'Which client should I use? Select a renewal row or name the vehicle.',
        steps: [step({ clause: text, status: 'needs_input', title: 'Select renewal', summary: 'Ambiguous reference', input: { field: 'renewal', label: 'Renewal' } }, category)],
        context: input.context,
        objects: [],
        actions: [],
        selected: input.selected,
        displayedOrder: input.displayedOrder,
        correlation_id: crypto.randomUUID(),
      }
    }
    const fixture = getPoloFixture()
    const excess = /old excess|5[, ]?000|r5/i.test(lower) ? fixture.current.basicExcess : fixture.requestedExcess ?? fixture.current.basicExcess
    const african = listThemes().find((t) => t.starter_key === 'african_sunset')
    const useSunset = /african sunset|side by side|highlight/i.test(lower) || true
    if (useSunset && african) {
      prepareRenewalCallView({ themeId: african.id, highlightExcess: true, multiOffer: true })
    }
    const { result, correlation_id } = runTool(input, 'ava.quotes.alternatives_for_renewal', () =>
      alternativesForRenewal({
        renewalId: selectedId,
        basicExcess: excess,
        organisationId: input.tenantScope,
        themeId: african?.id ?? null,
        highlightExcess: true,
      }),
    )
    if (!result.ok) return fail(input, text, result.error, correlation_id)
    const match = result.matches[0]
    const obj: ObjectDescriptor = {
      instanceId: 'quote-alts-polo',
      component: 'quote_alternatives',
      dataRef: selectedId,
      freshness: 'snapshot',
      payload: {
        ...result,
        requestedExcess: excess,
        demo: true,
        themeName: african?.name ?? 'African Sunset',
      },
      accessOk: true,
      boardScope: 'case',
      caseId: selectedId,
    }
    return {
      copilot: 'ava',
      category,
      reply: match
        ? `Option A keeps Priya’s R${excess.toLocaleString('en-ZA')} basic excess for R${Math.abs(match.monthlyPremium - fixture.offer.monthlyPremium)} less per month than the renewal.`
        : `Alternatives for the selected renewal with R${excess.toLocaleString('en-ZA')} basic excess.`,
      steps: [
        step(
          {
            clause: text,
            status: 'retrieved',
            title: 'Quote alternatives',
            summary: `Matches ${result.matches.length}`,
            job: 'ava.quotes.alternatives_for_renewal' as StepResult['job'],
            data: result,
          },
          category,
        ),
      ],
      context: input.context,
      objects: [obj],
      actions: [
        { id: 'prepare-a', label: 'Prepare Option A for Priya', tool: 'ava.offers.prepare', args: { offerId: 'option-a' } },
        { id: 'save-view', label: 'Save call view', tool: 'appearance.save_view' },
      ],
      selected: input.selected ?? {
        id: selectedId,
        label: `${fixture.clientName} · ${fixture.shortVehicleLabel}`,
        kind: 'renewal',
        dataRef: selectedId,
      },
      displayedOrder: input.displayedOrder,
      correlation_id,
    }
  }

  if (/prepare option a|prepare option-a/i.test(lower)) {
    const fixture = getPoloFixture()
    const { result, correlation_id } = runTool(input, 'ava.offers.prepare', () =>
      prepareOptionForClient({
        renewalId: fixture.renewalId,
        offerId: 'option-a',
        preparedBy: input.actorName,
        organisationId: input.tenantScope,
      }),
    )
    if (!result.ok) return fail(input, text, result.error, correlation_id)
    const obj: ObjectDescriptor = {
      instanceId: crypto.randomUUID(),
      component: 'offer_approval',
      dataRef: fixture.id,
      freshness: 'live',
      payload: {
        draftId: result.draft.id,
        recipientName: result.draft.recipient_name,
        offerLabel: result.draft.terms.label,
        terms: result.draft.terms,
        channel: result.draft.channel,
        status: result.draft.status,
      },
      accessOk: true,
      boardScope: 'case',
      caseId: fixture.id,
    }
    return {
      copilot: 'ava',
      category,
      reply: `Prepared ${result.draft.terms.label} for ${result.draft.recipient_name}. Review the recipient and terms, then approve to send.`,
      steps: [
        step(
          {
            clause: text,
            status: 'saved',
            title: 'Offer draft prepared',
            summary: result.draft.id,
            job: 'ava.offers.prepare' as StepResult['job'],
            data: result,
            input: { field: 'approve', label: 'Approve send?' },
          },
          category,
        ),
      ],
      context: input.context,
      objects: [obj],
      actions: [
        { id: 'approve-send', label: 'Approve & send', tool: 'ava.offers.send_for_decision' },
        { id: 'dismiss', label: 'Dismiss', tool: 'ava.offers.dismiss' },
      ],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id,
    }
  }

  if (/dismiss approval|keep (as )?draft|do not send/i.test(lower)) {
    const draft = dismissPreparedOffer()
    return {
      copilot: 'ava',
      category,
      reply: draft
        ? `Approval dismissed. Draft ${draft.id} remains unsent (${draft.terms.label}).`
        : 'No pending approval to dismiss.',
      steps: [step({ clause: text, status: 'saved', title: 'Approval dismissed', summary: draft?.id ?? 'none' }, category)],
      context: input.context,
      objects: [],
      actions: draft ? [{ id: 'prepare-again', label: 'Prepare Option A again', tool: 'ava.offers.prepare' }] : [],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id: crypto.randomUUID(),
    }
  }

  if (/send option a|approve and send|approve & send|send .* to priya/i.test(lower)) {
    const fixture = getPoloFixture()
    const selectedOk =
      input.selected &&
      (input.selected.kind === 'renewal' || input.selected.id === fixture.id || /priya/i.test(input.selected.label))
    if (!selectedOk) {
      return {
        copilot: 'ava',
        category,
        reply: 'No client selected. Open a renewal on the board first, then send Option A.',
        steps: [
          step(
            {
              clause: text,
              status: 'needs_input',
              title: 'Send blocked',
              summary: 'No client selected',
              input: { field: 'client', label: 'Select a client' },
            },
            category,
          ),
        ],
        context: input.context,
        objects: [],
        actions: [
          { id: 'call-list', label: 'Open renewals', tool: 'ava.renewals.needs_call' },
          { id: 'sample', label: 'Try a sample renewal', tool: 'ava.renewals.compare_motor' },
        ],
        selected: input.selected,
        displayedOrder: input.displayedOrder,
        correlation_id: crypto.randomUUID(),
      }
    }
    let caseState = getCaseSnapshot()
    if (!caseState.draft || caseState.draft.status === 'draft') {
      const prepared = prepareOptionForClient({
        renewalId: fixture.renewalId,
        offerId: 'option-a',
        preparedBy: input.actorName,
        organisationId: input.tenantScope,
      })
      if (!prepared.ok) return fail(input, text, prepared.error, crypto.randomUUID())
      caseState = getCaseSnapshot()
    }
    const access = assertCaseAccess({ organisationId: input.tenantScope, renewalId: fixture.renewalId })
    const { result, correlation_id } = runTool(input, 'ava.offers.send_for_decision', () =>
      sendOptionForDecision({
        renewalId: fixture.renewalId,
        organisationId: input.tenantScope,
        actorBrokerageOk: access.ok,
      }),
    )
    if (!result.ok) return fail(input, text, result.error, correlation_id)
    const obj: ObjectDescriptor = {
      instanceId: crypto.randomUUID(),
      component: 'offer_receipt',
      dataRef: result.delivery.id,
      freshness: 'live',
      payload: {
        status: result.delivery.status,
        vehicle: fixture.shortVehicleLabel,
        monthlyPremium: result.delivery.terms.monthlyPremium,
        basicExcess: result.delivery.terms.basicExcess,
        simulated: result.delivery.simulated,
        footer: 'Current cover remains in force.',
      },
      accessOk: true,
    }
    return {
      copilot: 'ava',
      category,
      reply: `Option A was sent to ${result.delivery.recipient_name} after your approval.`,
      steps: [
        step(
          {
            clause: text,
            status: 'saved',
            title: 'Offer sent',
            summary: result.delivery.id,
            job: 'ava.offers.send_for_decision' as StepResult['job'],
            receipt: {
              reference: result.delivery.id,
              record_type: 'offer',
              summary: `Awaiting client decision · ${result.delivery.terms.label}`,
              open_path: '/ava/desk',
              replayed: false,
              category,
            },
            data: result,
          },
          category,
        ),
      ],
      context: input.context,
      objects: [obj],
      actions: [{ id: 'open-activity', label: 'Open MCP activity', tool: 'mcp.activity' }],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id,
    }
  }

  if (/show (my )?offer|awaiting (my |client )?decision|what did (lerato|my broker) send/i.test(lower)) {
    const delivery = getClientVisibleOffer(getPoloFixture().clientId)
    if (!delivery) {
      return {
        copilot: 'ava',
        category,
        reply: 'No offer has been sent for your decision yet.',
        steps: [step({ clause: text, status: 'retrieved', title: 'No offer', summary: 'none' }, category)],
        context: input.context,
        objects: [],
        actions: [],
        selected: input.selected,
        displayedOrder: input.displayedOrder,
        correlation_id: crypto.randomUUID(),
      }
    }
    const fixture = getPoloFixture()
    const obj: ObjectDescriptor = {
      instanceId: crypto.randomUUID(),
      component: 'offer_receipt',
      dataRef: delivery.id,
      freshness: 'live',
      payload: {
        status: delivery.status,
        vehicle: fixture.shortVehicleLabel,
        monthlyPremium: delivery.terms.monthlyPremium,
        basicExcess: delivery.terms.basicExcess,
        simulated: delivery.simulated,
        footer: 'Current cover remains in force. Policy binding needs your acceptance later.',
      },
      accessOk: true,
    }
    return {
      copilot: 'ava',
      category,
      reply: `You have an offer awaiting your decision: ${delivery.terms.label} at R${delivery.terms.monthlyPremium}/month with R${delivery.terms.basicExcess.toLocaleString('en-ZA')} basic excess.`,
      steps: [step({ clause: text, status: 'retrieved', title: 'Client offer', summary: delivery.id, data: delivery }, category)],
      context: input.context,
      objects: [obj],
      actions: [],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id: crypto.randomUUID(),
    }
  }

  // Themes
  if (/what makes a theme good|theme good for renewal/i.test(lower)) {
    return {
      copilot: 'ava',
      category,
      reply:
        'For renewal reviews, prefer clear text on background (4.5:1+), a calm surface for tables, and an accent reserved for deltas such as excess changes. African Sunset and Executive are tagged for renewal review and management reports in the starter catalogue.',
      steps: [step({ clause: text, status: 'retrieved', title: 'Theme guidance', summary: 'No persistent change' }, category)],
      context: input.context,
      objects: [],
      actions: [],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id: crypto.randomUUID(),
    }
  }

  if (/suggest ten themes|suggest 10 themes/i.test(lower)) {
    const drafts = suggestThemes(10)
    const obj: ObjectDescriptor = {
      instanceId: crypto.randomUUID(),
      component: 'theme_swatch_strip',
      dataRef: 'theme-drafts',
      freshness: 'snapshot',
      commands: ['select'],
      payload: { mode: 'draft', items: drafts },
      accessOk: true,
    }
    return {
      copilot: 'ava',
      category,
      reply: 'Here are ten draft theme candidates (not saved). Say “save those ten” or “add ten themes” to persist.',
      steps: [step({ clause: text, status: 'retrieved', title: 'Suggested themes', summary: '10 drafts', data: { drafts } }, category)],
      context: input.context,
      objects: [obj],
      actions: [{ id: 'save-those', label: 'Save those ten for personal', tool: 'themes_create_batch' }],
      selected: input.selected,
      displayedOrder: drafts.map((_, i) => `draft-${i}`),
      draftThemes: drafts,
      lastThemeListIds: undefined,
      correlation_id: crypto.randomUUID(),
    }
  }

  if (/could we add ten/i.test(lower) && !/add ten themes/i.test(lower)) {
    return {
      copilot: 'ava',
      category,
      reply: 'Yes — I can generate and save ten personal themes in one batch. Say “add ten themes” when you want me to proceed.',
      steps: [step({ clause: text, status: 'retrieved', title: 'Feasibility', summary: 'No write' }, category)],
      context: input.context,
      objects: [],
      actions: [{ id: 'add-ten', label: 'Add ten themes', tool: 'themes_create_batch' }],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id: crypto.randomUUID(),
    }
  }

  if (/add ten themes|add 10 themes/i.test(lower)) {
    seedStarters()
    const items = suggestThemes(10)
    const requestId = `add-ten:${input.actorUserId}:fixed`
    const { result, correlation_id } = runTool(input, 'themes_create_batch', () =>
      createBatch({
        scope: 'personal',
        expectedCount: 10,
        items,
        requestId,
        ownerUserId: input.actorUserId,
      }),
    )
    if (!result.ok) {
      return fail(input, text, result.errors.map((e) => e.message).join('; '), correlation_id)
    }
    const obj: ObjectDescriptor = {
      instanceId: crypto.randomUUID(),
      component: 'theme_swatch_strip',
      dataRef: 'themes-personal-batch',
      freshness: 'live',
      payload: { mode: 'saved', items: result.themes },
      accessOk: true,
    }
    return {
      copilot: 'ava',
      category,
      reply: `Saved ${result.count} personal themes. Active view unchanged. Catalogue now has ${listThemes().length} selectable themes.`,
      steps: [
        step(
          {
            clause: text,
            status: 'saved',
            title: 'Themes created',
            summary: `${result.count} saved`,
            job: 'themes_create_batch' as StepResult['job'],
            data: { ids: result.ids, names: result.themes.map((t) => t.name) },
          },
          category,
        ),
      ],
      context: input.context,
      objects: [obj],
      actions: [],
      selected: input.selected,
      displayedOrder: result.ids,
      lastThemeListIds: result.ids,
      draftThemes: undefined,
      correlation_id,
    }
  }

  if (/save those ten|save those 10|for our brokerage/i.test(lower)) {
    const drafts = input.draftThemes
    if (!drafts?.length) {
      return fail(input, text, 'No preceding theme candidates to save. Ask me to suggest ten themes first.', crypto.randomUUID())
    }
    const scope = /brokerage/i.test(lower) ? ('brokerage' as const) : ('personal' as const)
    const requestId = `save-those:${input.threadId}:${scope}`
    const { result, correlation_id } = runTool(input, 'themes_create_batch', () =>
      createBatch({
        scope,
        expectedCount: drafts.length,
        items: drafts,
        requestId,
        ownerUserId: input.actorUserId,
      }),
    )
    if (!result.ok) return fail(input, text, result.errors.map((e) => e.message).join('; '), correlation_id)
    return {
      copilot: 'ava',
      category,
      reply: `Saved the exact preceding ${result.count} candidates to ${scope}. Catalogue size ${listThemes().length}.`,
      steps: [
        step(
          {
            clause: text,
            status: 'saved',
            title: 'Themes saved from drafts',
            summary: `${result.count} → ${scope}`,
            job: 'themes_create_batch' as StepResult['job'],
            data: { ids: result.ids },
          },
          category,
        ),
      ],
      context: input.context,
      objects: [
        {
          instanceId: crypto.randomUUID(),
          component: 'theme_swatch_strip',
          dataRef: 'themes-saved-drafts',
          freshness: 'live',
          payload: { mode: 'saved', items: result.themes },
          accessOk: true,
        },
      ],
      actions: [],
      selected: input.selected,
      displayedOrder: result.ids,
      lastThemeListIds: result.ids,
      draftThemes: undefined,
      correlation_id,
    }
  }

  if (/make the third one warmer/i.test(lower)) {
    const ids = input.lastThemeListIds ?? input.displayedOrder
    const thirdId = ids[2]
    if (!thirdId) {
      return fail(input, text, 'I do not have a displayed list with a third theme. Show or save themes first.', crypto.randomUUID())
    }
    if (thirdId.startsWith('draft-') && input.draftThemes?.[2]) {
      const nextDrafts = [...input.draftThemes]
      nextDrafts[2] = { ...warmerVariant(nextDrafts[2]), name: nextDrafts[2].name }
      return {
        copilot: 'ava',
        category,
        reply: `Warmed the third draft (${nextDrafts[2].name}) in the unsaved list.`,
        steps: [step({ clause: text, status: 'retrieved', title: 'Draft edited', summary: nextDrafts[2].name }, category)],
        context: input.context,
        objects: [
          {
            instanceId: crypto.randomUUID(),
            component: 'theme_swatch_strip',
            dataRef: 'theme-drafts',
            freshness: 'snapshot',
            payload: { mode: 'draft', items: nextDrafts },
            accessOk: true,
          },
        ],
        actions: [],
        selected: input.selected,
        displayedOrder: input.displayedOrder,
        draftThemes: nextDrafts,
        lastThemeListIds: input.lastThemeListIds,
        correlation_id: crypto.randomUUID(),
      }
    }
    const theme = getTheme(thirdId)
    if (!theme) return fail(input, text, 'Third theme is no longer available.', crypto.randomUUID())
    const warm = warmerVariant(theme)
    const { result, correlation_id } = runTool(input, 'themes_patch', () =>
      patchTheme(theme.id, { swatches: warm.swatches, roles: warm.roles, styleTags: warm.styleTags }, theme.revision, input.actorUserId),
    )
    if (!result.ok) return fail(input, text, result.error, correlation_id)
    return {
      copilot: 'ava',
      category,
      reply: `Updated ${result.theme.name} (revision ${result.theme.revision}) to a warmer palette.`,
      steps: [step({ clause: text, status: 'saved', title: 'Theme patched', summary: result.theme.name, job: 'themes_patch' as StepResult['job'], data: result.theme }, category)],
      context: input.context,
      objects: [
        {
          instanceId: crypto.randomUUID(),
          component: 'theme_swatch_strip',
          dataRef: result.theme.id,
          freshness: 'live',
          payload: { mode: 'saved', items: [result.theme] },
          accessOk: true,
        },
      ],
      actions: [],
      selected: { id: result.theme.id, label: result.theme.name, kind: 'theme', dataRef: result.theme.id },
      displayedOrder: input.displayedOrder,
      lastThemeListIds: input.lastThemeListIds,
      correlation_id,
    }
  }

  if (/remove my test theme|archive .*theme/i.test(lower)) {
    const personal = listThemes().filter((t) => t.scope === 'personal' && /test/i.test(t.name))
    const target = personal[0] ?? listThemes().find((t) => t.scope === 'personal')
    if (!target) return fail(input, text, 'No personal theme found to archive.', crypto.randomUUID())
    const { result, correlation_id } = runTool(input, 'themes_archive', () => archiveTheme(target.id, input.actorUserId))
    if (!result.ok) return fail(input, text, result.error, correlation_id)
    return {
      copilot: 'ava',
      category,
      reply: `Archived “${result.theme.name}”. Say “restore ${result.theme.name}” to undo.`,
      steps: [step({ clause: text, status: 'saved', title: 'Theme archived', summary: result.theme.name, job: 'themes_archive' as StepResult['job'], data: result.theme }, category)],
      context: input.context,
      objects: [],
      actions: [{ id: 'undo-archive', label: 'Undo archive', tool: 'themes_restore', args: { id: result.theme.id } }],
      selected: input.selected?.id === result.theme.id ? null : input.selected,
      displayedOrder: input.displayedOrder.filter((id) => id !== result.theme.id),
      correlation_id,
    }
  }

  if (/^restore /i.test(lower) || /restore .+theme/i.test(lower)) {
    const archived = listThemes({ includeArchived: true }).filter((t) => t.archived_at)
    const target = archived[0]
    if (!target) return fail(input, text, 'Nothing to restore.', crypto.randomUUID())
    const { result, correlation_id } = runTool(input, 'themes_restore', () => restoreTheme(target.id, input.actorUserId))
    if (!result.ok) return fail(input, text, result.error, correlation_id)
    return {
      copilot: 'ava',
      category,
      reply: `Restored “${result.theme.name}”.`,
      steps: [step({ clause: text, status: 'saved', title: 'Theme restored', summary: result.theme.name, data: result.theme }, category)],
      context: input.context,
      objects: [],
      actions: [],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id,
    }
  }

  if (/prepare my motor renewal call|use african sunset/i.test(lower)) {
    seedStarters()
    const african = listThemes().find((t) => t.starter_key === 'african_sunset') ?? getTheme('theme-starter-african_sunset')
    if (!african) return fail(input, text, 'African Sunset starter missing.', crypto.randomUUID())
    const { result, correlation_id } = runTool(input, 'appearance.preview_view', () =>
      prepareRenewalCallView({ themeId: african.id, highlightExcess: /excess|highlight/i.test(lower) || true }),
    )
    const obj: ObjectDescriptor = {
      instanceId: crypto.randomUUID(),
      component: 'renewal_call_view',
      dataRef: result.fixture.id,
      freshness: 'live',
      commands: ['resize', 'apply_theme'],
      payload: { layout: result.layout, fixture: result.fixture, theme: african },
      accessOk: true,
    }
    return {
      copilot: 'ava',
      category,
      reply: `Prepared the motor renewal call view with African Sunset. Current cover beside renewal offer; basic excess change highlighted (+R2,500).`,
      steps: [
        step(
          {
            clause: text,
            status: 'saved',
            title: 'Renewal call view',
            summary: 'African Sunset + side-by-side + excess highlight',
            job: 'appearance.preview_view' as StepResult['job'],
            data: result,
          },
          category,
        ),
      ],
      context: input.context,
      objects: [obj],
      actions: [
        { id: 'wider', label: 'Make the offer wider', tool: 'appearance.patch_layout' },
        { id: 'save-view', label: 'Save as my renewal call view', tool: 'appearance.save_view' },
      ],
      selected: {
        id: result.fixture.id,
        label: 'Naidoo · Polo renewal',
        kind: 'renewal',
        dataRef: result.fixture.id,
      },
      displayedOrder: input.displayedOrder,
      correlation_id,
    }
  }

  if (/make the offer wider|widen the comparison|put the request above/i.test(lower)) {
    const { result, correlation_id } = runTool(input, 'appearance.patch_layout', () => {
      const layout = patchPanelWidth('renewal_offer', 'wide')
      if (/request above/i.test(lower)) {
        const rest = layout.panels.filter((p) => p.id !== 'current_cover' && p.id !== 'renewal_offer')
        layout.panels = [
          { id: 'current_cover' as const, width: 'medium' as const, order: 0 },
          { id: 'renewal_offer' as const, width: 'wide' as const, order: 1 },
          ...rest.map((p, i) => ({ ...p, order: i + 2 })),
        ]
        saveActiveLayout(layout)
      }
      return layout
    })
    return {
      copilot: 'ava',
      category,
      reply: /request above/i.test(lower)
        ? 'Request sits above the comparison and the comparison is wider. Policy and quote records were not changed. Say “undo layout” to revert.'
        : 'Comparison / renewal offer panel is now wide. Policy and quote records were not changed.',
      steps: [step({ clause: text, status: 'saved', title: 'Layout updated', summary: 'offer → wide', job: 'appearance.patch_layout' as StepResult['job'], data: result }, category)],
      context: input.context,
      objects: [
        {
          instanceId: crypto.randomUUID(),
          component: 'renewal_call_view',
          dataRef: getPoloFixture().id,
          freshness: 'live',
          payload: { layout: result, fixture: getPoloFixture(), theme: getTheme(getActiveThemeId() ?? '') },
          accessOk: true,
        },
      ],
      actions: [],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id,
      deskOps: [{ type: 'push_layout', layout: result, source: 'chat' }],
    }
  }

  if (/^save this$/i.test(text.trim()) || (/save this/i.test(lower) && !/renewal call|default|pin/i.test(lower))) {
    return {
      copilot: 'ava',
      category,
      reply: 'What should I save? Choose Pin this case, Save reusable view, or Set as default.',
      steps: [step({ clause: text, status: 'needs_input', title: 'Save meaning', summary: 'ambiguous save', input: { field: 'save_kind', label: 'How to save' } }, category)],
      context: input.context,
      objects: [],
      actions: [
        { id: 'pin-case', label: 'Pin this case', tool: 'ava.workspace.pin_case' },
        { id: 'save-reusable', label: 'Save reusable view', tool: 'ava.workspace.save_template' },
        { id: 'set-default', label: 'Set as default', tool: 'ava.workspace.set_default' },
      ],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id: crypto.randomUUID(),
    }
  }

  if (/pin this case|pin (priya|this renewal)/i.test(lower)) {
    if (!input.selected) return fail(input, text, 'Select a case to pin.', crypto.randomUUID())
    const { result, correlation_id } = runTool(input, 'ava.workspace.pin_case', () =>
      pinCase({
        userId: input.actorUserId,
        tenantId: input.tenantScope,
        environment: input.environmentLabel ?? 'Browser · Demo',
        caseRef: {
          id: input.selected!.id,
          label: input.selected!.label,
          kind: input.selected!.kind,
          dataRef: input.selected!.dataRef,
        },
      }),
    )
    return {
      copilot: 'ava',
      category,
      reply: `Pinned “${result.caseRef.label}” for ${result.environment}. Closing the tab leaves business records intact.`,
      steps: [step({ clause: text, status: 'saved', title: 'Case pinned', summary: result.caseRef.label, job: 'ava.workspace.pin_case' as StepResult['job'], data: result }, category)],
      context: input.context,
      objects: [],
      actions: [],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id,
      deskOps: input.activeTabId ? [{ type: 'pin_tab', tabId: input.activeTabId, pinned: true }] : [],
    }
  }

  if (/save (this )?as my (default )?motor renewal view|save as my renewal call view|save reusable view|save this as my renewal call view/i.test(lower)) {
    const asDefault = /default/i.test(lower)
    const { result, correlation_id } = runTool(input, 'ava.workspace.save_template', () => {
      const template = saveReusableView({
        name: asDefault ? 'My default motor renewal view' : 'My renewal call view',
        ownerUserId: input.actorUserId,
        tenantId: input.tenantScope,
      })
      // Keep legacy appearance.save_view for MCP parity (layout only — no policy writes)
      saveRenewalCallView(template.name, input.actorUserId)
      if (asDefault) {
        setWorkspaceDefault({
          roleKey: 'broker',
          taskKey: 'motor_renewal_review',
          ownerScope: 'personal',
          ownerUserId: input.actorUserId,
          tenantId: input.tenantScope,
          templateId: template.id,
          templateVersion: template.version,
        })
      }
      return template
    })
    return {
      copilot: 'ava',
      category,
      reply: `Saved reusable view “${result.name}” (personal · motor renewal review · v${result.version}). Comparison rule: ${result.definition.comparisonRules[0]?.ruleKey}. Case IDs and chat text were excluded.${asDefault ? ' Set as your personal default for this task.' : ''}`,
      steps: [
        step(
          {
            clause: text,
            status: 'saved',
            title: 'Reusable view saved',
            summary: result.name,
            job: 'ava.workspace.save_template' as StepResult['job'],
            data: { id: result.id, rule: result.definition.comparisonRules[0], layout: result.definition.layout },
          },
          category,
        ),
      ],
      context: input.context,
      objects: [
        {
          instanceId: crypto.randomUUID(),
          component: 'template_card',
          dataRef: result.id,
          freshness: 'snapshot',
          payload: { template: result, scope: asDefault ? 'personal_default' : 'personal' },
          accessOk: true,
        },
      ],
      actions: asDefault
        ? []
        : [{ id: 'set-default', label: 'Set as default', tool: 'ava.workspace.set_default', args: { templateId: result.id } }],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id,
    }
  }

  if (/use this for the rest of my calls|rest of my calls/i.test(lower)) {
    const template =
      listFavourites(input.actorUserId)[0] ??
      saveReusableView({ name: 'Session renewal call view', ownerUserId: input.actorUserId, tenantId: input.tenantScope })
    const session = useSessionArrangement(template.id)
    return {
      copilot: 'ava',
      category,
      reply: `Applied “${template.name}” to this call session. Advance through the queue in this workspace. Save it for future calls if it works.`,
      steps: [step({ clause: text, status: 'saved', title: 'Session arrangement', summary: template.name, data: session }, category)],
      context: input.context,
      objects: [],
      actions: [{ id: 'save-reusable', label: 'Save reusable view', tool: 'ava.workspace.save_template' }],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id: crypto.randomUUID(),
      deskOps: [{ type: 'set_session_template', templateId: session.sessionTemplateId }, { type: 'ensure_queue_tab', title: 'My call list' }, { type: 'split_active' }],
    }
  }

  if (/use (the )?(third|african sunset)/i.test(lower) && /here|theme|view/i.test(lower)) {
    let themeId = input.lastThemeListIds?.[2]
    if (/african sunset/i.test(lower)) themeId = listThemes().find((t) => t.starter_key === 'african_sunset')?.id
    if (!themeId) return fail(input, text, 'Could not resolve which theme to apply.', crypto.randomUUID())
    const { result, correlation_id } = runTool(input, 'appearance.apply_theme', () => setActiveTheme(themeId!))
    return {
      copilot: 'ava',
      category,
      reply: `Applied theme to the active view. Catalogue unchanged.`,
      steps: [step({ clause: text, status: 'saved', title: 'Theme applied', summary: themeId, data: result }, category)],
      context: input.context,
      objects: [],
      actions: [],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id,
    }
  }

  if (/list themes|what themes/i.test(lower)) {
    seedStarters()
    const themes = listThemes()
    return {
      copilot: 'ava',
      category,
      reply: `${themes.length} themes in the active catalogue (including starters).`,
      steps: [step({ clause: text, status: 'retrieved', title: 'Theme catalogue', summary: `${themes.length} themes`, job: 'themes_list' as StepResult['job'], data: { themes } }, category)],
      context: input.context,
      objects: [
        {
          instanceId: crypto.randomUUID(),
          component: 'theme_swatch_strip',
          dataRef: 'themes-all',
          freshness: 'live',
          payload: { mode: 'saved', items: themes },
          accessOk: true,
        },
      ],
      actions: [],
      selected: input.selected,
      displayedOrder: themes.map((t) => t.id),
      lastThemeListIds: themes.map((t) => t.id),
      correlation_id: crypto.randomUUID(),
    }
  }

  // Resolve “this one” / “the third one” when selected context exists but no other matcher fired
  if (/^(this one|the third one)\b/i.test(lower)) {
    if (/third/i.test(lower) && input.displayedOrder[2]) {
      return {
        copilot: 'ava',
        category,
        reply: `Using the third item in the current list (${input.displayedOrder[2]}). What should I do with it?`,
        steps: [step({ clause: text, status: 'needs_input', title: 'Resolved third item', summary: input.displayedOrder[2], input: { field: 'action', label: 'What next?' } }, category)],
        context: input.context,
        objects: [],
        actions: [],
        selected: { id: input.displayedOrder[2], label: 'Third item', kind: 'renewal', dataRef: input.displayedOrder[2] },
        displayedOrder: input.displayedOrder,
        correlation_id: crypto.randomUUID(),
      }
    }
    if (input.selected) {
      return {
        copilot: 'ava',
        category,
        reply: `Using ${input.selected.label}. What should I do with it?`,
        steps: [step({ clause: text, status: 'needs_input', title: 'Using selection', summary: input.selected.label, input: { field: 'action', label: 'What next?' } }, category)],
        context: input.context,
        objects: [],
        actions: [],
        selected: input.selected,
        displayedOrder: input.displayedOrder,
        correlation_id: crypto.randomUUID(),
      }
    }
    return {
      copilot: 'ava',
      category,
      reply: 'Which record do you mean? Select a row or name it.',
      steps: [step({ clause: text, status: 'needs_input', title: 'Ambiguous', summary: 'No selection', input: { field: 'record', label: 'Record' } }, category)],
      context: input.context,
      objects: [],
      actions: [],
      selected: null,
      displayedOrder: input.displayedOrder,
      correlation_id: crypto.randomUUID(),
    }
  }

  if (/thandi|r4[, ]?000|no matching offer|second (client|customer)/i.test(lower) && /offer|excess|renewal|show|open|select/i.test(lower)) {
    const client = getRenewalClient(/thandi/i.test(lower) ? 'thandi' : 'renewal-thandi-i20') ?? listRenewalClients().find((c) => c.scenario === 'no_match')
    if (!client) return fail(input, text, 'Second client fixture missing.', crypto.randomUUID())
    const { result, correlation_id } = runTool(input, 'ava.quotes.alternatives_for_renewal', () => alternativesForClient(client.id, 4000))
    if (!result.ok) return fail(input, text, result.error, correlation_id)
    const template = resolveDefaultTemplate({
      roleKey: 'broker',
      taskKey: 'motor_renewal_review',
      userId: input.actorUserId,
      tenantId: input.tenantScope,
    })
    const applied = template ? applyWorkspaceTemplate(template.template, client.id) : null
    const obj: ObjectDescriptor = {
      instanceId: `alts-${client.id}`,
      component: result.noMatchingOffer ? 'no_matching_offer' : 'quote_alternatives',
      dataRef: client.id,
      freshness: 'live',
      payload: { ...result, layout: applied?.layout, demo: true },
      accessOk: true,
      boardScope: 'case',
      caseId: client.id,
    }
    return {
      copilot: 'ava',
      category,
      reply: result.noMatchingOffer
        ? `No matching offer for ${client.clientName}'s requested ${result.requestedExcess.toLocaleString('en-ZA')} basic excess. ${result.nextStep ?? ''} Same layout; gap highlighted.`
        : `Offers for ${client.clientName}.`,
      steps: [step({ clause: text, status: 'retrieved', title: 'Client renewal offers', summary: client.clientName, job: 'ava.quotes.alternatives_for_renewal' as StepResult['job'], data: result }, category)],
      context: input.context,
      objects: [obj],
      actions: result.noMatchingOffer
        ? [{ id: 'request-option', label: 'Ask insurer for R4,000 excess option', tool: 'ava.tasks.request_broker_option' }]
        : [],
      selected: {
        id: client.id,
        label: `${client.clientName} · ${client.shortVehicleLabel}`,
        kind: 'renewal',
        dataRef: client.id,
      },
      displayedOrder: input.displayedOrder,
      correlation_id,
      deskOps: [
        {
          type: 'open_or_focus_case',
          caseRef: {
            id: client.id,
            label: `${client.clientName} · ${client.shortVehicleLabel}`,
            kind: 'renewal',
            dataRef: client.id,
          },
        },
      ],
    }
  }

  if (/jabu|provider pending|pending (quote|provider)|resolve pending/i.test(lower)) {
    const client = getRenewalClient('jabu') ?? listRenewalClients().find((c) => c.scenario === 'provider_pending')
    if (!client) return fail(input, text, 'Pending-provider case missing.', crypto.randomUUID())
    if (/resolve|arrived|result/i.test(lower)) {
      const resolved = resolvePendingForCase(client.id, {
        id: 'jabu-ready',
        label: 'Option A',
        insurer: 'Sample Insurer C',
        monthlyPremium: 945,
        basicExcess: 5000,
        courtesyCarDays: 7,
        match: 'match',
        note: 'Provider responded',
        status: 'ready',
      })
      if (!resolved.ok) return fail(input, text, resolved.error, crypto.randomUUID())
      const correlation_id = crypto.randomUUID()
      const obj: ObjectDescriptor = {
        instanceId: `pending-result-${client.id}`,
        component: 'quote_alternatives',
        dataRef: client.id,
        freshness: 'live',
        payload: { ...alternativesForClient(client.id), demo: true, simulated: true },
        accessOk: true,
      }
      return {
        copilot: 'ava',
        category,
        reply: `Provider result for ${client.clientName} attached to that case only — not to whichever client is selected now.`,
        steps: [step({ clause: text, status: 'retrieved', title: 'Late quote result', summary: client.caseKey, data: resolved }, category)],
        context: input.context,
        objects: [],
        actions: [],
        selected: input.selected,
        displayedOrder: input.displayedOrder,
        correlation_id,
        deskOps: [
          { type: 'stamp_request', correlationId: correlation_id, caseId: client.id, tabId: input.activeTabId, recordId: client.id },
          { type: 'attach_pending_result', correlationId: correlation_id, objects: [obj] },
        ],
      }
    }
    const alts = alternativesForClient(client.id)
    return {
      copilot: 'ava',
      category,
      reply: `${client.clientName}'s renewal still has a provider pending. When it arrives, only this case updates.`,
      steps: [step({ clause: text, status: 'retrieved', title: 'Provider pending', summary: client.clientName, data: alts }, category)],
      context: input.context,
      objects: [
        {
          instanceId: `pending-${client.id}`,
          component: 'quote_alternatives',
          dataRef: client.id,
          freshness: 'live',
          payload: { ...(alts.ok ? alts : {}), demo: true },
          accessOk: true,
        },
      ],
      actions: [],
      selected: { id: client.id, label: `${client.clientName} · ${client.shortVehicleLabel}`, kind: 'renewal', dataRef: client.id },
      displayedOrder: input.displayedOrder,
      correlation_id: crypto.randomUUID(),
      deskOps: [
        {
          type: 'open_or_focus_case',
          caseRef: { id: client.id, label: `${client.clientName} · ${client.shortVehicleLabel}`, kind: 'renewal', dataRef: client.id },
        },
      ],
    }
  }

  if (/create a starter pack|five-person|starter pack for/i.test(lower)) {
    if (!['manager', 'admin', 'broker'].includes(input.role) && input.role !== 'visitor') {
      return fail(input, text, 'Starter pack authoring needs an authorised product owner.', crypto.randomUUID())
    }
    const { result, correlation_id } = runTool(input, 'ava.workspace.pack_draft', () =>
      buildStarterPackDraft({
        tenantId: input.tenantScope,
        ownerUserId: input.actorUserId,
        instruction: text,
        demoMode: /surprise/i.test(lower) ? 'surprise' : 'default',
      }),
    )
    return {
      copilot: 'ava',
      category,
      reply: `Draft starter pack ready: morning call list, motor renewal review, claims follow-up — with a playable demo each. Suggested brokerage starting view: morning call list. Preview as a broker before you publish.`,
      steps: [step({ clause: text, status: 'saved', title: 'Starter pack draft', summary: result.id, job: 'ava.workspace.pack_draft' as StepResult['job'], data: { id: result.id, templates: result.templates.map((t) => t.name) } }, category)],
      context: input.context,
      objects: [
        {
          instanceId: `pack-${result.id}`,
          component: 'starter_pack_preview',
          dataRef: result.id,
          freshness: 'live',
          payload: { pack: result },
          accessOk: true,
        },
      ],
      actions: [
        { id: 'publish-pack', label: 'Publish pack', tool: 'ava.workspace.pack_publish', args: { packId: result.id } },
        { id: 'preview-morning', label: 'Preview morning call list', tool: 'ava.renewals.needs_call' },
      ],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id,
    }
  }

  if (/publish (the )?(starter )?pack|publish once/i.test(lower)) {
    const packId = (input.context as { packId?: string }).packId ?? findLatestDraftPackId(input.tenantScope)
    if (!packId) return fail(input, text, 'No draft pack to publish.', crypto.randomUUID())
    const { result, correlation_id } = runTool(input, 'ava.workspace.pack_publish', () => publishStarterPack(packId, input.actorUserId))
    if ('error' in result) return fail(input, text, result.error, correlation_id)
    return {
      copilot: 'ava',
      category,
      reply: `Published starter pack v${result.version}. Brokers in this brokerage can select all three starters. Changing the brokerage-wide default is a separate choice.`,
      steps: [step({ clause: text, status: 'saved', title: 'Pack published', summary: `v${result.version}`, job: 'ava.workspace.pack_publish' as StepResult['job'], data: result }, category)],
      context: input.context,
      objects: [],
      actions: [{ id: 'set-brokerage-default', label: 'Set morning list as brokerage default', tool: 'ava.workspace.set_default', args: { packId: result.id } }],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id,
    }
  }

  if (/morning list as (the )?brokerage default|brokerage default/i.test(lower)) {
    const packId = findLatestPublishedPackId(input.tenantScope)
    if (!packId) return fail(input, text, 'Publish a pack first.', crypto.randomUUID())
    const { result, correlation_id } = runTool(input, 'ava.workspace.set_default', () => setPackAsBrokerageDefault(packId, input.tenantScope, input.actorUserId))
    if (!result.ok) return fail(input, text, result.error, correlation_id)
    return {
      copilot: 'ava',
      category,
      reply: `Morning call list is now the brokerage default for brokers (v${result.template.version}).`,
      steps: [step({ clause: text, status: 'saved', title: 'Brokerage default', summary: result.template.name, data: result }, category)],
      context: input.context,
      objects: [],
      actions: [],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id,
    }
  }

  if (/try a sample renewal|sample renewal|priya.?s demo/i.test(lower)) {
    const { result, correlation_id } = runTool(input, 'ava.renewals.compare_motor', () => compareMotorRenewal('polo'))
    if (!result.ok) return fail(input, text, result.error, correlation_id)
    return {
      copilot: 'ava',
      category,
      reply: `Opening Priya’s labelled demo renewal. Current R850 / R5,000 → renewal R950 / R7,500.`,
      steps: [step({ clause: text, status: 'retrieved', title: 'Sample renewal', summary: 'Priya Polo', job: 'ava.renewals.compare_motor' as StepResult['job'], data: result }, category)],
      context: input.context,
      objects: [
        {
          instanceId: crypto.randomUUID(),
          component: 'renewal_comparison',
          dataRef: result.fixture.id,
          freshness: 'snapshot',
          payload: { ...result, demoLabel: 'Demo · sample renewal' },
          accessOk: true,
        },
      ],
      actions: [],
      selected: {
        id: result.fixture.id,
        label: `${result.fixture.clientName} · Polo renewal`,
        kind: 'renewal',
        dataRef: result.fixture.id,
      },
      displayedOrder: input.displayedOrder,
      correlation_id,
      deskOps: [
        { type: 'set_environment', label: 'Browser · Demo' },
        {
          type: 'open_or_focus_case',
          caseRef: {
            id: result.fixture.id,
            label: `${result.fixture.clientName} · Polo`,
            kind: 'renewal',
            dataRef: result.fixture.id,
          },
          title: 'Priya · sample',
        },
      ],
    }
  }

  if (/show my templates|favourites|favorites/i.test(lower)) {
    const favs = listFavourites(input.actorUserId)
    const published = listPublishedStarterPacks(input.tenantScope)
    return {
      copilot: 'ava',
      category,
      reply: `${favs.length} personal favourite(s); ${published.length} published team pack(s) in this brokerage.`,
      steps: [step({ clause: text, status: 'retrieved', title: 'Templates', summary: `${favs.length + published.length} items`, data: { favs, published } }, category)],
      context: input.context,
      objects: favs.slice(0, 3).map((t) => ({
        instanceId: `tmpl-${t.id}`,
        component: 'template_card' as const,
        dataRef: t.id,
        freshness: 'live' as const,
        payload: { template: t },
        accessOk: true,
      })),
      actions: [],
      selected: input.selected,
      displayedOrder: input.displayedOrder,
      correlation_id: crypto.randomUUID(),
    }
  }

  if (/claims follow-?up|awaiting (client|insurer)/i.test(lower)) {
    const fixture = claimsFollowupFixture()
    return {
      copilot: 'ava',
      category,
      reply: `Claims follow-up: ${fixture.rows.length} items. Create-task is labelled unavailable in this demo — usable portions still show.`,
      steps: [step({ clause: text, status: 'retrieved', title: 'Claims follow-up', summary: fixture.label, data: fixture }, category)],
      context: input.context,
      objects: [
        {
          instanceId: 'claims-followup-grid',
          component: 'claims_followup_grid',
          dataRef: 'claims-followup',
          freshness: 'snapshot',
          payload: fixture,
          accessOk: true,
          unavailableReason: fixture.capabilityAvailable ? undefined : `Action ${fixture.unavailableAction} not available in Demo`,
        },
      ],
      actions: [],
      selected: input.selected,
      displayedOrder: fixture.rows.map((r) => r.id),
      correlation_id: crypto.randomUUID(),
      deskOps: [{ type: 'ensure_queue_tab', title: 'Claims follow-up' }],
    }
  }

  return null
}

function findLatestDraftPackId(tenantId: string): string | null {
  return listDraftStarterPacks(tenantId)[0]?.id ?? null
}

function findLatestPublishedPackId(tenantId: string): string | null {
  const published = listPublishedStarterPacks(tenantId)
  return published.sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))[0]?.id ?? null
}

function fail(input: MigrationTurnInput, text: string, message: string, correlation_id: string): MigrationTurnOutput {
  return {
    copilot: 'ava',
    category: input.category,
    reply: message,
    steps: [
      step(
        {
          clause: text,
          status: 'failed',
          title: 'Could not complete',
          summary: message,
          error: { code: 'migration_turn_failed', message },
        },
        input.category,
      ),
    ],
    context: input.context,
    objects: [],
    actions: [],
    selected: input.selected,
    displayedOrder: input.displayedOrder,
    correlation_id,
  }
}

export function resolveDisplayedIndex(order: string[], phrase: string): string | null {
  const m = phrase.match(/\b(first|second|third|fourth|fifth|1st|2nd|3rd|4th|5th|#?(\d+))\b/i)
  if (!m) return null
  const map: Record<string, number> = { first: 0, '1st': 0, second: 1, '2nd': 1, third: 2, '3rd': 2, fourth: 3, '4th': 3, fifth: 4, '5th': 4 }
  const idx = m[2] ? Number(m[2]) - 1 : map[m[1].toLowerCase()]
  if (idx == null || idx < 0 || idx >= order.length) return null
  return order[idx]
}

/** Expose layout for UI without re-export cycles */
export { getActiveLayout, getPoloFixture }
