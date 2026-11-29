import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useAuth } from './AuthContext'
import { penpalApi } from '../services/penpalApi'
import { getErrorMessage } from '../utils/errors'

const STORAGE_KEY = 'penpal_active_assessment'

const AssessmentContext = createContext(null)

export function AssessmentProvider({ children }) {
  const { status } = useAuth()
  const [assessments, setAssessments] = useState([])
  const [assessmentId, setAssessmentId] = useState(() => {
    const stored = Number(localStorage.getItem(STORAGE_KEY))
    return Number.isInteger(stored) && stored > 0 ? stored : null
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    if (status !== 'authenticated') {
      setAssessments([])
      setAssessmentId(null)
      setError('')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const { data } = await penpalApi.listAssessments({ page: 1, page_size: 100 })
      const items = data?.items ?? []
      setAssessments(items)
      setAssessmentId((current) => {
        const exists = items.some((item) => item.id === current)
        const next = exists ? current : (items[0]?.id ?? null)
        if (next) localStorage.setItem(STORAGE_KEY, String(next))
        else localStorage.removeItem(STORAGE_KEY)
        return next
      })
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [status])

  useEffect(() => {
    refresh()
  }, [refresh])

  const selectAssessment = useCallback((id) => {
    const numeric = Number(id)
    if (!Number.isInteger(numeric) || numeric <= 0) return
    setAssessmentId(numeric)
    localStorage.setItem(STORAGE_KEY, String(numeric))
  }, [])

  const selectedAssessment = useMemo(
    () => assessments.find((item) => item.id === assessmentId) ?? null,
    [assessments, assessmentId],
  )

  const value = useMemo(
    () => ({
      assessments,
      assessmentId,
      selectedAssessment,
      loading,
      error,
      selectAssessment,
      refresh,
    }),
    [assessments, assessmentId, selectedAssessment, loading, error, selectAssessment, refresh],
  )

  return (
    <AssessmentContext.Provider value={value}>{children}</AssessmentContext.Provider>
  )
}

export function useAssessments() {
  const context = useContext(AssessmentContext)
  if (!context) {
    throw new Error('useAssessments must be used inside AssessmentProvider')
  }
  return context
}
