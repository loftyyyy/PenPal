import { useRef, useState } from 'react'
import { FileText, Loader2, Upload } from 'lucide-react'
import { penpalApi } from '../../services/penpalApi'
import { getErrorMessage } from '../../utils/errors'
import { AUTH_DOC_ACCEPT, formatBytes, validateAuthorizationFile } from '../../utils/authorizationDocument'

/**
 * The signed authorization letter: shows it, downloads it, uploads or replaces it.
 * Uploading confirms authorization on the backend. `inputRef` lets the page open the picker.
 */
export default function AuthorizationDocument({ assessment, onUploaded, initialError = '', inputRef: externalRef }) {
  const ownRef = useRef(null)
  const inputRef = externalRef ?? ownRef
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState(initialError)

  const hasDocument = Boolean(assessment.authorization_file_name)
  const archived = assessment.status === 'archived'

  const upload = async (file) => {
    setUploading(true)
    setError('')
    try {
      const { data } = await penpalApi.uploadAuthorizationDocument(assessment.id, file)
      await onUploaded(data)
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setUploading(false)
    }
  }

  const chooseFile = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const problem = validateAuthorizationFile(file)
    if (problem) {
      setError(problem)
      return
    }
    upload(file)
  }

  const download = async () => {
    setError('')
    try {
      const response = await penpalApi.downloadAuthorizationDocument(assessment.id)
      const url = URL.createObjectURL(response.data)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = assessment.authorization_file_name
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      setError(getErrorMessage(e))
    }
  }

  return (
    <div className="min-w-0">
      <div className="flex min-w-0 items-center gap-2">
        {hasDocument ? (
          <button
            type="button"
            onClick={download}
            data-variant="ghost"
            title="Download the authorization letter"
            className="min-w-0"
          >
            <FileText aria-hidden="true" />
            <span className="truncate">{assessment.authorization_file_name}</span>
            <span className="shrink-0 text-text-muted">{formatBytes(assessment.authorization_file_size)}</span>
          </button>
        ) : (
          <span className="text-text-muted">No signed letter uploaded.</span>
        )}
        {!archived && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept={AUTH_DOC_ACCEPT}
              onChange={chooseFile}
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              data-variant="ghost"
              aria-label={hasDocument ? 'Replace authorization letter' : 'Upload authorization letter'}
              title={uploading ? 'Uploading…' : hasDocument ? 'Replace letter' : 'Upload letter'}
              className="ml-auto shrink-0"
            >
              {uploading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Upload aria-hidden="true" />}
            </button>
          </>
        )}
      </div>
      {error && <p role="alert" className="mt-1 text-danger">{error}</p>}

    </div>
  )
}
