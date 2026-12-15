import { describe, expect, it } from 'vitest'
import { getErrorMessage, parseApiError } from './errors'

describe('getErrorMessage', () => {
  it('formats scope rejection guidance and expected scope entries', () => {
    const message = getErrorMessage({
      response: {
        status: 403,
        data: {
          error: {
            code: 'scope_violation',
            message: 'Target is not covered by any in-scope rule.',
            details: {
              guidance: ['Add an in-scope entry covering the scan target.'],
              expected_scope: ['host (example.com)', 'url_prefix (https://example.com/)'],
              target_format: 'This scanner expects an absolute http(s) URL.',
            },
          },
        },
      },
    })

    expect(message).toBe(
      [
        'Target is not covered by any in-scope rule.',
        'Add an in-scope entry covering the scan target.',
        'Expected scope: host (example.com) or url_prefix (https://example.com/)',
        'This scanner expects an absolute http(s) URL.',
      ].join('\n'),
    )
  })

  it('keeps a plain backend message unchanged', () => {
    expect(
      getErrorMessage({
        response: {
          status: 409,
          data: { error: { code: 'conflict', message: 'Scan is already running.' } },
        },
      }),
    ).toBe('Scan is already running.')
  })
})

describe('parseApiError', () => {
  it('extracts structured scope_violation diagnostics and target metadata', () => {
    const parsed = parseApiError({
      response: {
        status: 403,
        data: {
          error: {
            code: 'scope_violation',
            message: 'target does not match any in-scope rule (default deny)',
            details: {
              tool: 'nmap',
              target: 'http://target:3000',
              reasons: ['target does not match any in-scope rule (default deny)'],
              diagnostics: [
                {
                  code: 'no_scope_match',
                  reason: 'target does not match any in-scope rule (default deny)',
                  fix: 'Add an in-scope entry covering the scan target.',
                },
              ],
              guidance: ['Add an in-scope entry covering the scan target.'],
              expected_scope: ['host (example.com)', 'ip (10.0.0.5)'],
              target_format: 'Nmap expects a hostname or IP address.',
            },
          },
        },
      },
    })

    expect(parsed).toEqual({
      status: 403,
      code: 'scope_violation',
      message: 'target does not match any in-scope rule (default deny)',
      tool: 'nmap',
      target: 'http://target:3000',
      reasons: ['target does not match any in-scope rule (default deny)'],
      diagnostics: [
        {
          code: 'no_scope_match',
          reason: 'target does not match any in-scope rule (default deny)',
          fix: 'Add an in-scope entry covering the scan target.',
        },
      ],
      guidance: ['Add an in-scope entry covering the scan target.'],
      expectedScope: ['host (example.com)', 'ip (10.0.0.5)'],
      targetFormat: 'Nmap expects a hostname or IP address.',
      isScopeViolation: true,
    })
  })

  it('handles legacy list-shaped details gracefully', () => {
    const parsed = parseApiError({
      response: {
        status: 403,
        data: {
          error: {
            code: 'scope_violation',
            message: 'Scan target rejected by the scope guard',
            details: ['target does not match any in-scope rule (default deny)'],
          },
        },
      },
    })

    expect(parsed.isScopeViolation).toBe(true)
    expect(parsed.reasons).toEqual(['target does not match any in-scope rule (default deny)'])
    expect(parsed.diagnostics).toEqual([])
  })
})
