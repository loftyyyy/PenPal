export const ROLES = [
  { value: 'assessor', label: 'Assessor' },
  { value: 'admin', label: 'Admin' },
]

export const roleLabel = (role) => ROLES.find((r) => r.value === role)?.label ?? role

export const MIN_PASSWORD_LENGTH = 12

const dateFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

export function formatDate(value) {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : dateFmt.format(d)
}

const CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_=+'

/* Random password from the browser's CSPRNG, avoiding look-alike characters. */
export function generatePassword(length = 16) {
  const out = []
  const buf = new Uint8Array(1)
  const limit = 256 - (256 % CHARSET.length) // rejection sampling: no modulo bias
  while (out.length < length) {
    crypto.getRandomValues(buf)
    if (buf[0] < limit) out.push(CHARSET[buf[0] % CHARSET.length])
  }
  return out.join('')
}
