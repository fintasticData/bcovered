/**
 * Flagship intentions 1–3 for Ava: customer profile, meeting brief, approved follow-ups.
 */
import { matchIntention, type IntentionDef } from './capabilities'
import {
  patchIntentionSession,
  type ExecutionResultItem,
  type FindingSection,
  type ProposedAction,
} from './intentionStore'
import { copilotApi, recordsApi, type ClientOverview, type AccountOverview, type HistoryItem } from './api'
import type { DataCategory } from '@/lib/supabase/category'
import type { TurnContext } from './api'
import { supabase } from '@/lib/supabase/client'

function asClient(ov: ClientOverview | AccountOverview): ClientOverview | null {
  return ov.record_type === 'client' ? ov : null
}

function asAccount(ov: ClientOverview | AccountOverview): AccountOverview | null {
  return ov.record_type === 'account' ? ov : null
}

function potentialGaps(ov: ClientOverview | AccountOverview, history: HistoryItem[]): string[] {
  const gaps: string[] = []
  const policies = ov.policies ?? []
  if (!policies.length) gaps.push('No in-force policies on this record (potential coverage gap — confirm with schedule).')
  if (!ov.open_tasks?.length && !history.some((h) => h.record_type === 'task')) {
    gaps.push('No open follow-ups recorded — confirm whether a callback is needed.')
  }
  if (!ov.interactions?.length && !history.some((h) => h.record_type === 'interaction')) {
    gaps.push('No recent communications on file — confirm last contact before the meeting.')
  }
  const client = asClient(ov)
  if (client && !client.client.date_of_birth) gaps.push('Date of birth missing on the person profile (potential incomplete KYC).')
  return gaps
}

function profileFindings(ov: ClientOverview | AccountOverview, history: HistoryItem[]): FindingSection[] {
  const sections: FindingSection[] = []
  if (ov.record_type === 'client') {
    sections.push({
      id: 'identity',
      title: 'Customer',
      summary: `${ov.client.name} · ${ov.client.number}`,
      items: [
        { label: 'Client number', value: ov.client.number },
        { label: 'Date of birth', value: ov.client.date_of_birth ?? 'Not on file' },
        { label: 'Accounts', value: String(ov.accounts.length) },
        { label: 'Policies', value: String(ov.policies.length) },
        { label: 'Open tasks', value: String(ov.open_tasks.length) },
      ],
    })
    if (ov.accounts.length) {
      sections.push({
        id: 'accounts',
        title: 'Linked accounts',
        summary: `${ov.accounts.length} account${ov.accounts.length === 1 ? '' : 's'}`,
        items: ov.accounts.map((a) => ({ label: a.number, value: `${a.name} · ${a.type} · ${a.role}` })),
      })
    }
  } else {
    sections.push({
      id: 'account',
      title: 'Account',
      summary: `${ov.account.name} · ${ov.account.number}`,
      items: [
        { label: 'Account number', value: ov.account.number },
        { label: 'Type', value: ov.account.type },
        { label: 'Status', value: ov.account.status },
        { label: 'People', value: String(ov.people.length) },
        { label: 'Policies', value: String(ov.policies.length) },
      ],
    })
    if (ov.business) {
      sections.push({
        id: 'business',
        title: 'Business profile',
        summary: ov.business.registered_name,
        items: [
          { label: 'Trading name', value: ov.business.trading_name ?? '—' },
          { label: 'Industry', value: ov.business.industry },
          { label: 'Employees', value: ov.business.employees != null ? String(ov.business.employees) : '—' },
        ],
      })
    }
  }
  if (ov.policies.length) {
    sections.push({
      id: 'policies',
      title: 'Policies',
      summary: `${ov.policies.length} policy record${ov.policies.length === 1 ? '' : 's'}`,
      items: ov.policies.slice(0, 12).map((p) => ({
        label: p.display_number || p.policy_number || p.id.slice(0, 8),
        value: `${p.cover_type ?? 'cover'} · ${p.status ?? 'unknown'}`,
      })),
    })
  }
  if (ov.open_tasks.length) {
    sections.push({
      id: 'tasks',
      title: 'Open follow-ups',
      summary: `${ov.open_tasks.length} open`,
      items: ov.open_tasks.map((t) => ({
        label: t.reference,
        value: t.title,
        note: t.due_date ? `Due ${t.due_date}` : undefined,
      })),
    })
  }
  if (history.length) {
    sections.push({
      id: 'activity',
      title: 'Recent activity',
      summary: `${Math.min(history.length, 8)} latest items`,
      items: history.slice(0, 8).map((h) => ({
        label: h.reference || h.kind,
        value: h.title,
        note: h.at,
      })),
    })
  }
  return sections
}

function meetingFindings(ov: ClientOverview | AccountOverview, history: HistoryItem[]): { findings: FindingSection[]; recommendations: string[] } {
  const findings = profileFindings(ov, history)
  const gaps = potentialGaps(ov, history)
  findings.push({
    id: 'discussion',
    title: 'Suggested discussion points',
    summary: 'Prepared for the meeting — not confirmed findings.',
    items: [
      { label: 'Cover review', value: 'Confirm in-force policies and insured items against the customer’s needs.' },
      { label: 'Outstanding work', value: ov.open_tasks.length ? 'Walk through open follow-ups and owners.' : 'Confirm whether any callbacks are outstanding.' },
      { label: 'Documentation', value: 'Ask for any missing schedules or claim evidence if relevant.' },
      ...gaps.map((g, i) => ({ label: `Potential gap ${i + 1}`, value: g, note: 'Potential only — not a confirmed uncovered risk.' })),
    ],
  })
  const recommendations = [
    'Open the customer record in Customer Area before the meeting.',
    ...(gaps.length ? ['Review potential gaps with the customer; do not present them as confirmed uncovered risks.'] : []),
    'Create follow-up tasks only after the meeting if actions are agreed.',
  ]
  return { findings, recommendations }
}

async function loadOverview(
  context: TurnContext,
  category: DataCategory,
): Promise<{ ov: ClientOverview | AccountOverview; history: HistoryItem[]; label: string } | { error: string }> {
  const personId = context.person?.id
  const accountId = context.account?.id
  if (!personId && !accountId) {
    return { error: 'Select a customer or account in the workspace (Working on), then ask again.' }
  }
  try {
    const ov = personId ? await recordsApi.client(personId, category) : await recordsApi.account(accountId!, category)
    const history = await recordsApi.history(
      personId ? { person_id: personId } : { customer_id: accountId },
      category,
    )
    const label =
      ov.record_type === 'client' ? `${ov.client.name} · ${ov.client.number}` : `${ov.account.name} · ${ov.account.number}`
    return { ov, history, label }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
}

async function startRun(intentionKey: string, copilot: 'ava' | 'russ', category: DataCategory, workingOn: unknown) {
  if (!supabase) return
  try {
    await supabase.rpc('fc_create_intention_run', {
      p_category: category,
      p_intention_key: intentionKey,
      p_copilot: copilot,
      p_working_on: workingOn ?? {},
    }).setHeader('x-data-category', category)
  } catch {
    /* optional audit — intention UI still works without the run row */
  }
}

export async function runRegisteredIntention(opts: {
  text: string
  category: DataCategory
  context: TurnContext
  workingLabel: string
}): Promise<{ handled: boolean; intention: IntentionDef | null; message?: string }> {
  const intention = matchIntention(opts.text)
  if (!intention) return { handled: false, intention: null }

  patchIntentionSession({
    intention_key: intention.intention_key,
    title: intention.title,
    status: 'running',
    working_on: opts.workingLabel,
    findings: [],
    recommendations: [],
    proposed: [],
    results: [],
    error: null,
  })
  await startRun(intention.intention_key, 'ava', opts.category, {
    person: opts.context.person ?? null,
    account: opts.context.account ?? null,
    label: opts.workingLabel,
  })

  if (intention.intention_key === 'create_followup_tasks') {
    const loaded = await loadOverview(opts.context, opts.category)
    if ('error' in loaded) {
      patchIntentionSession({ status: 'failed', error: loaded.error })
      return { handled: true, intention, message: loaded.error }
    }
    const name = loaded.label
    const proposed: ProposedAction = {
      id: crypto.randomUUID(),
      kind: 'task.create',
      title: `Follow up: ${name}`,
      detail: 'Created from Ava create_followup_tasks intention after broker approval.',
      due_date: null,
      person_id: opts.context.person?.id ?? null,
      customer_id: opts.context.person ? null : opts.context.account?.id ?? null,
      capability_key: 'tasks.create',
      approval_level: 4,
    }
    patchIntentionSession({
      status: 'awaiting_approval',
      findings: [
        {
          id: 'proposal',
          title: 'Proposed follow-up',
          summary: 'Requires Level 4 approval before execution.',
          items: [
            { label: 'Title', value: proposed.title },
            { label: 'Customer', value: name },
            { label: 'Capability', value: 'tasks.create' },
          ],
        },
      ],
      recommendations: ['Review the proposed task, then Approve or Reject in the Approvals tab.'],
      proposed: [proposed],
    })
    return {
      handled: true,
      intention,
      message: `Proposed follow-up for ${name}. Open Approvals to confirm before Ava creates it.`,
    }
  }

  const loaded = await loadOverview(opts.context, opts.category)
  if ('error' in loaded) {
    patchIntentionSession({ status: 'failed', error: loaded.error })
    return { handled: true, intention, message: loaded.error }
  }

  if (intention.intention_key === 'prepare_customer_meeting') {
    const { findings, recommendations } = meetingFindings(loaded.ov, loaded.history)
    patchIntentionSession({
      status: 'completed',
      findings,
      recommendations,
    })
    return {
      handled: true,
      intention,
      message: `Meeting brief ready for ${loaded.label}. See Findings for discussion points (potential gaps are labelled).`,
    }
  }

  // customer_profile
  patchIntentionSession({
    status: 'completed',
    findings: profileFindings(loaded.ov, loaded.history),
    recommendations: ['Open the record in Customer Area for edits.', 'Ask Ava to prepare a meeting brief if you need discussion points.'],
  })
  return {
    handled: true,
    intention,
    message: `Customer profile ready for ${loaded.label}. See Findings for the consolidated view.`,
  }
}

export async function approveProposedTasks(opts: {
  category: DataCategory
  context: TurnContext
  proposed: ProposedAction[]
}): Promise<ExecutionResultItem[]> {
  patchIntentionSession({ status: 'executing' })
  const results: ExecutionResultItem[] = []
  for (const action of opts.proposed) {
    try {
      const turn = await copilotApi.turn({
        copilot: 'ava',
        category: opts.category,
        text: `Create a follow-up task: ${action.title}`,
        context: opts.context,
        conversation_id: crypto.randomUUID(),
        message_id: crypto.randomUUID(),
        steps: {
          0: { values: { approve: 'approve' } },
        },
      })
      const step = turn.steps.find((s) => s.job === 'task.create' || s.job === 'sales.followup.create') ?? turn.steps[0]
      const receipt = step?.receipt
      results.push({
        id: action.id,
        ok: step?.status === 'saved',
        title: action.title,
        summary: step?.summary ?? turn.reply,
        reference: receipt?.reference ?? null,
        open_path: receipt?.open_path ?? null,
      })
    } catch (e) {
      results.push({
        id: action.id,
        ok: false,
        title: action.title,
        summary: e instanceof Error ? e.message : String(e),
      })
    }
  }
  const allOk = results.every((r) => r.ok)
  patchIntentionSession({
    status: allOk ? 'completed' : 'failed',
    proposed: [],
    results,
    error: allOk ? null : 'One or more tasks failed. See Results.',
  })
  return results
}

export function rejectProposedTasks() {
  patchIntentionSession({
    status: 'rejected',
    proposed: [],
    recommendations: ['Proposal rejected. No task was created.'],
  })
}
