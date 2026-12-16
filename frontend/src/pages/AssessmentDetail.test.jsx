import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../context/assessments', () => ({
  useAssessments: vi.fn(),
}))
vi.mock('../services/penpalApi', () => ({
  penpalApi: {
    getAssessment: vi.fn(),
    scope: vi.fn(),
    scans: vi.fn(),
    dashboard: vi.fn(),
    confirmAuthorization: vi.fn(),
    addScope: vi.fn(),
    deleteScope: vi.fn(),
    checkScope: vi.fn(),
    createScan: vi.fn(),
    uploadAuthorizationDocument: vi.fn(),
    downloadAuthorizationDocument: vi.fn(),
  },
}))

import { useAssessments } from '../context/assessments'
import { penpalApi } from '../services/penpalApi'
import AssessmentDetail from './AssessmentDetail'

const assessment = {
  id: 7,
  name: 'LSRS',
  target_name: 'LSRS',
  target_base_url: 'http://target:3000',
  authorization_confirmed: false,
  authorization_file_name: 'signed-letter.pdf',
  authorization_file_size: 2048,
  status: 'draft',
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/assessments/7']}>
      <Routes>
        <Route path="/assessments/:id" element={<AssessmentDetail />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  useAssessments.mockReturnValue({
    selectedAssessment: null,
    assessments: [assessment],
    loading: false,
    selectAssessment: vi.fn(),
    refresh: vi.fn(),
  })
  penpalApi.getAssessment.mockResolvedValue({ data: assessment })
  penpalApi.scope.mockResolvedValue({ data: [] })
  penpalApi.scans.mockResolvedValue({ data: { items: [] } })
  penpalApi.dashboard.mockResolvedValue({
    data: {
      total_findings: 0,
      status_counts: { confirmed: 0, pending: 0 },
      ai_coverage: { coverage_percent: 0 },
    },
  })
})

describe('assessment detail', () => {
  it('confirms authorization with the backend request body', async () => {
    const user = userEvent.setup()
    penpalApi.confirmAuthorization.mockResolvedValue({
      data: { ...assessment, authorization_confirmed: true, status: 'ready' },
    })
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Confirm authorization' }))

    expect(penpalApi.confirmAuthorization).toHaveBeenCalledWith('7')
    expect(await screen.findByText('Authorization confirmed.')).toBeInTheDocument()
  })

  it('confirms authorization by uploading the signed letter', async () => {
    const user = userEvent.setup()
    const withoutLetter = { ...assessment, authorization_file_name: null, authorization_file_size: null }
    penpalApi.getAssessment.mockResolvedValue({ data: withoutLetter })
    penpalApi.uploadAuthorizationDocument.mockResolvedValue({
      data: { ...assessment, authorization_confirmed: true, status: 'ready' },
    })
    const { container } = renderPage()

    expect(await screen.findByText('No signed letter uploaded.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Confirm authorization' })).not.toBeInTheDocument()

    const file = new File(['%PDF-1.7'], 'signed-letter.pdf', { type: 'application/pdf' })
    await user.upload(container.querySelector('input[type="file"]'), file)

    expect(penpalApi.uploadAuthorizationDocument).toHaveBeenCalledWith(7, file)
    expect(penpalApi.confirmAuthorization).not.toHaveBeenCalled()
    expect(await screen.findByText('Authorization confirmed.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /signed-letter\.pdf/ })).toBeInTheDocument()
  })

  it('rejects an unsupported letter file without uploading it', async () => {
    const user = userEvent.setup({ applyAccept: false })
    const { container } = renderPage()
    await screen.findByText('Authorization not confirmed')

    const file = new File(['hello'], 'letter.txt', { type: 'text/plain' })
    await user.upload(container.querySelector('input[type="file"]'), file)

    expect(penpalApi.uploadAuthorizationDocument).not.toHaveBeenCalled()
    expect(await screen.findByRole('alert')).toHaveTextContent('Use a PDF, PNG or JPG file.')
  })

  it('uses the backend scope-check path with the expected payload', async () => {
    const user = userEvent.setup()
    const confirmed = { ...assessment, authorization_confirmed: true }
    penpalApi.getAssessment.mockResolvedValue({ data: confirmed })
    penpalApi.checkScope.mockResolvedValue({
      data: { allowed: true, reasons: [], resolved_ips: [] },
    })
    renderPage()

    const input = await screen.findByPlaceholderText('Dry-run a URL against scope')
    await user.type(input, 'http://target:3000/')
    await user.click(screen.getByRole('button', { name: 'Check' }))

    expect(penpalApi.checkScope).toHaveBeenCalledWith('7', {
      target: 'http://target:3000/',
      tool: 'http_checks',
      ports: [],
    })
    expect(await screen.findByText('Allowed')).toBeInTheDocument()
  })

  it('shows actionable scope rejection guidance', async () => {
    const user = userEvent.setup()
    const confirmed = { ...assessment, authorization_confirmed: true }
    penpalApi.getAssessment.mockResolvedValue({ data: confirmed })
    penpalApi.checkScope.mockResolvedValue({
      data: {
        allowed: false,
        reasons: ['target does not match any in-scope rule (default deny)'],
        guidance: ['Add an in-scope entry covering the scan target.'],
        expected_scope: ['host (example.com)', 'url_prefix (https://example.com/)'],
      },
    })
    renderPage()

    const input = await screen.findByPlaceholderText('Dry-run a URL against scope')
    await user.type(input, 'http://target:3000/')
    await user.click(screen.getByRole('button', { name: 'Check' }))

    expect(await screen.findByText('Blocked')).toBeInTheDocument()
    expect(
      screen.getByText('Add an in-scope entry covering the scan target.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Expected scope: host (example.com) or url_prefix (https://example.com/)',
      ),
    ).toBeInTheDocument()
  })

  it('opens a styled scope-guard modal with backend diagnostics when launching a scan is rejected', async () => {
    const user = userEvent.setup()
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const confirmed = { ...assessment, authorization_confirmed: true }
    penpalApi.getAssessment.mockResolvedValue({ data: confirmed })
    penpalApi.createScan.mockRejectedValue({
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
                  fix: 'Add an in-scope entry covering the scan target. Nmap expects a hostname or IP address. A URL prefix scope entry does not authorize Nmap.',
                },
              ],
              guidance: [
                'Add an in-scope entry covering the scan target. Nmap expects a hostname or IP address. A URL prefix scope entry does not authorize Nmap.',
              ],
              expected_scope: ['host (example.com)', 'ip (10.0.0.5)', 'cidr (10.0.0.0/24)'],
              target_format: 'Nmap expects a hostname or IP address. A URL prefix scope entry does not authorize Nmap.',
            },
          },
        },
      },
    })
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Nmap quick' }))

    expect(alertSpy).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Scan target rejected by the scope guard')).toBeInTheDocument()
    expect(within(dialog).getByText('no_scope_match')).toBeInTheDocument()
    expect(within(dialog).getByText('http://target:3000')).toBeInTheDocument()
    expect(within(dialog).getByText('host (example.com)')).toBeInTheDocument()
    expect(
      within(dialog).getByText(
        'Nmap expects a hostname or IP address. A URL prefix scope entry does not authorize Nmap.',
      ),
    ).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Adjust scope' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByPlaceholderText('target')).toHaveFocus()
    alertSpy.mockRestore()
  })

  it('shows a completion banner with the actual ZAP baseline finding count', async () => {
    const confirmed = { ...assessment, authorization_confirmed: true }
    penpalApi.getAssessment.mockResolvedValue({ data: confirmed })
    penpalApi.scans.mockResolvedValue({
      data: {
        items: [
          {
            id: 46,
            tool: 'zap',
            profile: 'baseline',
            target: 'http://target:3000/',
            status: 'completed',
            progress: 100,
            finding_count: 3,
            parameters: { result_summary: { alerts: 5 } },
          },
        ],
      },
    })
    renderPage()

    expect(await screen.findByText('ZAP Baseline found 3 findings!')).toBeInTheDocument()
  })

  it('shows structured failure details for failed scans', async () => {
    const user = userEvent.setup()
    const confirmed = { ...assessment, authorization_confirmed: true }
    penpalApi.getAssessment.mockResolvedValue({ data: confirmed })
    penpalApi.scans.mockResolvedValue({
      data: {
        items: [
          {
            id: 48,
            tool: 'http_checks',
            profile: 'config_baseline',
            target: 'https://example.test/',
            status: 'failed',
            progress: 10,
            error: 'HTTP request failed for /: ConnectError (Connection refused)',
            failure: {
              code: 'target_unreachable',
              stage: 'config_baseline',
              reason: 'HTTP request failed for /: ConnectError (Connection refused)',
              hint: 'Could not connect to https://example.test/ from the backend container.',
            },
            parameters: {},
          },
        ],
      },
    })
    renderPage()

    expect(
      await screen.findByText('HTTP Config Baseline failed at Config Baseline'),
    ).toBeInTheDocument()
    const alert = screen.getByRole('alert')
    expect(within(alert).getByText(/ConnectError/)).toBeInTheDocument()
    expect(within(alert).getByText(/Could not connect/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'View error details' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Scan failed')).toBeInTheDocument()
    expect(within(dialog).getByText('config_baseline')).toBeInTheDocument()
    expect(within(dialog).getByText('target_unreachable')).toBeInTheDocument()
    expect(within(dialog).getByText('https://example.test/')).toBeInTheDocument()
    expect(
      within(dialog).getByText(/Could not connect to https:\/\/example\.test\//),
    ).toBeInTheDocument()
  })

  it('paginates the scans list', async () => {
    const user = userEvent.setup()
    const makeScan = (id) => ({
      id,
      tool: 'nmap',
      profile: 'quick',
      status: 'completed',
      progress: 100,
    })
    penpalApi.scans.mockImplementation(async (_id, params) => ({
      data: params.page === 2
        ? { items: [makeScan(8)], total: 8, page: 2, page_size: 7 }
        : {
            items: Array.from({ length: 7 }, (_, i) => makeScan(i + 1)),
            total: 8,
            page: 1,
            page_size: 7,
          },
    }))
    renderPage()

    expect(await screen.findByText(/1.7 of 8/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText('#1')).toBeInTheDocument()
    expect(screen.queryByText('#8')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next page' }))

    expect(penpalApi.scans).toHaveBeenCalledWith('7', { page: 2, page_size: 7 })
    expect(await screen.findByText(/8.8 of 8/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText('#8')).toBeInTheDocument()
    expect(screen.queryByText('#1')).not.toBeInTheDocument()
  })

  it('uses a styled confirmation modal to remove a scope rule', async () => {
    const user = userEvent.setup()
    penpalApi.scope.mockResolvedValue({
      data: [{ id: 12, kind: 'host', value: 'target', in_scope: true }],
    })
    penpalApi.deleteScope.mockResolvedValue({})
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Remove' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Remove scope rule')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }))

    expect(penpalApi.deleteScope).toHaveBeenCalledWith('7', 12)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
