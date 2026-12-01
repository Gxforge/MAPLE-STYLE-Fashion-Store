import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// The splash is independent of network speed, and never blocks the admin panel.
const splash = document.getElementById('maple-splash');
if (splash) {
  const isAdmin = window.location.pathname.toLowerCase().startsWith('/admin');
  const remaining = Math.max(0, 4350 - performance.now());
  window.setTimeout(() => splash.remove(), isAdmin ? 0 : remaining);
}
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
