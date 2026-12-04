import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Remove the splash only after its own exit animation, never while the name is being drawn.
const splash = document.getElementById('maple-splash');
if (splash) {
  const isAdmin = window.location.pathname.toLowerCase().startsWith('/admin');
  if (isAdmin) splash.remove();
  else {
    splash.addEventListener('animationend', (event) => {
      if (event.target === splash && event.animationName === 'splash-end') splash.remove();
    });
    // The CSS already hides the overlay if the app cannot start; this is cleanup only.
    window.setTimeout(() => splash.remove(), 6500);
  }
}
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
