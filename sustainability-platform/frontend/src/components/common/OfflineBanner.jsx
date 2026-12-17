import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

export default function OfflineBanner() {
  const { t } = useTranslation();
  const [offline, setOffline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);

    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    window.addEventListener('vayu:network-offline', goOffline);

    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
      window.removeEventListener('vayu:network-offline', goOffline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div className="pwa-banner pwa-banner-offline" role="status" aria-live="polite">
      <span>{t('pwa.offlineBanner')}</span>
    </div>
  );
}
