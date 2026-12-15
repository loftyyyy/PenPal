import { createContext, useContext } from 'react'

/** Assessment context object and hook. The provider lives in AssessmentContext.jsx. */
export const AssessmentContext = createContext(null)

export const ASSESSMENT_STORAGE_KEY = 'penpal_active_assessment'

export function useAssessments() {
  const context = useContext(AssessmentContext)
  if (!context) {
    throw new Error('useAssessments must be used inside AssessmentProvider')
  }
  return context
}
