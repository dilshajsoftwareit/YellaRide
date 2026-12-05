import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import './theme-peacock.css'
import { applyTheme, getThemePref, watchSystemTheme } from './config/theme'

// Apply the saved appearance before the first paint
applyTheme(getThemePref())
watchSystemTheme()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
