/**
 * Amazenga / Surface My Day strip for Ava Lead Intelligence (/ava-leads).
 */
import type { SurfaceObjectSpec } from '@/ava/surface/types/surfaceSpec'

export type LeadsBriefingDemo = {
  new_signals: number
  new_prospects: number
  qualified: number
  propositions_prepared: number
  focus: Array<{ industry: string; count: number }>
}

export const LEADS_BRIEFING_DEMO: LeadsBriefingDemo = {
  new_signals: 8,
  new_prospects: 24,
  qualified: 6,
  propositions_prepared: 6,
  focus: [
    { industry: 'Logistics and distribution', count: 12 },
    { industry: 'Construction', count: 7 },
    { industry: 'Retail and franchises', count: 5 },
  ],
}

/** Objects to append onto broker My Day for lead intelligence. */
export function avaLeadsMyDayObjects(briefing: LeadsBriefingDemo = LEADS_BRIEFING_DEMO): SurfaceObjectSpec[] {
  return [
    {
      instanceId: 'ava-leads-briefing',
      component: 'insight_briefing',
      dataRef: 'ava-leads-briefing',
      provenance: 'calculated',
      payload: {
        headline: 'Your morning briefing · Ava Leads',
        subtitle: 'Market research and Fleet Hunter opportunities',
        urgent: briefing.qualified,
        total: briefing.new_prospects,
        kpis: [
          { id: 'signals', label: 'New signals', value: briefing.new_signals },
          { id: 'prospects', label: 'New prospects', value: briefing.new_prospects },
          { id: 'qualified', label: 'Qualified', value: briefing.qualified },
          { id: 'props', label: 'Propositions', value: briefing.propositions_prepared },
        ],
        items: briefing.focus.map((f, i) => ({
          id: `focus-${i}`,
          urgency: i === 0 ? 'high' : 'medium',
          text: f.industry,
          why: `${f.count} opportunities`,
        })),
        links: [
          { label: 'Review priority prospects', path: '/broker/lead-intelligence' },
          { label: 'Fleet Hunter routes', path: '/broker/routes?group=leads' },
          { label: 'Lead Hunter', path: '/broker/leads' },
        ],
      },
      actions: [
        { id: 'open-cc', label: 'Open Control Centre', primary: true, args: { utter: 'Open Lead Intelligence' } },
        { id: 'run-fleet', label: 'Run Fleet Hunter', args: { utter: 'Run Fleet Hunter now' } },
      ],
    },
  ]
}
