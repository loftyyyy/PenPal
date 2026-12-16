import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ScrollText,
  ShieldCheck,
} from 'lucide-react'
import { useAuth } from '../context/auth'
import { getErrorMessage } from '../utils/errors'

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/* Decorative cyan curves in the upper-right and lower-left corners. */
function Curves() {
  return (
    <>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 h-80 w-85"
        viewBox="0 0 340 320"
        fill="none"
      >
        <path d="M340 0 C280 40, 240 100, 300 180 S380 260, 340 320" stroke="#38BDF8" strokeWidth="1.5" strokeOpacity="0.45" />
        <path d="M340 30 C290 65, 258 118, 310 196 S382 272, 340 320" stroke="#38BDF8" strokeWidth="1" strokeOpacity="0.25" />
      </svg>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 h-80 w-85"
        viewBox="0 0 340 320"
        fill="none"
      >
        <path d="M0 320 C60 280, 100 220, 40 140 S-40 60, 0 0" stroke="#38BDF8" strokeWidth="1.5" strokeOpacity="0.45" />
        <path d="M0 290 C50 255, 82 202, 30 124 S-42 48, 0 0" stroke="#38BDF8" strokeWidth="1" strokeOpacity="0.25" />
      </svg>
    </>
  )
}

function Field({ id, label, icon: Icon, error, trailing, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-badge font-medium text-[#C5D6F2]">
        {label}
      </label>
      <div
        className={[
          'group flex h-10 items-center gap-2.5 rounded-xs border bg-[#070E1F]/85 px-3 transition-colors',
          error
            ? 'border-danger/70 focus-within:border-danger'
            : 'border-[#2A3C61] hover:border-[#3A5482] focus-within:border-primary focus-within:shadow-[0_0_0_3px_rgba(56,189,248,0.15)]',
        ].join(' ')}
      >
        <Icon
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 ${error ? 'text-danger' : 'text-text-muted group-focus-within:text-primary'}`}
        />
        {children}
        {trailing}
      </div>
      {error && (
        <span id={`${id}-err`} className="flex items-center gap-1 text-badge text-danger">
          <AlertCircle aria-hidden="true" className="h-3 w-3" />
          {error}
        </span>
      )}
    </div>
  )
}

const inputClass =
  'ui-login-input h-full min-w-0 flex-1 bg-transparent text-[13px] text-text-primary placeholder:text-text-muted'

export default function Login() {
  const { login, status, sessionExpired } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from || '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (status === 'authenticated') return <Navigate to={from} replace />

  const validate = () => {
    const errs = {}
    if (!email.trim()) errs.email = 'Enter your email address.'
    else if (!EMAIL_RE.test(email.trim())) errs.email = 'Enter a valid email address.'
    if (!password) errs.password = 'Enter your password.'
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  const clearFieldError = (name) =>
    setFieldErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev))

  const onSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    if (!validate()) return
    setSubmitting(true)
    try {
      await login(email.trim(), password)
      navigate(from, { replace: true })
    } catch (err) {
      setPassword('')
      setFormError(
        err.response?.status === 401 ? 'Email or password is incorrect.' : getErrorMessage(err),
      )
    } finally {
      setSubmitting(false)
    }
  }

  const trackCapsLock = (e) => setCapsLock(e.getModifierState?.('CapsLock') ?? false)

  return (
    <div
      className="relative flex min-h-full w-full items-center justify-center overflow-hidden px-5 py-12"
      style={{
        background: `
          radial-gradient(ellipse 55% 55% at 100% 0%,   #1142b8 0%, transparent 60%),
          radial-gradient(ellipse 50% 50% at 0%   100%, #0e3799 0%, transparent 55%),
          radial-gradient(ellipse 60% 40% at 50%  100%, #07205a 0%, transparent 60%),
          #030712
        `,
      }}
    >
      {/* faint grid, faded out toward the edges */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(#94A3B8 1px, transparent 1px), linear-gradient(90deg, #94A3B8 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage: 'radial-gradient(ellipse 60% 55% at 50% 45%, black 0%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse 60% 55% at 50% 45%, black 0%, transparent 75%)',
        }}
      />
      <Curves />

      <header className="absolute inset-x-0 top-0 z-10 flex h-16 items-center justify-between px-6">
        <Link
          to="/welcome"
          aria-label="PenPal home"
          className="flex items-center gap-1 text-[14px] font-semibold text-[#D1DCF0] transition-colors hover:text-white"
        >
          <img src="/logo.png" alt="" width="40" height="40" className="-my-2 object-contain" />
          penpal
        </Link>
        <Link
          to="/welcome#how-it-works"
          className="rounded-full border border-[#6482BE]/30 bg-[#0A142D]/60 px-3.5 py-1.5 text-[12px] font-medium text-[#C5D6F2] backdrop-blur transition-colors hover:border-[#6482BE]/60 hover:text-white"
        >
          How it works
        </Link>
      </header>

      <main className="relative z-10 flex w-full max-w-105 flex-col items-center">
        <h1 className="mb-3 text-center text-[clamp(30px,7vw,44px)] font-bold leading-[1.05] tracking-[-0.03em] text-white">
          Test with intent.
          <br />
          <span className="bg-linear-to-r from-[#7DD3FC] to-[#A9C8F5] bg-clip-text text-transparent">
            Confirm with a human.
          </span>
        </h1>

        <p className="mb-8 max-w-90 text-center text-[13px] leading-5 text-[#A9C8F5]">
          Sign in to run scoped scans, review AI suggestions, and report only what you verified.
        </p>

        {/* form card */}
        <div className="w-full max-w-90 rounded-md border border-[#2A3C61]/70 bg-[#0A1328]/70 p-6 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)] backdrop-blur-md">
          {sessionExpired && !formError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xs border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-3 py-2.5 text-[12px] leading-4 text-[#FBBF24]"
            >
              <Clock aria-hidden="true" className="mt-px h-3.5 w-3.5 shrink-0" />
              Your session ended. Sign in again to continue.
            </div>
          )}
          {formError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xs border border-danger/40 bg-danger/10 px-3 py-2.5 text-[12px] leading-4 text-danger"
            >
              <AlertCircle aria-hidden="true" className="mt-px h-3.5 w-3.5 shrink-0" />
              {formError}
            </div>
          )}

          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
            <Field id="email" label="Email" icon={Mail} error={fieldErrors.email}>
              <input
                id="email"
                type="email"
                autoComplete="username"
                autoFocus
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  clearFieldError('email')
                }}
                aria-invalid={!!fieldErrors.email}
                aria-describedby={fieldErrors.email ? 'email-err' : undefined}
                placeholder="you@company.com"
                className={inputClass}
                style={{ outline: "none" }}
              />
            </Field>

            <Field
              id="password"
              label="Password"
              icon={Lock}
              error={fieldErrors.password}
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="-mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] text-text-muted transition-colors hover:bg-white/5 hover:text-text-primary"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            >
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  clearFieldError('password')
                }}
                onKeyDown={trackCapsLock}
                onKeyUp={trackCapsLock}
                onBlur={() => setCapsLock(false)}
                aria-invalid={!!fieldErrors.password}
                aria-describedby={fieldErrors.password ? 'password-err' : undefined}
                placeholder="Enter your password"
                className={inputClass}
                style={{ outline: "none" }}
              />
            </Field>

            {capsLock && (
              <p className="-mt-2 text-badge text-[#FBBF24]" role="status">
                Caps Lock is on.
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="group mt-1 flex h-10 w-full items-center justify-center gap-2 rounded-xs bg-[#E8EDF7] text-[13px] font-semibold text-[#050914] transition-all hover:bg-white hover:shadow-[0_0_24px_rgba(125,211,252,0.35)] active:bg-[#C8CEEA] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:shadow-none"
            >
              {submitting ? (
                <>
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight
                    aria-hidden="true"
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  />
                </>
              )}
            </button>
          </form>
        </div>

        {/* trust strip */}
        <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-badge text-[#A9C8F5]/85">
          <li className="flex items-center gap-1.5">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
            Scope guard active
          </li>
          <li className="flex items-center gap-1.5">
            <ScrollText aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
            Every action audited
          </li>
          <li className="flex items-center gap-1.5">
            <Bot aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
            AI is advisory only
          </li>
        </ul>
      </main>
    </div>
  )
}
