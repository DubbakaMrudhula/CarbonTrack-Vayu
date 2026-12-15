import React, { useEffect, useState, useMemo, useCallback, Suspense, lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import geoService from '../../api/geoService';
import emissionFactorService from '../../api/emissionFactorService';
import Button from '../common/Button';
import Alert from '../common/Alert';
import Spinner from '../common/Spinner';
import Modal from '../common/Modal';
import SimpleRouteView from './map/SimpleRouteView';
import MapControls from './map/MapControls';
import {
  resolveTripModeStrategy,
  validateManualDistance,
  computeTripSummary
} from '../../utils/tripModes';
import {
  formatCO2e,
  formatNumber,
  getLocalizedDisplayName
} from '../../utils/formatters';

const TripMapView = lazy(() => import('./map/TripMapView'));
const TILE_CONSENT_KEY = 'vayu.maptiles';

function readTileConsent() {
  try {
    return window.localStorage.getItem(TILE_CONSENT_KEY) === '1';
  } catch {
    return false;
  }
}

function writeTileConsent(accepted) {
  try {
    if (accepted) {
      window.localStorage.setItem(TILE_CONSENT_KEY, '1');
    } else {
      window.localStorage.removeItem(TILE_CONSENT_KEY);
    }
  } catch {
    // Ignore storage limits
  }
}

export default function TripMapTab({
  geoConfig = null,
  onSwitchToCompare,
  onSwitchToWhatIf
}) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const tilesEnabled = import.meta.env.VITE_TILES_ENABLED !== 'false';
  const [tilesConsented, setTilesConsented] = useState(readTileConsent);
  const [useTiles, setUseTiles] = useState(false);
  const [consentModalOpen, setConsentModalOpen] = useState(false);

  const [factors, setFactors] = useState([]);
  const [factorsLoading, setFactorsLoading] = useState(true);
  const [selectedFactorKey, setSelectedFactorKey] = useState('');

  const [originQuery, setOriginQuery] = useState('');
  const [originResults, setOriginResults] = useState([]);
  const [originSearching, setOriginSearching] = useState(false);
  const [originPlace, setOriginPlace] = useState(null);

  const [destQuery, setDestQuery] = useState('');
  const [destResults, setDestResults] = useState([]);
  const [destSearching, setDestSearching] = useState(false);
  const [destPlace, setDestPlace] = useState(null);

  const [manualDistance, setManualDistance] = useState('');
  const [roundTrip, setRoundTrip] = useState(false);

  const [routeLoading, setRouteLoading] = useState(false);
  const [routeData, setRouteData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setFactorsLoading(true);
    emissionFactorService.getFactors()
      .then((list) => {
        if (!active) return;
        const transport = (Array.isArray(list) ? list : []).filter(
          (f) => f.category === 'TRANSPORTATION' && f.active !== false
        );
        setFactors(transport);
        const preferred = transport.find((f) => f.activityType === 'CAR_PETROL') || transport[0];
        if (preferred) {
          setSelectedFactorKey(`${preferred.activityType}||${preferred.unit}`);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setFactorsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const groupedFactors = useMemo(() => {
    const map = {};
    factors.forEach((f) => {
      const grp = f.modeGroup || 'General';
      if (!map[grp]) map[grp] = [];
      map[grp].push(f);
    });
    return map;
  }, [factors]);

  const selectedFactor = useMemo(() => {
    if (!selectedFactorKey) return null;
    const [type, unit] = selectedFactorKey.split('||');
    return factors.find((f) => f.activityType === type && f.unit === unit) || null;
  }, [factors, selectedFactorKey]);

  const strategyInfo = useMemo(() => resolveTripModeStrategy(selectedFactor), [selectedFactor]);
  const isManual = strategyInfo.strategy === 'MANUAL';
  const isStraightLine = strategyInfo.strategy === 'STRAIGHT_LINE';

  const formatGeoError = useCallback((err) => {
    const code = err?.code;
    if (code) {
      const key = `geo.${code}`;
      const translated = t(key, '');
      if (translated) return translated;
    }
    return err?.message || t('errors.generic');
  }, [t]);

  async function handleSearchPlace(side, e) {
    e.preventDefault();
    const q = (side === 'origin' ? originQuery : destQuery).trim();
    if (q.length < 2) {
      setError(t('geo.INVALID_QUERY'));
      return;
    }
    setError('');
    if (side === 'origin') {
      setOriginSearching(true);
      setOriginResults([]);
    } else {
      setDestSearching(true);
      setDestResults([]);
    }
    try {
      const res = await geoService.search(q);
      const list = Array.isArray(res) ? res : [];
      if (side === 'origin') setOriginResults(list);
      else setDestResults(list);
      if (list.length === 0) {
        setError(t('tripmap.noPlaceMatches'));
      }
    } catch (err) {
      setError(formatGeoError(err));
    } finally {
      if (side === 'origin') setOriginSearching(false);
      else setDestSearching(false);
    }
  }

  function handleSelectPlace(side, item) {
    setError('');
    if (side === 'origin') {
      setOriginPlace(item);
      setOriginQuery(item.displayName);
      setOriginResults([]);
    } else {
      setDestPlace(item);
      setDestQuery(item.displayName);
      setDestResults([]);
    }
  }

  function handleSwapPlaces() {
    const prevOrigin = originPlace;
    const prevDest = destPlace;
    const prevOriginQ = originQuery;
    const prevDestQ = destQuery;
    setOriginPlace(prevDest);
    setDestPlace(prevOrigin);
    setOriginQuery(prevDestQ);
    setDestQuery(prevOriginQ);
    setOriginResults([]);
    setDestResults([]);
    setRouteData(null);
  }

  const calculateRoute = useCallback(async (from, to, strat) => {
    if (!from || !to || strat === 'MANUAL') return;
    setRouteLoading(true);
    setError('');
    try {
      const payload = {
        fromLat: Number(from.lat),
        fromLon: Number(from.lon),
        toLat: Number(to.lat),
        toLon: Number(to.lon)
      };
      const res = strat === 'STRAIGHT_LINE'
        ? await geoService.getStraightLine(payload)
        : await geoService.getRoute({ ...payload, profile: strat });
      setRouteData(res);
    } catch (err) {
      setRouteData(null);
      setError(formatGeoError(err));
    } finally {
      setRouteLoading(false);
    }
  }, [formatGeoError]);

  useEffect(() => {
    if (isManual) {
      setRouteData(null);
      return;
    }
    if (originPlace && destPlace) {
      calculateRoute(originPlace, destPlace, strategyInfo.strategy);
    } else {
      setRouteData(null);
    }
  }, [isManual, originPlace, destPlace, strategyInfo.strategy, calculateRoute]);

  const manualCheck = useMemo(() => {
    if (!isManual) return { valid: false, errorKey: null, value: 0 };
    if (!manualDistance) return { valid: false, errorKey: null, value: 0 };
    return validateManualDistance(manualDistance, Number(selectedFactor?.maxQuantity || 20000));
  }, [isManual, manualDistance, selectedFactor]);

  const summary = useMemo(() => {
    if (isManual) {
      if (!manualCheck.valid) return null;
      return computeTripSummary({
        oneWayKm: manualCheck.value,
        roundTrip,
        factorKgCo2e: selectedFactor?.factorKgCo2e || 0
      });
    }
    if (!routeData || routeData.distanceKm === undefined || routeData.distanceKm === null) {
      return null;
    }
    return computeTripSummary({
      oneWayKm: Number(routeData.distanceKm),
      roundTrip,
      factorKgCo2e: selectedFactor?.factorKgCo2e || 0
    });
  }, [isManual, manualCheck, routeData, roundTrip, selectedFactor]);

  function handleRequestTiles() {
    if (tilesConsented) {
      setUseTiles(true);
    } else {
      setConsentModalOpen(true);
    }
  }

  function handleAcceptTilesConsent() {
    writeTileConsent(true);
    setTilesConsented(true);
    setUseTiles(true);
    setConsentModalOpen(false);
  }

  function handleRevokeTilesConsent() {
    writeTileConsent(false);
    setTilesConsented(false);
    setUseTiles(false);
  }

  if (factorsLoading) {
    return <Spinner label={t('common.loading')} />;
  }

  const attributionText = geoConfig?.attribution || 'OpenStreetMap contributors';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="studio-panel" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px', alignItems: 'end' }}>
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" htmlFor="tripmap-mode-select">
              {t('tripmap.modeLabel')}
            </label>
            <select
              id="tripmap-mode-select"
              className="form-select"
              value={selectedFactorKey}
              onChange={(e) => {
                setSelectedFactorKey(e.target.value);
                setError('');
              }}
            >
              {Object.entries(groupedFactors).map(([group, list]) => (
                <optgroup key={group} label={group}>
                  {list.map((f) => (
                    <option key={`${f.activityType}||${f.unit}`} value={`${f.activityType}||${f.unit}`}>
                      {getLocalizedDisplayName(f, i18n.language)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13.5px', paddingBottom: '8px' }}>
            <input
              type="checkbox"
              checked={roundTrip}
              onChange={(e) => setRoundTrip(e.target.checked)}
            />
            <span>{t('tripmap.roundTrip')}</span>
          </label>
        </div>

        <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
          {t(strategyInfo.noteKey)}
        </p>

        {isManual ? (
          <div className="form-group" style={{ margin: 0, maxWidth: '280px' }}>
            <label className="form-label" htmlFor="tripmap-manual-distance">
              {t('tripmap.manualDistanceLabel')}
            </label>
            <input
              id="tripmap-manual-distance"
              type="number"
              step="0.01"
              min="0.01"
              max={Number(selectedFactor?.maxQuantity || 20000)}
              className="form-input"
              value={manualDistance}
              onChange={(e) => setManualDistance(e.target.value)}
              placeholder="e.g. 18.5"
            />
            {manualDistance && manualCheck.errorKey && (
              <p className="field-error" style={{ margin: '4px 0 0 0' }}>{t(manualCheck.errorKey)}</p>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
            <div>
              <form onSubmit={(e) => handleSearchPlace('origin', e)} style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
                <div className="form-group" style={{ margin: 0, flex: 1 }}>
                  <label className="form-label" htmlFor="tripmap-origin-input">{t('tripmap.originLabel')}</label>
                  <input
                    id="tripmap-origin-input"
                    type="text"
                    className="form-input"
                    value={originQuery}
                    onChange={(e) => setOriginQuery(e.target.value)}
                    placeholder={t('tripmap.placePlaceholder')}
                  />
                </div>
                <Button type="submit" variant="secondary" disabled={originSearching}>
                  {originSearching ? t('common.loading') : t('tripmap.searchBtn')}
                </Button>
              </form>
              {originPlace && (
                <div style={{ marginTop: '4px', fontSize: '12px', color: 'var(--color-green-800)' }}>
                  {t('tripmap.selectedPlace')}: {originPlace.displayName}
                </div>
              )}
              {originResults.length > 0 && (
                <ul role="listbox" aria-label={t('tripmap.originResultsAria')} style={{ margin: '6px 0 0 0', padding: 0, listStyle: 'none', border: '1px solid var(--color-border)', borderRadius: '4px' }}>
                  {originResults.map((item, idx) => (
                    <li key={`${item.lat}-${item.lon}-${idx}`} style={{ borderBottom: '1px solid var(--color-border)' }}>
                      <button
                        type="button"
                        onClick={() => handleSelectPlace('origin', item)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '8px 10px',
                          background: 'var(--color-surface)',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: '12.5px',
                          color: 'var(--color-text)'
                        }}
                      >
                        {item.displayName}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <form onSubmit={(e) => handleSearchPlace('dest', e)} style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
                <div className="form-group" style={{ margin: 0, flex: 1 }}>
                  <label className="form-label" htmlFor="tripmap-dest-input">{t('tripmap.destLabel')}</label>
                  <input
                    id="tripmap-dest-input"
                    type="text"
                    className="form-input"
                    value={destQuery}
                    onChange={(e) => setDestQuery(e.target.value)}
                    placeholder={t('tripmap.placePlaceholder')}
                  />
                </div>
                <Button type="submit" variant="secondary" disabled={destSearching}>
                  {destSearching ? t('common.loading') : t('tripmap.searchBtn')}
                </Button>
              </form>
              {destPlace && (
                <div style={{ marginTop: '4px', fontSize: '12px', color: 'var(--color-green-800)' }}>
                  {t('tripmap.selectedPlace')}: {destPlace.displayName}
                </div>
              )}
              {destResults.length > 0 && (
                <ul role="listbox" aria-label={t('tripmap.destResultsAria')} style={{ margin: '6px 0 0 0', padding: 0, listStyle: 'none', border: '1px solid var(--color-border)', borderRadius: '4px' }}>
                  {destResults.map((item, idx) => (
                    <li key={`${item.lat}-${item.lon}-${idx}`} style={{ borderBottom: '1px solid var(--color-border)' }}>
                      <button
                        type="button"
                        onClick={() => handleSelectPlace('dest', item)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '8px 10px',
                          background: 'var(--color-surface)',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: '12.5px',
                          color: 'var(--color-text)'
                        }}
                      >
                        {item.displayName}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {!isManual && (originPlace || destPlace) && (
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <Button type="button" variant="secondary" onClick={handleSwapPlaces}>
              {t('tripmap.swapPlaces')}
            </Button>
          </div>
        )}
      </div>

      {error && <Alert variant="danger">{error}</Alert>}
      {routeLoading && <Spinner label={t('tripmap.calculating')} />}

      {!isManual && (
        <>
          <MapControls
            tilesEnabled={tilesEnabled}
            tilesConsented={tilesConsented}
            useTiles={useTiles}
            attribution={attributionText}
            onRequestTiles={handleRequestTiles}
            onUseSimple={() => setUseTiles(false)}
            onRevokeConsent={handleRevokeTilesConsent}
          />

          {useTiles && tilesEnabled && tilesConsented ? (
            <Suspense fallback={<Spinner label={t('common.loading')} />}>
              <TripMapView
                origin={originPlace}
                destination={destPlace}
                points={routeData?.points || []}
                attribution={attributionText}
                isStraightLine={isStraightLine}
              />
            </Suspense>
          ) : (
            <SimpleRouteView
              origin={originPlace}
              destination={destPlace}
              points={routeData?.points || []}
              isStraightLine={isStraightLine}
            />
          )}
        </>
      )}

      {summary && selectedFactor && (
        <section className="studio-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{t('tripmap.oneWayDistance')}</div>
              <strong style={{ fontSize: '18px' }}>{formatNumber(summary.oneWayKm, 2)} km</strong>
            </div>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{t('tripmap.totalDistance')}</div>
              <strong style={{ fontSize: '18px' }}>{formatNumber(summary.effectiveKm, 2)} km</strong>
            </div>
            {routeData?.durationMinutes !== null && routeData?.durationMinutes !== undefined && !isManual && (
              <div>
                <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{t('tripmap.estDuration')}</div>
                <strong style={{ fontSize: '18px' }}>
                  {formatNumber(roundTrip ? routeData.durationMinutes * 2 : routeData.durationMinutes, 0)} min
                </strong>
              </div>
            )}
            <div>
              <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{t('tripmap.estEmissions')}</div>
              <strong style={{ fontSize: '18px', color: 'var(--color-green-800)' }}>
                {formatCO2e(summary.estimatedKgCo2e)} {t('common.kgCo2e')}
              </strong>
            </div>
          </div>

          <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
            {getLocalizedDisplayName(selectedFactor, i18n.language)} | {selectedFactor.factorKgCo2e} kg/{selectedFactor.unit} ({selectedFactor.sourceName}, {selectedFactor.sourceYear})
          </div>

          {(() => {
            const pickFactor = (candidates, fallbackLabel, fallbackFactorKg) => {
              const found = factors.find((f) => candidates.includes(f.activityType));
              return {
                key: found ? `${found.activityType}||${found.unit}` : null,
                label: found ? getLocalizedDisplayName(found, i18n.language) : fallbackLabel,
                kgPerKm: found ? Number(found.factorKgCo2e || 0) : fallbackFactorKg,
                isSelected: found && selectedFactorKey === `${found.activityType}||${found.unit}`
              };
            };
            const modes = [
              pickFactor(['CAR_PETROL', 'CAR_DIESEL', 'CAR'], 'Car (Petrol)', 0.192),
              pickFactor(['CAR_ELECTRIC', 'EV_CAR', 'ELECTRIC_CAR'], 'EV Car', 0.053),
              pickFactor(['METRO', 'SUBWAY', 'TRAIN', 'RAIL'], 'Metro / Rail', 0.041),
              pickFactor(['CYCLING', 'BICYCLE', 'WALKING'], 'Cycling', 0)
            ];
            const baselineCarKg = Math.max(0.01, modes[0].kgPerKm * summary.effectiveKm);
            return (
              <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '12px' }}>
                <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '8px' }}>
                  Side-by-Side Route Mode Comparison ({formatNumber(summary.effectiveKm, 1)} km)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: '8px' }}>
                  {modes.map((mode) => {
                    const totalKg = mode.kgPerKm * summary.effectiveKm;
                    const savedPct = Math.max(0, Math.round((1 - totalKg / baselineCarKg) * 100));
                    return (
                      <button
                        key={mode.label}
                        type="button"
                        onClick={() => mode.key && setSelectedFactorKey(mode.key)}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: '8px',
                          border: mode.isSelected ? '2px solid var(--color-green-700)' : '1px solid var(--color-border)',
                          background: mode.isSelected ? 'var(--color-surface-subtle)' : 'var(--color-surface)',
                          cursor: mode.key ? 'pointer' : 'default'
                        }}
                      >
                        <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-text)' }}>{mode.label}</div>
                        <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--color-green-800)', margin: '2px 0' }}>
                          {formatCO2e(totalKg)} kg
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                          {savedPct > 0 ? `${savedPct}% less than Car` : 'Baseline reference'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', paddingTop: '6px' }}>
            <Button
              type="button"
              variant="primary"
              onClick={() => navigate('/log-activity', {
                state: {
                  prefill: {
                    category: 'TRANSPORTATION',
                    activityType: selectedFactor.activityType,
                    quantity: summary.effectiveKm,
                    unit: selectedFactor.unit
                  }
                }
              })}
            >
              {t('tripmap.actionLog')}
            </Button>
            {onSwitchToCompare && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => onSwitchToCompare({
                  category: 'TRANSPORTATION',
                  quantity: summary.effectiveKm,
                  unit: 'km'
                })}
              >
                {t('tripmap.actionCompare')}
              </Button>
            )}
            {onSwitchToWhatIf && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => onSwitchToWhatIf({
                  category: 'TRANSPORTATION',
                  activityType: selectedFactor.activityType,
                  quantity: summary.effectiveKm,
                  unit: selectedFactor.unit
                })}
              >
                {t('tripmap.actionWhatIf')}
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              onClick={() => navigate('/routines', {
                state: {
                  prefillRoutine: {
                    category: 'TRANSPORTATION',
                    activityType: selectedFactor.activityType,
                    quantity: summary.effectiveKm,
                    unit: selectedFactor.unit
                  }
                }
              })}
            >
              {t('tripmap.actionRoutine')}
            </Button>
          </div>
        </section>
      )}

      <Modal
        isOpen={consentModalOpen}
        onClose={() => setConsentModalOpen(false)}
        title={t('tripmap.consentTitle')}
      >
        <p style={{ margin: '0 0 18px 0', fontSize: '14px', lineHeight: 1.5, color: 'var(--color-text)' }}>
          {t('tripmap.consentBody')}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <Button type="button" variant="secondary" onClick={() => setConsentModalOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="button" variant="primary" onClick={handleAcceptTilesConsent}>
            {t('tripmap.consentAccept')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
