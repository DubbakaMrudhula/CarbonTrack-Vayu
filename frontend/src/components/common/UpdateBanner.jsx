import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from './Button';

export default function UpdateBanner() {
  const { t } = useTranslation();
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    const handleUpdate = () => setUpdateAvailable(true);
    window.addEventListener('vayu:pwa-update-available', handleUpdate);
    return () => window.removeEventListener('vayu:pwa-update-available', handleUpdate);
  }, []);

  if (!updateAvailable) return null;

  function handleReload() {
    if (typeof window.__vayuUpdateSW === 'function') {
      window.__vayuUpdateSW(true);
    } else {
      window.location.reload();
    }
  }

  return (
    <div className="pwa-banner pwa-banner-update" role="status" aria-live="polite">
      <span>{t('pwa.updateAvailable')}</span>
      <Button variant="secondary" className="btn-sm" onClick={handleReload}>
        {t('pwa.reload')}
      </Button>
    </div>
  );
}
