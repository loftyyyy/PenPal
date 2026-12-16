import api from './api'

// Single source of truth for backend paths and request field names.
export const penpalApi = {
  listAssessments(params) {
    return api.get('/assessments', { params })
  },
  getAssessment(id) {
    return api.get(`/assessments/${id}`)
  },
  createAssessment(payload) {
    return api.post('/assessments', payload)
  },
  updateAssessment(id, payload) {
    return api.patch(`/assessments/${id}`, payload)
  },
  confirmAuthorization(id, note = null) {
    return api.post(`/assessments/${id}/confirm-authorization`, { note })
  },
  archiveAssessment(id) {
    return api.post(`/assessments/${id}/archive`)
  },
  uploadAuthorizationDocument(id, file) {
    const body = new FormData()
    body.append('file', file)
    // A non-JSON content type stops axios from turning the FormData into JSON;
    // the browser then sets the multipart boundary itself.
    return api.post(`/assessments/${id}/authorization-document`, body, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  downloadAuthorizationDocument(id) {
    return api.get(`/assessments/${id}/authorization-document`, { responseType: 'blob' })
  },

  scope(id, params) {
    return api.get(`/assessments/${id}/scope-items`, { params })
  },
  addScope(id, payload) {
    return api.post(`/assessments/${id}/scope-items`, payload)
  },
  deleteScope(id, itemId) {
    return api.delete(`/assessments/${id}/scope-items/${itemId}`)
  },
  checkScope(id, payload) {
    return api.post(`/assessments/${id}/scope/check`, payload)
  },

  scans(id, params) {
    return api.get(`/assessments/${id}/scans`, { params })
  },
  getScan(scanId) {
    return api.get(`/scans/${scanId}`)
  },
  createScan(id, payload) {
    return api.post(`/assessments/${id}/scans`, payload)
  },
  cancelScan(scanId) {
    return api.post(`/scans/${scanId}/cancel`)
  },

  dashboard(id) {
    return api.get(`/assessments/${id}/dashboard`)
  },
  findings(id, params) {
    return api.get(`/assessments/${id}/findings`, { params })
  },
  finding(findingId) {
    return api.get(`/findings/${findingId}`)
  },
  createFinding(id, payload) {
    return api.post(`/assessments/${id}/findings`, payload)
  },
  verifyFinding(findingId, payload) {
    return api.patch(`/findings/${findingId}/verify`, payload)
  },
  evidence(findingId) {
    return api.get(`/findings/${findingId}/evidence`)
  },
  analyses(findingId) {
    return api.get(`/findings/${findingId}/ai-analyses`)
  },
  analyzeFinding(findingId, force = false) {
    return api.post(`/findings/${findingId}/analyze`, null, { params: { force } })
  },
  aiStatus(id) {
    return api.get(`/assessments/${id}/ai-status`)
  },
  bulkAnalyze(id, payload) {
    return api.post(`/assessments/${id}/analyze`, payload)
  },
  summary(id) {
    return api.get(`/assessments/${id}/summary`)
  },
  generateSummary(id, force = false) {
    return api.post(`/assessments/${id}/summary/generate`, null, { params: { force } })
  },
  editSummary(summaryId, text) {
    return api.patch(`/summaries/${summaryId}`, { text })
  },
  approveSummary(summaryId) {
    return api.post(`/summaries/${summaryId}/approve`)
  },

  recon(id) {
    return api.get(`/assessments/${id}/recon`)
  },
  audit(id, params) {
    return api.get(`/assessments/${id}/audit-log`, { params })
  },
  severityMatrix() {
    return api.get('/meta/severity-matrix')
  },

  reports(id, params) {
    return api.get(`/assessments/${id}/reports`, { params })
  },
  createReport(id, format) {
    return api.post(`/assessments/${id}/reports`, { format })
  },
  downloadReport(reportId) {
    return api.get(`/reports/${reportId}/download`, { responseType: 'blob' })
  },

  users(params) {
    return api.get('/users', { params })
  },
  createUser(payload) {
    return api.post('/users', payload)
  },
  updateUser(userId, payload) {
    return api.patch(`/users/${userId}`, payload)
  },
}
