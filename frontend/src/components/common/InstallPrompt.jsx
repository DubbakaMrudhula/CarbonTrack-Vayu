import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getInstallSnapshot,
  subscribeInstallState,
  promptAppInstall
} from '../../pwa/installState';

export default function InstallPrompt({ variant = 'button', onComplete }) {
  const { t } = useTranslation();
  const [installState, setInstallState] = useState(getInstallSnapshot);

  useEffect(() => {
    return subscribeInstallState(setInstallState);
  }, []);

  async function handleInstall() {
    await promptAppInstall();
    if (onComplete) onComplete();
  }

  if (variant === 'menu-item') {
    if (!installState.canPrompt) return null;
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

  if (installState.canPrompt) {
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

  if (variant === 'settings') {
    return (
      <p className="section-note" role="status" style={{ margin: 0 }}>
        {installState.isStandalone ? t('pwa.alreadyInstalled') : t('pwa.installManualHint')}
      </p>
    );
  }

  return null;
}
