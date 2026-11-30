import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./api', () => ({
  default: {
    get: vi.fn(() => Promise.resolve({ data: {} })),
    post: vi.fn(() => Promise.resolve({ data: {} })),
    patch: vi.fn(() => Promise.resolve({ data: {} })),
    delete: vi.fn(() => Promise.resolve({ data: {} })),
  },
}))

import api from './api'
import { penpalApi } from './penpalApi'

beforeEach(() => {
  vi.clearAllMocks()
})

describe('penpalApi backend contract', () => {
  it('uses assessment-scoped dashboard and findings paths', async () => {
    await penpalApi.dashboard(7)
    expect(api.get).toHaveBeenCalledWith('/assessments/7/dashboard')

    await penpalApi.findings(7, { page: 2, page_size: 15, q: 'csp' })
    expect(api.get).toHaveBeenCalledWith('/assessments/7/findings', {
      params: { page: 2, page_size: 15, q: 'csp' },
    })
  })

  it('confirms authorization with a JSON body', async () => {
    await penpalApi.confirmAuthorization(7)
    expect(api.post).toHaveBeenCalledWith(
      '/assessments/7/confirm-authorization',
      { note: null },
    )
  })

  it('uses scope check and scan request contracts', async () => {
    await penpalApi.checkScope(7, {
      target: 'http://target:3000/',
      tool: 'http_checks',
      ports: [3000],
    })
    expect(api.post).toHaveBeenCalledWith('/assessments/7/scope/check', {
      target: 'http://target:3000/',
      tool: 'http_checks',
      ports: [3000],
    })

    await penpalApi.createScan(7, {
      tool: 'zap',
      profile: 'baseline',
      target: 'http://target:3000/',
    })
    expect(api.post).toHaveBeenCalledWith('/assessments/7/scans', {
      tool: 'zap',
      profile: 'baseline',
      target: 'http://target:3000/',
    })
  })

  it('creates and verifies findings with backend field names', async () => {
    await penpalApi.createFinding(7, {
      title: 'Staff can open user management',
      severity: 'high',
      category: 'access_control',
    })
    expect(api.post).toHaveBeenCalledWith('/assessments/7/findings', {
      title: 'Staff can open user management',
      severity: 'high',
      category: 'access_control',
    })

    await penpalApi.verifyFinding(9, {
      decision: 'confirmed',
      likelihood: 4,
      impact: 5,
      final_remediation: 'Enforce role checks.',
    })
    expect(api.patch).toHaveBeenCalledWith('/findings/9/verify', {
      decision: 'confirmed',
      likelihood: 4,
      impact: 5,
      final_remediation: 'Enforce role checks.',
    })
  })

  it('uses assessment-scoped report paths and format body', async () => {
    await penpalApi.reports(7, { page: 1, page_size: 20 })
    expect(api.get).toHaveBeenCalledWith('/assessments/7/reports', {
      params: { page: 1, page_size: 20 },
    })

    await penpalApi.createReport(7, 'pdf')
    expect(api.post).toHaveBeenCalledWith('/assessments/7/reports', {
      format: 'pdf',
    })
  })

  it('uses the severity matrix metadata endpoint', async () => {
    await penpalApi.severityMatrix()
    expect(api.get).toHaveBeenCalledWith('/meta/severity-matrix')
  })

  it('uses valid assessment creation field names', async () => {
    const payload = {
      name: 'LSRS',
      target_name: 'LSRS',
      target_base_url: 'http://target:3000',
      owner_name: 'LSRS owners',
      authorization_reference: 'letter.pdf',
      selected_categories: ['access_control'],
    }
    await penpalApi.createAssessment(payload)
    expect(api.post).toHaveBeenCalledWith('/assessments', payload)
  })

  it('uses assessment-scoped recon, audit, AI and summary paths', async () => {
    await penpalApi.recon(7)
    expect(api.get).toHaveBeenCalledWith('/assessments/7/recon')

    await penpalApi.audit(7, { page: 1, page_size: 20 })
    expect(api.get).toHaveBeenCalledWith('/assessments/7/audit-log', {
      params: { page: 1, page_size: 20 },
    })

    await penpalApi.aiStatus(7)
    expect(api.get).toHaveBeenCalledWith('/assessments/7/ai-status')

    await penpalApi.bulkAnalyze(7, { only_unanalyzed: true })
    expect(api.post).toHaveBeenCalledWith('/assessments/7/analyze', {
      only_unanalyzed: true,
    })

    await penpalApi.summary(7)
    expect(api.get).toHaveBeenCalledWith('/assessments/7/summary')

    await penpalApi.generateSummary(7)
    expect(api.post).toHaveBeenCalledWith('/assessments/7/summary/generate', null, {
      params: { force: false },
    })

    await penpalApi.editSummary(3, 'Reviewed text')
    expect(api.patch).toHaveBeenCalledWith('/summaries/3', { text: 'Reviewed text' })

    await penpalApi.approveSummary(3)
    expect(api.post).toHaveBeenCalledWith('/summaries/3/approve')
  })
})
