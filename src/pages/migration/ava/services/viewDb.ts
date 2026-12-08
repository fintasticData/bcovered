/**
 * Persist Ava views / pins / desk sessions to Supabase.
 * Always keeps a local mirror; DB writes are best-effort so Demo still works offline.
 */
import { supabase } from '@/lib/supabase/client'
import type { DataCategory } from '@/lib/supabase/category'
import type { DeskTab, PinnedCase, WorkspaceDefault, WorkspaceTemplate } from '../types'
import { isUuid } from './demoIds'

export type PersistResult = { ok: true; path: 'supabase' | 'local_only' } | { ok: false; error: string; path: 'local_only' }

function client() {
  return supabase
}

export async function persistWorkspaceTemplate(
  template: WorkspaceTemplate,
  category: DataCategory = 'sample',
): Promise<PersistResult> {
  const db = client()
  if (!db || !isUuid(template.tenantId)) return { ok: true, path: 'local_only' }
  const owner = template.ownerUserId && isUuid(template.ownerUserId) ? template.ownerUserId : null
  const { error } = await db.from('ava_workspace_templates').upsert(
    {
      id: template.id,
      tenant_id: template.tenantId,
      name: template.name,
      purpose: template.purpose,
      role_key: template.roleKey,
      task_key: template.taskKey,
      owner_scope: template.ownerScope,
      owner_user_id: owner,
      version: template.version,
      published_at: template.publishedAt,
      definition: template.definition,
      data_category: category,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  )
  if (error) return { ok: false, error: error.message, path: 'local_only' }
  // Legacy thin preset (layout only) for appearance.save_view parity
  if (owner) {
    await db.from('renewal_view_presets').upsert(
      {
        id: template.id,
        tenant_id: template.tenantId,
        owner_user_id: owner,
        name: template.name,
        theme_id: null,
        layout: template.definition.layout,
      },
      { onConflict: 'id' },
    )
  }
  return { ok: true, path: 'supabase' }
}

export async function persistWorkspaceDefault(row: WorkspaceDefault): Promise<PersistResult> {
  const db = client()
  if (!db || !isUuid(row.tenantId) || !isUuid(row.templateId)) return { ok: true, path: 'local_only' }
  const owner = row.ownerUserId && isUuid(row.ownerUserId) ? row.ownerUserId : null
  // Replace prior default for same scope key
  let q = db
    .from('ava_workspace_defaults')
    .delete()
    .eq('tenant_id', row.tenantId)
    .eq('role_key', row.roleKey)
    .eq('task_key', row.taskKey)
    .eq('owner_scope', row.ownerScope)
  q = owner ? q.eq('owner_user_id', owner) : q.is('owner_user_id', null)
  await q
  const { error } = await db.from('ava_workspace_defaults').insert({
    id: row.id,
    tenant_id: row.tenantId,
    role_key: row.roleKey,
    task_key: row.taskKey,
    owner_scope: row.ownerScope,
    owner_user_id: owner,
    template_id: row.templateId,
    template_version: row.templateVersion,
  })
  if (error) return { ok: false, error: error.message, path: 'local_only' }
  return { ok: true, path: 'supabase' }
}

export async function persistPinnedCase(pin: PinnedCase, category: DataCategory = 'sample'): Promise<PersistResult> {
  const db = client()
  if (!db || !isUuid(pin.tenantId) || !isUuid(pin.userId)) return { ok: true, path: 'local_only' }
  await db.from('ava_workspace_pins').delete().eq('user_id', pin.userId).filter('case_ref->>id', 'eq', pin.caseRef.id)
  const { error } = await db.from('ava_workspace_pins').insert({
    id: pin.id,
    tenant_id: pin.tenantId,
    user_id: pin.userId,
    environment: pin.environment,
    case_ref: pin.caseRef,
    queue_ref: pin.queueRef,
    ui_state: pin.uiState,
  })
  void category
  if (error) return { ok: false, error: error.message, path: 'local_only' }
  return { ok: true, path: 'supabase' }
}

export async function persistDeskSession(args: {
  tenantId: string
  userId: string
  environment: string
  threadId: string
  activeTabId: string | null
  tabs: DeskTab[]
  selected: unknown
  sessionTemplateId: string | null
  category?: DataCategory
}): Promise<PersistResult> {
  const db = client()
  if (!db || !isUuid(args.tenantId) || !isUuid(args.userId)) return { ok: true, path: 'local_only' }
  const category = args.category ?? 'sample'
  const { error } = await db.from('ava_desk_sessions').upsert(
    {
      tenant_id: args.tenantId,
      user_id: args.userId,
      environment: args.environment,
      thread_id: args.threadId,
      active_tab_id: args.activeTabId,
      tabs: args.tabs,
      selected: args.selected,
      session_template_id: args.sessionTemplateId,
      data_category: category,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'tenant_id,user_id,data_category' },
  )
  if (error) return { ok: false, error: error.message, path: 'local_only' }
  return { ok: true, path: 'supabase' }
}

export async function loadDeskSession(args: {
  tenantId: string
  userId: string
  category?: DataCategory
}): Promise<{
  tabs: DeskTab[]
  activeTabId: string | null
  selected: unknown
  environment: string
  threadId: string | null
  sessionTemplateId: string | null
} | null> {
  const db = client()
  if (!db || !isUuid(args.tenantId) || !isUuid(args.userId)) return null
  const { data, error } = await db
    .from('ava_desk_sessions')
    .select('tabs, active_tab_id, selected, environment, thread_id, session_template_id')
    .eq('tenant_id', args.tenantId)
    .eq('user_id', args.userId)
    .eq('data_category', args.category ?? 'sample')
    .maybeSingle()
  if (error || !data) return null
  return {
    tabs: (data.tabs as DeskTab[]) ?? [],
    activeTabId: data.active_tab_id,
    selected: data.selected,
    environment: data.environment ?? 'Browser · Demo',
    threadId: data.thread_id,
    sessionTemplateId: data.session_template_id,
  }
}

export async function loadTemplatesFromDb(tenantId: string, category: DataCategory = 'sample'): Promise<WorkspaceTemplate[]> {
  const db = client()
  if (!db || !isUuid(tenantId)) return []
  const { data, error } = await db
    .from('ava_workspace_templates')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('data_category', category)
    .order('updated_at', { ascending: false })
  if (error || !data) return []
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    purpose: row.purpose,
    roleKey: row.role_key,
    taskKey: row.task_key,
    ownerScope: row.owner_scope,
    ownerUserId: row.owner_user_id,
    tenantId: row.tenant_id,
    version: row.version,
    publishedAt: row.published_at,
    definition: row.definition,
    dataCategory: row.data_category,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }))
}

export async function loadPinsFromDb(userId: string): Promise<PinnedCase[]> {
  const db = client()
  if (!db || !isUuid(userId)) return []
  const { data, error } = await db.from('ava_workspace_pins').select('*').eq('user_id', userId).order('created_at', { ascending: false })
  if (error || !data) return []
  return data.map((row) => ({
    id: row.id,
    userId: row.user_id,
    tenantId: row.tenant_id,
    environment: row.environment,
    caseRef: row.case_ref,
    queueRef: row.queue_ref,
    uiState: row.ui_state ?? {},
    createdAt: row.created_at,
  }))
}

export type MyDayWidgetRow = {
  id: string
  tenant_id: string
  user_id: string
  role_key: string
  layout_version: number
  widget_type: string
  position: { row: number; col: number }
  size: { w: number; h: number }
  bindings: Record<string, unknown>
  data_category: DataCategory
}

export async function persistMyDayWidgets(args: {
  tenantId: string
  userId: string
  roleKey: string
  layoutVersion: number
  widgets: Array<{
    id: string
    widget_type: string
    position: { row: number; col: number }
    size: { w: number; h: number }
    bindings: Record<string, unknown>
  }>
  category?: DataCategory
}): Promise<PersistResult> {
  const db = client()
  if (!db || !isUuid(args.tenantId) || !isUuid(args.userId)) return { ok: true, path: 'local_only' }
  const category = args.category ?? 'sample'
  await db
    .from('ava_my_day_widget_instances')
    .delete()
    .eq('tenant_id', args.tenantId)
    .eq('user_id', args.userId)
    .eq('role_key', args.roleKey)
    .eq('data_category', category)
  if (!args.widgets.length) return { ok: true, path: 'supabase' }
  const { error } = await db.from('ava_my_day_widget_instances').insert(
    args.widgets.map((w) => ({
      id: w.id,
      tenant_id: args.tenantId,
      user_id: args.userId,
      role_key: args.roleKey,
      layout_version: args.layoutVersion,
      widget_type: w.widget_type,
      position: w.position,
      size: w.size,
      bindings: w.bindings,
      data_category: category,
      updated_at: new Date().toISOString(),
    })),
  )
  if (error) return { ok: false, error: error.message, path: 'local_only' }
  return { ok: true, path: 'supabase' }
}

export async function loadMyDayWidgets(args: {
  tenantId: string
  userId: string
  roleKey: string
  category?: DataCategory
}): Promise<MyDayWidgetRow[]> {
  const db = client()
  if (!db || !isUuid(args.tenantId) || !isUuid(args.userId)) return []
  const { data, error } = await db
    .from('ava_my_day_widget_instances')
    .select('*')
    .eq('tenant_id', args.tenantId)
    .eq('user_id', args.userId)
    .eq('role_key', args.roleKey)
    .eq('data_category', args.category ?? 'sample')
  if (error || !data) return []
  return data as MyDayWidgetRow[]
}
