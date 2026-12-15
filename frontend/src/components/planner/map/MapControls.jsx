import React from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../../common/Button';

export default function MapControls({
  tilesEnabled = true,
  tilesConsented = false,
  useTiles = false,
  attribution = 'OpenStreetMap contributors',
  onRequestTiles,
  onUseSimple,
  onRevokeConsent
}) {
  const { t } = useTranslation();

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '10px',
        padding: '10px 12px',
        border: '1px solid var(--color-border)',
        borderRadius: '4px',
        backgroundColor: 'var(--color-surface)',
        fontSize: '12.5px'
      }}
    >
      <span style={{ color: 'var(--color-text-muted)' }}>
        {t('tripmap.attributionLabel')}: {attribution}
      </span>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
        {tilesEnabled && (
          <>
            {useTiles ? (
              <Button type="button" variant="secondary" onClick={onUseSimple}>
                {t('tripmap.useSimpleMap')}
              </Button>
            ) : (
              <Button type="button" variant="secondary" onClick={onRequestTiles}>
                {t('tripmap.showMapTiles')}
              </Button>
            )}
            {tilesConsented && (
              <Button type="button" variant="secondary" onClick={onRevokeConsent}>
                {t('tripmap.turnOffTiles')}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
