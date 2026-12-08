import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Briefcase,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileSearch,
  Lightbulb,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react'
import type { StepResult, TurnContext } from '@/copilot/api'
import { approveProposedTasks, rejectProposedTasks } from '@/copilot/intentions'
import { getIntentionSession, subscribeIntention } from '@/copilot/intentionStore'
import { useDataCategory } from '@/lib/supabase/category'
import { usePerspective } from '@/lib/perspective'
import { cn } from '@/lib/utils'
import { CopilotPanel } from '../copilot/CopilotPanel'
import { useWorkspaceShell } from './useWorkspaceShell'

type AvaInnerTab = 'chat' | 'findings' | 'approvals' | 'results' | 'suggestions' | 'jobs'

/**
 * Shell-level Ava for the left panel. Stays mounted when other shell tabs are active
 * so conversation and in-flight turns survive Menu ↔ Filters ↔ Ava switches.
 * Desktop work surface (tabs/split) lives at /broker/ava-desk — same desk model as /migration/ava.
 */
export function ShellAvaPanel({ hidden }: { hidden?: boolean }) {
  const [tab, setTab] = useState<AvaInnerTab>('chat')
  const [context, setContext] = useState<TurnContext>({})
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const perspective = usePerspective()
  const category = useDataCategory()
  const { selection } = useWorkspaceShell()
  const navigate = useNavigate()
  const intention = useSyncExternalStore(subscribeIntention, getIntentionSession, getIntentionSession)

  // Widen Working on: customers / renewals / policies → TurnContext when possible.
  useEffect(() => {
    if (selection.type === 'none' || !selection.ids.length) return
    const id = selection.ids[0]
    const parts = selection.label.replace(/^Working on:\s*/i, '').split('·').map((s) => s.trim())
    const name = parts[0] || selection.label
    const number = parts[1] || null
    if (selection.type === 'customers') {
      const path = selection.workspacePath ?? ''
      if (path.includes('/businesses/')) {
        setContext((prev) => ({
          ...prev,
          person: undefined,
          account: {
            record_type: 'account',
            id,
            number,
            name,
            category,
            open_path: path || `/broker/customers/businesses/${id}`,
          },
        }))
        return
      }
      setContext((prev) => ({
        ...prev,
        account: undefined,
        person: {
          record_type: 'client',
          id,
          number,
          name,
          category,
          open_path: path || `/broker/customers/people/${id}`,
        },
      }))
      return
    }
    if (selection.type === 'policies' || selection.type === 'renewals') {
      setContext((prev) => ({
        ...prev,
        policy: {
          id,
          display_number: selection.label,
          line: 'short_term_personal',
          cover_type: null,
          status: 'unknown',
          open_path: selection.workspacePath ?? `/broker/policies/${id}`,
        },
      }))
    }
  }, [selection, category])

  useEffect(() => {
    if (intention.status === 'completed' || intention.status === 'awaiting_approval') {
      if (intention.findings.length) setTab('findings')
      else if (intention.proposed.length) setTab('approvals')
    }
    if (intention.status === 'completed' && intention.results.length) setTab('results')
  }, [intention.updated_at, intention.status, intention.findings.length, intention.proposed.length, intention.results.length])

  const workingLabel = useMemo(() => {
    if (selection.type !== 'none' && selection.ids.length > 0) return selection.label
    if (context.person?.name) return context.person.name
    if (context.account?.name) return context.account.name
    return 'Nothing selected'
  }, [selection, context])

  const showInWorkspace = () => {
    if (selection.workspacePath) {
      navigate(selection.workspacePath)
      return
    }
    if (context.person?.open_path) {
      navigate(context.person.open_path)
      return
    }
    if (selection.type === 'claims' && selection.ids.length) {
      navigate('/broker/claims?filter=missing_evidence')
    }
  }

  const suggestions = useMemo(() => {
    const out: Array<{ label: string; action: () => void }> = []
    if (selection.type === 'customers' || context.person || context.account) {
      out.push({
        label: 'Show me everything about this customer',
        action: () => setTab('chat'),
      })
      out.push({
        label: 'Prepare me for my meeting with this customer',
        action: () => setTab('chat'),
      })
      out.push({
        label: 'Create a follow-up task for this customer',
        action: () => setTab('chat'),
      })
    }
    if (selection.type === 'claims' && selection.ids.length > 0) {
      out.push({ label: 'Which documents are still missing?', action: () => setTab('chat') })
      out.push({ label: 'Show selected claims in workspace', action: showInWorkspace })
    }
    out.push({ label: 'Find a customer in Customer Area', action: () => navigate('/broker/customers') })
    out.push({ label: 'Open Ava desktop desk', action: () => navigate('/broker/ava-desk') })
    out.push({ label: 'Open Workboard', action: () => navigate('/broker/workboard') })
    out.push({ label: 'Open Administration Trix', action: () => navigate('/broker/admin') })
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps -- showInWorkspace uses selection/navigate
  }, [selection, context.person, context.account, navigate])

  const starters =
    selection.type === 'customers' || context.person || context.account
      ? [
          'Show me everything about this customer',
          'Prepare me for my meeting with this customer',
          'Create a follow-up task for this customer',
          'Find claims missing evidence',
        ]
      : selection.type === 'claims' && selection.ids.length > 0
        ? [
            'Which documents are still missing?',
            'Who owns each of these claims?',
            'What is the next action on each claim?',
            'Draft a reminder for missing evidence',
          ]
        : [
            'Show me everything about this customer',
            'Prepare me for my meeting with this customer',
            'Create a follow-up task for this customer',
            'Open my workboard',
          ]

  const tabs = [
    ['chat', 'Chat', MessageSquare],
    ['findings', 'Findings', FileSearch],
    ['approvals', 'Approvals', ShieldCheck],
    ['results', 'Results', CheckCircle2],
    ['suggestions', 'Suggestions', Lightbulb],
    ['jobs', 'Jobs', Briefcase],
  ] as const

  const onApprove = async () => {
    if (!intention.proposed.length) return
    await approveProposedTasks({ category, context, proposed: intention.proposed })
    setTab('results')
  }

  return (
    <div
      className={cn('flex min-h-0 flex-1 flex-col', hidden && 'hidden')}
      aria-hidden={hidden || undefined}
      aria-label="Ava copilot"
    >
      <div className="border-b border-white/10 px-3 pt-2 pb-2">
        <p className="text-[11px] text-navy-300">
          Ava: <span className="font-semibold text-navy-100">{workingLabel}</span>
          <span className="text-navy-500"> · {perspective}</span>
        </p>
        {intention.intention_key && (
          <p className="mt-1 text-[10px] text-navy-400">
            Intention: <span className="text-navy-200">{intention.title}</span>
            {intention.status !== 'idle' ? ` · ${intention.status.replace(/_/g, ' ')}` : ''}
          </p>
        )}
        <div role="tablist" aria-label="Ava panels" className="mt-2 flex flex-wrap gap-1">
          {tabs.map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                'flex cursor-pointer items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold',
                tab === id ? 'bg-white/15 text-white' : 'text-navy-400 hover:bg-white/5 hover:text-navy-100',
              )}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
              {id === 'approvals' && intention.proposed.length > 0 && (
                <span className="rounded-full bg-amber-400/90 px-1.5 text-[9px] font-bold text-navy-950">{intention.proposed.length}</span>
              )}
              {id === 'findings' && intention.findings.length > 0 && tab !== 'findings' && (
                <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1">
        {tab === 'chat' && (
          <div className="flex h-full min-h-0 flex-col">
            <div className="min-h-0 flex-1 [&_.panel]:border-0 [&_.panel]:bg-transparent [&_.panel]:shadow-none">
              <CopilotPanel
                copilot="ava"
                scope="broker-shell"
                context={context}
                onContextChange={setContext}
                onSelect={(sel) => {
                  setSelectedKey(sel?.key ?? null)
                }}
                selectedKey={selectedKey}
                intro={
                  selection.type === 'claims' && selection.ids.length
                    ? `Working with ${selection.ids.length} selected claim${selection.ids.length === 1 ? '' : 's'}. Ask what is missing, who owns each case, or what to do next.`
                    : 'Ava retrieves authorised business information through registered capabilities. Select a customer, then ask for a profile, meeting brief, or follow-up task. Russ handles commercial research when needed.'
                }
                starters={starters}
              />
            </div>
            {(selection.type !== 'none' && selection.ids.length > 0) || context.person?.open_path ? (
              <div className="border-t border-white/10 p-3">
                <button
                  type="button"
                  onClick={showInWorkspace}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-500 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-600"
                >
                  Show in workspace <ExternalLink className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
          </div>
        )}

        {tab === 'findings' && (
          <div className="scroll-area space-y-3 p-3">
            {!intention.findings.length ? (
              <p className="text-sm text-navy-400">No findings yet. Ask Ava for a customer profile or meeting brief.</p>
            ) : (
              intention.findings.map((section) => (
                <section key={section.id} className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <h3 className="text-sm font-semibold text-navy-100">{section.title}</h3>
                  <p className="mt-0.5 text-xs text-navy-400">{section.summary}</p>
                  <ul className="mt-2 space-y-1.5">
                    {section.items.map((item, i) => (
                      <li key={`${section.id}-${i}`} className="text-xs text-navy-200">
                        <span className="font-semibold text-navy-100">{item.label}:</span> {item.value}
                        {item.note ? <span className="block text-[10px] text-navy-500">{item.note}</span> : null}
                      </li>
                    ))}
                  </ul>
                </section>
              ))
            )}
            {intention.recommendations.length > 0 && (
              <section className="rounded-xl border border-brand-500/30 bg-brand-500/10 p-3">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-navy-100">
                  <ClipboardList className="h-3.5 w-3.5" /> Recommendations
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-navy-200">
                  {intention.recommendations.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {tab === 'approvals' && (
          <div className="scroll-area space-y-3 p-3">
            {!intention.proposed.length ? (
              <p className="text-sm text-navy-400">
                No actions waiting for approval. Ask Ava to create a follow-up task for the selected customer.
              </p>
            ) : (
              <>
                {intention.proposed.map((p) => (
                  <div key={p.id} className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-3">
                    <p className="text-sm font-semibold text-navy-100">{p.title}</p>
                    <p className="mt-1 text-xs text-navy-300">{p.detail || 'Follow-up task'}</p>
                    <p className="mt-2 text-[10px] uppercase tracking-wide text-amber-200">
                      Level {p.approval_level} · {p.capability_key}
                    </p>
                  </div>
                ))}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void onApprove()}
                    className="flex-1 cursor-pointer rounded-xl bg-brand-500 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-600"
                  >
                    Approve and create
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      rejectProposedTasks()
                      setTab('results')
                    }}
                    className="flex-1 cursor-pointer rounded-xl border border-white/20 px-3 py-2 text-sm font-semibold text-navy-100 hover:bg-white/10"
                  >
                    Reject
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'results' && (
          <div className="scroll-area space-y-3 p-3">
            {intention.error && <p className="rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm text-red-100">{intention.error}</p>}
            {!intention.results.length && intention.status === 'rejected' && (
              <p className="text-sm text-navy-400">Proposal rejected. No task was created.</p>
            )}
            {!intention.results.length && intention.status !== 'rejected' && !intention.error && (
              <p className="text-sm text-navy-400">No execution results yet.</p>
            )}
            {intention.results.map((r) => (
              <div
                key={r.id}
                className={cn(
                  'rounded-xl border p-3',
                  r.ok ? 'border-emerald-400/40 bg-emerald-500/10' : 'border-red-400/40 bg-red-500/10',
                )}
              >
                <p className="text-sm font-semibold text-navy-100">{r.title}</p>
                <p className="mt-1 text-xs text-navy-300">{r.summary}</p>
                {r.reference && <p className="mt-1 text-[11px] text-navy-400">Reference: {r.reference}</p>}
                {r.open_path && (
                  <Link to={r.open_path} className="mt-2 inline-block text-xs font-semibold text-brand-300 hover:underline">
                    Open record
                  </Link>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === 'suggestions' && (
          <div className="scroll-area space-y-2 p-3">
            {suggestions.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => {
                  s.action()
                  if (
                    s.label.includes('customer') ||
                    s.label.includes('meeting') ||
                    s.label.includes('follow-up') ||
                    s.label.includes('documents')
                  ) {
                    setTab('chat')
                  }
                }}
                className="block w-full cursor-pointer rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-left text-sm font-medium text-navy-100 hover:border-brand-500/40 hover:bg-white/10"
              >
                {s.label}
              </button>
            ))}
          </div>
        )}

        {tab === 'jobs' && (
          <div className="scroll-area space-y-2 p-3">
            {[
              { label: 'Customer Area', to: '/broker/customers' },
              { label: 'Claims', to: '/broker/claims' },
              { label: 'Workboard', to: '/broker/workboard' },
              { label: 'Ava · records', to: '/broker/workspace' },
              { label: 'Tasks & jobs', to: '/broker/jobs' },
              { label: 'Capabilities (Systems)', to: '/broker/systems/agents' },
            ].map((j) => (
              <Link
                key={j.to}
                to={j.to}
                className="block rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-medium text-navy-100 hover:border-brand-500/40"
              >
                {j.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/** Handle Ava step "Show in workspace" by navigating to the step link. */
export function openStepInWorkspace(step: StepResult | null, navigate: (to: string) => void) {
  const link = step?.links?.find((l) => l.to && !/^https?:\/\//.test(l.to))
  if (link?.to) navigate(link.to)
}
