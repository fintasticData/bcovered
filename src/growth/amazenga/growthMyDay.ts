/**
 * Amazenga / Surface My Day builders for Ava Growth Radar.
 * Broker audience sees Growth KPIs + inbound customers; customer audience does not.
 */
import type { SurfaceObjectSpec, SurfaceSpec } from '@/ava/surface/types/surfaceSpec'
import { attentionKpis, overinsuredItems, zar } from '@/ava/surface/services/demoData'
import { avaLeadsMyDayObjects } from '@/ava-leads/amazenga/leadsMyDay'

export type GrowthInboundDemoRow = {
  id: string
  customerName: string
  source: string
  interest: string
  page: string
  stage: string
  openPath: string
}

/** Sample inbound Growth enquiries that become Customer Area prospects (Customer column). */
export const GROWTH_INBOUND_DEMO: GrowthInboundDemoRow[] = [
  {
    id: 'gi-1',
    customerName: 'PoC Tester',
    source: 'growth_microsite',
    interest: 'Motor quote',
    page: '/growth/b/naledi',
    stage: 'New enquiry',
    openPath: '/broker/leads?view=inbound',
  },
  {
    id: 'gi-2',
    customerName: 'Growth Prospect',
    source: 'growth_landing',
    interest: 'Car insurance',
    page: '/growth/cover/car-insurance',
    stage: 'Assigned · Naledi',
    openPath: '/broker/customers',
  },
  {
    id: 'gi-3',
    customerName: 'Thandi Excess',
    source: 'growth_tool',
    interest: 'Excess comparison',
    page: '/growth/tools/excess-compare',
    stage: 'Qualified lead',
    openPath: '/broker/leads?view=inbound',
  },
]

export const GROWTH_DEMO_TOTALS = {
  impressions: 8100,
  clicks: 565,
  visitors: 508,
  enquiries: 32,
  qualified_leads: 16,
  quotations: 7,
  conversions: 3,
  acquisition_cost: 2100,
  attributable_commission: 6900,
}

function corr() {
  return `az-growth-${Date.now().toString(36)}`
}

function dayGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning. What shall we accomplish?'
  if (h < 17) return 'Good afternoon. What shall we accomplish?'
  return 'Good evening. What shall we accomplish?'
}

/** Broker My Day: attention + Growth Radar + inbound customers (Customer column). */
export function buildBrokerGrowthMyDay(role = 'broker'): SurfaceSpec {
  const k = attentionKpis()
  const g = GROWTH_DEMO_TOTALS
  const overs = overinsuredItems().slice(0, 3)
  const greeting = dayGreeting()
  const objects: SurfaceObjectSpec[] = [
    {
      instanceId: 'my-day',
      component: 'my_day',
      dataRef: 'my-day',
      provenance: 'calculated',
      payload: {
        greeting,
        role,
        audience: 'broker',
        kpis: [
          { id: 'fu', label: 'Follow-ups', value: k.followUps },
          { id: 'rn', label: 'Renewals', value: k.renewals },
          { id: 'ge', label: 'Growth enquiries', value: g.enquiries },
          { id: 'gc', label: 'Growth conversions', value: g.conversions },
        ],
      },
    },
    {
      instanceId: 'growth-kpi',
      component: 'kpi_strip',
      dataRef: 'growth-radar',
      provenance: 'estimate',
      title: 'Growth Radar',
      payload: {
        kpis: [
          { id: 'imp', label: 'Impressions', value: g.impressions.toLocaleString('en-ZA') },
          { id: 'clk', label: 'Clicks', value: g.clicks.toLocaleString('en-ZA') },
          { id: 'vis', label: 'Visitors', value: g.visitors.toLocaleString('en-ZA') },
          { id: 'enq', label: 'Enquiries', value: g.enquiries },
          { id: 'ql', label: 'Qualified', value: g.qualified_leads },
          { id: 'quo', label: 'Quotations', value: g.quotations },
          { id: 'cost', label: 'Acq. cost', value: zar(g.acquisition_cost) },
          { id: 'comm', label: 'Commission', value: zar(g.attributable_commission) },
        ],
      },
    },
    {
      instanceId: 'rec-growth',
      component: 'recommendation',
      dataRef: 'growth-rec',
      provenance: 'recommendation',
      title: 'Ava · Growth',
      payload: {
        text: 'Inbound Growth enquiries are becoming customers in your book. Three opportunities need a broker response; one content gap (buildings landing) awaits approval before publish.',
      },
      actions: [
        { id: 'inbound', label: 'Inbound customers', tool: 'local', args: { utter: 'Show inbound Growth customers' } },
        { id: 'radar', label: 'Open Growth Radar', tool: 'local', args: { utter: 'Open Growth Radar' } },
        {
          id: 'approve',
          label: 'Review Growth approvals',
          tool: 'local',
          args: { utter: 'Show Growth recommendations' },
          requiresApproval: true,
        },
        { id: 'microsite', label: 'Open Naledi microsite', tool: 'local', args: { utter: 'Open public Naledi microsite' } },
      ],
    },
    {
      instanceId: 'grid-growth-inbound',
      component: 'flexible_grid',
      dataRef: 'growth-inbound',
      provenance: 'verified',
      title: 'Inbound Growth → Customers',
      selectable: true,
      expandable: true,
      rowKey: 'id',
      columns: ['customerName', 'source', 'interest', 'stage'],
      payload: {
        rows: GROWTH_INBOUND_DEMO.map((r) => ({
          id: r.id,
          customerName: r.customerName,
          source: r.source.replace(/growth_/, ''),
          interest: r.interest,
          stage: r.stage,
          detail: `${r.page} · ${r.openPath}`,
        })),
      },
    },
    {
      instanceId: 'rec-revalue',
      component: 'recommendation',
      dataRef: 'revalue',
      provenance: 'recommendation',
      title: 'Ava',
      payload: {
        text: "I've also identified renewals with potentially outdated insured values. Would you like to review them?",
      },
      actions: [
        { id: 'review', label: 'Review items', tool: 'local', args: { utter: 'Review overinsured items' } },
        {
          id: 'bulk',
          label: 'Bulk revalue',
          tool: 'local',
          args: { utter: 'Prepare bulk revalue for overinsured items' },
          requiresApproval: true,
          bulk: true,
        },
      ],
    },
    {
      instanceId: 'grid-revalue',
      component: 'flexible_grid',
      dataRef: 'overinsured-preview',
      provenance: 'estimate',
      title: 'Insured value review',
      selectable: true,
      expandable: true,
      rowKey: 'id',
      columns: ['customerName', 'insuredValue', 'estimatedMarketValue', 'review'],
      payload: {
        rows: overs.map((r) => ({
          id: r.id,
          customerName: r.customerName,
          insuredValue: zar(r.insuredValue),
          estimatedMarketValue: zar(r.estimatedMarketValue),
          review: r.review,
          detail: `${r.label} · difference ${zar(r.difference)}`,
        })),
      },
    },
    ...avaLeadsMyDayObjects(),
  ]

  return {
    version: 1,
    correlationId: corr(),
    title: 'My Day',
    summary: 'Broker attention + Growth Radar + Ava Lead Intelligence briefing.',
    objects,
    suggestedQuestions: [
      'Show inbound Growth customers',
      'Open Growth Radar',
      'Show Growth recommendations',
      'Morning briefing',
      'Open Lead Intelligence',
      'Run Fleet Hunter now',
      'Show my customers',
      'Retrieve upcoming renewals',
      'Identify vehicles insured for more than market value',
    ],
  }
}

/** Customer audience My Day — no Growth acquisition tools. */
export function buildCustomerMyDay(role = 'customer'): SurfaceSpec {
  const greeting = dayGreeting()
  return {
    version: 1,
    correlationId: corr(),
    title: 'My Day',
    summary: 'Your covers, renewals and requests.',
    objects: [
      {
        instanceId: 'my-day',
        component: 'my_day',
        dataRef: 'my-day',
        provenance: 'calculated',
        payload: {
          greeting,
          role,
          audience: 'customer',
          kpis: [
            { id: 'rn', label: 'My renewals', value: 2 },
            { id: 'cl', label: 'My claims', value: 1 },
            { id: 'ap', label: 'Decisions', value: 1 },
            { id: 'doc', label: 'Documents', value: 3 },
          ],
        },
      },
      {
        instanceId: 'rec-cust',
        component: 'recommendation',
        dataRef: 'cust-rec',
        provenance: 'recommendation',
        title: 'Ava',
        payload: {
          text: 'Your VW Polo renewal is coming up. I can explain what changed and ask your broker for options — Growth Radar marketing tools stay with your broker.',
        },
        actions: [
          { id: 'renewal', label: 'Review my renewal', tool: 'local', args: { utter: 'My premium went up. What changed on my Polo?' } },
          { id: 'proof', label: 'Proof of cover', tool: 'local', args: { utter: 'Get proof of cover' } },
        ],
      },
    ],
    suggestedQuestions: [
      'My premium went up. What changed on my Polo?',
      'Show my offer awaiting decision',
      'Get proof of cover',
    ],
  }
}

export function buildAudienceMyDay(audience: 'broker' | 'customer', role: string): SurfaceSpec {
  return audience === 'customer' ? buildCustomerMyDay(role) : buildBrokerGrowthMyDay(role)
}

export function growthRadarDeskSpec(): SurfaceSpec {
  const g = GROWTH_DEMO_TOTALS
  return {
    version: 1,
    correlationId: corr(),
    title: 'Growth Radar',
    summary: 'Search, site and enquiry funnel — approve before publish or Ads launch.',
    objects: [
      {
        instanceId: 'growth-kpi',
        component: 'kpi_strip',
        dataRef: 'growth-radar',
        provenance: 'estimate',
        payload: {
          kpis: [
            { id: 'imp', label: 'Impressions', value: g.impressions.toLocaleString('en-ZA') },
            { id: 'clk', label: 'Clicks', value: g.clicks },
            { id: 'enq', label: 'Enquiries', value: g.enquiries },
            { id: 'ql', label: 'Qualified', value: g.qualified_leads },
            { id: 'quo', label: 'Quotations', value: g.quotations },
            { id: 'conv', label: 'Conversions', value: g.conversions },
            { id: 'cost', label: 'Acq. cost', value: zar(g.acquisition_cost) },
            { id: 'comm', label: 'Commission', value: zar(g.attributable_commission) },
          ],
        },
      },
      {
        instanceId: 'grid-growth-inbound',
        component: 'flexible_grid',
        dataRef: 'growth-inbound',
        provenance: 'verified',
        title: 'Inbound Growth customers',
        selectable: true,
        expandable: true,
        rowKey: 'id',
        columns: ['customerName', 'source', 'interest', 'stage'],
        payload: {
          rows: GROWTH_INBOUND_DEMO.map((r) => ({
            id: r.id,
            customerName: r.customerName,
            source: r.source,
            interest: r.interest,
            stage: r.stage,
            detail: r.page,
          })),
        },
      },
      {
        instanceId: 'rec-growth-approve',
        component: 'recommendation',
        dataRef: 'growth-approve',
        provenance: 'recommendation',
        title: 'Approvals required',
        payload: {
          text: 'Proposed: buildings insurance landing page and a brand search campaign. Content may publish after Approve; campaigns never auto-launch.',
        },
        actions: [
          {
            id: 'recs',
            label: 'Show Growth recommendations',
            tool: 'local',
            args: { utter: 'Show Growth recommendations' },
            requiresApproval: true,
          },
          { id: 'staff', label: 'Open staff Growth Radar', tool: 'local', args: { utter: 'Open staff Growth Radar page' } },
        ],
      },
    ],
    suggestedQuestions: [
      'Show inbound Growth customers',
      'Show Growth recommendations',
      'Open public Naledi microsite',
      'My Day',
    ],
  }
}
