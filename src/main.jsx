import './dark-contrast-fix.css';
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
// Full layout rules are required for login, OTP, header, sidebar and every workspace.
import './yellaride-reference-base.css'
import './layouts/referenceTheme.css'
import './yellaride-all-pages.css'
import './yellaride-contrast-fix.css'
import './yellaride-admin-final.css'
import { applyTheme, getThemePref, watchSystemTheme } from './config/theme'
applyTheme(getThemePref())
watchSystemTheme()
createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)

import './yellaride-reference-v2.css'

import './yellaride-layout-reference.css';

// Final, shared dark-theme contrast guard for present and future workspace pages.
import './yellaride-dark-theme-guard.css';

// Shared spacing, typography and responsive login refinements.
import "./yellaride-ui-polish.css";
