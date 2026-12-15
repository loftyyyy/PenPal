import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from './auth'
import { AssessmentContext, ASSESSMENT_STORAGE_KEY as STORAGE_KEY } from './assessments'
import { penpalApi } from '../services/penpalApi'
import { getErrorMessage } from '../utils/errors'

const EMPTY = { items: [], error: '', loaded: false }

export function AssessmentProvider({ children }) {
  const { status } = useAuth()
  const authenticated = status === 'authenticated'
  const [list, setList] = useState(EMPTY)
  const [refreshing, setRefreshing] = useState(false)
  const [storedId, setStoredId] = useState(() => {
    const stored = Number(localStorage.getItem(STORAGE_KEY))
    return Number.isInteger(stored) && stored > 0 ? stored : null
  })

  // Every state update happens after the request returns.
  const load = useCallback(async () => {
    try {
      const { data } = await penpalApi.listAssessments({ page: 1, page_size: 100 })
      const items = data?.items ?? []
      setList({ items, error: '', loaded: true })
      setStoredId((current) => {
        const exists = items.some((item) => item.id === current)
        const next = exists ? current : (items[0]?.id ?? null)
        if (next) localStorage.setItem(STORAGE_KEY, String(next))
        else localStorage.removeItem(STORAGE_KEY)
        return next
      })
    } catch (err) {
      setList((prev) => ({ ...prev, error: getErrorMessage(err), loaded: true }))
    }
  }, [])

  useEffect(() => {
    if (!authenticated) return undefined
    load()
    // Signing out drops the list so the next account starts clean.
    return () => setList(EMPTY)
  }, [authenticated, load])

  // Manual reload (e.g. after creating an assessment); awaitable.
  const refresh = useCallback(async () => {
    if (!authenticated) return
    setRefreshing(true)
    try {
      await load()
    } finally {
      setRefreshing(false)
    }
  }, [authenticated, load])

  const selectAssessment = useCallback((id) => {
    const numeric = Number(id)
    if (!Number.isInteger(numeric) || numeric <= 0) return
    setStoredId(numeric)
    localStorage.setItem(STORAGE_KEY, String(numeric))
  }, [])

  const assessments = authenticated ? list.items : EMPTY.items
  const assessmentId = authenticated ? storedId : null
  const loading = authenticated && (!list.loaded || refreshing)
  const error = authenticated ? list.error : ''

  const selectedAssessment = useMemo(
    () => assessments.find((item) => item.id === assessmentId) ?? null,
    [assessments, assessmentId],
  )

  const value = useMemo(
    () => ({ assessments, assessmentId, selectedAssessment, loading, error, selectAssessment, refresh }),
    [assessments, assessmentId, selectedAssessment, loading, error, selectAssessment, refresh],
  )

  return <AssessmentContext.Provider value={value}>{children}</AssessmentContext.Provider>
}
