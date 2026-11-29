import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

let deferredPrompt = null;
const subscribers = new Set();

function notifySubscribers() {
  subscribers.forEach((cb) => cb(Boolean(deferredPrompt)));
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    notifySubscribers();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notifySubscribers();
  });
}

export default function InstallPrompt({ variant = 'button', onComplete }) {
  const { t } = useTranslation();
  const [available, setAvailable] = useState(Boolean(deferredPrompt));

  useEffect(() => {
    const cb = (val) => setAvailable(val);
    subscribers.add(cb);
    setAvailable(Boolean(deferredPrompt));
    return () => subscribers.delete(cb);
  }, []);

  if (!available) return null;

  async function handleInstall() {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } finally {
      deferredPrompt = null;
      notifySubscribers();
      if (onComplete) onComplete();
    }
  }

  if (variant === 'menu-item') {
    return (
      <button
        type="button"
        className="user-menu-item"
        role="menuitem"
        onClick={handleInstall}
      >
        <span>{t('pwa.installApp')}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm"
      onClick={handleInstall}
    >
      {t('pwa.installApp')}
    </button>
  );
}
