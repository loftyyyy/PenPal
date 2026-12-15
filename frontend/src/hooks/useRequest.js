import { useCallback, useEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../utils/errors'

/**
 * Loads data for a request key and keeps it in sync.
 *
 *   const { data, error, loading, reload, setData } = useRequest(
 *     assessmentId ? `recon:${assessmentId}` : null,
 *     () => penpalApi.recon(assessmentId).then((r) => r.data),
 *   )
 *
 * - `key` identifies the request; when it changes the fetcher runs again.
 *   Pass null to skip the request (data is then undefined and loading false).
 * - State is only written when a response arrives, and a response for an old
 *   key is ignored, so a slow earlier request can never overwrite a newer one.
 * - `loading` is derived (no result yet for the current key), not stored.
 */
export default function useRequest(key, fetcher) {
  const [result, setResult] = useState({ key: null, data: undefined, error: '' })
  const [nonce, setNonce] = useState(0)
  const fetcherRef = useRef(fetcher)
  useEffect(() => { fetcherRef.current = fetcher })

  const requestKey = key == null ? null : `${key}#${nonce}`

  useEffect(() => {
    if (requestKey == null) return undefined
    let current = true
    Promise.resolve()
      .then(() => fetcherRef.current())
      .then(
        (data) => { if (current) setResult({ key: requestKey, data, error: '' }) },
        (err) => { if (current) setResult({ key: requestKey, data: undefined, error: getErrorMessage(err) }) },
      )
    return () => { current = false }
  }, [requestKey])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  const setData = useCallback(
    (update) => setResult((prev) => ({ ...prev, data: typeof update === 'function' ? update(prev.data) : update })),
    [],
  )

  const settled = requestKey != null && result.key === requestKey
  return {
    data: settled ? result.data : undefined,
    error: settled ? result.error : '',
    loading: requestKey != null && !settled,
    reload,
    setData,
  }
}
