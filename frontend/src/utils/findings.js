export function effectiveSeverity(finding) {
  return finding.final_severity ?? finding.ai_suggested_severity ?? finding.tool_severity ?? null
}

export function labelize(value) {
  return String(value ?? '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase())
}
