/** Standard action framework — Item and Bulk columns from Universal Operations brief. */

export type ActionKey =
  | 'create'
  | 'edit'
  | 'delete_archive'
  | 'change_status'
  | 'assign'
  | 'share'
  | 'export'
  | 'add_notes'
  | 'add_related'
  | 'attach_documents'
  | 'schedule_followup'
  | 'run_process'
  | 'ask_ava'
  | 'view_history'

export type ActionDef = {
  key: ActionKey
  label: string
  item: boolean
  bulk: boolean
  /** Minimum approval level when mapped to an MCP write capability. */
  approvalHint?: 1 | 2 | 3 | 4 | 5
}

export const ACTION_MATRIX: ActionDef[] = [
  { key: 'create', label: 'Create', item: true, bulk: true },
  { key: 'edit', label: 'Edit', item: true, bulk: true },
  { key: 'delete_archive', label: 'Delete / archive', item: true, bulk: true, approvalHint: 3 },
  { key: 'change_status', label: 'Change status', item: true, bulk: true },
  { key: 'assign', label: 'Assign / reassign', item: true, bulk: true, approvalHint: 3 },
  { key: 'share', label: 'Share', item: true, bulk: true },
  { key: 'export', label: 'Export', item: true, bulk: true },
  { key: 'add_notes', label: 'Add notes', item: true, bulk: true },
  { key: 'add_related', label: 'Add related records', item: true, bulk: true },
  { key: 'attach_documents', label: 'Attach documents', item: true, bulk: true },
  { key: 'schedule_followup', label: 'Schedule follow-up', item: true, bulk: true },
  { key: 'run_process', label: 'Run process', item: true, bulk: true, approvalHint: 2 },
  { key: 'ask_ava', label: 'Ask Ava', item: true, bulk: true },
  { key: 'view_history', label: 'View history', item: true, bulk: true },
]

export function actionsForScope(scope: 'item' | 'bulk'): ActionDef[] {
  return ACTION_MATRIX.filter((a) => (scope === 'item' ? a.item : a.bulk))
}
