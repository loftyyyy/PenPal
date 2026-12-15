export function effectiveSeverity(finding) {
  return finding.final_severity ?? finding.ai_suggested_severity ?? finding.tool_severity ?? null
}

export function labelize(value) {
  return String(value ?? '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

const SOURCE_LABELS = {
  manual: 'Manual',
  zap: 'ZAP',
  nmap: 'Nmap',
  whatweb: 'WhatWeb',
  http_checks: 'HTTP checks',
}

export const SOURCES = Object.keys(SOURCE_LABELS)

export function sourceLabel(value) {
  return SOURCE_LABELS[value] ?? labelize(value)
}
