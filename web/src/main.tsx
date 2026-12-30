import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary'

const root = document.getElementById('root')!
// The contact details written into the page, kept in case the site crashes.
const basic = root.innerHTML

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary
      fallback={<div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: basic }} />}
    >
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
