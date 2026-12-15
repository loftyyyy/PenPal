import { useCallback, useEffect, useMemo, useState } from 'react'
import { KeyRound, Pencil, Search, UserCheck, UserPlus, UserX } from 'lucide-react'
import Modal from '../components/common/Modal'
import Spinner from '../components/common/Spinner'
import PageHeader from '../components/common/PageHeader'
import DataTable from '../components/common/DataTable'
import Pagination from '../components/common/Pagination'
import usePaged from '../hooks/usePaged'
import UserDrawer from '../components/users/UserDrawer'
import StatusConfirmModal from '../components/users/StatusConfirmModal'
import { CopyLink, GenerateLink, PasswordInput } from '../components/users/PasswordInput'
import { MIN_PASSWORD_LENGTH, ROLES, formatDate, roleLabel } from '../components/users/userUtils'
import { useAuth } from '../context/auth'
import { getErrorMessage } from '../utils/errors'
import { penpalApi } from '../services/penpalApi'

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

const TABS = [
  { key: 'all', label: 'All', match: () => true },
  { key: 'active', label: 'Active', match: (u) => u.is_active },
  { key: 'admin', label: 'Admins', match: (u) => u.role === 'admin' },
  { key: 'inactive', label: 'Deactivated', match: (u) => !u.is_active },
]

function AddUserModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ full_name: '', email: '', password: '', role: 'assessor' })
  const [attempted, setAttempted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))

  const errors = {
    full_name: !form.full_name.trim() && 'Enter a name.',
    email: !EMAIL_RE.test(form.email.trim()) && 'Enter a valid email address.',
    password: form.password.length < MIN_PASSWORD_LENGTH && `At least ${MIN_PASSWORD_LENGTH} characters.`,
  }
  const show = (k) => attempted && errors[k]

  const handleSubmit = async (e) => {
    e.preventDefault()
    setAttempted(true)
    if (Object.values(errors).some(Boolean)) return
    setError('')
    setSubmitting(true)
    try {
      const { data } = await penpalApi.createUser({
        ...form,
        full_name: form.full_name.trim(),
        email: form.email.trim(),
      })
      onCreated(data)
    } catch (err) {
      setError(getErrorMessage(err))
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      showToneAccent={false}
      title="Add user"
      footer={(
        <>
          <button type="button" onClick={onClose} data-variant="outline">Cancel</button>
          <button type="submit" form="add-user-form" disabled={submitting} data-variant="primary">
            {submitting ? 'Adding…' : 'Add user'}
          </button>
        </>
      )}
    >
      {error && <p role="alert" className="mb-3 text-danger">{error}</p>}
      <form id="add-user-form" onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <div>
          <label htmlFor="new-name" className="mb-1 block">Full name</label>
          <input
            id="new-name"
            autoFocus
            value={form.full_name}
            onChange={(e) => set('full_name')(e.target.value)}
            aria-invalid={!!show('full_name') || undefined}
            className="w-full"
          />
          {show('full_name') && <p className="mt-1 text-danger">{errors.full_name}</p>}
        </div>

        <div>
          <label htmlFor="new-email" className="mb-1 block">Email</label>
          <input
            id="new-email"
            type="email"
            value={form.email}
            onChange={(e) => set('email')(e.target.value)}
            aria-invalid={!!show('email') || undefined}
            className="w-full"
          />
          {show('email') && <p className="mt-1 text-danger">{errors.email}</p>}
        </div>

        <div>
          <label htmlFor="new-role" className="mb-1 block">Role</label>
          <select id="new-role" value={form.role} onChange={(e) => set('role')(e.target.value)} className="w-full">
            {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>

        <div>
          <div className="mb-1 flex items-baseline justify-between">
            <label htmlFor="new-password">Temporary password</label>
            <span className="flex gap-3">
              <GenerateLink onGenerate={set('password')} />
              {form.password && <CopyLink text={form.password} />}
            </span>
          </div>
          <PasswordInput
            id="new-password"
            value={form.password}
            onChange={set('password')}
            invalid={!!show('password')}
            describedBy="new-password-hint"
          />
          <p id="new-password-hint" className={`mt-1 ${show('password') ? 'text-danger' : 'text-text-muted'}`}>
            At least {MIN_PASSWORD_LENGTH} characters. Share it with them yourself — no email is sent.
          </p>
        </div>
      </form>
    </Modal>
  )
}

function Toast({ message, onDismiss }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 4000)
    return () => clearTimeout(t)
  }, [message, onDismiss])
  return (
    <div role="status" className="ui-toast">
      {message}
    </div>
  )
}

export default function Users() {
  const { user: me } = useAuth()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [drawer, setDrawer] = useState(null) // { id, focus }
  const [statusTarget, setStatusTarget] = useState(null)
  const [toast, setToast] = useState('')

  useEffect(() => {
    penpalApi.users()
      .then((r) => setUsers(r.data?.items ?? []))
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false))
  }, [])

  const counts = useMemo(
    () => Object.fromEntries(TABS.map((t) => [t.key, users.filter(t.match).length])),
    [users],
  )

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const match = TABS.find((t) => t.key === tab).match
    return users
      .filter(match)
      .filter((u) => !q || u.full_name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
  }, [users, tab, query])

  const { page, setPage, pageItems, pageSize } = usePaged(visible, 10, `${tab}|${query}`)

  const replaceUser = useCallback((u) => setUsers((p) => p.map((x) => (x.id === u.id ? u : x))), [])
  const closeDrawer = useCallback(() => setDrawer(null), [])
  const dismissToast = useCallback(() => setToast(''), [])
  const drawerUser = drawer && users.find((u) => u.id === drawer.id)

  return (
    <div className="ui-page space-y-5">
      <PageHeader
        title="Users"
        description="Who can sign in, and what they can do."
        actions={(
          <button onClick={() => setShowAdd(true)} data-variant="primary">
            <UserPlus aria-hidden="true" /> Add user
          </button>
        )}
      />

      {loading ? (
        <Spinner className="mt-12" />
      ) : error ? (
        <p className="ui-panel text-text-secondary">{error}</p>
      ) : (
        <div>
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border">
            <nav className="ui-tabs" aria-label="Filter users">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  aria-current={tab === t.key ? 'true' : undefined}
                  onClick={() => setTab(t.key)}
                >
                  {t.label}
                  <span className="ui-tabs-count">{counts[t.key]}</span>
                </button>
              ))}
            </nav>
            <div className="relative mb-2 w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name or email"
                aria-label="Search users"
                className="w-full"
                style={{ paddingLeft: 30 }}
              />
            </div>
          </div>

          <DataTable className="mt-3" tableClassName="ui-users-table" footer={<Pagination page={page} pageSize={pageSize} total={visible.length} onPageChange={setPage} />}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Status</th>
                <th>Added</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-text-muted">
                    {query ? `No users match “${query.trim()}”.` : 'No users here.'}
                  </td>
                </tr>
              ) : (
                pageItems.map((u) => {
                  const isSelf = me?.id === u.id
                  return (
                    <tr key={u.id} data-inactive={!u.is_active || undefined}>
                      <td>
                        <div className="inline-flex max-w-full items-center">
                          <div className="min-w-0 text-center">
                            <button type="button" className="ui-user-link" onClick={() => setDrawer({ id: u.id })}>
                              {u.full_name}
                            </button>
                            {isSelf && <span className="ml-1.5 text-text-muted">(you)</span>}
                            <p className="truncate text-[12px] text-text-muted">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="text-text-secondary">{roleLabel(u.role)}</td>
                      <td>
                        <span className="ui-dot" style={{ '--dot': u.is_active ? 'var(--color-success)' : 'var(--color-text-muted)' }}>
                          {u.is_active ? 'Active' : 'Deactivated'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap text-text-muted">{formatDate(u.created_at)}</td>
                      <td className="whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            className="ui-icon-button"
                            data-variant="ghost"
                            onClick={() => setDrawer({ id: u.id })}
                            aria-label={`Edit ${u.full_name}`}
                            title="Edit"
                          >
                            <Pencil aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="ui-icon-button"
                            data-variant="ghost"
                            onClick={() => setDrawer({ id: u.id, focus: 'password' })}
                            aria-label={`Reset password for ${u.full_name}`}
                            title="Reset password"
                          >
                            <KeyRound aria-hidden="true" />
                          </button>
                          {isSelf ? (
                            // Keeps the icons in the same columns on every row.
                            <span className="inline-block w-8" aria-hidden="true" />
                          ) : (
                            <button
                              type="button"
                              className={`ui-icon-button ${u.is_active ? 'ui-danger-text' : ''}`}
                              data-variant="ghost"
                              onClick={() => setStatusTarget(u)}
                              aria-label={`${u.is_active ? 'Deactivate' : 'Activate'} ${u.full_name}`}
                              title={u.is_active ? 'Deactivate' : 'Activate'}
                            >
                              {u.is_active ? <UserX aria-hidden="true" /> : <UserCheck aria-hidden="true" />}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </DataTable>
        </div>
      )}

      {showAdd && (
        <AddUserModal
          onClose={() => setShowAdd(false)}
          onCreated={(u) => {
            setUsers((p) => [...p, u])
            setShowAdd(false)
            setToast(`Added ${u.full_name}.`)
          }}
        />
      )}
      {drawerUser && (
        <UserDrawer
          key={drawerUser.id}
          user={drawerUser}
          isSelf={me?.id === drawerUser.id}
          focus={drawer.focus}
          covered={!!statusTarget}
          onClose={closeDrawer}
          onUpdated={replaceUser}
          onRequestStatus={setStatusTarget}
        />
      )}
      {statusTarget && (
        <StatusConfirmModal
          user={statusTarget}
          onClose={() => setStatusTarget(null)}
          onDone={(u) => {
            replaceUser(u)
            setStatusTarget(null)
            setToast(`${u.full_name} was ${u.is_active ? 'activated' : 'deactivated'}.`)
          }}
        />
      )}
      {toast && <Toast message={toast} onDismiss={dismissToast} />}
    </div>
  )
}