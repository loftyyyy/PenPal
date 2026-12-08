import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { AssessmentProvider } from './context/AssessmentContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <AssessmentProvider>
          <App />
        </AssessmentProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
