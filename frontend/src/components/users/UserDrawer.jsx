import { useEffect, useId, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { getErrorMessage } from '../../utils/errors'
import { penpalApi } from '../../services/penpalApi'
import { CopyLink, GenerateLink, PasswordInput } from './PasswordInput'
import { MIN_PASSWORD_LENGTH, ROLES, formatDate, roleLabel } from './userUtils'

function Section({ title, hint, children }) {
  return (
    <section className="ui-drawer-section">
      <h3>{title}</h3>
      {hint && <p className="mt-0.5 text-text-muted">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Feedback({ status }) {
  if (!status) return null
  return (
    <p role={status.ok ? 'status' : 'alert'} className={`mt-2 ${status.ok ? 'text-success' : 'text-danger'}`}>
      {status.message}
    </p>
  )
}

/* One PATCH per section, with its own busy flag and result message. */
function useSave(user, onUpdated) {
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(null)
  const save = async (payload, message) => {
    setBusy(true)
    setStatus(null)
    try {
      const { data } = await penpalApi.updateUser(user.id, payload)
      onUpdated(data)
      setStatus({ ok: true, message })
      return true
    } catch (err) {
      setStatus({ ok: false, message: getErrorMessage(err) })
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, status, setStatus, save }
}

function NameSection({ user, onUpdated }) {
  const [name, setName] = useState(user.full_name)
  const { busy, status, save } = useSave(user, onUpdated)
  const id = useId()
  const dirty = name.trim() && name.trim() !== user.full_name

  return (
    <Section title="Name">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (dirty) save({ full_name: name.trim() }, 'Saved.')
        }}
      >
        <input id={id} aria-label="Full name" value={name} onChange={(e) => setName(e.target.value)} className="min-w-0 flex-1" />
        <button type="submit" data-variant="outline" disabled={!dirty || busy}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      </form>
      <Feedback status={status} />
    </Section>
  )
}

function RoleSection({ user, isSelf, onUpdated }) {
  const { busy, status, save } = useSave(user, onUpdated)

  return (
    <Section
      title="Role"
      hint={isSelf ? 'You can’t change your own role.' : 'Admins can also manage users and view the audit log.'}
    >
      <div className="ui-segmented" role="radiogroup" aria-label="Role">
        {ROLES.map((r) => (
          <button
            key={r.value}
            type="button"
            role="radio"
            aria-checked={user.role === r.value}
            disabled={isSelf || busy}
            onClick={() => user.role !== r.value && save({ role: r.value }, `Role changed to ${r.label}.`)}
          >
            {r.label}
          </button>
        ))}
      </div>
      <Feedback status={status} />
    </Section>
  )
}

function PasswordSection({ user, onUpdated, autoFocus }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [attempted, setAttempted] = useState(false)
  const [issued, setIssued] = useState('')
  const { busy, status, setStatus, save } = useSave(user, onUpdated)
  const ref = useRef(null)
  const pwId = useId()
  const confirmId = useId()
  const hintId = useId()

  const tooShort = password.length < MIN_PASSWORD_LENGTH
  const mismatch = confirm !== password

  useEffect(() => {
    if (!autoFocus) return
    ref.current?.scrollIntoView({ block: 'start' })
    ref.current?.querySelector('input')?.focus({ preventScroll: true })
  }, [autoFocus])

  const submit = async (e) => {
    e.preventDefault()
    setAttempted(true)
    if (tooShort || mismatch) return
    if (await save({ password }, '')) {
      setIssued(password)
      setPassword('')
      setConfirm('')
      setAttempted(false)
      setStatus(null)
    }
  }

  if (issued) {
    return (
      <div ref={ref}>
        <Section title="Password" hint="Password changed. Copy it now and send it over a secure channel — it won’t be shown again.">
          <div className="flex items-center gap-3 rounded-xs border border-border bg-background px-3 py-2">
            <code className="min-w-0 flex-1 truncate font-mono text-[12px] text-text-primary">{issued}</code>
            <CopyLink text={issued} />
          </div>
          <button type="button" data-variant="ghost" className="mt-2" style={{ paddingLeft: 0 }} onClick={() => setIssued('')}>
            Done
          </button>
        </Section>
      </div>
    )
  }

  return (
    <div ref={ref}>
      <Section title="Reset password" hint="Their current password stops working as soon as you save.">
        <form onSubmit={submit} noValidate className="space-y-3">
          <div>
            <div className="mb-1 flex items-baseline justify-between">
              <label htmlFor={pwId}>New password</label>
              <GenerateLink onGenerate={(pw) => { setPassword(pw); setConfirm(pw) }} />
            </div>
            <PasswordInput
              id={pwId}
              value={password}
              onChange={setPassword}
              invalid={attempted && tooShort}
              describedBy={hintId}
            />
            <p id={hintId} className={`mt-1 ${attempted && tooShort ? 'text-danger' : 'text-text-muted'}`}>
              At least {MIN_PASSWORD_LENGTH} characters.
            </p>
          </div>
          <div>
            <label htmlFor={confirmId} className="mb-1 block">Confirm new password</label>
            <PasswordInput
              id={confirmId}
              value={confirm}
              onChange={setConfirm}
              invalid={attempted && mismatch}
            />
            {attempted && mismatch && <p className="mt-1 text-danger">Passwords don’t match.</p>}
          </div>
          <button type="submit" data-variant="primary" disabled={busy}>
            {busy ? 'Saving…' : 'Set password'}
          </button>
        </form>
        <Feedback status={status} />
      </Section>
    </div>
  )
}

function AccessSection({ user, isSelf, onRequestStatus }) {
  if (isSelf) {
    return <Section title="Access" hint="You can’t deactivate your own account." />
  }
  return (
    <Section
      title="Access"
      hint={user.is_active
        ? 'Deactivating signs them out and blocks sign-in. Nothing they created is deleted.'
        : 'This account is deactivated and can’t sign in.'}
    >
      <button
        type="button"
        data-variant={user.is_active ? 'danger' : 'outline'}
        onClick={() => onRequestStatus(user)}
      >
        {user.is_active ? 'Deactivate account…' : 'Activate account…'}
      </button>
    </Section>
  )
}

/* Slide-over panel for one user. Escape is ignored while a dialog sits on top. */
export default function UserDrawer({ user, isSelf, focus, covered, onClose, onUpdated, onRequestStatus }) {
  const titleId = useId()

  useEffect(() => {
    if (covered) return undefined
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, covered])

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="ui-drawer-backdrop absolute inset-0 bg-[#020612]/60" onClick={onClose} aria-hidden="true" />
      <aside className="ui-page ui-drawer relative flex h-full w-full max-w-105 flex-col border-l border-border-strong bg-surface-elevated">
        <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-5">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="truncate">{user.full_name}</h2>
            <p className="truncate text-text-secondary">{user.email}</p>
            <p className="mt-1 text-[12px] text-text-muted">
              {roleLabel(user.role)}
              <span className="mx-1.5">·</span>
              <span className={user.is_active ? '' : 'text-warning'}>{user.is_active ? 'Active' : 'Deactivated'}</span>
              <span className="mx-1.5">·</span>
              Added {formatDate(user.created_at)}
            </p>
          </div>
          <button type="button" data-variant="ghost" onClick={onClose} aria-label="Close" autoFocus={focus !== 'password'}>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5">
          <NameSection user={user} onUpdated={onUpdated} />
          <RoleSection user={user} isSelf={isSelf} onUpdated={onUpdated} />
          <PasswordSection user={user} onUpdated={onUpdated} autoFocus={focus === 'password'} />
          <AccessSection user={user} isSelf={isSelf} onRequestStatus={onRequestStatus} />
        </div>
      </aside>
    </div>
  )
}
