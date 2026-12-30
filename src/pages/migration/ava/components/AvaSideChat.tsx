import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Home, Loader2, RotateCcw, Send, Sparkles, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { SITE_HOME } from '@/lib/routes'
import { AvaAccountSheet } from './AvaAccountSheet'
import type { StepResult } from '@/copilot/api'
import { falApi } from '@/lib/fal/api'
import Logo from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { AvaModeSwitch } from './AvaModeSwitch'
import { AvaChatQuoteCard } from './AvaChatQuoteCard'
import { useDataCategory } from '@/lib/supabase/category'
import { useSupabaseAuth } from '@/lib/supabase/client'
import { useMe } from '@/api/hooks'
import { avaWorkspaceStore } from '../avaWorkspaceStore'
import { migrationTurn } from '../services/migrationTurn'
import { runCalculatorUtterance } from '@/calculators/ava'
import { isQeIntent, qeViaAva, type AvaQuoteInline } from '../services/qeViaAva'
import { saveAvaQuoteToProfile } from '../services/saveAvaQuoteToProfile'
import {
  applyChatAnswer,
  draftSummary,
  fieldCaptureLabel,
  intakePromptFor,
  isHideFormIntent,
  isRunDraftQuote,
  isShowFormIntent,
  isStartQuoteIntake,
  nextMissingField,
  type QuoteIntakeField,
} from '../services/quoteIntake'
import { resolveCapabilities } from '../services/availability'
import { seedStarters } from '../services/themeCatalogue'
import { getPoloFixture } from '../services/renewalJourney'
import { resolveDemoActorUserId, resolveDemoTenantId } from '../services/demoIds'
import { chipToComposer, contextChips, type ChipAction } from '../services/contextActions'
import { classifyViewIntent, VIEW_CATALOGUE } from '../services/leadsBook'
import { viewChoiceFallback } from '../services/openView'
import type { ViewDomain } from '../services/leadsBook'
import type { MotorQuoteForm } from '@/lib/qe/types'
import type { QeMotorRequest } from '@/lib/qe/types'
import { validateMotorForm } from '@/lib/qe/sampleQuotes'

type ChatMsg =
  | { id: string; role: 'user'; text: string }
  | {
      id: string
      role: 'ava'
      text: string
      pending?: boolean
      steps?: StepResult[]
      error?: string
      kind?: 'chat' | 'work' | 'quotes'
      actions?: ChipAction[]
      quote?: AvaQuoteInline | null
    }

const CHAT_STARTERS = ['What can you do here?', 'Explain basic excess in plain language', 'How much more is that per year?']

const QUOTE_STARTERS = [
  'Start a new quote',
  'Show form',
  'Preview QE246927',
  'Run sample motor quotes',
  'Is QE connected?',
]

type AvaSideChatProps = {
  variant?: 'rail' | 'simple' | 'quotes'
  quoteDraft?: MotorQuoteForm
  onQuoteDraftChange?: (draft: MotorQuoteForm) => void
  showQuoteForm?: boolean
  onToggleQuoteForm?: (open: boolean) => void
  /** Incremented by parent form Submit — triggers the same QE run as “run quote”. */
  formSubmitTick?: number
  onFormSubmitSettled?: () => void
  buildQuoteRequest?: () => QeMotorRequest
}

function applyTurnObjects(local: {
  context: import('@/copilot/api').TurnContext
  objects: import('../types').ObjectDescriptor[]
  displayedOrder?: string[]
  correlation_id: string
  selected?: import('../types').ActiveRecordRef | null
  draftThemes?: import('../services/themeCatalogue').ThemeItemInput[]
  lastThemeListIds?: string[]
  deskOps?: import('../types').DeskOp[]
  clearPending?: boolean
  setPending?: import('../types').PendingActivity | null
}) {
  avaWorkspaceStore.setContext(local.context)
  avaWorkspaceStore.applyDeskOps(local.deskOps)
  avaWorkspaceStore.upsertObjects(local.objects, local.displayedOrder, local.correlation_id)
  if (local.selected) avaWorkspaceStore.setSelected(local.selected)
  if ('draftThemes' in local) avaWorkspaceStore.setDraftThemes(local.draftThemes)
  if ('lastThemeListIds' in local) avaWorkspaceStore.setLastThemeListIds(local.lastThemeListIds)
  if (local.clearPending) avaWorkspaceStore.clearPendingActivity()
  if (local.setPending) avaWorkspaceStore.setPendingActivity(local.setPending)
}

type SendOpts = {
  source?: 'chip' | 'text' | 'flash' | 'fallback'
  domain?: ViewDomain | 'build_view'
  filter?: 'all' | 'due_today' | 'overdue'
  groupByStage?: boolean
  modelId?: string | null
}

export function AvaSideChat({
  variant = 'rail',
  quoteDraft,
  onQuoteDraftChange,
  onToggleQuoteForm,
  formSubmitTick = 0,
  onFormSubmitSettled,
  buildQuoteRequest,
}: AvaSideChatProps) {
  const simple = variant === 'simple'
  const quotes = variant === 'quotes'
  const bare = simple || quotes
  const snap = useSyncExternalStore(avaWorkspaceStore.subscribe, avaWorkspaceStore.getSnapshot, avaWorkspaceStore.getSnapshot)
  const category = useDataCategory()
  const auth = useSupabaseAuth()
  const { data: me } = useMe()
  const [params, setParams] = useSearchParams()
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [showMore, setShowMore] = useState(false)
  const [intakeField, setIntakeField] = useState<QuoteIntakeField | null>(null)
  const [intakeActive, setIntakeActive] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const lastFormTick = useRef(0)

  useEffect(() => {
    seedStarters()
  }, [])

  const pendingAsk = useRef<string | null>(null)
  useEffect(() => {
    const prefill = params.get('q') ?? params.get('prefill')
    if (prefill) {
      pendingAsk.current = prefill
      setText(prefill)
      const next = new URLSearchParams(params)
      next.delete('prefill')
      next.delete('q')
      setParams(next, { replace: true })
    }
  }, [params, setParams])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages.length])

  useEffect(() => {
    if (!quotes || !formSubmitTick || formSubmitTick === lastFormTick.current) return
    lastFormTick.current = formSubmitTick
    void send('run quote from form', { source: 'chip' }).finally(() => onFormSubmitSettled?.())
    // intentionally only when parent form submits
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formSubmitTick])

  const role = me?.role ?? 'visitor'
  const activeTab = snap.state.tabs.find((t) => t.id === snap.state.activeTabId) ?? null
  const chips = useMemo(
    () => contextChips({ role, pending: snap.pendingActivity, activeTab, selected: snap.state.selected }),
    [role, snap.pendingActivity, activeTab, snap.state.selected],
  )

  const patchAva = (avaId: string, next: Partial<Extract<ChatMsg, { role: 'ava' }>>) =>
    setMessages((m) => m.map((msg) => (msg.id === avaId && msg.role === 'ava' ? { ...msg, ...next } : msg)))

  const runTurn = (trimmed: string, opts: SendOpts = {}) => {
    const actorName = me?.full_name ?? 'Demo user'
    const tenantScope = resolveDemoTenantId(me?.organisation?.id)
    const actorUserId = resolveDemoActorUserId({
      authUserId: auth.userId,
      meId: me?.id,
      email: me?.email,
      fullName: me?.full_name,
      role: me?.role,
    })
    return migrationTurn({
      text: trimmed,
      category,
      context: snap.context,
      threadId: snap.threadId,
      role: me?.role ?? 'broker',
      actorName,
      actorUserId,
      tenantScope,
      selected: snap.state.selected,
      displayedOrder: snap.state.displayedOrder,
      draftThemes: snap.draftThemes,
      lastThemeListIds: snap.lastThemeListIds,
      activeTabId: snap.state.activeTabId,
      environmentLabel: snap.state.environmentLabel,
      pendingActivity: snap.pendingActivity,
      viewSource: opts.source,
      viewDomain: opts.domain,
      viewFilter: opts.filter,
      viewGroupByStage: opts.groupByStage,
      modelId: opts.modelId,
    })
  }

  const send = async (raw: string, opts: SendOpts = {}) => {
    const trimmed = raw.trim()
    if (!trimmed || busy) return
    const userId = crypto.randomUUID()
    const avaId = crypto.randomUUID()
    setMessages((m) => [...m, { id: userId, role: 'user', text: trimmed }, { id: avaId, role: 'ava', text: '', pending: true }])
    setText('')
    setBusy(true)
    const actorName = me?.full_name ?? 'Demo user'
    const tenantScope = resolveDemoTenantId(me?.organisation?.id)
    const actorUserId = resolveDemoActorUserId({
      authUserId: auth.userId,
      meId: me?.id,
      email: me?.email,
      fullName: me?.full_name,
      role: me?.role,
    })
    avaWorkspaceStore.setPersistIdentity({ tenantId: tenantScope, userId: actorUserId, category })
    try {
      // Ava Quotes — chat fill and/or form; comparison renders in the thread.
      if (quotes) {
        const helpOnly =
          /^(what can|help|how (do|does)|explain quotes?)/i.test(trimmed) &&
          !isQeIntent(trimmed) &&
          !isStartQuoteIntake(trimmed) &&
          !isRunDraftQuote(trimmed) &&
          !isShowFormIntent(trimmed) &&
          !isHideFormIntent(trimmed)

        if (isShowFormIntent(trimmed)) {
          onToggleQuoteForm?.(true)
          patchAva(avaId, {
            pending: false,
            kind: 'quotes',
            text: 'Form is open beside chat. Edits stay in sync — submit there or keep answering me.',
            actions: [
              { id: 'start-intake', label: 'Start chat fill', tool: 'qe.intake_start' },
              { id: 'run-draft', label: 'Run quote', tool: 'qe.generate_quote' },
            ],
          })
          return
        }

        if (isHideFormIntent(trimmed)) {
          onToggleQuoteForm?.(false)
          patchAva(avaId, {
            pending: false,
            kind: 'quotes',
            text: 'Back to chat fill. Say “start a new quote” and I’ll ask for each detail.',
          })
          return
        }

        if (helpOnly) {
          patchAva(avaId, {
            pending: false,
            kind: 'quotes',
            text: [
              'This is Ava Quotes — motor insurer quotes via QE.',
              'Chat fill: say “start a new quote” and answer one field at a time.',
              'Optional form: say “show form” (or use the Form toggle) to edit yourself.',
              'Live book + unlocked QE → live insurer requests; otherwise Test / sample.',
              'Also: “Preview QE246927”, “Run sample motor quotes”, or “Is QE connected?”',
            ].join(' '),
            actions: [
              { id: 'start-intake', label: 'Start chat fill', tool: 'qe.intake_start' },
              { id: 'show-form', label: 'Show form', tool: 'qe.show_form' },
              { id: 'preview-246927', label: 'Preview QE246927', tool: 'qe.preview_246927' },
              { id: 'qe-status', label: 'Is QE connected?', tool: 'qe.get_quote_status' },
            ],
          })
          return
        }

        // Guided chat intake — collect fields before generate
        if (quoteDraft && onQuoteDraftChange && (isStartQuoteIntake(trimmed) || (intakeActive && !isQeIntent(trimmed) && !isRunDraftQuote(trimmed)))) {
          let draft = quoteDraft
          if (isStartQuoteIntake(trimmed)) {
            setIntakeActive(true)
            const first = nextMissingField(draft)
            setIntakeField(first)
            patchAva(avaId, {
              pending: false,
              kind: 'quotes',
              text: `Let’s fill the quote in chat.\nCurrent: ${draftSummary(draft)}\n\n${intakePromptFor(first, draft)}`,
              actions: [
                { id: 'show-form', label: 'Prefer the form?', tool: 'qe.show_form' },
                { id: 'run-draft', label: 'Run quote now', tool: 'qe.generate_quote' },
              ],
            })
            return
          }

          const { draft: nextDraft, applied, note } = applyChatAnswer(draft, trimmed, intakeField)
          if (applied.length) {
            onQuoteDraftChange(nextDraft)
            draft = nextDraft
          }
          const missing = nextMissingField(draft)
          setIntakeField(missing)
          setIntakeActive(true)
          if (!applied.length && note) {
            patchAva(avaId, {
              pending: false,
              kind: 'quotes',
              text: `${note}\n\n${intakePromptFor(intakeField ?? missing, draft)}`,
            })
            return
          }
          if (missing) {
            patchAva(avaId, {
              pending: false,
              kind: 'quotes',
              text: `Got it${applied.length ? ` (${applied.map(fieldCaptureLabel).join(', ')})` : ''}.\n${draftSummary(draft)}\n\n${intakePromptFor(missing, draft)}`,
              actions: [
                { id: 'show-form', label: 'Show form', tool: 'qe.show_form' },
                { id: 'run-draft', label: 'Run quote', tool: 'qe.generate_quote' },
              ],
            })
            return
          }
          // Complete — offer run
          patchAva(avaId, {
            pending: false,
            kind: 'quotes',
            text: intakePromptFor(null, draft),
            actions: [
              { id: 'run-draft', label: 'Run quote', tool: 'qe.generate_quote' },
              { id: 'show-form', label: 'Review on form', tool: 'qe.show_form' },
            ],
          })
          return
        }

        const runDraft =
          Boolean(quoteDraft && buildQuoteRequest) &&
          (isRunDraftQuote(trimmed) || /from form/i.test(trimmed) || (intakeActive && Object.keys(validateMotorForm(quoteDraft!)).length === 0 && /^(yes|go|ok|run)\b/i.test(trimmed)))

        const customRequest =
          runDraft && quoteDraft && buildQuoteRequest && Object.keys(validateMotorForm(quoteDraft)).length === 0
            ? buildQuoteRequest()
            : undefined

        if (runDraft && quoteDraft && !customRequest) {
          const missing = nextMissingField(quoteDraft)
          setIntakeActive(true)
          setIntakeField(missing)
          patchAva(avaId, {
            pending: false,
            kind: 'quotes',
            text: `Still missing details.\n${draftSummary(quoteDraft)}\n\n${intakePromptFor(missing, quoteDraft)}`,
            actions: [
              { id: 'show-form', label: 'Show form', tool: 'qe.show_form' },
              { id: 'start-intake', label: 'Continue chat fill', tool: 'qe.intake_start' },
            ],
          })
          return
        }

        const qe = await qeViaAva({
          text: trimmed,
          category,
          context: snap.context,
          threadId: snap.threadId,
          actorName,
          tenantScope,
          requestedExcess: getPoloFixture().requestedExcess ?? null,
          force: true,
          request: customRequest,
          preferLive: category === 'live',
        })
        if (qe) {
          if (customRequest) setIntakeActive(false)
          applyTurnObjects({ ...qe, displayedOrder: snap.state.displayedOrder, selected: snap.state.selected })
          const saved = qe.quoteInline ? await saveAvaQuoteToProfile(qe.quoteInline) : null
          patchAva(avaId, {
            pending: false,
            text: saved ? `${qe.reply}\n\n${saved.message}` : qe.reply,
            steps: qe.steps,
            kind: 'quotes',
            actions: qe.actions as ChipAction[],
            quote: qe.quoteInline ?? null,
          })
          return
        }
        patchAva(avaId, {
          pending: false,
          kind: 'quotes',
          text: 'I could not start a quote run. Try “Start a new quote”, “Preview QE246927”, or “Run sample motor quotes”.',
        })
        return
      }

      // Public chat page: calculator utterances stay on the registered engine; other questions stay plain answers.
      if (simple) {
        const calc = runCalculatorUtterance({
          text: trimmed,
          role: me?.role ?? 'guest',
          category,
          confirm: /yes,? save this calculation|yes,? share this calculation/i.test(trimmed),
        })
        if (calc) {
          patchAva(avaId, { pending: false, kind: 'chat', text: calc.reply })
          return
        }
        try {
          const { answer } = await falApi.answer(trimmed)
          patchAva(avaId, { pending: false, kind: 'chat', text: answer })
        } catch (err) {
          const detail = err instanceof Error ? err.message : 'Upstream chat failed'
          patchAva(avaId, {
            pending: false,
            kind: 'chat',
            text: `Chat is briefly unavailable. ${detail} Try again in a moment.`,
          })
        }
        return
      }

      // Chip / explicit domain — no Flash round trip
      if (opts.domain || opts.source === 'chip') {
        const local = runTurn(trimmed, { ...opts, source: opts.source ?? 'chip' })
        if (local) {
          const isWork = local.objects.length > 0 || (local.deskOps?.length ?? 0) > 0 || Boolean(local.setPending)
          applyTurnObjects(local)
          patchAva(avaId, {
            pending: false,
            text: local.reply,
            steps: isWork || local.actions.length ? local.steps : undefined,
            kind: isWork || local.setPending ? 'work' : 'chat',
            actions: local.actions as ChipAction[],
          })
          return
        }
      }

      // Pending build_view or view-ish text → local classify first, else Flash interpret
      const pending = snap.pendingActivity?.kind === 'build_view'
      const localClassify = classifyViewIntent(trimmed, Boolean(pending))
      if (localClassify) {
        const local = runTurn(trimmed, { source: opts.source ?? 'text', domain: localClassify })
        if (local) {
          applyTurnObjects(local)
          patchAva(avaId, {
            pending: false,
            text: local.reply,
            steps: local.steps,
            kind: 'work',
            actions: local.actions as ChipAction[],
          })
          return
        }
      }

      if (pending || /view|prospects|follow up|leads|renewals|claims|quotes|build/i.test(trimmed)) {
        try {
          const interpreted = await falApi.interpret({
            utterance: trimmed,
            catalogue: VIEW_CATALOGUE.map((v) => ({ id: v.id, label: v.label, taskKey: v.taskKey })),
            context: {
              role: me?.role ?? 'broker',
              pending: pending ? 'build_view' : null,
              activeTab: activeTab?.title ?? null,
              hasSelection: Boolean(snap.state.selected),
            },
          })
          const domain = interpreted.op === 'build_view' ? 'build_view' : (interpreted.args?.domain as ViewDomain | undefined)
          if (interpreted.op === 'open_view' || interpreted.op === 'build_view') {
            const local = runTurn(trimmed, {
              source: 'flash',
              domain: domain ?? (interpreted.op === 'build_view' ? 'build_view' : undefined),
              filter: interpreted.args?.filter as 'all' | 'due_today' | 'overdue' | undefined,
              groupByStage: Boolean(interpreted.args?.groupByStage),
              modelId: interpreted.model,
            })
            if (local) {
              applyTurnObjects(local)
              patchAva(avaId, {
                pending: false,
                text: local.reply,
                steps: local.steps,
                kind: 'work',
                actions: local.actions as ChipAction[],
              })
              return
            }
          }
          const fallback = viewChoiceFallback({
            text: trimmed,
            category,
            context: snap.context,
            threadId: snap.threadId,
            role: me?.role ?? 'broker',
            actorName,
            actorUserId,
            tenantScope,
            selected: snap.state.selected,
            displayedOrder: snap.state.displayedOrder,
            pendingActivity: snap.pendingActivity,
            reason: 'I could not map that to a single view.',
          })
          applyTurnObjects(fallback)
          patchAva(avaId, {
            pending: false,
            text: fallback.reply,
            steps: fallback.steps,
            kind: 'work',
            actions: fallback.actions as ChipAction[],
          })
          return
        } catch {
          const fallback = viewChoiceFallback({
            text: trimmed,
            category,
            context: snap.context,
            threadId: snap.threadId,
            role: me?.role ?? 'broker',
            actorName,
            actorUserId,
            tenantScope,
            selected: snap.state.selected,
            displayedOrder: snap.state.displayedOrder,
            pendingActivity: snap.pendingActivity ?? {
              kind: 'build_view',
              source: 'text',
              startedAt: new Date().toISOString(),
            },
            reason: 'View interpretation is briefly unavailable.',
          })
          applyTurnObjects(fallback)
          patchAva(avaId, {
            pending: false,
            text: fallback.reply,
            steps: fallback.steps,
            kind: 'work',
            actions: fallback.actions as ChipAction[],
          })
          return
        }
      }

      const local = runTurn(trimmed, { source: 'text' })
      if (local) {
        const isWork = local.objects.length > 0 || (local.deskOps?.length ?? 0) > 0 || Boolean(local.setPending)
        applyTurnObjects(local)
        patchAva(avaId, {
          pending: false,
          text: local.reply,
          steps: isWork || local.actions.length ? local.steps : undefined,
          kind: isWork || local.setPending ? 'work' : 'chat',
          actions: local.actions as ChipAction[],
        })
        if (local.actions.some((a) => a.id === 'open-activity' || a.tool === 'mcp.activity')) {
          avaWorkspaceStore.setActivityOpen(true)
        }
        return
      }

      if (isQeIntent(trimmed)) {
        const qe = await qeViaAva({
          text: trimmed,
          category,
          context: snap.context,
          threadId: snap.threadId,
          actorName,
          tenantScope,
          requestedExcess: getPoloFixture().requestedExcess ?? (snap.state.selected?.kind === 'renewal' ? 5000 : null),
        })
        if (qe) {
          applyTurnObjects({ ...qe, displayedOrder: snap.state.displayedOrder, selected: snap.state.selected })
          const saved = qe.quoteInline ? await saveAvaQuoteToProfile(qe.quoteInline) : null
          patchAva(avaId, {
            pending: false,
            text: saved ? `${qe.reply}\n\n${saved.message}` : qe.reply,
            steps: qe.steps,
            kind: 'quotes',
            quote: qe.quoteInline ?? null,
            actions: qe.actions as ChipAction[],
          })
          return
        }
      }

      try {
        const { answer, model } = await falApi.answer(trimmed)
        patchAva(avaId, {
          pending: false,
          kind: 'chat',
          text: answer,
          steps: [
            {
              index: 0,
              clause: trimmed,
              intent: 'overview',
              job: null,
              handled_by: 'ava',
              handed_off: false,
              status: 'retrieved',
              title: 'Chat answer',
              summary: `via ${model}`,
              category,
              links: [],
            },
          ],
        })
        return
      } catch (err) {
        const detail = err instanceof Error ? err.message : 'Upstream chat failed'
        const caps = resolveCapabilities({ role: me?.role ?? 'broker', category })
        const workHints = caps
          .filter((c) => c.entitled && c.enabled && c.family !== 'appearance')
          .slice(0, 3)
          .map((c) => c.example_utterance)
          .filter(Boolean)
        patchAva(avaId, {
          pending: false,
          kind: 'chat',
          text: [
            'Chat is briefly unavailable (fal.ai gateway hiccup).',
            `Detail: ${detail}`,
            'Try the same question again in a moment.',
            workHints.length
              ? `Or for structured work, try: “${workHints[0]}” — that opens on the Work desk.`
              : 'Or open Work desk and use a starter there.',
          ].join(' '),
        })
        return
      }
    } catch (e) {
      patchAva(avaId, { pending: false, error: (e as Error).message, text: '', kind: 'chat' })
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    const incoming = pendingAsk.current
    if (!incoming || busy) return
    pendingAsk.current = null
    void send(incoming)
  }, [busy, text])

  const onChip = (action: ChipAction) => {
    if (action.requiresSelection && !snap.state.selected) {
      const avaId = crypto.randomUUID()
      setMessages((m) => [
        ...m,
        { id: crypto.randomUUID(), role: 'user', text: action.label },
        {
          id: avaId,
          role: 'ava',
          kind: 'work',
          text: 'No client selected. Choose a row on the board first, then retry this action.',
          actions: [
            { id: 'view-renewals', label: 'Renewals', tool: 'ava.workspace.open_view', args: { domain: 'renewals' } },
            { id: 'view-leads', label: 'Leads', tool: 'ava.workspace.open_view', args: { domain: 'leads' } },
          ],
        },
      ])
      return
    }
    const mapped = chipToComposer(action)
    void send(mapped.text, {
      source: 'chip',
      domain: mapped.domain as ViewDomain | 'build_view' | undefined,
      filter: mapped.filter as 'all' | 'due_today' | 'overdue' | undefined,
      groupByStage: mapped.groupByStage,
    })
  }

  useEffect(() => {
    if (!snap.queuedComposer || busy) return
    const q = avaWorkspaceStore.consumeQueuedComposer()
    if (q) void send(q)
  }, [snap.queuedComposer, busy])

  const lastAva = [...messages].reverse().find((m) => m.role === 'ava' && m.actions?.length) as
    | Extract<ChatMsg, { role: 'ava' }>
    | undefined
  const inlineActions = lastAva?.actions?.length ? lastAva.actions : null

  return (
    <section
      className={
        bare
          ? 'flex h-full min-h-0 flex-col bg-white'
          : 'flex h-full min-h-0 flex-col border-l border-navy-100 bg-white'
      }
      aria-label={quotes ? 'Ava quotes' : 'Ava chat'}
    >
      <header
        className={
          bare
            ? 'flex flex-col gap-2.5 border-b border-navy-100 px-3 py-3 sm:flex-row sm:items-center sm:gap-3'
            : 'flex items-center gap-2 border-b border-navy-100 px-3 py-2.5'
        }
      >
        {bare ? (
          <>
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Logo variant="landscape" to={SITE_HOME} className="shrink-0" />
              <div className="hidden min-w-0 sm:block">
                <h2 className="text-base font-bold text-navy-900" style={{ fontFamily: 'var(--font-heading)' }}>
                  {quotes ? 'Ava Quotes' : 'Ava'}
                </h2>
                <p className="truncate text-[11px] text-navy-500">
                  {quotes
                    ? 'Motor insurer quotes via QE · shown in this chat'
                    : 'Insurance questions, answered plainly'}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <AvaModeSwitch />
              <div className="flex items-center gap-1">
                <Link
                  to={SITE_HOME}
                  aria-label="Back to BCovered home"
                  title="Back to BCovered home"
                  className="inline-flex h-9 items-center gap-1 rounded-md px-2 text-xs font-semibold text-navy-700 hover:bg-navy-50"
                >
                  <Home className="h-4 w-4" aria-hidden />
                  <span className="hidden sm:inline">Home</span>
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="New conversation"
                  onClick={() => {
                    avaWorkspaceStore.newThread()
                    setMessages([])
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
                <AvaAccountSheet />
              </div>
            </div>
          </>
        ) : (
          <>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-100 text-brand-700">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold text-navy-900">Ava</h2>
              <p className="truncate text-[11px] text-navy-500">Ask anything · Work results open beside this panel</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="New conversation"
              onClick={() => {
                avaWorkspaceStore.newThread()
                setMessages([])
              }}
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </>
        )}
      </header>

      {!bare && snap.state.selected && (
        <div className="flex items-center gap-2 border-b border-navy-50 bg-[#f3e9d2]/80 px-3 py-1.5 text-xs text-navy-800">
          <span className="font-semibold">Working on</span>
          <span className="font-medium">{snap.state.selected.label}</span>
          <button type="button" className="ml-auto rounded p-0.5 hover:bg-white" aria-label="Clear selection" onClick={() => avaWorkspaceStore.clearSelected()}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-3 py-3" aria-live="polite">
        {messages.length === 0 && (
          <div
            className={
              bare
                ? 'mx-auto flex max-w-lg flex-col items-center gap-4 py-6 text-center sm:py-10'
                : 'space-y-3 text-sm text-navy-700'
            }
          >
            {quotes ? (
              <>
                <Logo variant="stacked" to={SITE_HOME} className="justify-center [&_img]:max-h-16 [&_img]:max-w-[11rem]" />
                <div className="space-y-1.5">
                  <h3 className="text-xl font-bold text-navy-900" style={{ fontFamily: 'var(--font-heading)' }}>
                    Ava Quotes
                  </h3>
                  <p className="text-sm text-navy-600">
                    Special QE mode — separate from Chat and Work. Results appear in this conversation.
                  </p>
                </div>
                <div className="flex w-full flex-col gap-1.5 text-left">
                  {QUOTE_STARTERS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-left text-sm font-medium text-navy-800 hover:border-navy-400"
                      onClick={() => void send(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </>
            ) : simple ? (
              <>
                <Logo variant="stacked" to={SITE_HOME} className="justify-center [&_img]:max-h-16 [&_img]:max-w-[11rem]" />
                <div className="space-y-1.5">
                  <h3 className="text-xl font-bold text-navy-900" style={{ fontFamily: 'var(--font-heading)' }}>
                    Chat with Ava
                  </h3>
                  <p className="text-sm text-navy-600">
                    Ask about cover, vehicles, excess, or next steps with a broker.
                  </p>
                </div>
                <div className="flex w-full flex-col gap-1.5 text-left">
                  {CHAT_STARTERS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-left text-sm font-medium text-navy-800 hover:border-navy-400"
                      onClick={() => void send(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <p>
                  <strong className="font-semibold text-navy-900">Chat</strong> is for questions.
                  <strong className="ml-1 font-semibold text-navy-900">Quotes</strong> runs QE here.
                  <strong className="ml-1 font-semibold text-navy-900">Work</strong> opens on the board.
                </p>
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-navy-500">Try asking</p>
                  <div className="flex flex-col gap-1.5">
                    {CHAT_STARTERS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className="rounded-lg border border-navy-200 bg-white px-2.5 py-2 text-left text-xs font-medium text-navy-800 hover:border-navy-400 sm:py-1.5"
                        onClick={() => void send(s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
        {messages.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className="ml-6 rounded-2xl rounded-tr-sm bg-navy-800 px-3 py-2 text-sm text-white">
              {m.text}
            </div>
          ) : (
            <div
              key={m.id}
              className={
                m.quote
                  ? 'mr-1 space-y-1 rounded-2xl rounded-tl-sm border border-navy-100 bg-navy-50/50 px-3 py-2 text-sm text-navy-900'
                  : 'mr-4 space-y-1 rounded-2xl rounded-tl-sm border border-navy-100 bg-navy-50/50 px-3 py-2 text-sm text-navy-900'
              }
            >
              {!bare && m.kind === 'work' && (
                <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-800">Work · see board</p>
              )}
              {(m.kind === 'quotes' || m.quote) && !m.pending && (
                <p className="text-[10px] font-semibold uppercase tracking-wide text-brand-800">Quotes · in chat</p>
              )}
              {!bare && m.kind === 'chat' && !m.pending && (
                <p className="text-[10px] font-semibold uppercase tracking-wide text-navy-500">Chat</p>
              )}
              {m.pending && (
                <p className="flex items-center gap-2 text-xs text-navy-600">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />{' '}
                  {quotes ? 'Getting quotes…' : simple ? 'Thinking…' : 'Working…'}
                </p>
              )}
              {m.error && <p className="text-red-700">{m.error}</p>}
              {m.text && <p className="whitespace-pre-wrap">{m.text}</p>}
              {m.quote && (
                <AvaChatQuoteCard
                  request={m.quote.request}
                  result={m.quote.result}
                  vehicleSummary={m.quote.vehicleSummary}
                  sampleLabel={
                    m.quote.mode === 'qe_test' || m.quote.mode === 'qe_live'
                      ? null
                      : m.quote.mode === 'qe_reference'
                        ? 'REFERENCE PACK — figures frozen at quotation time'
                        : 'SAMPLE — not binding cover'
                  }
                />
              )}
              {quotes && m.actions && m.actions.length > 0 && !m.pending && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {m.actions.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      disabled={busy}
                      className="rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-xs font-medium text-navy-800 hover:border-brand-400 disabled:opacity-50"
                      onClick={() => onChip(a)}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ),
        )}
      </div>

      {!bare && (
        <div className="border-t border-navy-100 px-3 py-2">
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-navy-500">
            {snap.pendingActivity?.kind === 'build_view' ? 'Build a view' : activeTab?.kind === 'my_day' ? 'My Day' : 'Choices'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(inlineActions ?? chips.primary).slice(0, 4).map((a) => (
              <button
                key={a.id}
                type="button"
                disabled={busy}
                className="rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-xs font-medium text-navy-800 hover:border-brand-400 disabled:opacity-50"
                onClick={() => onChip(a)}
              >
                {a.label}
              </button>
            ))}
            {(inlineActions ? [] : chips.more).length > 0 && (
              <button
                type="button"
                className="rounded-lg border border-dashed border-navy-300 px-2.5 py-1 text-xs font-semibold text-navy-600"
                onClick={() => setShowMore((v) => !v)}
              >
                More
              </button>
            )}
          </div>
          {showMore && !inlineActions && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {chips.more.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  disabled={busy}
                  className="rounded-lg border border-navy-200 bg-navy-50 px-2.5 py-1 text-xs font-medium text-navy-800"
                  onClick={() => onChip(a)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <form
        className="border-t border-navy-100 p-3"
        onSubmit={(e) => {
          e.preventDefault()
          void send(text)
        }}
      >
        {!bare && (
          <div className="mb-2 flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-navy-500">
            <span className="rounded-full bg-navy-100 px-2 py-0.5 text-navy-800">{snap.state.environmentLabel}</span>
            {snap.state.selected ? (
              <span className="rounded-full bg-[#f3e9d2] px-2 py-0.5 text-navy-900">Client · {snap.state.selected.label}</span>
            ) : (
              <span className="rounded-full border border-navy-200 px-2 py-0.5">No client selected</span>
            )}
          </div>
        )}
        <label className="sr-only" htmlFor="ava-composer">
          Message Ava
        </label>
        <div className="flex gap-2">
          <input
            id="ava-composer"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={quotes ? (intakeActive ? 'Answer the next detail…' : 'Start a new quote, or ask Ava…') : 'Ask Ava…'}
            disabled={busy}
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-navy-200 px-3 py-2.5 text-sm outline-none focus:border-brand-400 sm:min-h-0 sm:py-2"
          />
          <Button type="submit" size="icon" disabled={busy || !text.trim()} aria-label="Send" className="h-11 w-11 shrink-0 sm:h-9 sm:w-9">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </section>
  )
}
