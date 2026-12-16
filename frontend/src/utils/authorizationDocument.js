// Signed authorization letter: the backend accepts these types up to MAX_UPLOAD_BYTES (5 MB by default).
export const AUTH_DOC_ACCEPT = '.pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg'
export const AUTH_DOC_MAX_BYTES = 5 * 1024 * 1024
const EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg']

export function validateAuthorizationFile(file) {
  if (!file) return 'Choose the signed authorization letter.'
  const name = file.name.toLowerCase()
  if (!EXTENSIONS.some((extension) => name.endsWith(extension))) {
    return 'Use a PDF, PNG or JPG file.'
  }
  if (file.size === 0) return 'The file is empty.'
  if (file.size > AUTH_DOC_MAX_BYTES) return 'The file is larger than 5 MB.'
  return ''
}

export function formatBytes(bytes) {
  if (bytes == null) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
