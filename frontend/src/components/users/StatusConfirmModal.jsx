import { useState } from 'react'
import Modal from '../common/Modal'
import { getErrorMessage } from '../../utils/errors'
import { penpalApi } from '../../services/penpalApi'
import { roleLabel } from './userUtils'

/* Confirms activating or deactivating an account, then performs the update. */
export default function StatusConfirmModal({ user, onClose, onDone }) {
  const deactivate = user.is_active
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const confirm = async () => {
    setBusy(true)
    setError('')
    try {
      const { data } = await penpalApi.updateUser(user.id, { is_active: !deactivate })
      onDone(data)
    } catch (err) {
      setError(getErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={busy ? undefined : onClose}
      size="sm"
      tone={deactivate ? 'danger' : 'success'}
      title={deactivate ? 'Deactivate this account?' : 'Activate this account?'}
      footer={(
        <>
          <button type="button" data-variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            data-variant={deactivate ? 'danger' : 'primary'}
            onClick={confirm}
            disabled={busy}
            autoFocus
          >
            {busy
              ? (deactivate ? 'Deactivating…' : 'Activating…')
              : (deactivate ? 'Deactivate account' : 'Activate account')}
          </button>
        </>
      )}
    >
      <div className="ui-confirm-target">
        <div className="min-w-0">
          <p className="truncate font-medium text-text-primary">{user.full_name}</p>
          <p className="truncate text-[12px] text-text-muted">{user.email} · {roleLabel(user.role)}</p>
        </div>
      </div>

      <p className="mt-3 text-text-secondary">
        {deactivate
          ? 'They will be signed out right away and won’t be able to sign in until the account is activated again. Their findings, reports and audit history are kept.'
          : 'They will be able to sign in again with their existing password. If you aren’t sure they still know it, reset it after activating.'}
      </p>

      {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
    </Modal>
  )
}
