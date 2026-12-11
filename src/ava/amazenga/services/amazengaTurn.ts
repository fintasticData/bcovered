import { findCapability } from '../../surface/data/capabilityRegistry'
import { validateSurfaceSpec } from '../../surface/engine/validateSpec'
import { surfaceStore } from '../../surface/engine/surfaceStore'
import { runSurfaceTurn } from '../../surface/services/surfaceTurn'
import {
  DEMO_CUSTOMERS,
  DEMO_ITEMS,
  DEMO_POLICIES,
  DEMO_QUOTES,
  attentionKpis,
  zar,
} from '../../surface/services/demoData'
import type { SurfaceObjectSpec, SurfaceSpec, Pursuit, SavedWorkspace } from '../../surface/types/surfaceSpec'
import type { SurfaceLayoutMode, SurfacePaletteId, SurfaceDensity } from '../../surface/themes/palettes'
import type { EntityRef, TrayItem, WorkspaceContextPayload } from '../types'
import { catalogueForAudience } from '../data/datasetCatalogue'
import { datasetStore } from '../data/datasetStore'
import { ingestSyntheticValuation } from '../data/ingestSpreadsheet'
import { runDescriptive, runVarianceCompare } from '../analytics/runners'
import { smartQueryStore } from '../analytics/smartQueries'
import { runDiscoveryPoc } from './discoveryPoc'
import { channelStore } from '../../channels/channelStore'
import {
  buildAudienceMyDay,
  GROWTH_INBOUND_DEMO,
  growthRadarDeskSpec,
} from '@/growth/amazenga/growthMyDay'
import { LEADS_BRIEFING_DEMO, avaLeadsMyDayObjects } from '@/ava-leads/amazenga/leadsMyDay'

function corr() {
  return `az-${Date.now().toString(36)}`
}

function wrap(partial: Omit<SurfaceSpec, 'version'> & { objects: SurfaceObjectSpec[] }): SurfaceSpec {
  const raw = { version: 1 as const, correlationId: corr(), ...partial }
  const v = validateSurfaceSpec(raw)
  if (v.ok) return v.spec
  return v.sanitized ?? { version: 1, objects: [], summary: v.errors.join('; ') }
}

function capabilityGate(key: string, environment: 'demo' | 'live'): string | null {
  const cap = findCapability(key)
  if (!cap) return `Capability ${key} is not registered.`
  if (!cap.available) return `Capability ${key} is unavailable: ${cap.gap ?? 'not implemented'}.`
  if (environment === 'live' && cap.execution === 'browser_demo') {
    return `Capability ${key} is demo-only. Live connectivity requires explicit configuration — refusing silent fallback.`
  }
  return null
}

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`
}

export type AmazengaTurnResult = {
  activeComparisonRef?: string | null
  promoteRecords?: EntityRef[]
  trayAdds?: Array<Omit<TrayItem, 'id'> & { id?: string }>
  apply: () => Promise<void>
}

export async function runAmazengaTurn(input: {
  text: string
  context: WorkspaceContextPayload
  deixis: { kind: string; detail: string } | null
}): Promise<AmazengaTurnResult> {
  const lower = input.text.toLowerCase()
  const env = input.context.environment
  const snap = surfaceStore.getSnapshot()
  const audience = input.context.audienceMode === 'customer' ? 'customer' : 'broker'

  const finish = (args: {
    reply: string
    spec: SurfaceSpec
    provenanceNotes: string[]
    selectedIds?: string[]
    filters?: Record<string, string>
    saveWorkspaceTitle?: string
    openPursuitTitle?: string
    bulkJob?: { id: string; status: string; summary?: string }
    unavailable?: string
    activeComparisonRef?: string | null
    promoteRecords?: EntityRef[]
    trayAdds?: AmazengaTurnResult['trayAdds']
    prefsPatch?: Partial<{ layout: SurfaceLayoutMode; theme: SurfacePaletteId; density: SurfaceDensity }>
  }): AmazengaTurnResult => ({
    activeComparisonRef: args.activeComparisonRef,
    promoteRecords: args.promoteRecords,
    trayAdds: args.trayAdds,
    apply: async () => {
      if (args.prefsPatch?.layout) surfaceStore.setLayout(args.prefsPatch.layout)
      if (args.prefsPatch?.theme) surfaceStore.setTheme(args.prefsPatch.theme)
      if (args.prefsPatch?.density) surfaceStore.setDensity(args.prefsPatch.density)

      let pursuits = snap.pursuits
      if (args.openPursuitTitle) {
        const p: Pursuit = {
          id: uid('pursuit'),
          title: args.openPursuitTitle,
          status: 'active',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          context: {
            filters: args.filters ?? snap.filters,
            selectedIds: args.selectedIds ?? snap.selectedIds,
            conversationSnippet: input.text,
          },
          bulkJobIds: args.bulkJob ? [args.bulkJob.id] : [],
        }
        pursuits = [p, ...pursuits]
      }
      let saved = snap.saved
      if (args.saveWorkspaceTitle) {
        const ws: SavedWorkspace = {
          id: uid('ws'),
          title: args.saveWorkspaceTitle,
          createdAt: new Date().toISOString(),
          prefs: surfaceStore.getSnapshot().prefs,
          filters: args.filters ?? snap.filters,
          selectedIds: args.selectedIds ?? snap.selectedIds,
          objects: args.spec.objects,
          messages: snap.messages.slice(-18),
          pursuitIds: pursuits.slice(0, 3).map((p) => p.id),
        }
        saved = [ws, ...saved]
      }

      let notice: { tone: 'info' | 'success' | 'warning' | 'danger'; message: string } | undefined
      if (args.saveWorkspaceTitle) notice = { tone: 'success', message: `Saved “${args.saveWorkspaceTitle}”` }
      else if (args.unavailable) notice = { tone: 'danger', message: args.unavailable }
      else if (args.bulkJob?.status === 'awaiting_approval') notice = { tone: 'warning', message: 'Approval required before execution' }
      else if (args.bulkJob?.status === 'completed')
        notice = { tone: 'success', message: args.bulkJob.summary ?? 'Bulk finished' }

      surfaceStore.applyExternalTurn({
        userText: input.text,
        reply: args.reply,
        spec: args.spec,
        provenanceNotes: args.provenanceNotes,
        selectedIds: args.selectedIds,
        filters: args.filters,
        pursuits,
        saved,
        lastBulkJobId: args.bulkJob?.id ?? snap.lastBulkJobId,
        notice,
      })
    },
  })

  // ——— Sub-role profile (one developer · Broker / Customer slots) ———
  if (/how do i save|save (my )?profile|save (this )?sub[- ]?role|checkpoint (sub[- ]?role|profile)/i.test(lower)) {
    const role = audience === 'customer' ? 'Customer' : 'Broker'
    const wantCheckpoint = /save (my )?profile|save (this )?sub[- ]?role|checkpoint/i.test(lower)
    return finish({
      reply: wantCheckpoint
        ? `${role} sub-role checkpoint noted. Current, tray, conversation and desks stay under this role; switching Broker ↔ Customer restores the other role’s state. Use **Save ${role} profile** on the tray if you want a named desk snapshot too.`
        : `One developer login · two sub-roles. Your profile is the active **${role}** slot: Current, working tray, Ava thread and Saved desks auto-save continuously and when you toggle Broker ↔ Customer. Explicit save: tray **Save ${role} profile**, **Saved desks**, or ask Ava “save my profile”.`,
      provenanceNotes: ['verified · per-sub-role local profile'],
      spec: wrap({
        title: 'Sub-role profile',
        objects: [
          {
            instanceId: 'subrole-save',
            component: 'explanation',
            title: `${role} sub-role`,
            dataRef: 'workspace',
            payload: {
              text: 'Broker and Customer keep separate transactional state. Toggle switches; state restores automatically.',
            },
          },
        ],
      }),
    })
  }

  // ——— Ava Growth Radar (broker audience) ———
  if (/open growth radar|show growth radar|growth radar\b|open staff growth radar/i.test(lower)) {
    if (audience === 'customer') {
      return finish({
        reply: 'Growth Radar is a broker acquisition workspace. Switch to Broker view to open it.',
        provenanceNotes: ['verified · audience gate'],
        spec: wrap({
          title: 'Growth Radar',
          objects: [
            {
              instanceId: 'growth-deny',
              component: 'permission_denied',
              dataRef: 'audience',
              payload: { reason: 'Switch Broker / Customer toggle to Broker to use Growth Radar.' },
            },
          ],
        }),
      })
    }
    const staffPage = /staff growth radar page/.test(lower)
    return finish({
      reply: staffPage
        ? 'Staff Growth Radar is at /broker/growth-radar (metrics, inbound, approvals). Amazenga desk shows the live funnel below.'
        : 'Growth Radar — search and site funnel, inbound customers, and approval-gated recommendations. Campaigns never auto-launch.',
      provenanceNotes: ['estimate · sample Growth metrics', 'verified · inbound demo customers'],
      prefsPatch: { layout: 'executive' },
      spec: growthRadarDeskSpec(),
    })
  }

  if (/inbound growth|growth customers|growth enquir/i.test(lower)) {
    if (audience === 'customer') {
      return finish({
        reply: 'Inbound Growth customers are visible to brokers. Switch to Broker view.',
        provenanceNotes: ['verified · audience gate'],
        spec: wrap({
          objects: [
            {
              instanceId: 'growth-deny',
              component: 'permission_denied',
              dataRef: 'audience',
              payload: { reason: 'Broker view required.' },
            },
          ],
        }),
      })
    }
    return finish({
      reply: `${GROWTH_INBOUND_DEMO.length} inbound Growth enquiries are becoming customers in your book. Open Lead Hunter inbound or Customer Area to work them.`,
      provenanceNotes: ['verified · Growth inbound → Customer column'],
      spec: wrap({
        title: 'Inbound Growth → Customers',
        summary: 'Digital enquiries attributed to broker microsites, landings and tools',
        objects: [
          {
            instanceId: 'grid-growth-inbound',
            component: 'flexible_grid',
            dataRef: 'growth-inbound',
            provenance: 'verified',
            title: 'Customer',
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
                detail: `${r.page} · ${r.openPath}`,
              })),
            },
          },
        ],
        suggestedQuestions: ['Open Growth Radar', 'Show Growth recommendations', 'My Day'],
      }),
    })
  }

  if (/growth recommendation/i.test(lower)) {
    if (audience === 'customer') {
      return finish({
        reply: 'Growth recommendations are for brokers. Switch to Broker view.',
        provenanceNotes: ['verified · audience gate'],
        spec: wrap({ objects: [] }),
      })
    }
    return finish({
      reply: 'Three Growth recommendations need approval. Content can publish after Approve; paid campaigns stay held until Level-4 approval.',
      provenanceNotes: ['recommendation · never auto-publish'],
      spec: wrap({
        title: 'Growth recommendations',
        objects: [
          {
            instanceId: 'rec-buildings',
            component: 'recommendation',
            dataRef: 'rec-buildings',
            provenance: 'recommendation',
            title: 'Content gap',
            payload: { text: 'Publish a buildings insurance landing page — no duplicate location spam.' },
            actions: [
              {
                id: 'approve',
                label: 'Approve for publish',
                tool: 'local',
                args: { utter: 'Approve buildings Growth landing' },
                requiresApproval: true,
              },
            ],
          },
          {
            instanceId: 'rec-campaign',
            component: 'recommendation',
            dataRef: 'rec-campaign',
            provenance: 'recommendation',
            title: 'Campaign (held)',
            payload: { text: 'Proposed brand search campaign — will not launch without explicit Approve.' },
            actions: [
              {
                id: 'hold',
                label: 'Keep held',
                tool: 'local',
                args: { utter: 'Open Growth Radar' },
              },
            ],
          },
        ],
        suggestedQuestions: ['Open Growth Radar', 'Show inbound Growth customers'],
      }),
    })
  }

  if (/open public naledi|naledi microsite/i.test(lower)) {
    return finish({
      reply: 'Public broker microsite: /growth/b/naledi — searchable Growth page; enquiries attribute to Naledi and appear as customers in Lead Hunter inbound.',
      provenanceNotes: ['verified · public Growth URL'],
      spec: wrap({
        title: 'Naledi microsite',
        objects: [
          {
            instanceId: 'ms',
            component: 'explanation',
            dataRef: 'microsite',
            provenance: 'verified',
            payload: {
              text: 'Open /growth/b/naledi in a new tab. Submitted enquiries land in /broker/leads?view=inbound and Customer Area under the Customer column.',
            },
            actions: [{ id: 'inbound', label: 'Show inbound Growth customers', args: { utter: 'Show inbound Growth customers' } }],
          },
        ],
      }),
    })
  }

  if (/^(hi|hello|good morning|my day|home|start)$/i.test(lower.trim())) {
    const day = buildAudienceMyDay(audience, snap.role)
    return finish({
      reply:
        audience === 'customer'
          ? 'Here is your personal day.'
          : 'My Day with Growth Radar — inbound digital enquiries become customers in your book.',
      provenanceNotes: ['verified · audience My Day'],
      spec: day,
    })
  }

  if (/upload synthetic valuation/.test(lower)) {
    const ds = ingestSyntheticValuation(input.context.workspaceId)
    return finish({
      reply: `Loaded synthetic valuation CSV “${ds.name}” into the workspace tray (isolated — not written to PAS).`,
      provenanceNotes: ['verified · synthetic fixture'],
      trayAdds: [
        {
          objectKind: 'dataset',
          inclusion: 'analysis',
          label: ds.name,
          entityType: 'dataset',
          entityId: ds.id,
          payload: { datasetId: ds.id },
        },
      ],
      spec: wrap({
        title: 'Synthetic valuation uploaded',
        objects: [
          {
            instanceId: 'syn-up',
            component: 'explanation',
            dataRef: `ds:${ds.id}`,
            provenance: 'verified',
            payload: { text: `${ds.rowCount} rows ready to profile. Ask: Profile uploaded dataset.` },
          },
        ],
        suggestedQuestions: ['Profile uploaded dataset', 'Confirm link to insured items', 'Run discovery valuation poc'],
      }),
    })
  }

  if (/discover with ava|suggest broker queries|explore catalogue/.test(lower)) {
    const gate = capabilityGate('surface.discovery.catalogue', env)
    if (gate) {
      return finish({
        reply: gate,
        unavailable: gate,
        provenanceNotes: ['verified · capability gate'],
        spec: wrap({ objects: [{ instanceId: 'deny', component: 'permission_denied', dataRef: 'gate', payload: { reason: gate } }] }),
      })
    }
    const cat = catalogueForAudience(snap.role)
    return finish({
      reply: `Here are ${cat.length} connected book datasets and starter Smart Query ideas. Upload a CSV in the tray to profile it in isolation — maths stay deterministic.`,
      provenanceNotes: ['verified · catalogue', 'recommendation · query suggestions'],
      prefsPatch: { layout: 'executive' },
      spec: wrap({
        title: 'Discover',
        summary: 'Dataset catalogue + suggested queries',
        objects: [
          {
            instanceId: 'disc-kpi',
            component: 'kpi_strip',
            dataRef: 'discovery',
            provenance: 'verified',
            payload: {
              kpis: [
                { id: 'ds', label: 'Datasets', value: String(cat.length) },
                { id: 'up', label: 'Uploads', value: String(datasetStore.list(input.context.workspaceId).length) },
                { id: 'sq', label: 'Smart Queries', value: String(smartQueryStore.list().length) },
              ],
            },
          },
          {
            instanceId: 'disc-cat',
            component: 'flexible_grid',
            dataRef: 'catalogue',
            provenance: 'verified',
            title: 'Connected datasets',
            columns: ['name', 'entity', 'rows', 'joins'],
            rowKey: 'id',
            payload: {
              rows: cat.map((d) => ({
                id: d.id,
                name: d.name,
                entity: d.entity,
                rows: d.rowHint,
                joins: d.joinCandidates.map((j) => j.to).join(', '),
              })),
            },
          },
          {
            instanceId: 'disc-suggest',
            component: 'recommendation',
            dataRef: 'suggestions',
            provenance: 'recommendation',
            payload: {
              text: 'Suggested broker queries: upload synthetic valuation CSV and profile it; confirm link to insured items; run declared vs valuation variance; save as Smart Query.',
            },
          },
        ],
        suggestedQuestions: [
          'Upload synthetic valuation CSV',
          'Run discovery valuation poc',
          'Profile uploaded dataset',
        ],
      }),
    })
  }

  if (/profile uploaded dataset|profile dataset/.test(lower)) {
    const gate = capabilityGate('surface.analytics.descriptive', env)
    if (gate) {
      return finish({
        reply: gate,
        unavailable: gate,
        provenanceNotes: ['verified · capability gate'],
        spec: wrap({ objects: [{ instanceId: 'deny', component: 'permission_denied', dataRef: 'gate', payload: { reason: gate } }] }),
      })
    }
    const ds =
      datasetStore.list(input.context.workspaceId)[0] ??
      datasetStore.list()[0]
    if (!ds) {
      return finish({
        reply: 'No workspace dataset to profile — drop a CSV/Excel in the tray first.',
        provenanceNotes: ['verified'],
        spec: wrap({
          objects: [
            {
              instanceId: 'empty',
              component: 'empty_state',
              dataRef: 'datasets',
              payload: { message: 'Upload CSV/Excel to the working tray' },
            },
          ],
        }),
      })
    }
    const desc = runDescriptive(ds)
    return finish({
      reply: `Profiled “${ds.name}”: ${desc.rowCount} rows, quality ${desc.qualityScore}. Join candidates need your confirm before linking to insured items.`,
      provenanceNotes: ['calculated · deterministic descriptive skill'],
      trayAdds: [
        {
          objectKind: 'analysis',
          inclusion: 'analysis',
          label: `Profile · ${ds.name}`,
          entityType: 'dataset',
          entityId: ds.id,
          payload: { skill: 'descriptive', qualityScore: desc.qualityScore },
        },
      ],
      spec: wrap({
        title: `Dataset profile · ${ds.name}`,
        objects: [
          {
            instanceId: 'prof-kpi',
            component: 'kpi_strip',
            dataRef: `profile:${ds.id}`,
            provenance: 'calculated',
            payload: {
              kpis: [
                { id: 'rows', label: 'Rows', value: String(desc.rowCount) },
                { id: 'cols', label: 'Columns', value: String(desc.columnCount) },
                { id: 'q', label: 'Quality', value: String(desc.qualityScore) },
                { id: 'nulls', label: 'Null rate', value: `${Math.round(desc.nullRate * 100)}%` },
              ],
            },
          },
          {
            instanceId: 'prof-fields',
            component: 'flexible_grid',
            dataRef: `fields:${ds.id}`,
            provenance: 'calculated',
            title: 'Fields',
            columns: ['name', 'type', 'nulls', 'distinct'],
            rowKey: 'name',
            payload: {
              rows: ds.fields.map((f) => ({
                name: f.name,
                type: f.inferredType,
                nulls: f.nullCount,
                distinct: f.distinctCount,
              })),
            },
          },
          {
            instanceId: 'prof-joins',
            component: 'explanation',
            dataRef: `joins:${ds.id}`,
            provenance: 'recommendation',
            payload: {
              text: `Suggested joins (confirm required): ${ds.profile.joinHints.map((j) => `${j.field} → ${j.suggestedEntity} (${j.confidence})`).join('; ') || 'none'}`,
            },
          },
        ],
        suggestedQuestions: [
          'Confirm link to insured items',
          'Run discovery valuation poc',
          'Compare declared vs valuation',
        ],
      }),
    })
  }

  if (/confirm link to insured|link to insured/.test(lower)) {
    const ds = datasetStore.list(input.context.workspaceId)[0] ?? datasetStore.list()[0]
    if (!ds) {
      return finish({
        reply: 'No dataset to link.',
        provenanceNotes: ['verified'],
        spec: wrap({ objects: [{ instanceId: 'empty', component: 'empty_state', dataRef: 'x', payload: { message: 'Upload first' } }] }),
      })
    }
    datasetStore.confirmLink(ds.id, 'insured_items')
    return finish({
      reply: `Confirmed link of “${ds.name}” to insured items. Ready for variance compare.`,
      provenanceNotes: ['verified · user-confirmed join'],
      spec: wrap({
        title: 'Join confirmed',
        objects: [
          {
            instanceId: 'join-ok',
            component: 'progress_status',
            dataRef: `link:${ds.id}`,
            provenance: 'verified',
            payload: { status: 'ready', summary: `Linked to insured_items · ${ds.rowCount} rows` },
          },
        ],
        suggestedQuestions: ['Compare declared vs valuation', 'Run discovery valuation poc'],
      }),
    })
  }

  if (/run discovery valuation poc|discovery valuation|compare declared vs valuation/.test(lower)) {
    const gate = capabilityGate('surface.analytics.variance_compare', env)
    if (gate) {
      return finish({
        reply: gate,
        unavailable: gate,
        provenanceNotes: ['verified · capability gate'],
        spec: wrap({ objects: [{ instanceId: 'deny', component: 'permission_denied', dataRef: 'gate', payload: { reason: gate } }] }),
      })
    }
    const poc = runDiscoveryPoc(input.context.workspaceId)
    const zarFmt = (n: number) => zar(n)
    return finish({
      reply: `Valuation PoC complete: ${poc.variance.rows.length} compared rows, net delta ${zarFmt(poc.variance.totalDelta)}. Smart Query “${poc.query.title}” saved. Propose L4 revalue pursuit when ready.`,
      provenanceNotes: ['calculated · variance_compare skill', 'verified · join_validate'],
      openPursuitTitle: 'Revalue pursuit · jewellery & fleet',
      prefsPatch: { layout: 'executive' },
      trayAdds: [
        {
          objectKind: 'dataset',
          inclusion: 'analysis',
          label: poc.dataset.name,
          entityType: 'dataset',
          entityId: poc.dataset.id,
        },
        {
          objectKind: 'analysis',
          inclusion: 'analysis',
          label: 'Variance · declared vs valuation',
          payload: { skill: 'variance_compare', queryId: poc.query.id },
        },
      ],
      promoteRecords: [
        { entityType: 'person', id: 'c-priya', label: 'Priya Naidoo', dataRef: 'customer:c-priya' },
      ],
      spec: wrap({
        title: 'Valuation variance',
        objects: [
          {
            instanceId: 'var-kpi',
            component: 'kpi_strip',
            dataRef: 'variance',
            provenance: 'calculated',
            payload: {
              kpis: [
                { id: 'over', label: 'Higher valuation', value: String(poc.variance.overCount) },
                { id: 'under', label: 'Lower valuation', value: String(poc.variance.underCount) },
                { id: 'delta', label: 'Net delta', value: zarFmt(poc.variance.totalDelta) },
                { id: 'match', label: 'Join match %', value: String(poc.join.matchRate) },
              ],
            },
          },
          {
            instanceId: 'var-grid',
            component: 'flexible_grid',
            dataRef: 'variance-rows',
            provenance: 'calculated',
            title: 'Declared vs valuation',
            columns: ['label', 'declared', 'valuation', 'delta', 'pct'],
            rowKey: 'id',
            selectable: true,
            payload: {
              rows: poc.variance.rows.map((r) => ({
                id: r.id,
                label: r.label,
                declared: zarFmt(r.left),
                valuation: zarFmt(r.right),
                delta: zarFmt(r.delta),
                pct: `${r.pct}%`,
              })),
            },
          },
          {
            instanceId: 'var-chart',
            component: 'chart_bar',
            dataRef: 'variance-chart',
            provenance: 'calculated',
            payload: {
              title: 'Valuation delta',
              points: poc.variance.rows.map((r) => ({ id: r.id, label: r.label.slice(0, 18), value: Math.abs(r.delta) })),
            },
          },
          {
            instanceId: 'var-approve',
            component: 'approval_card',
            dataRef: 'revalue',
            provenance: 'recommendation',
            payload: {
              title: 'Propose L4 revalue pursuit',
              body: 'Consequential endorsements require Approve — no silent writes.',
              level: 4,
              status: 'awaiting_approval',
            },
            actions: [{ id: 'pursue', label: 'Open as pursuit', primary: true, requiresApproval: true, args: { utter: 'Open as a pursuit' } }],
          },
        ],
        suggestedQuestions: ['Open as a pursuit', 'Run smart query Declared vs valuation variance', 'Show my day'],
      }),
    })
  }

  if (/run smart query/.test(lower)) {
    const q = smartQueryStore.list()[0]
    if (!q) {
      return finish({
        reply: 'No Smart Queries saved yet.',
        provenanceNotes: ['verified'],
        spec: wrap({ objects: [{ instanceId: 'e', component: 'empty_state', dataRef: 'sq', payload: { message: 'Save a query from Discovery PoC' } }] }),
      })
    }
    const ds = datasetStore.get(q.datasetId)
    if (!ds) {
      return finish({
        reply: 'Smart Query dataset missing from workspace.',
        provenanceNotes: ['verified'],
        spec: wrap({ objects: [{ instanceId: 'e', component: 'error_state', dataRef: 'sq', payload: { message: 'Dataset not found' } }] }),
      })
    }
    const variance = runVarianceCompare(
      ds,
      q.params.leftColumn || 'declared_value',
      q.params.rightColumn || 'valuation_amount',
      q.params.labelColumn,
    )
    smartQueryStore.recordRun(q.id, variance)
    return finish({
      reply: `Re-ran “${q.title}”: net delta ${zar(variance.totalDelta)} (deterministic runner).`,
      provenanceNotes: ['calculated · smart query rerun'],
      spec: wrap({
        title: q.title,
        objects: [
          {
            instanceId: 'sq-grid',
            component: 'flexible_grid',
            dataRef: `sq:${q.id}`,
            provenance: 'calculated',
            columns: ['label', 'left', 'right', 'delta'],
            rowKey: 'id',
            payload: {
              rows: variance.rows.map((r) => ({
                id: r.id,
                label: r.label,
                left: zar(r.left),
                right: zar(r.right),
                delta: zar(r.delta),
              })),
            },
          },
        ],
      }),
    })
  }

  if (/synthetic mailbox|channel inbox|run channel/.test(lower)) {
    const gate = capabilityGate('surface.channels.inbox', env)
    if (gate) {
      return finish({
        reply: gate,
        unavailable: gate,
        provenanceNotes: ['verified · capability gate'],
        spec: wrap({ objects: [{ instanceId: 'deny', component: 'permission_denied', dataRef: 'gate', payload: { reason: gate } }] }),
      })
    }
    const ingested = channelStore.runSyntheticMailbox()
    return finish({
      reply: `Ingested ${ingested.length} synthetic mailbox messages into Channel Inbox. Sensitive amendments need verified identity + L4 Approve.`,
      provenanceNotes: ['verified · channel gateway'],
      spec: wrap({
        title: 'Channel Inbox',
        objects: [
          {
            instanceId: 'ch-list',
            component: 'flexible_grid',
            dataRef: 'channels',
            provenance: 'verified',
            columns: ['subject', 'intent', 'flow', 'status'],
            rowKey: 'id',
            payload: {
              rows: ingested.map((r) => ({
                id: r.id,
                subject: r.subject ?? '',
                intent: r.intent ?? '',
                flow: r.flow ?? '',
                status: r.status,
              })),
            },
          },
        ],
        suggestedQuestions: ['Open policy management', 'Run discovery valuation poc'],
      }),
    })
  }

  if (/layout and theme|appearance widget|workspace controls|show appearance/.test(lower)) {
    return finish({
      reply: 'Appearance widget on the work surface — layout, theme and density share the Design Studio prefs store.',
      provenanceNotes: ['verified · workspace_controls'],
      spec: wrap({
        title: 'Appearance',
        objects: [
          {
            instanceId: 'controls',
            component: 'workspace_controls',
            dataRef: 'chrome',
            provenance: 'verified',
            payload: {},
          },
        ],
      }),
    })
  }

  if (/more compact|power user|spacious|zen density|balanced density|make the workspace more compact/.test(lower)) {
    const density: SurfaceDensity = /power/.test(lower)
      ? 'power'
      : /spacious/.test(lower)
        ? 'spacious'
        : /zen/.test(lower)
          ? 'zen'
          : /balanced/.test(lower)
            ? 'balanced'
            : 'compact'
    const gate = capabilityGate('surface.workspace.appearance', env)
    if (gate) {
      return finish({
        reply: gate,
        unavailable: gate,
        provenanceNotes: [],
        spec: wrap({
          objects: [{ instanceId: 'err', component: 'error_state', dataRef: 'gate', payload: { message: gate } }],
        }),
      })
    }
    return finish({
      reply: `Density set to ${density}.`,
      provenanceNotes: ['verified · prefs only'],
      prefsPatch: { density },
      spec: wrap({
        title: 'Workspace density',
        objects: [
          {
            instanceId: 'controls',
            component: 'workspace_controls',
            dataRef: 'density',
            payload: { density },
          },
        ],
      }),
    })
  }

  if (/change (that )?chart to a donut|donut chart|show as (a )?donut/.test(lower)) {
    return finish({
      reply: 'Donut charts are registered for later renderer expansion. Showing the same dataset as a bar chart for now.',
      provenanceNotes: ['recommendation · renderer compatibility'],
      spec: wrap({
        title: 'Chart',
        objects: [
          {
            instanceId: 'chart',
            component: 'chart_bar',
            dataRef: 'premiums',
            provenance: 'calculated',
            payload: {
              title: 'Premiums (compatible view)',
              points: DEMO_CUSTOMERS.filter((c) => c.monthlyPremium > 0)
                .slice(0, 5)
                .map((c) => ({ id: c.id, label: c.name.split(' ')[0], value: c.monthlyPremium })),
            },
          },
        ],
      }),
    })
  }

  if (/save (this )?(as )?(my )?(preferred )?renewal desk|save this as .+ desk|create a desk/.test(lower)) {
    const titleMatch = input.text.match(/save (?:this )?as (.+)$/i)
    const title = titleMatch?.[1]?.replace(/\.$/, '') ?? 'Preferred renewal desk'
    return finish({
      reply: `Saved desk “${title}”. Client selection stays on the instance, not the reusable template.`,
      provenanceNotes: ['verified · desk instance'],
      saveWorkspaceTitle: title,
      spec: wrap({
        title: 'Desk saved',
        objects: [
          {
            instanceId: 'ok',
            component: 'explanation',
            dataRef: 'desk',
            provenance: 'verified',
            payload: { text: `Desk “${title}” captured with current layout and filters.` },
          },
        ],
      }),
    })
  }

  if (/show my quotes|list quotes|open quotes|quotes desk/.test(lower)) {
    const gate = capabilityGate('surface.quotes.list', env)
    if (gate) {
      return finish({
        reply: gate,
        unavailable: gate,
        provenanceNotes: [],
        spec: wrap({
          objects: [{ instanceId: 'err', component: 'error_state', dataRef: 'gate', payload: { message: gate } }],
        }),
      })
    }
    return finish({
      reply: `${DEMO_QUOTES.length} quotes in the demo book.`,
      provenanceNotes: ['verified · demo quotes', 'mcp_status: demo-only'],
      spec: wrap({
        title: 'Quotes',
        summary: 'Flagship quote board — demo book only.',
        objects: [
          {
            instanceId: 'quote-board',
            component: 'quote_board',
            dataRef: 'quotes',
            provenance: 'verified',
            selectable: true,
            expandable: true,
            columns: ['customerName', 'product', 'insurer', 'monthlyPremium', 'basicExcess', 'status'],
            payload: {
              rows: DEMO_QUOTES.map((q) => ({
                id: q.id,
                customerName: q.customerName,
                product: q.product,
                insurer: q.insurer,
                monthlyPremium: zar(q.monthlyPremium),
                basicExcess: zar(q.basicExcess),
                status: q.status,
                detail: `Expires in ${q.expiresInDays} day(s)`,
              })),
            },
            actions: [
              { id: 'compare', label: 'Compare quotes', primary: true, args: { utter: 'Compare these quotes' } },
              { id: 'alts', label: 'Alternatives', args: { utter: 'Get alternative quotes for this renewal' } },
            ],
          },
        ],
        suggestedQuestions: ['Compare these quotes', 'Get alternative quotes for this renewal', 'Open policy management'],
      }),
    })
  }

  if (/compare (these )?quotes|compare quote/.test(lower)) {
    const gate = capabilityGate('surface.quotes.compare', env)
    if (gate) {
      return finish({
        reply: gate,
        unavailable: gate,
        provenanceNotes: [],
        spec: wrap({
          objects: [{ instanceId: 'err', component: 'error_state', dataRef: 'gate', payload: { message: gate } }],
        }),
      })
    }
    const pair = DEMO_QUOTES.filter((q) => q.customerId === 'c-sipho')
    const cmpId = 'cmp-quotes-sipho'
    return finish({
      reply: 'Compared Sipho’s open motor quotes. Ask “Which is better?” — I will use this active comparison.',
      provenanceNotes: ['calculated · demo quote compare', 'qe.compare_quotes remains missing'],
      activeComparisonRef: cmpId,
      spec: wrap({
        title: 'Quote comparison',
        objects: [
          {
            instanceId: cmpId,
            component: 'comparison_table',
            dataRef: cmpId,
            provenance: 'calculated',
            payload: {
              columns: pair.map((q) => ({ id: q.id, label: q.insurer })),
              rows: [
                {
                  id: 'premium',
                  label: 'Monthly premium',
                  values: Object.fromEntries(pair.map((q) => [q.id, zar(q.monthlyPremium)])),
                  delta: zar(pair[1].monthlyPremium - pair[0].monthlyPremium),
                },
                {
                  id: 'excess',
                  label: 'Basic excess',
                  values: Object.fromEntries(pair.map((q) => [q.id, zar(q.basicExcess)])),
                  delta: zar(pair[1].basicExcess - pair[0].basicExcess),
                },
              ],
            },
          },
        ],
        suggestedQuestions: ['Which is better?', 'Add these quotes to the working tray'],
      }),
    })
  }

  if (/alternative quotes|alternatives for/.test(lower)) {
    const gate = capabilityGate('surface.quotes.alternatives', env)
    if (gate) {
      return finish({
        reply: gate,
        unavailable: gate,
        provenanceNotes: [],
        spec: wrap({
          objects: [{ instanceId: 'err', component: 'error_state', dataRef: 'gate', payload: { message: gate } }],
        }),
      })
    }
    return finish({
      reply: 'Alternative renewal quotes prepared (demo).',
      provenanceNotes: ['recommendation · mirrors ava.quotes.alternatives_for_renewal demo'],
      trayAdds: [
        {
          objectKind: 'quote',
          inclusion: 'analysis',
          label: 'Priya renewal · African Sunset',
          entityType: 'quote',
          entityId: 'q-priya-renewal',
        },
      ],
      spec: wrap({
        title: 'Alternative quotes',
        objects: [
          {
            instanceId: 'alts',
            component: 'quote_board',
            dataRef: 'alts',
            provenance: 'recommendation',
            payload: {
              rows: DEMO_QUOTES.filter((q) => q.customerId === 'c-priya' || q.customerId === 'c-mpho').map((q) => ({
                id: q.id,
                customerName: q.customerName,
                product: q.product,
                insurer: q.insurer,
                monthlyPremium: zar(q.monthlyPremium),
                basicExcess: zar(q.basicExcess),
                status: q.status,
              })),
            },
          },
        ],
      }),
    })
  }

  if (/open policy management|policy management|manage policies|show policies/.test(lower)) {
    const gate = capabilityGate('surface.policies.manage', env)
    if (gate) {
      return finish({
        reply: gate,
        unavailable: gate,
        provenanceNotes: [],
        spec: wrap({
          objects: [{ instanceId: 'err', component: 'error_state', dataRef: 'gate', payload: { message: gate } }],
        }),
      })
    }
    return finish({
      reply: 'Policy management hub — expand a policy for insured items.',
      provenanceNotes: ['verified · demo policies'],
      spec: wrap({
        title: 'Policy management',
        objects: [
          {
            instanceId: 'policy-hub',
            component: 'policy_hub',
            dataRef: 'policies',
            provenance: 'verified',
            selectable: true,
            expandable: true,
            columns: ['customerName', 'product', 'status', 'monthlyPremium', 'basicExcess'],
            payload: {
              rows: DEMO_POLICIES.map((p) => ({
                id: p.id,
                customerName: p.customerName,
                product: p.product,
                status: p.status,
                monthlyPremium: zar(p.monthlyPremium),
                basicExcess: zar(p.basicExcess),
                detail: DEMO_ITEMS.filter((i) => i.policyId === p.id)
                  .map((i) => `${i.label} · ${zar(i.insuredValue)}`)
                  .join(' · '),
              })),
            },
            actions: [
              { id: 'renewals', label: 'Upcoming renewals', args: { utter: 'Retrieve upcoming renewals' } },
              { id: 'quotes', label: 'Request quotes', args: { utter: 'Get alternative quotes for this renewal' } },
            ],
          },
        ],
      }),
    })
  }

  if (/compare (the )?(current )?policy with (the )?renewal|compare current.*renewal/.test(lower)) {
    const cmpId = 'cmp-priya-current-renewal'
    const policy = DEMO_POLICIES.find((p) => p.id === 'p-priya-motor')!
    const quote = DEMO_QUOTES.find((q) => q.id === 'q-priya-renewal')!
    return finish({
      reply: 'Current motor cover vs renewal offer for Priya Naidoo.',
      provenanceNotes: ['calculated · demo comparison'],
      activeComparisonRef: cmpId,
      promoteRecords: [
        { entityType: 'person', id: 'c-priya', label: 'Priya Naidoo', dataRef: 'customer:c-priya' },
        { entityType: 'policy', id: policy.id, label: policy.product, dataRef: `policy:${policy.id}` },
        { entityType: 'quote', id: quote.id, label: 'Renewal offer', dataRef: `quote:${quote.id}` },
      ],
      trayAdds: [
        {
          objectKind: 'record',
          inclusion: 'analysis',
          label: 'Current schedule · Priya motor',
          entityType: 'policy',
          entityId: policy.id,
        },
        {
          objectKind: 'quote',
          inclusion: 'analysis',
          label: 'Renewal offer · African Sunset',
          entityType: 'quote',
          entityId: quote.id,
        },
      ],
      spec: wrap({
        title: 'Current vs renewal',
        objects: [
          {
            instanceId: cmpId,
            component: 'comparison_table',
            dataRef: cmpId,
            provenance: 'calculated',
            payload: {
              columns: [
                { id: 'current', label: 'Current' },
                { id: 'renewal', label: 'Renewal' },
              ],
              rows: [
                {
                  id: 'premium',
                  label: 'Monthly premium',
                  values: { current: zar(policy.monthlyPremium), renewal: zar(quote.monthlyPremium) },
                  delta: zar(quote.monthlyPremium - policy.monthlyPremium),
                },
                {
                  id: 'excess',
                  label: 'Basic excess',
                  values: { current: zar(policy.basicExcess), renewal: zar(quote.basicExcess) },
                  delta: zar(quote.basicExcess - policy.basicExcess),
                },
                {
                  id: 'insurer',
                  label: 'Insurer',
                  values: { current: 'African Sunset', renewal: quote.insurer },
                  delta: 'Same',
                },
              ],
            },
          },
        ],
        suggestedQuestions: ['Which is better?', 'Add the current schedule and renewal offer to the working tray'],
      }),
    })
  }

  if (/which is better|better option|the second option/.test(lower)) {
    const ref = input.context.activeComparisonRef
    if (!ref && !input.deixis) {
      return finish({
        reply: 'I do not see an active comparison on the work surface. Open a quote or renewal comparison first.',
        provenanceNotes: ['verified · context'],
        spec: wrap({
          objects: [
            {
              instanceId: 'need-cmp',
              component: 'explanation',
              dataRef: 'ctx',
              payload: { text: 'No activeComparisonRef in workspace context.' },
            },
          ],
        }),
      })
    }
    const detail = input.deixis?.detail ?? `Using active comparison ${ref}`
    return finish({
      reply:
        ref === 'cmp-priya-current-renewal'
          ? `${detail}. The renewal costs more monthly with a higher excess — keep current terms unless insured-value correction is required.`
          : `${detail}. Prefer the lower premium with acceptable excess unless excess reduction is the priority.`,
      provenanceNotes: ['recommendation · grounded in active comparison', detail],
      activeComparisonRef: ref,
      spec: wrap({
        title: 'Recommendation',
        objects: [
          {
            instanceId: 'better',
            component: 'recommendation',
            dataRef: ref ?? 'cmp',
            provenance: 'recommendation',
            payload: {
              text:
                ref === 'cmp-priya-current-renewal'
                  ? 'Current cover is better on premium and excess unless insured-value correction is mandatory.'
                  : 'African Sunset is the better default unless the client prioritises a lower excess.',
            },
            actions: [
              { id: 'tray', label: 'Keep in tray', args: { utter: 'Add these quotes to the working tray' } },
              { id: 'pursuit', label: 'Open as pursuit', args: { utter: 'Open this as a pursuit' } },
            ],
          },
        ],
      }),
    })
  }

  if (/add .+ to (the )?working tray|add these quotes to the working tray|add the current schedule/.test(lower)) {
    const trayAdds: AmazengaTurnResult['trayAdds'] = input.context.currentRecords.slice(0, 4).map((r) => ({
      objectKind: (r.entityType === 'quote' ? 'quote' : 'record') as TrayItem['objectKind'],
      inclusion: 'analysis' as const,
      label: r.label,
      entityType: r.entityType,
      entityId: r.id,
    }))
    if (!trayAdds.length) {
      trayAdds.push(
        {
          objectKind: 'record',
          inclusion: 'analysis',
          label: 'Current schedule · Priya motor',
          entityType: 'policy',
          entityId: 'p-priya-motor',
        },
        {
          objectKind: 'quote',
          inclusion: 'analysis',
          label: 'Renewal offer · African Sunset',
          entityType: 'quote',
          entityId: 'q-priya-renewal',
        },
      )
    }
    return finish({
      reply: `Added ${trayAdds.length} object(s) to the working tray for analysis.`,
      provenanceNotes: ['verified · tray'],
      trayAdds,
      spec: wrap({
        objects: [
          {
            instanceId: 'tray-note',
            component: 'explanation',
            dataRef: 'tray',
            payload: { text: 'Tray objects are referenced for analysis — not yet authorised actions.' },
          },
        ],
      }),
    })
  }

  if (/open (this|the work) as a pursuit|open as a pursuit/.test(lower)) {
    return finish({
      reply: 'Opened an active pursuit with current filters and selection. Switch work freely — pursuit context is retained.',
      provenanceNotes: ['verified · pursuit context retained'],
      openPursuitTitle: 'Renewal revalue & quotes',
      spec: wrap({
        title: 'Pursuit',
        objects: [
          {
            instanceId: 'pursuit',
            component: 'progress_status',
            dataRef: 'pursuit',
            provenance: 'verified',
            payload: {
              status: 'active',
              summary: 'Pursuit created — no background execution claimed without job infrastructure.',
              records: (snap.selectedIds.length ? snap.selectedIds : ['c-priya', 'c-pieter']).map((id) => ({
                id,
                label: DEMO_CUSTOMERS.find((c) => c.id === id)?.name ?? id,
                status: 'pending',
              })),
            },
          },
        ],
      }),
    })
  }

  if (/open lead intelligence|lead intelligence|ava leads control|fleet hunter status/i.test(lower)) {
    if (audience === 'customer') {
      return finish({
        reply: 'Lead Intelligence is a broker workspace. Switch to Broker view.',
        provenanceNotes: ['verified · audience gate'],
        spec: wrap({
          title: 'Lead Intelligence',
          objects: [
            {
              instanceId: 'leads-deny',
              component: 'permission_denied',
              dataRef: 'audience',
              payload: { reason: 'Switch to Broker view to use Ava Lead Intelligence.' },
            },
          ],
        }),
      })
    }
    return finish({
      reply: 'Opening Ava Lead Intelligence Control Centre — configure, switch on, monitor and improve. Server-side jobs keep running when you close the browser. Go to /broker/lead-intelligence.',
      provenanceNotes: ['verified · /ava-leads'],
      spec: wrap({
        title: 'Ava Lead Intelligence',
        summary: '/ava-leads automation control',
        objects: [
          ...avaLeadsMyDayObjects(),
          {
            instanceId: 'ava-leads-nav',
            component: 'recommendation',
            dataRef: 'ava-leads-nav',
            provenance: 'verified',
            payload: {
              title: 'Where to work',
              body: 'Control Centre for ON/OFF and Run now. Routes for prospect intelligence journeys. Lead Hunter for the sales pipeline.',
              actions: [
                { label: 'Control Centre', path: '/broker/lead-intelligence' },
                { label: 'Prospect routes', path: '/broker/routes?group=leads' },
                { label: 'Lead Hunter', path: '/broker/leads' },
              ],
            },
          },
        ],
        suggestedQuestions: [
          'Morning briefing',
          'Run Fleet Hunter now',
          'Why logistics this week?',
          'Show research costs',
        ],
      }),
    })
  }

  if (/run fleet hunter|fleet hunter now|start fleet hunter/i.test(lower)) {
    if (audience === 'customer') {
      return finish({
        reply: 'Fleet Hunter is broker-only. Switch to Broker view.',
        provenanceNotes: ['verified · audience gate'],
        spec: wrap({
          title: 'Fleet Hunter',
          objects: [
            {
              instanceId: 'fleet-deny',
              component: 'permission_denied',
              dataRef: 'audience',
              payload: { reason: 'Broker view required for Fleet Hunter.' },
            },
          ],
        }),
      })
    }
    return finish({
      reply: 'Queue Fleet Hunter from the Control Centre with Run now — jobs execute server-side via /ava-leads workers (no browser tab required). Open /broker/lead-intelligence.',
      provenanceNotes: ['verified · ava.leads.run_now'],
      spec: wrap({
        title: 'Fleet Hunter',
        objects: avaLeadsMyDayObjects(),
        suggestedQuestions: ['Open Lead Intelligence', 'Morning briefing'],
      }),
    })
  }

  if (/why logistics|logistics this week|targeting logistics/i.test(lower)) {
    return finish({
      reply: 'Fleet Hunter prioritises logistics and last-mile delivery because expanding fleets create commercial motor, Cartrack and goods-in-transit opportunities. Open /broker/lead-intelligence to see the linked market signals.',
      provenanceNotes: ['recommendation · /ava-leads strategy'],
      spec: wrap({ title: 'Why logistics', objects: avaLeadsMyDayObjects() }),
    })
  }

  if (/research costs|lead intelligence costs|ava leads costs/i.test(lower)) {
    return finish({
      reply: 'Research costs and budgets are tracked on the Ava Leads engine (daily and monthly ceilings). Open /broker/lead-intelligence to review spend.',
      provenanceNotes: ['verified · ava.leads.get_costs'],
      spec: wrap({ title: 'Ava Leads costs', objects: avaLeadsMyDayObjects() }),
    })
  }

  if (/awakening|morning briefing|we think you should know|ava leads briefing/i.test(lower)) {
    const k = attentionKpis()
    const b = LEADS_BRIEFING_DEMO
    return finish({
      reply: `Good morning. Ava Leads briefing: ${b.new_signals} signals, ${b.new_prospects} new prospects, ${b.qualified} qualified. Focus on logistics fleet expansion first. Control Centre: /broker/lead-intelligence.`,
      provenanceNotes: ['recommendation · /ava-leads morning briefing'],
      prefsPatch: { layout: 'zen', density: 'zen', theme: 'amazenga_zen' },
      spec: wrap({
        title: 'Awakening · Ava Leads',
        objects: [
          ...avaLeadsMyDayObjects(b),
          {
            instanceId: 'brief',
            component: 'insight_briefing',
            dataRef: 'brief',
            provenance: 'recommendation',
            payload: {
              headline: 'We think you should know',
              urgent: 2,
              total: 8,
              items: [
                { id: '1', urgency: 'high', text: 'Sipho quote expires today', why: 'Expires in 0 days' },
                { id: '2', urgency: 'high', text: 'Priya insured value likely outdated', why: 'Renewal in 12 days' },
                { id: '3', urgency: 'medium', text: `${k.followUps} follow-ups in queue`, why: 'Role workload' },
              ],
            },
            actions: [
              { id: 'urgent', label: 'Start with urgent', primary: true, args: { utter: 'Retrieve upcoming renewals' } },
              { id: 'quotes', label: 'Open quotes', args: { utter: 'Show my quotes' } },
            ],
          },
          {
            instanceId: 'rhythm',
            component: 'rhythm_timeline',
            dataRef: 'rhythm',
            payload: {
              active: 'awakening',
              stages: ['awakening', 'preparation', 'performance', 'focus', 'reflection'],
            },
          },
        ],
      }),
    })
  }

  if (/expand priya|priya naidoo'?s policy|open priya/.test(lower)) {
    const who = DEMO_CUSTOMERS.find((c) => c.id === 'c-priya')!
    const policies = DEMO_POLICIES.filter((p) => p.customerId === who.id)
    return finish({
      reply: `Expanded ${who.name}. Current records updated with customer and policies.`,
      provenanceNotes: ['verified · demo'],
      selectedIds: [who.id],
      promoteRecords: [
        { entityType: 'person', id: who.id, label: who.name, dataRef: `customer:${who.id}` },
        ...policies.map((p) => ({
          entityType: 'policy',
          id: p.id,
          label: `${p.product} · ${who.name}`,
          dataRef: `policy:${p.id}`,
        })),
      ],
      spec: wrap({
        title: `${who.name} · policies`,
        objects: [
          {
            instanceId: 'priya-pol',
            component: 'policy_hub',
            dataRef: `policies:${who.id}`,
            provenance: 'verified',
            expandable: true,
            selectable: true,
            payload: {
              rows: policies.map((p) => ({
                id: p.id,
                customerName: who.name,
                product: p.product,
                status: p.status,
                monthlyPremium: zar(p.monthlyPremium),
                basicExcess: zar(p.basicExcess),
                detail: DEMO_ITEMS.filter((i) => i.policyId === p.id)
                  .map((i) => i.label)
                  .join(' · '),
              })),
            },
          },
        ],
        suggestedQuestions: [
          'Compare the current policy with the renewal',
          'Which is better?',
          'Get alternative quotes for this renewal',
        ],
      }),
    })
  }

  const result = runSurfaceTurn({
    text: input.text,
    role: snap.role,
    prefs: snap.prefs,
    selectedIds: snap.selectedIds,
    filters: snap.filters,
    environment: env,
    lastBulkJobId: snap.lastBulkJobId,
  })

  return finish({
    reply: result.reply,
    spec: result.spec,
    provenanceNotes: result.provenanceNotes,
    selectedIds: result.selectedIds,
    filters: result.filters,
    saveWorkspaceTitle: result.saveWorkspaceTitle,
    openPursuitTitle: result.openPursuitTitle,
    bulkJob: result.bulkJob,
    unavailable: result.unavailable,
  })
}
