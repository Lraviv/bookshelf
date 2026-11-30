import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { captureShareTarget } from './share'
import { requestPersistentStorage } from './api/db'
import { applyTheme, watchSystemTheme } from './theme'

applyTheme()
watchSystemTheme()
captureShareTarget()
// Ask the browser to keep our IndexedDB data (granted automatically for installed PWAs on most browsers).
void requestPersistentStorage()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
