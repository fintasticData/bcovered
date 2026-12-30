import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ACCESS_ROLE_SUMMARY,
  canAssignSiteRole,
  listSiteUsers,
  setSiteAccessMany,
  SITE_ROLE_LABEL,
  type AccessBulkResult,
  type AccessRole,
  type AssignableSiteRole,
  type SiteUser,
  type SiteUserFilter,
} from '@/lib/access'
import { Status } from '../shared'

const FILTERS: { id: SiteUserFilter; label: string }[] = [
  { id: 'all', label: 'All users' },
  { id: 'member', label: 'Members' },
  { id: 'developer', label: 'Developers' },
  { id: 'operator', label: 'Operators' },
  { id: 'system_owner', label: 'System owner' },
  { id: 'demo', label: 'Demo' },
]

const KEY = ['supabase', 'site_users_list']

function roleLabel(role: AccessRole | null) {
  return SITE_ROLE_LABEL[role ?? 'member']
}

function accountLine(user: SiteUser) {
  return [user.account_role, user.membership_role, user.brokerage_name, user.platform_role].filter(Boolean).join(' · ') || 'Account'
}

function confirmOwnerGrant(count: number) {
  const people = count === 1 ? 'this person' : `${count} people`
  return window.confirm(
    `Make ${people} a system owner? They will see every restricted area and can assign access roles. Only a system owner can do this.`,
  )
}

export function SettingsUsers({ selfId }: { selfId?: string | null }) {
  const qc = useQueryClient()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<SiteUserFilter>('all')
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [notice, setNotice] = useState<string | null>(null)
  const [outcomes, setOutcomes] = useState<AccessBulkResult[]>([])

  const users = useQuery({
    queryKey: [...KEY, query, filter],
    queryFn: () => listSiteUsers(query, filter),
  })

  const rows = users.data ?? []
  const selectable = useMemo(() => rows.filter((u) => canAssignSiteRole(u, selfId)), [rows, selfId])
  const selected = rows.filter((u) => checked.has(u.user_id))
  const hiddenSelected = [...checked].filter((id) => !rows.some((u) => u.user_id === id)).length
  const allVisibleChecked = selectable.length > 0 && selectable.every((u) => checked.has(u.user_id))

  const save = useMutation({
    mutationFn: (v: { ids: string[]; role: AssignableSiteRole }) => setSiteAccessMany(v.ids, v.role),
    onMutate: () => {
      setNotice(null)
      setOutcomes([])
    },
    onSuccess: (result, v) => {
      const ok = result.filter((r) => r.ok).length
      const failed = result.length - ok
      setOutcomes(result.filter((r) => !r.ok))
      setNotice(
        failed
          ? `${ok} updated to ${SITE_ROLE_LABEL[v.role]}. ${failed} could not be changed.`
          : `${ok} user${ok === 1 ? '' : 's'} now ${SITE_ROLE_LABEL[v.role]}.`,
      )
      setChecked(new Set())
      void qc.invalidateQueries({ queryKey: KEY })
      void qc.invalidateQueries({ queryKey: ['supabase', 'site_access_list'] })
    },
  })

  const assign = (ids: string[], role: AssignableSiteRole) => {
    if (!ids.length) return
    if (role === 'system_owner' && !confirmOwnerGrant(ids.length)) return
    save.mutate({ ids, role })
  }

  const toggle = (id: string, on: boolean) => {
    setChecked((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }

  const toggleVisible = () => {
    setChecked((prev) => {
      const next = new Set(prev)
      if (allVisibleChecked) selectable.forEach((u) => next.delete(u.user_id))
      else selectable.forEach((u) => next.add(u.user_id))
      return next
    })
  }

  return (
    <section className="bcp-card bcp-card--padded bcp-settings-users" aria-labelledby="bcp-users-heading">
      <h2 id="bcp-users-heading">Users and access</h2>
      <p className="bcp-muted">Select people, then assign a site role. Only a system owner can change access. Members can use the public site, Ava and My App. Demo accounts stay on Member.</p>

      <div className="bcp-settings-tools">
        <label className="bcp-field">
          <span>Search</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name or email"
          />
        </label>
        <div className="bcp-settings-filters" role="group" aria-label="Filter users">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`bcp-settings-chip${filter === f.id ? ' is-on' : ''}`}
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {users.isPending ? <p className="bcp-muted">Loading users…</p> : null}
      {users.error ? <Status message={(users.error as Error).message} failed /> : null}

      {selected.length > 0 && (
        <div className="bcp-settings-bulk" role="status">
          <strong>{selected.length} selected</strong>
          {hiddenSelected ? <span>{hiddenSelected} hidden by these filters</span> : null}
          <button type="button" className="bcp-button" disabled={save.isPending} onClick={() => assign([...checked], 'system_owner')}>
            Make system owner
          </button>
          <button type="button" className="bcp-button" disabled={save.isPending} onClick={() => assign([...checked], 'developer')}>
            Assign Developer
          </button>
          <button type="button" className="bcp-button" disabled={save.isPending} onClick={() => assign([...checked], 'operator')}>
            Assign Operator
          </button>
          <button type="button" className="bcp-button bcp-button--outline" disabled={save.isPending} onClick={() => assign([...checked], 'member')}>
            Return to Member
          </button>
          <button type="button" className="bcp-textbutton" onClick={() => setChecked(new Set())}>
            Clear selection
          </button>
        </div>
      )}

      <div className="bcp-settings-tablewrap">
        <table className="bcp-settings-table">
          <thead>
            <tr>
              <th>
                <label className="bcp-toggle">
                  <input
                    type="checkbox"
                    checked={allVisibleChecked}
                    disabled={!selectable.length}
                    onChange={toggleVisible}
                    aria-label={selectable.length ? `Select ${selectable.length} visible users` : 'No users can be selected'}
                  />
                </label>
              </th>
              <th>User</th>
              <th>Site role</th>
              <th>Account</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((user) => {
              const locked = !canAssignSiteRole(user, selfId)
              return (
                <tr key={user.user_id} className={checked.has(user.user_id) ? 'is-checked' : undefined}>
                  <td>
                    <label className="bcp-toggle">
                      <input
                        type="checkbox"
                        checked={checked.has(user.user_id)}
                        disabled={locked}
                        onChange={(e) => toggle(user.user_id, e.target.checked)}
                        aria-label={`Select ${user.full_name || user.email}`}
                      />
                    </label>
                  </td>
                  <td>
                    <strong>{user.full_name || user.email}</strong>
                    <span className="bcp-muted">{user.email}{user.is_demo ? ' · Demo' : ''}</span>
                  </td>
                  <td>
                    {locked ? (
                      <span>{roleLabel(user.site_role)}{user.user_id === selfId ? ' · You' : ''}</span>
                    ) : (
                      <select
                        className="bcp-settings-role"
                        aria-label={`Role for ${user.email}`}
                        value={user.site_role ?? 'member'}
                        disabled={save.isPending}
                        onChange={(e) => {
                          assign([user.user_id], e.target.value as AssignableSiteRole)
                        }}
                      >
                        <option value="member">Member</option>
                        <option value="developer">Developer</option>
                        <option value="operator">Operator</option>
                        <option value="system_owner">System owner</option>
                      </select>
                    )}
                  </td>
                  <td className="bcp-muted">{accountLine(user)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!users.isPending && rows.length === 0 ? <p className="bcp-muted">No users match these filters.</p> : null}
      </div>

      <p className="bcp-muted">{rows.length === 1 ? '1 user shown.' : `${rows.length} users shown.`}</p>
      {save.error ? <Status message={(save.error as Error).message} failed /> : null}
      {notice ? <Status message={notice} /> : null}
      {outcomes.length > 0 && (
        <ul className="bcp-settings-outcomes">
          {outcomes.map((row) => (
            <li key={row.user_id}>{row.email ?? row.user_id}: {row.message}</li>
          ))}
        </ul>
      )}

      <dl className="bcp-settings-roles">
        <div>
          <dt>Member</dt>
          <dd>Public site, Ava and My App.</dd>
        </div>
        {(Object.keys(ACCESS_ROLE_SUMMARY) as AccessRole[]).map((role) => (
          <div key={role}>
            <dt>{SITE_ROLE_LABEL[role]}</dt>
            <dd>{ACCESS_ROLE_SUMMARY[role]}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
