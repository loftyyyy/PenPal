const STATUS_FALLBACKS = {
  400: 'The request was not valid.',
  401: 'Your session is not valid. Log in again.',
  403: 'You do not have permission to do this.',
  404: 'That item was not found.',
  409: 'This action conflicts with the current state.',
  422: 'Some fields are not valid.',
  429: 'Too many attempts. Wait a moment and try again.',
}

function normalizeStringList(value) {
  if (!Array.isArray(value)) return []
  return value.filter((item) => typeof item === 'string' && item.trim().length > 0)
}

function normalizeDiagnostics(value) {
  if (!Array.isArray(value)) return []
  return value
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      code: typeof item.code === 'string' ? item.code : '',
      reason: typeof item.reason === 'string' ? item.reason : '',
      fix: typeof item.fix === 'string' ? item.fix : '',
    }))
    .filter((item) => item.code || item.reason || item.fix)
}

// Parses an Axios error into structured fields including scope-guard diagnostics.
export function parseApiError(error, fallback = 'Something went wrong. Try again.') {
  const empty = {
    status: null,
    code: null,
    message: fallback,
    tool: null,
    target: null,
    reasons: [],
    diagnostics: [],
    guidance: [],
    expectedScope: [],
    targetFormat: null,
    isScopeViolation: false,
  }

  if (!error) return empty

  if (!error.response) {
    return {
      ...empty,
      message: 'Cannot reach the PenPal API. Check that the backend is running and VITE_API_BASE_URL is correct.',
    }
  }

  const { status, data } = error.response

  if (data?.error?.message) {
    const code = typeof data.error.code === 'string' ? data.error.code : null
    const details = data.error.details
    const isObjectDetails = Boolean(details && typeof details === 'object' && !Array.isArray(details))

    const diagnostics = isObjectDetails ? normalizeDiagnostics(details.diagnostics) : []
    const reasons = isObjectDetails
      ? normalizeStringList(details.reasons)
      : normalizeStringList(details)
    const rawGuidance = isObjectDetails ? normalizeStringList(details.guidance) : []
    const guidance = rawGuidance.length > 0
      ? rawGuidance
      : Array.from(new Set(diagnostics.map((item) => item.fix).filter(Boolean)))
    const expectedScope = isObjectDetails ? normalizeStringList(details.expected_scope) : []
    const targetFormat = isObjectDetails && typeof details.target_format === 'string' && details.target_format.trim()
      ? details.target_format.trim()
      : null
    const tool = isObjectDetails && typeof details.tool === 'string' && details.tool.trim()
      ? details.tool.trim()
      : null
    const target = isObjectDetails && typeof details.target === 'string' && details.target.trim()
      ? details.target.trim()
      : null

    return {
      status,
      code,
      message: data.error.message,
      tool,
      target,
      reasons,
      diagnostics,
      guidance,
      expectedScope,
      targetFormat,
      isScopeViolation: code === 'scope_violation',
    }
  }

  if (Array.isArray(data?.detail)) {
    return {
      ...empty,
      status,
      code: 'validation_error',
      message: data.detail
        .map((d) => `${(d.loc || []).slice(1).join('.') || 'input'}: ${d.msg}`)
        .join('; '),
    }
  }

  if (typeof data?.detail === 'string') {
    return {
      ...empty,
      status,
      message: data.detail,
    }
  }

  return {
    ...empty,
    status,
    message: STATUS_FALLBACKS[status] ?? (status >= 500 ? 'The server had a problem. Try again shortly.' : fallback),
  }
}

// Turns an Axios error into one readable sentence.
// Backend shapes: { error: { code, message, details } } or FastAPI { detail: [{ loc, msg }] }.
export function getErrorMessage(error, fallback = 'Something went wrong. Try again.') {
  const parsed = parseApiError(error, fallback)
  const parts = [parsed.message]
  if (parsed.guidance.length > 0) {
    parts.push(...parsed.guidance)
  }
  if (parsed.expectedScope.length > 0) {
    parts.push(`Expected scope: ${parsed.expectedScope.join(' or ')}`)
  }
  if (parsed.targetFormat) {
    parts.push(parsed.targetFormat)
  }
  return parts.join('\n')
}
