import React from 'react';
import ReactDOM from 'react-dom/client';
import { installTranslateDomGuard } from './utils/translateDomGuard';
import './pwa/installState';
import './i18n';
import './styles/variables.css';
import './styles/global.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/fun.css';
import App from './App';

installTranslateDomGuard();

if (
  typeof window !== 'undefined' &&
  import.meta.env.MODE !== 'test' &&
  'serviceWorker' in navigator
) {
  import('virtual:pwa-register')
    .then(({ registerSW }) => {
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          window.__vayuUpdateSW = updateSW;
          window.dispatchEvent(new CustomEvent('vayu:pwa-update-available'));
        }
      });
      window.__vayuUpdateSW = updateSW;
    })
    .catch(() => {
      // Ignore if PWA service worker is unavailable
    });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
