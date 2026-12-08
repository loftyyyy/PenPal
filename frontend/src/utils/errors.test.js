import { describe, expect, it } from 'vitest'
import { getErrorMessage } from './errors'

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
