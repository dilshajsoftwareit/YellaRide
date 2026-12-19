import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/global.css';
import App from './App.jsx';
import './styles/dark.css';
import './styles/responsive.css';

// Ensure iOS Safari / WebView enables viewport-fit=cover for safe-area insets even if index.html is unchanged
const viewportMeta = document.querySelector('meta[name="viewport"]');
if (viewportMeta) {
  const content = viewportMeta.getAttribute('content') || '';
  if (!content.includes('viewport-fit=cover')) {
    viewportMeta.setAttribute(
      'content',
      `${content ? `${content}, ` : 'width=device-width, initial-scale=1.0, '}viewport-fit=cover`
    );
  }
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
