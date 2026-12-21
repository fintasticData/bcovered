import type { ObjectDescriptor } from '../types'
import { queryBrokerLeads } from './leadsBook'
import { listNeedsCallToday } from './renewalJourney'
import { claimsFollowupFixture } from './starterPacks'
import type { MyDayPayload } from '../components/ObjectHost'
import { cachedInboxDigest } from './mailbox'

export type MyDayWidgetType =
  | 'lead_followups'
  | 'renewal_calls'
  | 'claims_waiting'
  | 'quote_comparisons'
  | 'my_renewal_decisions'
  | 'outstanding_evidence'
  | 'open_requests'
  | 'documents'
  | 'team_workload'
  | 'unassigned_leads'
  | 'approvals'
  | 'overdue_followups'
  | 'assigned_tasks'
  | 'favourites'
  | 'growth_radar'
  | 'inbox'

export type MyDayWidgetInstance = {
  id: string
  widget_type: MyDayWidgetType
  position: { row: number; col: number }
  size: { w: number; h: number }
  bindings: Record<string, unknown>
}

const ROLE_DEFAULTS: Record<string, MyDayWidgetType[]> = {
  customer: ['inbox', 'my_renewal_decisions', 'outstanding_evidence', 'open_requests', 'documents'],
  broker: ['inbox', 'lead_followups', 'renewal_calls', 'growth_radar', 'quote_comparisons'],
  manager: ['inbox', 'team_workload', 'unassigned_leads', 'approvals', 'growth_radar'],
  admin: ['inbox', 'team_workload', 'unassigned_leads', 'approvals', 'growth_radar'],
  visitor: ['inbox', 'lead_followups', 'renewal_calls', 'growth_radar', 'quote_comparisons'],
  other: ['inbox', 'assigned_tasks', 'favourites'],
}

export function defaultWidgetsForRole(role: string): MyDayWidgetInstance[] {
  const types = ROLE_DEFAULTS[role] ?? ROLE_DEFAULTS.other
  return types.map((widget_type, i) => ({
    id: `default-${widget_type}`,
    widget_type,
    position: { row: Math.floor(i / 2), col: i % 2 },
    size: { w: 1, h: 1 },
    bindings: {},
  }))
}

function widgetContent(type: MyDayWidgetType): MyDayPayload['widgets'][number] {
  if (type === 'inbox') {
    const digest = cachedInboxDigest()
    return {
      id: type,
      title: digest.unread ? `Inbox · ${digest.unread} unread` : 'Inbox',
      items: [{ id: 'inbox-digest', label: 'Ava digest', detail: digest.text }],
      actionLabel: 'Open Mail',
      actionText: 'Open my inbox',
      actionHref: '/migration/ava/mail',
    }
  }
  if (type === 'lead_followups') {
    const leads = queryBrokerLeads({ filter: 'all' })
    const rows = leads.ok ? leads.rows.slice(0, 2) : []
    return {
      id: type,
      title: 'Lead follow-ups',
      items: rows.map((r) => ({ id: r.id, label: r.customerName, detail: `${r.stage.replace(/_/g, ' ')} · ${r.ownerLabel}` })),
      actionLabel: 'Open lead list',
      actionText: 'Leads',
    }
  }
  if (type === 'renewal_calls') {
    const { rows } = listNeedsCallToday()
    return {
      id: type,
      title: 'Renewal calls',
      items: rows.slice(0, 2).map((r) => ({ id: r.id, label: r.clientName, detail: r.reason })),
      actionLabel: 'Open renewals',
      actionText: 'Renewals',
    }
  }
  if (type === 'claims_waiting') {
    const fixture = claimsFollowupFixture()
    return {
      id: type,
      title: 'Claims waiting',
      items: fixture.rows.slice(0, 2).map((r) => ({ id: r.id, label: r.clientName, detail: r.missingItem })),
      actionLabel: 'Review claim',
      actionText: 'Claims',
    }
  }
  if (type === 'quote_comparisons') {
    return {
      id: type,
      title: 'Quote comparisons',
      items: [{ id: 'q1', label: 'Mpho Botha — Private motor', detail: 'Compare basic excess' }],
      actionLabel: 'Review quotes',
      actionText: 'Quotes',
    }
  }
  if (type === 'my_renewal_decisions') {
    return {
      id: type,
      title: 'My renewal decisions',
      items: [{ id: 'polo', label: 'VW Polo renewal', detail: 'Offer awaiting your decision' }],
      actionLabel: 'Review my renewal',
      actionText: 'My premium went up. What changed on my Polo?',
    }
  }
  if (type === 'outstanding_evidence') {
    return {
      id: type,
      title: 'Outstanding evidence',
      items: [{ id: 'ev1', label: 'Glass invoice', detail: 'Upload requested document' }],
      actionLabel: 'Upload document',
      actionText: 'Show my offer awaiting decision',
    }
  }
  if (type === 'unassigned_leads') {
    const leads = queryBrokerLeads({ filter: 'all' })
    const rows = leads.ok ? leads.rows.filter((r) => r.ownerLabel === 'Unassigned').slice(0, 2) : []
    return {
      id: type,
      title: 'Unassigned leads',
      items: rows.map((r) => ({ id: r.id, label: r.customerName, detail: r.stage })),
      actionLabel: 'Assign work',
      actionText: 'Leads',
    }
  }
  if (type === 'approvals') {
    return {
      id: type,
      title: 'Approvals',
      items: [{ id: 'ap1', label: 'Offer send awaiting approval', detail: 'Within authority' }],
      actionLabel: 'Review approval',
      actionText: 'Show my templates',
    }
  }
  if (type === 'growth_radar') {
    return {
      id: type,
      title: 'Growth Radar',
      items: [
        { id: 'gr1', label: 'Inbound Growth enquiries', detail: 'Microsites · tools · landings' },
        { id: 'gr2', label: 'Recommendations awaiting approval', detail: 'Never auto-publish advice' },
      ],
      actionLabel: 'Open Growth Radar',
      actionText: 'Open Growth Radar',
    }
  }
  if (type === 'team_workload' || type === 'overdue_followups') {
    return {
      id: type,
      title: type === 'team_workload' ? 'Team workload' : 'Overdue follow-ups',
      items: [{ id: 't1', label: 'Broker book', detail: 'Review assigned queues' }],
      actionLabel: 'Open due list',
      actionText: 'Leads',
    }
  }
  return {
    id: type,
    title: type.replace(/_/g, ' '),
    items: [{ id: 'x1', label: 'Resume work', detail: 'Choose a supported template' }],
    actionLabel: 'Build a view',
    actionText: 'Build my own view',
  }
}

export function buildMyDayObject(role: string, widgets?: MyDayWidgetInstance[]): ObjectDescriptor {
  const instances = widgets?.length ? widgets : defaultWidgetsForRole(role)
  const day = new Date().toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' })
  const payload: MyDayPayload = {
    title: `My Day | ${day}`,
    roleKey: role,
    refreshedAt: new Date().toISOString(),
    widgets: instances.map((w) => widgetContent(w.widget_type)),
  }
  return {
    instanceId: 'my-day-board',
    component: 'my_day_board',
    dataRef: 'my-day',
    freshness: 'live',
    payload,
    accessOk: true,
    boardScope: 'thread',
  }
}

/** Deduplicate accidental identical widget instances. */
export function canAddWidget(existing: MyDayWidgetInstance[], next: Omit<MyDayWidgetInstance, 'id'>): boolean {
  return !existing.some(
    (w) => w.widget_type === next.widget_type && JSON.stringify(w.bindings) === JSON.stringify(next.bindings),
  )
}
