import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/broker/PageHeader'
import { Page } from '@/broker/shared/ui'
import { RightSlideout } from '@/broker/shared/RightSlideout'
import { Button } from '@/components/ui/button'
import { useDataCategory } from '@/lib/supabase/category'
import type { AdminDirectoryRecord } from './adminWorkTypes'
import { useAdminDirectory, useAdminMutation, useAdminOrgNodes } from './adminApi'
import { useAdminScope } from './useAdminScope'
import { AdminGate } from './AdminGate'

type Panel =
  | null
  | { mode: 'create-node' }
  | { mode: 'edit-node'; row: AdminDirectoryRecord }
  | { mode: 'create-user' }
  | { mode: 'assign-user' }
  | { mode: 'assign-existing'; row: AdminDirectoryRecord }

export default function AdminRecordsPage() {
  const { scopeRoot, canAccess, isPlatform, isLoading } = useAdminScope()
  const category = useDataCategory()
  const [params] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [panel, setPanel] = useState<Panel>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const directory = useAdminDirectory(true, canAccess && scopeRoot !== 'none', scopeRoot)
  const orgNodes = useAdminOrgNodes(canAccess)
  const mutations = useAdminMutation()

  const rows = useMemo(() => {
    const all = directory.data?.rows ?? []
    const needle = q.trim().toLowerCase()
    if (!needle) return all
    return all.filter(
      (r) =>
        r.label.toLowerCase().includes(needle) ||
        r.kind.includes(needle) ||
        (r.branch ?? '').toLowerCase().includes(needle) ||
        (r.email ?? '').toLowerCase().includes(needle),
    )
  }, [directory.data?.rows, q])

  const nodeOptions = orgNodes.data ?? []

  if (isLoading || directory.isLoading) {
    return (
      <Page>
        <PageHeader title="Records" description="Loading…" line={null} />
      </Page>
    )
  }
  if (!canAccess) {
    return (
      <Page>
        <AdminGate />
      </Page>
    )
  }

  const selected = rows.filter((r) => checked.has(r.id))
  const selectedAssignments = selected.filter((r) => r.kind === 'assignment')

  const flash = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 5000)
  }

  const runBulkStatus = async (status: 'suspended' | 'archived' | 'active') => {
    if (selectedAssignments.length === 0) {
      flash('Select one or more assignment rows first.')
      return
    }
    setBusy(true)
    let ok = 0
    for (const row of selectedAssignments) {
      try {
        await mutations.setAssignmentStatus.mutateAsync({
          assignmentId: row.id,
          status,
          reason: `Bulk ${status} from Records`,
        })
        ok += 1
      } catch {
        /* continue */
      }
    }
    setBusy(false)
    setChecked(new Set())
    flash(`Updated ${ok} of ${selectedAssignments.length} assignments → ${status}`)
  }

  return (
    <Page>
      <PageHeader
        title="Records"
        line={null}
        description={
          <>
            Scoped directory — create org nodes, Auth users, and assignments.{' '}
            <Link className="font-semibold text-brand-700 underline" to="/broker/admin">
              Workboard
            </Link>
            {' · '}
            <Link className="font-semibold text-brand-700 underline" to="/broker/admin/activity">
              Activity
            </Link>
            . Scope: <strong>{isPlatform ? 'Platform' : 'Benoni'}</strong>
            {' · '}
            data <strong>{directory.data?.source ?? 'demo'}</strong>
            {' · '}
            category <strong>{category}</strong>.
          </>
        }
        actions={
          <>
            {isPlatform ? (
              <Button type="button" size="sm" onClick={() => setPanel({ mode: 'create-user' })}>
                Add Auth user
              </Button>
            ) : null}
            <Button type="button" size="sm" variant="outline" onClick={() => setPanel({ mode: 'create-node' })}>
              Create org node
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setPanel({ mode: 'assign-user' })}>
              Assign user
            </Button>
          </>
        }
      />

      {toast ? (
        <div className="mb-3 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-navy-800" role="status">
          {toast}
        </div>
      ) : null}

      <label className="mb-3 block max-w-md">
        <span className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Search</span>
        <input
          className="field mt-0.5 w-full"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Brokerage, branch, user, assignment…"
        />
      </label>

      {checked.size > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-navy-800/10 bg-white px-3 py-2 text-sm">
          <span className="font-semibold text-navy-900">
            {checked.size} selected
            {selectedAssignments.length ? ` · ${selectedAssignments.length} assignments` : ''}
          </span>
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => runBulkStatus('suspended')}>
            Suspend
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => runBulkStatus('active')}>
            Reactivate
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => runBulkStatus('archived')}>
            Archive
          </Button>
          <button
            type="button"
            className="cursor-pointer text-xs font-semibold text-navy-600 underline"
            onClick={() => setChecked(new Set())}
          >
            Clear
          </button>
        </div>
      ) : null}

      <div className="overflow-auto rounded-2xl border border-navy-800/10 bg-white shadow-sm">
        <table className="w-full min-w-[840px] text-left text-sm">
          <thead className="bg-mist text-[10px] font-bold tracking-wide text-navy-500 uppercase">
            <tr>
              <th className="px-3 py-2 w-10">
                <input
                  type="checkbox"
                  aria-label="Select all"
                  checked={rows.length > 0 && rows.every((r) => checked.has(r.id))}
                  onChange={(e) => {
                    if (e.target.checked) setChecked(new Set(rows.map((r) => r.id)))
                    else setChecked(new Set())
                  }}
                />
              </th>
              <th className="px-3 py-2">Record</th>
              <th className="px-3 py-2">Kind</th>
              <th className="px-3 py-2">Branch</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-navy-600">
                  No records in this scope.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="border-t border-navy-800/5 hover:bg-mist/60">
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      checked={checked.has(r.id)}
                      onChange={() =>
                        setChecked((prev) => {
                          const next = new Set(prev)
                          if (next.has(r.id)) next.delete(r.id)
                          else next.add(r.id)
                          return next
                        })
                      }
                      aria-label={`Select ${r.label}`}
                    />
                  </td>
                  <td className="px-3 py-2 font-semibold text-navy-900">
                    {r.label}
                    {r.sample ? (
                      <span className="ml-2 text-[10px] font-bold text-amber-800 uppercase">SAMPLE</span>
                    ) : null}
                    {r.roleLabel ? (
                      <span className="mt-0.5 block text-xs font-normal text-navy-500">{r.roleLabel}</span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2 capitalize text-navy-700">
                    {r.kind.replace(/_/g, ' ')}
                    {r.assignmentKind ? ` · ${r.assignmentKind}` : ''}
                  </td>
                  <td className="px-3 py-2 text-navy-700">{r.branch ?? '—'}</td>
                  <td className="px-3 py-2 text-navy-700">{r.status}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-2">
                      {r.kind !== 'assignment' ? (
                        <>
                          <button
                            type="button"
                            className="text-xs font-semibold text-brand-700 underline"
                            onClick={() => setPanel({ mode: 'edit-node', row: r })}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="text-xs font-semibold text-brand-700 underline"
                            onClick={() => setPanel({ mode: 'assign-existing', row: r })}
                          >
                            Assign user here
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="text-xs font-semibold text-brand-700 underline"
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true)
                              try {
                                await mutations.setAssignmentStatus.mutateAsync({
                                  assignmentId: r.id,
                                  status: r.status === 'suspended' ? 'active' : 'suspended',
                                })
                                flash(r.status === 'suspended' ? 'Reactivated' : 'Suspended')
                              } catch (e) {
                                flash(e instanceof Error ? e.message : 'Update failed')
                              } finally {
                                setBusy(false)
                              }
                            }}
                          >
                            {r.status === 'suspended' ? 'Reactivate' : 'Suspend'}
                          </button>
                          <button
                            type="button"
                            className="text-xs font-semibold text-navy-600 underline"
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true)
                              try {
                                await mutations.setAssignmentStatus.mutateAsync({
                                  assignmentId: r.id,
                                  status: 'archived',
                                  reason: 'Archived from Records',
                                })
                                flash('Archived')
                              } catch (e) {
                                flash(e instanceof Error ? e.message : 'Archive failed')
                              } finally {
                                setBusy(false)
                              }
                            }}
                          >
                            Archive
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <RightSlideout
        open={Boolean(panel)}
        onClose={() => setPanel(null)}
        size="wide"
        title={
          panel?.mode === 'create-user'
            ? 'Add Auth user'
            : panel?.mode === 'create-node'
              ? 'Create org node'
              : panel?.mode === 'edit-node'
                ? 'Edit org node'
                : panel?.mode === 'assign-existing'
                  ? `Assign user → ${panel.row.label}`
                  : 'Assign existing user'
        }
      >
        {panel?.mode === 'create-user' ? (
          <CreateUserForm
            nodeOptions={nodeOptions}
            busy={busy}
            onCancel={() => setPanel(null)}
            onSubmit={async (values) => {
              setBusy(true)
              try {
                const res = await mutations.createAuthUser.mutateAsync(values)
                flash(
                  res.created
                    ? `Created ${res.email}${res.temporary_password ? ` · temp password: ${res.temporary_password}` : ''}`
                    : `User exists — assignment applied for ${res.email}`,
                )
                setPanel(null)
              } catch (e) {
                flash(e instanceof Error ? e.message : 'Create user failed')
              } finally {
                setBusy(false)
              }
            }}
          />
        ) : null}

        {panel?.mode === 'create-node' || panel?.mode === 'edit-node' ? (
          <OrgNodeForm
            mode={panel.mode === 'edit-node' ? 'edit' : 'create'}
            initial={panel.mode === 'edit-node' ? panel.row : null}
            nodeOptions={nodeOptions}
            dataCategory={category}
            busy={busy}
            onCancel={() => setPanel(null)}
            onSubmit={async (values) => {
              setBusy(true)
              try {
                await mutations.upsertOrgNode.mutateAsync(values)
                flash(panel.mode === 'edit-node' ? 'Org node updated' : 'Org node created')
                setPanel(null)
              } catch (e) {
                flash(e instanceof Error ? e.message : 'Save failed')
              } finally {
                setBusy(false)
              }
            }}
          />
        ) : null}

        {panel?.mode === 'assign-user' || panel?.mode === 'assign-existing' ? (
          <AssignUserForm
            nodeOptions={nodeOptions}
            presetOrgNodeId={panel.mode === 'assign-existing' ? panel.row.id : undefined}
            busy={busy}
            onCancel={() => setPanel(null)}
            onSubmit={async (values) => {
              setBusy(true)
              try {
                await mutations.assignUser.mutateAsync(values)
                flash('User assigned')
                setPanel(null)
              } catch (e) {
                flash(e instanceof Error ? e.message : 'Assign failed')
              } finally {
                setBusy(false)
              }
            }}
          />
        ) : null}
      </RightSlideout>
    </Page>
  )
}

function CreateUserForm({
  nodeOptions,
  busy,
  onCancel,
  onSubmit,
}: {
  nodeOptions: Array<{ id: string; name: string; kind: string }>
  busy: boolean
  onCancel: () => void
  onSubmit: (v: {
    email: string
    fullName?: string
    password?: string
    orgNodeId?: string
    assignmentKind?: string
    roleLabel?: string
    grantAuthority?: boolean
  }) => Promise<void>
}) {
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [orgNodeId, setOrgNodeId] = useState(nodeOptions[0]?.id ?? '')
  const [assignmentKind, setAssignmentKind] = useState('membership')
  const [roleLabel, setRoleLabel] = useState('representative')
  const [grantAuthority, setGrantAuthority] = useState(false)

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        void onSubmit({
          email,
          fullName: fullName || undefined,
          password: password || undefined,
          orgNodeId: orgNodeId || undefined,
          assignmentKind,
          roleLabel,
          grantAuthority,
        })
      }}
    >
      <p className="text-sm text-navy-600">
        Creates the person in Supabase Auth, ensures <code>app_users</code>, then assigns them to the selected org node.
        Platform administrators only.
      </p>
      <label className="block">
        <span className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Email</span>
        <input className="field mt-0.5 w-full" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="block">
        <span className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Full name</span>
        <input className="field mt-0.5 w-full" value={fullName} onChange={(e) => setFullName(e.target.value)} />
      </label>
      <label className="block">
        <span className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Password (optional)</span>
        <input
          className="field mt-0.5 w-full"
          type="text"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Leave blank for a temporary password"
        />
      </label>
      <label className="block">
        <span className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Assign to org node</span>
        <select className="field mt-0.5 w-full" value={orgNodeId} onChange={(e) => setOrgNodeId(e.target.value)}>
          <option value="">— No assignment yet —</option>
          {nodeOptions.map((n) => (
            <option key={n.id} value={n.id}>
              {n.kind}: {n.name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Assignment kind</span>
          <select className="field mt-0.5 w-full" value={assignmentKind} onChange={(e) => setAssignmentKind(e.target.value)}>
            {['membership', 'team', 'authority', 'servicing', 'login'].map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Role</span>
          <select className="field mt-0.5 w-full" value={roleLabel} onChange={(e) => setRoleLabel(e.target.value)}>
            {['representative', 'brokerage_admin', 'brokerage_owner', 'operations_admin', 'agent', 'sub_broker'].map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm text-navy-700">
        <input type="checkbox" checked={grantAuthority} onChange={(e) => setGrantAuthority(e.target.checked)} />
        Also grant admin authority on this node
      </label>
      <div className="flex gap-2 pt-2">
        <Button type="submit" size="sm" disabled={busy || !email}>
          Create in Auth
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

function OrgNodeForm({
  mode,
  initial,
  nodeOptions,
  dataCategory,
  busy,
  onCancel,
  onSubmit,
}: {
  mode: 'create' | 'edit'
  initial: AdminDirectoryRecord | null
  nodeOptions: Array<{ id: string; name: string; kind: string }>
  dataCategory: string
  busy: boolean
  onCancel: () => void
  onSubmit: (v: {
    id?: string | null
    parentId?: string | null
    kind: string
    name: string
    status?: string
    dataCategory?: string
  }) => Promise<void>
}) {
  const [name, setName] = useState(initial?.label ?? '')
  const [kind, setKind] = useState(
    initial?.kind && initial.kind !== 'assignment' ? String(initial.kind) : 'branch',
  )
  const [parentId, setParentId] = useState('')
  const [status, setStatus] = useState(String(initial?.status ?? 'active'))

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        void onSubmit({
          id: mode === 'edit' ? initial?.id : null,
          parentId: parentId || null,
          kind,
          name,
          status,
          dataCategory: dataCategory === 'live' ? 'live' : 'sample',
        })
      }}
    >
      <label className="block">
        <span className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Name</span>
        <input className="field mt-0.5 w-full" required value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="block">
        <span className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Kind</span>
        <select className="field mt-0.5 w-full" value={kind} onChange={(e) => setKind(e.target.value)} disabled={mode === 'edit'}>
          {['brokerage', 'branch', 'broker', 'team'].map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Parent</span>
        <select className="field mt-0.5 w-full" value={parentId} onChange={(e) => setParentId(e.target.value)}>
          <option value="">— None —</option>
          {nodeOptions
            .filter((n) => n.id !== initial?.id)
            .map((n) => (
              <option key={n.id} value={n.id}>
                {n.kind}: {n.name}
              </option>
            ))}
        </select>
      </label>
      <label className="block">
        <span className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Status</span>
        <select className="field mt-0.5 w-full" value={status} onChange={(e) => setStatus(e.target.value)}>
          {['active', 'suspended', 'archived'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <div className="flex gap-2 pt-2">
        <Button type="submit" size="sm" disabled={busy || !name.trim()}>
          {mode === 'edit' ? 'Save' : 'Create'}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

function AssignUserForm({
  nodeOptions,
  presetOrgNodeId,
  busy,
  onCancel,
  onSubmit,
}: {
  nodeOptions: Array<{ id: string; name: string; kind: string }>
  presetOrgNodeId?: string
  busy: boolean
  onCancel: () => void
  onSubmit: (v: {
    userId: string
    orgNodeId: string
    assignmentKind?: string
    roleLabel?: string
    grantAuthority?: boolean
    notes?: string
  }) => Promise<void>
}) {
  const [userId, setUserId] = useState('')
  const [orgNodeId, setOrgNodeId] = useState(presetOrgNodeId ?? nodeOptions[0]?.id ?? '')
  const [assignmentKind, setAssignmentKind] = useState('membership')
  const [roleLabel, setRoleLabel] = useState('representative')
  const [grantAuthority, setGrantAuthority] = useState(false)
  const [notes, setNotes] = useState('')

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        void onSubmit({ userId, orgNodeId, assignmentKind, roleLabel, grantAuthority, notes: notes || undefined })
      }}
    >
      <p className="text-sm text-navy-600">
        Assign an existing Supabase Auth user (UUID) to any org node in your scope — brokerage, branch, team, or broker.
      </p>
      <label className="block">
        <span className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Auth user id (UUID)</span>
        <input
          className="field mt-0.5 w-full font-mono text-xs"
          required
          value={userId}
          onChange={(e) => setUserId(e.target.value.trim())}
          placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
        />
      </label>
      <label className="block">
        <span className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Org node</span>
        <select
          className="field mt-0.5 w-full"
          required
          value={orgNodeId}
          onChange={(e) => setOrgNodeId(e.target.value)}
          disabled={Boolean(presetOrgNodeId)}
        >
          {nodeOptions.map((n) => (
            <option key={n.id} value={n.id}>
              {n.kind}: {n.name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Kind</span>
          <select className="field mt-0.5 w-full" value={assignmentKind} onChange={(e) => setAssignmentKind(e.target.value)}>
            {['membership', 'team', 'authority', 'servicing', 'login'].map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Role</span>
          <select className="field mt-0.5 w-full" value={roleLabel} onChange={(e) => setRoleLabel(e.target.value)}>
            {['representative', 'brokerage_admin', 'brokerage_owner', 'operations_admin', 'agent'].map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm text-navy-700">
        <input type="checkbox" checked={grantAuthority} onChange={(e) => setGrantAuthority(e.target.checked)} />
        Grant admin authority
      </label>
      <label className="block">
        <span className="text-[10px] font-semibold tracking-wide text-navy-500 uppercase">Notes</span>
        <input className="field mt-0.5 w-full" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
      <div className="flex gap-2 pt-2">
        <Button type="submit" size="sm" disabled={busy || !userId || !orgNodeId}>
          Assign
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
