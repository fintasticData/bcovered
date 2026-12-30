import { describe, expect, it, beforeEach } from 'vitest'
import { comparePolo, POLO_ALTERNATIVES, POLO_RENEWAL, ASSIGNED_BROKER } from '../fixtures/poloRenewal'
import { resolveDisplayedIndex, migrationTurn } from '../services/migrationTurn'
import {
  alternativesForRenewal,
  compareMotorRenewal,
  dismissPreparedOffer,
  prepareOptionForClient,
  requestBrokerOption,
  resetPoloJourneyForTests,
  prepareRenewalCallView,
  patchPanelWidth,
  sendOptionForDecision,
  listNeedsCallToday,
} from '../services/renewalJourney'
import { assertCaseAccess } from '../services/caseStore'
import {
  createBatch,
  listThemes,
  resetThemeCatalogueForTests,
  seedStarters,
  suggestThemes,
  patchTheme,
  archiveTheme,
  restoreTheme,
} from '../services/themeCatalogue'
import { coverageCounts, resolveCapabilities } from '../services/availability'
import { resetRunLogForTests } from '../services/runLog'
import { avaWorkspaceStore } from '../avaWorkspaceStore'
import {
  assertTemplateClean,
  extractReusableTemplate,
  resetViewTemplatesForTests,
  saveReusableView,
} from '../services/viewTemplates'
import { alternativesForClient, resetMultiClientForTests, resolvePendingForCase } from '../services/multiClientRenewals'
import {
  buildStarterPackDraft,
  getStarterPack,
  publishStarterPack,
  resetStarterPacksForTests,
} from '../services/starterPacks'
import { assertNoCaseLeakage, rebindPublishedTemplate } from '../services/connectedRebind'
import { DEMO_TENANT_ID, DEMO_USER_IDS, resolveDemoActorUserId, resolveDemoTenantId } from '../services/demoIds'
import { classifyViewIntent, queryBrokerLeads } from '../services/leadsBook'
import { openView } from '../services/openView'
import { canAddWidget, defaultWidgetsForRole } from '../services/myDay'
import { seedSevenStiTemplates, STI_TEMPLATE_CATALOGUE } from '../services/starterPacks'
import { db } from '@/server/db/store'

beforeEach(() => {
  db.reset()
  resetThemeCatalogueForTests()
  resetPoloJourneyForTests()
  resetRunLogForTests()
  resetViewTemplatesForTests()
  resetMultiClientForTests()
  resetStarterPacksForTests()
  avaWorkspaceStore.resetForTests()
  seedStarters()
})

describe('Ava renewal cast', () => {
  it('exposes Priya Naidoo and Ava broker Lerato in Demo identities', async () => {
    const { listIdentities } = await import('@/server/api')
    const names = listIdentities().map((i) => i.full_name)
    expect(names).toContain('Priya Naidoo')
    const priya = listIdentities().find((i) => i.full_name === 'Priya Naidoo' && i.role === 'customer')
    expect(priya?.home).toBe('/ava')
    expect(priya?.group).toBe('Ava motor renewal')
    const lerato = listIdentities().find(
      (i) => i.full_name === 'Lerato Molefe' && i.role === 'broker' && i.description?.includes('Ava'),
    )
    expect(lerato?.home).toBe('/ava')
  })
})

describe('Polo renewal fixture', () => {
  it('shows premium and excess deltas', () => {
    const cmp = comparePolo()
    expect(cmp.premiumDelta).toBe(100)
    expect(cmp.excessDelta).toBe(2500)
    expect(cmp.insurerReasonAbsent).toBe(true)
    expect(cmp.fixture.vehicleLabel).toMatch(/Polo/)
    expect(cmp.fixture.assignedBrokerName).toBe(ASSIGNED_BROKER.name)
  })

  it('Option A is R20 under renewal with matching excess', () => {
    const a = POLO_ALTERNATIVES.find((o) => o.id === 'option-a')!
    const b = POLO_ALTERNATIVES.find((o) => o.id === 'option-b')!
    expect(a.monthlyPremium).toBe(930)
    expect(a.basicExcess).toBe(5000)
    expect(POLO_RENEWAL.offer.monthlyPremium - a.monthlyPremium).toBe(20)
    expect(b.monthlyPremium).toBe(890)
    expect(b.basicExcess).toBe(7500)
  })

  it('needs-call cast includes Sipho and Ayesha', () => {
    const { rows } = listNeedsCallToday()
    expect(rows.map((r) => r.clientName)).toEqual(expect.arrayContaining(['Priya Naidoo', 'Sipho Dlamini', 'Ayesha Khan']))
  })

  it('compareMotorRenewal narrates the change', () => {
    const r = compareMotorRenewal('polo')
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.narrative).toContain('R100')
      expect(r.narrative).toMatch(/R2[\s,]?500/)
      expect(r.narrative).toMatch(/hasn.t given a reason|absent/i)
    }
  })

  it('reuses the same broker task on retry', () => {
    const a = requestBrokerOption({
      renewalId: POLO_RENEWAL.renewalId,
      requestedExcess: 5000,
      originalRequest: 'Ask my broker for an option with my old excess.',
    })
    const b = requestBrokerOption({
      renewalId: POLO_RENEWAL.renewalId,
      requestedExcess: 5000,
      originalRequest: 'Ask my broker for an option with my old excess.',
    })
    expect(a.ok && b.ok).toBe(true)
    if (a.ok && b.ok) {
      expect(a.taskId).toBe(b.taskId)
      expect(b.reused).toBe(true)
      expect(a.assignedBroker).toBe('Lerato Molefe')
      expect(a.status).toBe('awaiting_broker')
    }
  })

  it('classifies alternatives against requested excess', () => {
    const r = alternativesForRenewal({ renewalId: POLO_RENEWAL.id, basicExcess: 5000 })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.matches.some((m) => m.id === 'option-a' && m.basicExcess === 5000)).toBe(true)
      expect(r.mode).toBe('multi_offer')
    }
  })

  it('prepare dismiss keeps draft unsent; approve sends once', () => {
    const prepared = prepareOptionForClient({
      renewalId: POLO_RENEWAL.renewalId,
      offerId: 'option-a',
      preparedBy: 'Lerato Molefe',
    })
    expect(prepared.ok).toBe(true)
    if (!prepared.ok) return
    expect(prepared.draft.status).toBe('awaiting_approval')
    const dismissed = dismissPreparedOffer()
    expect(dismissed?.status).toBe('draft')
    const again = prepareOptionForClient({
      renewalId: POLO_RENEWAL.renewalId,
      offerId: 'option-a',
      preparedBy: 'Lerato Molefe',
    })
    expect(again.ok).toBe(true)
    const sent = sendOptionForDecision({ renewalId: POLO_RENEWAL.renewalId })
    expect(sent.ok).toBe(true)
    if (sent.ok) {
      expect(sent.delivery.status).toBe('awaiting_client_decision')
      expect(sent.delivery.terms.monthlyPremium).toBe(930)
    }
    const retry = sendOptionForDecision({ renewalId: POLO_RENEWAL.renewalId })
    expect(retry.ok).toBe(true)
    if (retry.ok && sent.ok) expect(retry.delivery.id).toBe(sent.delivery.id)
  })

  it('denies foreign brokerage case access', () => {
    const denied = assertCaseAccess({
      organisationId: 'a0000000-0000-4000-8000-000000009999',
      renewalId: POLO_RENEWAL.renewalId,
    })
    expect(denied.ok).toBe(false)
  })
})

describe('Theme catalogue', () => {
  it('seeds five starters and preserves them on re-seed', () => {
    const first = seedStarters()
    expect(first.filter((t) => t.starter_key).length).toBe(5)
    const second = seedStarters()
    expect(second.filter((t) => t.starter_key).map((t) => t.id).sort()).toEqual(
      first.filter((t) => t.starter_key).map((t) => t.id).sort(),
    )
  })

  it('suggest ten does not change catalogue count', () => {
    const before = listThemes().length
    expect(before).toBe(5)
    suggestThemes(10)
    expect(listThemes().length).toBe(5)
  })

  it('add ten yields fifteen and retry is idempotent', () => {
    const items = suggestThemes(10)
    const once = createBatch({
      scope: 'personal',
      expectedCount: 10,
      items,
      requestId: 'test-add-ten',
      ownerUserId: 'user-a',
    })
    expect(once.ok).toBe(true)
    if (!once.ok) return
    expect(once.count).toBe(10)
    expect(listThemes().length).toBe(15)
    const retry = createBatch({
      scope: 'personal',
      expectedCount: 10,
      items,
      requestId: 'test-add-ten',
      ownerUserId: 'user-a',
    })
    expect(retry.ok).toBe(true)
    if (retry.ok) expect(retry.ids).toEqual(once.ids)
    expect(listThemes().length).toBe(15)
  })

  it('rejects request id reused with different payload', () => {
    const items = suggestThemes(1)
    createBatch({ scope: 'personal', expectedCount: 1, items, requestId: 'conflict', ownerUserId: 'user-a' })
    const other = suggestThemes(1)
    other[0].name = 'Different Name XYZ'
    const bad = createBatch({ scope: 'personal', expectedCount: 1, items: other, requestId: 'conflict', ownerUserId: 'user-a' })
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect(bad.conflict).toBe(true)
  })

  it('blocks another user from editing a personal theme', () => {
    const items = suggestThemes(1)
    items[0].name = 'Owner Only Theme'
    const created = createBatch({ scope: 'personal', expectedCount: 1, items, requestId: 'own', ownerUserId: 'user-a' })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const theme = listThemes().find((t) => t.id === created.ids[0])!
    const denied = patchTheme(theme.id, { name: 'Hijacked' }, theme.revision, 'user-b')
    expect(denied.ok).toBe(false)
  })

  it('archives and restores a personal theme', () => {
    const items = suggestThemes(1)
    items[0].name = 'Test Theme Archive'
    const created = createBatch({ scope: 'personal', expectedCount: 1, items, requestId: 'arch', ownerUserId: 'user-a' })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    const archived = archiveTheme(created.ids[0], 'user-a')
    expect(archived.ok).toBe(true)
    expect(listThemes().some((t) => t.id === created.ids[0])).toBe(false)
    const restored = restoreTheme(created.ids[0], 'user-a')
    expect(restored.ok).toBe(true)
    expect(listThemes().some((t) => t.id === created.ids[0])).toBe(true)
  })
})

describe('Migration turn + selection', () => {
  it('resolves third displayed index', () => {
    expect(resolveDisplayedIndex(['a', 'b', 'c', 'd'], 'the third one')).toBe('c')
  })

  it('answers what can you do with role-scoped caps', () => {
    const customer = resolveCapabilities({ role: 'customer', category: 'sample' })
    const broker = resolveCapabilities({ role: 'broker', category: 'sample' })
    expect(customer.some((c) => c.capability_key === 'ava.renewals.compare_motor' && c.entitled)).toBe(true)
    expect(customer.some((c) => c.capability_key === 'ava.renewals.needs_call' && c.entitled)).toBe(false)
    expect(broker.some((c) => c.capability_key === 'ava.renewals.needs_call' && c.entitled)).toBe(true)
    expect(broker.some((c) => c.capability_key === 'ava.offers.send_for_decision' && c.entitled)).toBe(true)
    expect(coverageCounts(broker).total).toBeGreaterThan(5)
  })

  it('runs the Fortuner annual premium calculator without inventing a vehicle value', () => {
    const out = migrationTurn({
      text: 'What will my Fortuner premium cost annually?',
      category: 'sample',
      context: {},
      threadId: 'thread-calc',
      role: 'customer',
      actorName: 'Naledi',
      actorUserId: 'cust-naledi',
      tenantScope: 'sample-tenant',
      selected: null,
      displayedOrder: [],
    })
    expect(out).not.toBeNull()
    expect(out!.reply).toMatch(/22[\s,]?680|R22/)
  })

  it('runs Polo compare turn into an object descriptor', () => {
    const out = migrationTurn({
      text: 'My premium went up. What changed on my Polo?',
      category: 'sample',
      context: {},
      threadId: 'thread-1',
      role: 'customer',
      actorName: 'Priya',
      actorUserId: 'cust-1',
      tenantScope: 'sample-tenant',
      selected: null,
      displayedOrder: [],
    })
    expect(out).not.toBeNull()
    expect(out!.objects[0]?.component).toBe('renewal_comparison')
    expect(out!.reply).toMatch(/R100|100/)
  })

  it('asks which client when alternatives are ambiguous', () => {
    const out = migrationTurn({
      text: 'Get alternatives for this one',
      category: 'sample',
      context: {},
      threadId: 'thread-1',
      role: 'broker',
      actorName: 'Lerato',
      actorUserId: 'broker-1',
      tenantScope: 'sample-tenant',
      selected: null,
      displayedOrder: [],
    })
    expect(out?.steps[0]?.status).toBe('needs_input')
  })

  it('queries Working-on lead via records.overview', () => {
    const leadId = 'a0000000-0000-4000-8000-000000000403'
    const out = migrationTurn({
      text: 'What do we know about this client?',
      category: 'sample',
      context: {},
      threadId: 'thread-1',
      role: 'broker',
      actorName: 'Lerato',
      actorUserId: DEMO_USER_IDS.leratoMolefe,
      tenantScope: DEMO_TENANT_ID,
      selected: {
        id: leadId,
        label: "Priya's Spice Café (Priya Naidoo) · lead",
        kind: 'lead',
        dataRef: leadId,
      },
      displayedOrder: [leadId],
    })
    expect(out).not.toBeNull()
    expect(out!.steps[0]?.job).toBe('russ.business.overview')
    expect(out!.objects[0]?.component).toBe('client_overview')
    expect(out!.reply).toMatch(/Spice Café|commercial|business/i)
    expect((out!.objects[0]?.payload as { facts: Array<{ label: string }> }).facts.some((f) => f.label === 'Enquiry')).toBe(
      true,
    )
  })

  it('needs selection for client overview without Working on', () => {
    const out = migrationTurn({
      text: 'What do we know about this client?',
      category: 'sample',
      context: {},
      threadId: 'thread-1',
      role: 'broker',
      actorName: 'Lerato',
      actorUserId: DEMO_USER_IDS.leratoMolefe,
      tenantScope: DEMO_TENANT_ID,
      selected: null,
      displayedOrder: [],
    })
    expect(out?.steps[0]?.status).toBe('needs_input')
    expect(out?.steps[0]?.job).toBe('records.overview')
  })

  it('lists customers.overview in migration inventory', () => {
    const broker = resolveCapabilities({ role: 'broker', category: 'sample' })
    expect(broker.some((c) => c.capability_key === 'customers.overview' && c.entitled && c.enabled)).toBe(true)
  })

  it('prepares African Sunset renewal call view', () => {
    const african = listThemes().find((t) => t.starter_key === 'african_sunset')!
    const view = prepareRenewalCallView({ themeId: african.id, highlightExcess: true })
    expect(view.layout.highlightFields).toContain('basicExcess')
    const wider = patchPanelWidth('renewal_offer', 'wide')
    expect(wider.panels.find((p) => p.id === 'renewal_offer')?.width).toBe('wide')
  })

  it('broker request resolves old excess to R5000', () => {
    const out = migrationTurn({
      text: 'Ask my broker for an option with my old excess.',
      category: 'sample',
      context: {},
      threadId: 'thread-1',
      role: 'customer',
      actorName: 'Priya',
      actorUserId: 'cust-1',
      tenantScope: 'sample-tenant',
      selected: null,
      displayedOrder: [],
    })
    expect(out?.objects.some((o) => o.component === 'broker_task_card')).toBe(true)
    expect(out?.reply).toMatch(/Lerato|R5,?000/)
  })
})

describe('Desktop desk · tabs / split / year math', () => {
  it('annualises selected comparison inline', () => {
    const out = migrationTurn({
      text: 'How much more is that per year?',
      category: 'sample',
      context: {},
      threadId: 't1',
      role: 'broker',
      actorName: 'Lerato',
      actorUserId: 'broker-1',
      tenantScope: 'sample-tenant',
      selected: { id: POLO_RENEWAL.id, label: 'Priya · Polo', kind: 'renewal', dataRef: POLO_RENEWAL.id },
      displayedOrder: [],
    })
    expect(out?.reply).toMatch(/R1[\s,]?200/)
    expect(out?.objects.length).toBe(0)
  })

  it('opens or focuses Priya case tab', () => {
    const out = migrationTurn({
      text: "Open Priya's renewal in a new tab.",
      category: 'sample',
      context: {},
      threadId: 't1',
      role: 'broker',
      actorName: 'Lerato',
      actorUserId: 'broker-1',
      tenantScope: 'sample-tenant',
      selected: null,
      displayedOrder: [],
    })
    expect(out?.deskOps?.[0]?.type).toBe('open_or_focus_case')
    avaWorkspaceStore.applyDeskOps(out?.deskOps)
    expect(avaWorkspaceStore.getSnapshot().state.tabs.some((t) => t.kind === 'case')).toBe(true)
    const again = migrationTurn({
      text: "Open Priya's renewal in a new tab.",
      category: 'sample',
      context: {},
      threadId: 't1',
      role: 'broker',
      actorName: 'Lerato',
      actorUserId: 'broker-1',
      tenantScope: 'sample-tenant',
      selected: null,
      displayedOrder: [],
    })
    avaWorkspaceStore.applyDeskOps(again?.deskOps)
    expect(avaWorkspaceStore.getSnapshot().state.tabs.filter((t) => t.caseRef?.id === POLO_RENEWAL.id).length).toBe(1)
  })

  it('splits queue vs new tab distinctly', () => {
    const list = migrationTurn({
      text: 'Which renewals need a call today?',
      category: 'sample',
      context: {},
      threadId: 't1',
      role: 'broker',
      actorName: 'Lerato',
      actorUserId: 'broker-1',
      tenantScope: 'sample-tenant',
      selected: null,
      displayedOrder: [],
    })
    avaWorkspaceStore.applyDeskOps(list?.deskOps)
    avaWorkspaceStore.upsertObjects(list!.objects, list!.displayedOrder, list!.correlation_id)
    const split = migrationTurn({
      text: 'Keep the list visible while I work through it.',
      category: 'sample',
      context: {},
      threadId: 't1',
      role: 'broker',
      actorName: 'Lerato',
      actorUserId: 'broker-1',
      tenantScope: 'sample-tenant',
      selected: null,
      displayedOrder: list!.displayedOrder,
    })
    avaWorkspaceStore.applyDeskOps(split?.deskOps)
    expect(avaWorkspaceStore.getSnapshot().state.tabs.some((t) => t.kind === 'split')).toBe(true)
  })

  it('late pending result attaches to originating case only', () => {
    avaWorkspaceStore.setSelected({
      id: 'renewal-thandi-i20',
      label: 'Thandi · i20',
      kind: 'renewal',
      dataRef: 'renewal-thandi-i20',
    })
    const out = migrationTurn({
      text: 'Resolve pending provider result for Jabu',
      category: 'sample',
      context: {},
      threadId: 't1',
      role: 'broker',
      actorName: 'Lerato',
      actorUserId: 'broker-1',
      tenantScope: 'sample-tenant',
      selected: {
        id: 'renewal-thandi-i20',
        label: 'Thandi · i20',
        kind: 'renewal',
        dataRef: 'renewal-thandi-i20',
      },
      displayedOrder: [],
    })
    expect(out?.deskOps?.some((o) => o.type === 'attach_pending_result')).toBe(true)
    avaWorkspaceStore.applyDeskOps(out?.deskOps)
    expect(avaWorkspaceStore.getSnapshot().caseNotices[0]?.caseId).toBe('renewal-jabu-golf')
  })
})

describe('Reusable templates + multi-client', () => {
  it('extracts template with comparison rule and no case leakage', () => {
    const template = saveReusableView({
      name: 'My renewal call view',
      ownerUserId: 'broker-1',
      tenantId: 'sample-tenant',
    })
    expect(template.definition.comparisonRules[0]?.ruleKey).toContain('highlight_lowest_monthly')
    expect(assertTemplateClean(template.definition)).toEqual([])
    expect(assertNoCaseLeakage(template)).toEqual([])
  })

  it('Thandi R4000 request shows no matching offer', () => {
    const r = alternativesForClient('renewal-thandi-i20', 4000)
    expect(r.ok && r.noMatchingOffer).toBe(true)
    if (r.ok) expect(r.nextStep).toMatch(/R4,?000|insurer/i)
  })

  it('pending resolve updates only that case', () => {
    const before = alternativesForClient('renewal-jabu-golf')
    expect(before.ok && before.providerPending).toBe(true)
    resolvePendingForCase('renewal-jabu-golf', {
      id: 'jabu-ready',
      label: 'Option A',
      insurer: 'C',
      monthlyPremium: 945,
      basicExcess: 5000,
      courtesyCarDays: 7,
      match: 'match',
      note: 'ready',
      status: 'ready',
    })
    const after = alternativesForClient('renewal-jabu-golf')
    expect(after.ok && after.providerPending).toBe(false)
    const thandi = alternativesForClient('renewal-thandi-i20', 4000)
    expect(thandi.ok && thandi.noMatchingOffer).toBe(true)
  })
})

describe('Starter packs', () => {
  it('drafts, publishes once, and blocks other tenant by id', () => {
    const draft = buildStarterPackDraft({
      tenantId: 'tenant-a',
      ownerUserId: 'owner-1',
      demoMode: 'default',
    })
    expect(draft.templates.map((t) => t.taskKey).sort()).toEqual([
      'claims_followup',
      'morning_call_list',
      'motor_renewal_review',
    ])
    const published = publishStarterPack(draft.id, 'owner-1')
    expect('error' in published ? null : published.status).toBe('published')
    const retry = publishStarterPack(draft.id, 'owner-1')
    expect('error' in retry ? null : retry.id).toBe(draft.id)
    expect(getStarterPack(draft.id, 'tenant-b')).toBeNull()
    expect(getStarterPack(draft.id, 'tenant-a')?.status).toBe('published')
  })
})

describe('Connected rebind', () => {
  it('rebinds template under tenant scope on simulated path', () => {
    const template = extractReusableTemplate({
      name: 'Motor renewal review',
      purpose: 'renewal',
      roleKey: 'broker',
      taskKey: 'motor_renewal_review',
      ownerUserId: 'broker-1',
      tenantId: 'sample-tenant',
    })
    const report = rebindPublishedTemplate({
      templateId: template.id,
      clientId: 'renewal-thandi-i20',
      role: 'broker',
      category: 'sample',
      tenantId: 'sample-tenant',
    })
    expect(report.ok).toBe(true)
    expect(report.path).toBe('simulated')
    expect(report.bindings?.clientId).toBe('renewal-thandi-i20')
  })
})

describe('Demo view persistence identities', () => {
  it('maps Lerato Demo-as to stable UUIDs for DB writes', () => {
    expect(resolveDemoTenantId('sample-tenant')).toBe(DEMO_TENANT_ID)
    expect(resolveDemoActorUserId({ fullName: 'Lerato Molefe', role: 'broker' })).toBe(DEMO_USER_IDS.leratoMolefe)
    expect(resolveDemoActorUserId({ email: 'lerato.molefe@bcovered.demo' })).toBe(DEMO_USER_IDS.leratoMolefe)
  })
})

describe('Desk scoping rationalisation', () => {
  it('case tab never shows the call grid', () => {
    const list = migrationTurn({
      text: 'Which renewals need a call today?',
      category: 'sample',
      context: {},
      threadId: 't1',
      role: 'broker',
      actorName: 'Lerato',
      actorUserId: 'broker-1',
      tenantScope: 'sample-tenant',
      selected: null,
      displayedOrder: [],
    })
    avaWorkspaceStore.applyDeskOps(list?.deskOps)
    avaWorkspaceStore.upsertObjects(list!.objects, list!.displayedOrder, list!.correlation_id)
    expect(avaWorkspaceStore.objectsForActiveTab().every((o) => o.component === 'renewals_call_grid')).toBe(true)

    avaWorkspaceStore.openOrFocusCase(
      { id: POLO_RENEWAL.id, label: 'Priya Naidoo · VW Polo', kind: 'renewal', dataRef: POLO_RENEWAL.id },
      'Naidoo renewal',
    )
    const onCase = avaWorkspaceStore.objectsForActiveTab()
    expect(onCase.some((o) => o.component === 'renewals_call_grid')).toBe(false)
    expect(avaWorkspaceStore.getSnapshot().state.tabs.find((t) => t.id === avaWorkspaceStore.getSnapshot().state.activeTabId)?.kind).toBe(
      'case',
    )
  })

  it('alternatives land on the case tab after open', () => {
    avaWorkspaceStore.openOrFocusCase(
      { id: POLO_RENEWAL.id, label: 'Priya Naidoo · VW Polo', kind: 'renewal', dataRef: POLO_RENEWAL.id },
      'Naidoo renewal',
    )
    const alts = migrationTurn({
      text: 'Get alternatives for this one with the old excess',
      category: 'sample',
      context: {},
      threadId: 't1',
      role: 'broker',
      actorName: 'Lerato',
      actorUserId: 'broker-1',
      tenantScope: 'sample-tenant',
      selected: { id: POLO_RENEWAL.id, label: 'Priya · Polo', kind: 'renewal', dataRef: POLO_RENEWAL.id },
      displayedOrder: [POLO_RENEWAL.id],
    })
    avaWorkspaceStore.upsertObjects(alts!.objects, alts!.displayedOrder, alts!.correlation_id)
    const objs = avaWorkspaceStore.objectsForActiveTab()
    expect(objs.some((o) => o.component === 'quote_alternatives')).toBe(true)
    expect(objs.some((o) => o.component === 'renewals_call_grid')).toBe(false)
  })
})

describe('View protocol · lead oriented', () => {
  const base = {
    category: 'sample' as const,
    context: {},
    threadId: 't-view',
    role: 'broker',
    actorName: 'Lerato Molefe',
    actorUserId: DEMO_USER_IDS.leratoMolefe,
    tenantScope: DEMO_TENANT_ID,
    selected: null as null,
    displayedOrder: [] as string[],
  }

  it('classifies lead paraphrases while build_view is pending', () => {
    expect(classifyViewIntent('i want a lead oriented view', true)).toBe('leads')
    expect(classifyViewIntent('my prospects', true)).toBe('leads')
    expect(classifyViewIntent('who should I follow up with?', true)).toBe('leads')
    expect(classifyViewIntent('Leads', false)).toBe('leads')
  })

  it('Build my own view sets pending and offers domain chips', () => {
    const out = migrationTurn({ ...base, text: 'Build my own view' })
    expect(out?.setPending?.kind).toBe('build_view')
    expect(out?.actions.map((a) => a.label)).toEqual(expect.arrayContaining(['Leads', 'Renewals', 'Claims', 'Quotes']))
    expect(out?.objects).toHaveLength(0)
  })

  it('exact screenshot sentence opens leads_followup_grid bound to broker book', () => {
    const out = migrationTurn({
      ...base,
      text: 'i want a lead oriented view',
      pendingActivity: { kind: 'build_view', source: 'chip', startedAt: new Date().toISOString() },
    })
    expect(out?.clearPending).toBe(true)
    expect(out?.objects[0]?.component).toBe('leads_followup_grid')
    expect(out?.deskOps?.some((op) => op.type === 'ensure_queue_tab' && op.title === 'Leads')).toBe(true)
    const payload = out!.objects[0]!.payload as { ok: boolean; rows: unknown[] }
    expect(payload.ok).toBe(true)
    expect(payload.rows.length).toBeGreaterThan(0)
    expect(out?.modelUsed).toBe('text')
  })

  it('chip route and typed paraphrase bind the same component and filters', () => {
    const chip = openView({
      ...base,
      text: 'Leads',
      pendingActivity: { kind: 'build_view', source: 'chip', startedAt: new Date().toISOString() },
      source: 'chip',
      domain: 'leads',
    })
    const typed = openView({
      ...base,
      text: 'who should I follow up with?',
      pendingActivity: { kind: 'build_view', source: 'text', startedAt: new Date().toISOString() },
      source: 'text',
    })
    expect(chip?.component).toBe('leads_followup_grid')
    expect(typed?.component).toBe('leads_followup_grid')
    const chipRows = (chip!.objects[0]!.payload as { rows: Array<{ id: string }> }).rows.map((r) => r.id)
    const typedRows = (typed!.objects[0]!.payload as { rows: Array<{ id: string }> }).rows.map((r) => r.id)
    expect(chipRows).toEqual(typedRows)
  })

  it('Send Option A is blocked when no client is selected', () => {
    const out = migrationTurn({
      ...base,
      text: 'Send Option A to Priya for her decision.',
      selected: null,
    })
    expect(out?.reply).toMatch(/No client selected/i)
    expect(out?.objects).toHaveLength(0)
  })

  it('queries the shared broker lead book stages', () => {
    const result = queryBrokerLeads()
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.rows.every((r) => typeof r.stage === 'string')).toBe(true)
      expect(result.dataMode).toBe('sample')
    }
  })
})

describe('My Day and STI templates', () => {
  it('ensures a permanent My Day tab', () => {
    avaWorkspaceStore.ensureMyDay()
    const tabs = avaWorkspaceStore.getSnapshot().state.tabs
    expect(tabs[0]?.kind).toBe('my_day')
    expect(tabs[0]?.pinned).toBe(true)
    avaWorkspaceStore.closeTab(tabs[0]!.id)
    expect(avaWorkspaceStore.getSnapshot().state.tabs.some((t) => t.kind === 'my_day')).toBe(true)
  })

  it('role widget defaults and duplicate-binding guard', () => {
    const broker = defaultWidgetsForRole('broker')
    expect(broker.map((w) => w.widget_type)).toEqual([
      'inbox',
      'lead_followups',
      'renewal_calls',
      'growth_radar',
      'quote_comparisons',
    ])
    expect(canAddWidget(broker, { widget_type: 'lead_followups', position: { row: 0, col: 0 }, size: { w: 1, h: 1 }, bindings: {} })).toBe(
      false,
    )
    expect(
      canAddWidget(broker, {
        widget_type: 'lead_followups',
        position: { row: 0, col: 1 },
        size: { w: 1, h: 1 },
        bindings: { filter: 'overdue' },
      }),
    ).toBe(true)
  })

  it('seeds seven STI templates idempotently', () => {
    const first = seedSevenStiTemplates({ tenantId: DEMO_TENANT_ID, ownerUserId: DEMO_USER_IDS.leratoMolefe })
    const second = seedSevenStiTemplates({ tenantId: DEMO_TENANT_ID, ownerUserId: DEMO_USER_IDS.leratoMolefe })
    expect(first).toHaveLength(STI_TEMPLATE_CATALOGUE.length)
    expect(second.map((t) => t.id).sort()).toEqual(first.map((t) => t.id).sort())
  })
})
