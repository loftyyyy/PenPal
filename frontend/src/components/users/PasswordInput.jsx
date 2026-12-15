import { useState } from 'react'
import { generatePassword } from './userUtils'

/* Password field with an inline Show/Hide text toggle. */
export function PasswordInput({ id, value, onChange, placeholder, invalid, describedBy }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="new-password"
        spellCheck={false}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="w-full font-mono"
        style={{ paddingRight: 52, ...(invalid ? { borderColor: 'var(--color-danger)' } : null) }}
      />
      <button
        type="button"
        data-variant="ghost"
        onClick={() => setVisible((v) => !v)}
        aria-pressed={visible}
        className="absolute right-0 top-0"
        style={{ minHeight: 32, padding: '0 10px', fontWeight: 500 }}
      >
        {visible ? 'Hide' : 'Show'}
      </button>
    </div>
  )
}

/* Small text link used next to field labels ("Generate", "Copy"). */
export function FieldLink({ onClick, children, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="ui-field-link"
    >
      {children}
    </button>
  )
}

export function GenerateLink({ onGenerate }) {
  return <FieldLink onClick={() => onGenerate(generatePassword())}>Generate</FieldLink>
}

export function CopyLink({ text }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard blocked: the text is still selectable */
    }
  }
  return <FieldLink onClick={copy} disabled={!text}>{copied ? 'Copied' : 'Copy'}</FieldLink>
}
