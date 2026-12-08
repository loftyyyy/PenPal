
import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import Spinner from '../components/common/Spinner'
import { getErrorMessage } from '../utils/errors'
import { penpalApi } from '../services/penpalApi'

const ROLES = ['assessor', 'admin']

const inputCls = 'w-full'

function AddUserModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'assessor',
  })

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const set = (key) => (event) =>
    setForm((current) => ({
      ...current,
      [key]: event.target.value,
    }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      const { data } = await penpalApi.createUser(form)
      onCreated(data)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/70"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="ui-panel relative z-10 w-full max-w-md">
        <h2 className="mb-4 text-[14px] font-semibold text-text-primary">
          Add user
        </h2>

        {error && (
          <p className="ui-alert ui-alert--danger mb-3">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {[
            {
              key: 'full_name',
              label: 'Full name',
              placeholder: 'Jane Smith',
              type: 'text',
            },
            {
              key: 'email',
              label: 'Email',
              placeholder: 'jane@example.com',
              type: 'email',
            },
            {
              key: 'password',
              label: 'Password',
              placeholder: 'Minimum 12 characters',
              type: 'password',
            },
          ].map(({ key, label, placeholder, type }) => (
            <div key={key}>
              <label className="mb-1 block uppercase tracking-wide">
                {label}
              </label>

              <input
                required
                type={type}
                placeholder={placeholder}
                value={form[key]}
                onChange={set(key)}
                className={inputCls}
              />
            </div>
          ))}

          <div>
            <label className="mb-1 block uppercase tracking-wide">
              Role
            </label>

            <select
              value={form.role}
              onChange={set('role')}
              className={inputCls}
            >
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {role.charAt(0).toUpperCase() + role.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              data-variant="outline"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              data-variant="primary"
            >
              {submitting ? 'Adding…' : 'Add user'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function EditRoleModal({ user, onClose, onSaved }) {
  const [role, setRole] = useState(user.role)
  const [submitting, setSubmitting] = useState(false)

  const save = async () => {
    setSubmitting(true)

    try {
      const { data } = await penpalApi.updateUser(user.id, { role })
      onSaved(data)
    } catch (e) {
      alert(getErrorMessage(e))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/70"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="ui-panel relative z-10 w-full max-w-xs">
        <h2 className="mb-3 text-[13px] font-semibold text-text-primary">
          Edit role — {user.full_name}
        </h2>

        <select
          value={role}
          onChange={(event) => setRole(event.target.value)}
          className={`${inputCls} mb-4`}
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r.charAt(0).toUpperCase() + r.slice(1)}
            </option>
          ))}
        </select>

        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            data-variant="outline"
          >
            Cancel
          </button>

          <button
            onClick={save}
            disabled={submitting}
            data-variant="primary"
          >
            {submitting ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Users() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [editUser, setEditUser] = useState(null)

  // Load users
  useEffect(() => {
    penpalApi.users()
      .then((response) => {
        setUsers(response.data?.items ?? [])
      })
      .catch((e) => {
        setError(getErrorMessage(e))
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  // Toggle user status
  const toggleActive = async (user) => {
    try {
      const { data } = await penpalApi.updateUser(user.id, {
        is_active: !user.is_active,
      })

      setUsers((previous) =>
        previous.map((u) => (u.id === data.id ? data : u))
      )
    } catch (e) {
      alert(getErrorMessage(e))
    }
  }

  // Reset user password
  const resetPassword = async (user) => {
    const newPw = prompt(`Enter new password for ${user.full_name}:`)

    if (!newPw) return

    try {
      await penpalApi.updateUser(user.id, {
        password: newPw,
      })

      alert('Password reset successfully.')
    } catch (e) {
      alert(getErrorMessage(e))
    }
  }

  // Add user to list
  const handleCreated = (user) => {
    setUsers((previous) => [...previous, user])
    setShowAdd(false)
  }

  // Update user in list
  const handleSaved = (updatedUser) => {
    setUsers((previous) =>
      previous.map((user) =>
        user.id === updatedUser.id ? updatedUser : user
      )
    )

    setEditUser(null)
  }

  return (
    <div className="ui-page space-y-4">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1>User management</h1>

          <span className="ui-badge ui-badge--neutral">
            Admin only
          </span>
        </div>

        <button
          onClick={() => setShowAdd(true)}
          data-variant="primary"
        >
          <Plus className="h-3 w-3" />
          Add user
        </button>
      </div>

      {/* Users Table */}
      {loading ? (
        <Spinner className="mt-12" />
      ) : error ? (
        <div className="ui-panel text-center text-text-secondary">
          {error}
        </div>
      ) : (
        <div className="ui-table-container w-full overflow-x-auto">
          <table
            className="ui-table w-full table-fixed"
            style={{
              width: '100%',
              tableLayout: 'fixed',
            }}
          >
            {/* Balanced Column Widths */}
            <colgroup>
              <col style={{ width: '30%' }} />
              <col style={{ width: '15%' }} />
              <col style={{ width: '15%' }} />
              <col style={{ width: '40%' }} />
            </colgroup>

            {/* Table Headers */}
            <thead>
              <tr>
                <th style={{ textAlign: 'center' }}>User</th>
                <th style={{ textAlign: 'center' }}>Role</th>
                <th style={{ textAlign: 'center' }}>Status</th>
                <th style={{ textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody>
              {users.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="py-10 text-text-muted"
                    style={{ textAlign: 'center' }}
                  >
                    No users found.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id}>

                    {/* User Information */}
                    <td
                      className="px-4 py-3"
                      style={{ textAlign: 'center' }}
                    >
                      <div className="flex flex-col items-center">
                        <p className="font-semibold leading-tight text-text-primary">
                          {u.full_name}
                        </p>

                        <p className="mt-0.5 break-all leading-tight text-primary">
                          {u.email}
                        </p>
                      </div>
                    </td>

                    {/* User Role */}
                    <td
                      className="text-text-secondary"
                      style={{ textAlign: 'center' }}
                    >
                      {u.role}
                    </td>

                    {/* User Status */}
                    <td style={{ textAlign: 'center' }}>
                      <div className="flex justify-center">
                        <span
                          className={`ui-badge ${
                            u.is_active
                              ? 'ui-badge--success'
                              : 'ui-badge--neutral'
                          }`}
                        >
                          {u.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </td>

                    {/* User Actions */}
                    <td className="px-4 py-3">
                      <div className="mx-auto grid w-fit grid-cols-[100px_120px] items-center gap-x-[-4px]">

                        {/* Edit Role - Fixed Position */}
                        <div className="flex justify-center pr-0">
                          <button
                            onClick={() => setEditUser(u)}
                            data-variant="ghost"
                            className="whitespace-nowrap"
                          >
                            Edit role
                          </button>
                        </div>

                        {/* Secondary Action - Fixed Position */}
                        <div className="flex justify-center pl-0">
                          {u.role === 'admin' ? (
                            <button
                              onClick={() => resetPassword(u)}
                              data-variant="ghost"
                              className="whitespace-nowrap"
                            >
                              Reset password
                            </button>
                          ) : (
                            <button
                              onClick={() => toggleActive(u)}
                              data-variant={u.is_active ? 'danger' : 'outline'}
                              className="whitespace-nowrap"
                            >
                              {u.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                          )}
                        </div>

                      </div>
                    </td>

                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Add User Modal */}
      {showAdd && (
        <AddUserModal
          onClose={() => setShowAdd(false)}
          onCreated={handleCreated}
        />
      )}

      {/* Edit Role Modal */}
      {editUser && (
        <EditRoleModal
          user={editUser}
          onClose={() => setEditUser(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  )
}
