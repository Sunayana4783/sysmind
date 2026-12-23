import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
// deploy-trigger: 20261222-final

// ── Pre-warm AI backend the instant the app loads ─────────────────────────────
// Render free tier sleeps after 15 min — this ping fires on first page load
// so by the time user navigates to Weekly Quiz, the server is already warm.
const AI_URL = import.meta.env.VITE_AI_API_URL || 'http://localhost:8000';
fetch(`${AI_URL}/ping`, { method: 'GET' }).catch(() => {});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
