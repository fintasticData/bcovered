import type { ActiveRecordRef, DeskTab, PendingActivity, PermittedAction } from '../types'

export type ChipAction = PermittedAction & {
  verb?: boolean
  requiresSelection?: boolean
}

export function contextChips(args: {
  role: string
  pending: PendingActivity | null
  activeTab: DeskTab | null
  selected: ActiveRecordRef | null
}): { primary: ChipAction[]; more: ChipAction[] } {
  const { role, pending, activeTab, selected } = args
  const staff = role === 'broker' || role === 'manager' || role === 'admin' || role === 'visitor'

  if (pending?.kind === 'build_view') {
    return {
      primary: [
        { id: 'view-leads', label: 'Leads', tool: 'ava.workspace.open_view', args: { domain: 'leads' } },
        { id: 'view-renewals', label: 'Renewals', tool: 'ava.workspace.open_view', args: { domain: 'renewals' } },
        { id: 'view-claims', label: 'Claims', tool: 'ava.workspace.open_view', args: { domain: 'claims' } },
        { id: 'view-quotes', label: 'Quotes', tool: 'ava.workspace.open_view', args: { domain: 'quotes' } },
      ],
      more: [
        { id: 'view-endorsements', label: 'Endorsements', tool: 'ava.workspace.open_view', args: { domain: 'endorsements' } },
        { id: 'view-documents', label: 'Documents', tool: 'ava.workspace.open_view', args: { domain: 'documents' } },
        { id: 'view-valuations', label: 'Valuations', tool: 'ava.workspace.open_view', args: { domain: 'valuations' } },
        { id: 'search-templates', label: 'More / search', tool: 'ava.workspace.show_templates', verb: true },
      ],
    }
  }

  if (selected?.kind === 'lead') {
    return {
      primary: [
        {
          id: 'client-overview',
          label: 'What we know',
          tool: 'records.overview',
          verb: true,
          requiresSelection: true,
        },
        { id: 'open-lead', label: 'Open record', tool: 'desk.open_lead', args: { leadId: selected.id }, verb: true },
        { id: 'next-task', label: 'Next task', tool: 'desk.lead_next_task', args: { leadId: selected.id }, verb: true },
      ],
      more: [
        {
          id: 'schedule-followup',
          label: 'Schedule follow-up',
          tool: 'tasks.create',
          args: { leadId: selected.id },
          verb: true,
          requiresSelection: true,
        },
      ],
    }
  }

  if (selected?.kind === 'renewal') {
    return {
      primary: [
        {
          id: 'client-overview',
          label: 'What we know',
          tool: 'records.overview',
          verb: true,
          requiresSelection: true,
        },
        { id: 'compare', label: 'Compare', tool: 'ava.quotes.alternatives_for_renewal', verb: true, requiresSelection: true },
        { id: 'prepare', label: 'Prepare option', tool: 'ava.offers.prepare', verb: true, requiresSelection: true },
      ],
      more: [
        {
          id: 'send-option',
          label: 'Send Option A to client',
          tool: 'ava.offers.send_for_decision',
          verb: true,
          requiresSelection: true,
        },
      ],
    }
  }

  if (activeTab?.title === 'Leads' || activeTab?.title?.toLowerCase().includes('lead')) {
    return {
      primary: [
        { id: 'due-today', label: 'Due today', tool: 'ava.workspace.open_view', args: { domain: 'leads', filter: 'due_today' }, verb: true },
        { id: 'group-stage', label: 'Group by stage', tool: 'ava.workspace.open_view', args: { domain: 'leads', groupByStage: true }, verb: true },
        { id: 'save-view', label: 'Save view', tool: 'ava.workspace.save_template', verb: true },
      ],
      more: [{ id: 'build-view', label: 'Build a view', tool: 'ava.workspace.build_view', verb: true }],
    }
  }

  if (activeTab?.kind === 'my_day' || !activeTab) {
    const primary: ChipAction[] = staff
      ? [
          { id: 'view-leads', label: 'Leads', tool: 'ava.workspace.open_view', args: { domain: 'leads' } },
          { id: 'view-renewals', label: 'Renewals', tool: 'ava.workspace.open_view', args: { domain: 'renewals' } },
          { id: 'build-view', label: 'Build a view', tool: 'ava.workspace.build_view', verb: true },
        ]
      : [
          { id: 'my-renewal', label: 'Review my renewal', tool: 'ava.renewals.compare_motor', verb: true },
          { id: 'build-view', label: 'Build a view', tool: 'ava.workspace.build_view', verb: true },
        ]
    return {
      primary,
      more: staff
        ? [
            { id: 'view-claims', label: 'Claims', tool: 'ava.workspace.open_view', args: { domain: 'claims' } },
            { id: 'view-quotes', label: 'Quotes', tool: 'ava.workspace.open_view', args: { domain: 'quotes' } },
          ]
        : [],
    }
  }

  return {
    primary: [
      { id: 'build-view', label: 'Build a view', tool: 'ava.workspace.build_view', verb: true },
      ...(staff
        ? [
            { id: 'view-leads', label: 'Leads', tool: 'ava.workspace.open_view', args: { domain: 'leads' } } as ChipAction,
            { id: 'view-renewals', label: 'Renewals', tool: 'ava.workspace.open_view', args: { domain: 'renewals' } } as ChipAction,
          ]
        : []),
    ],
    more: [],
  }
}

export function chipToComposer(action: ChipAction): { text: string; domain?: string; filter?: string; groupByStage?: boolean } {
  if (action.tool === 'ava.workspace.build_view') return { text: 'Build my own view', domain: 'build_view' }
  if (action.tool === 'ava.workspace.open_view') {
    const domain = String(action.args?.domain ?? 'leads')
    const filter = action.args?.filter ? String(action.args.filter) : undefined
    const groupByStage = Boolean(action.args?.groupByStage)
    const label =
      domain === 'leads' && filter === 'due_today'
        ? 'Due today'
        : domain === 'leads' && groupByStage
          ? 'Group by stage'
          : domain === 'leads'
            ? 'Leads'
            : domain === 'renewals'
              ? 'Renewals'
              : domain === 'claims'
                ? 'Claims'
                : domain === 'endorsements'
                  ? 'Endorsements'
                  : domain === 'documents'
                    ? 'Documents'
                    : domain === 'valuations'
                      ? 'Valuations'
                      : 'Quotes'
    return { text: label, domain, filter, groupByStage }
  }
  if (action.tool === 'ava.renewals.needs_call') return { text: 'Which renewals need a call today?' }
  if (action.tool === 'ava.renewals.compare_motor') return { text: 'Try a sample renewal' }
  if (action.tool === 'ava.quotes.alternatives_for_renewal') return { text: 'Get alternatives for this one with the old excess' }
  if (action.tool === 'ava.offers.prepare') return { text: 'Prepare Option A for Priya' }
  if (action.tool === 'ava.offers.send_for_decision') return { text: 'Send Option A to Priya for her decision.' }
  if (action.tool === 'records.overview') return { text: 'What do we know about this client?' }
  if (action.tool === 'ava.workspace.save_template') return { text: 'Save reusable view' }
  if (action.tool === 'ava.workspace.show_templates') return { text: 'Show my templates' }
  if (action.tool === 'qe.generate_quote') return { text: action.id === 'run-draft' ? 'Run quote' : 'Run sample motor quotes' }
  if (action.tool === 'qe.preview_246927') return { text: 'Preview QE246927' }
  if (action.tool === 'qe.get_quote_status') return { text: 'Is QE connected?' }
  if (action.tool === 'qe.intake_start') return { text: 'Start a new quote' }
  if (action.tool === 'qe.show_form') return { text: 'Show form' }
  return { text: action.label }
}
