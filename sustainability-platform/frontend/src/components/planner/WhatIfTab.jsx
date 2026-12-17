import React, { useEffect, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import plannerService from '../../api/plannerService';
import emissionFactorService from '../../api/emissionFactorService';
import Button from '../common/Button';
import Alert from '../common/Alert';
import Spinner from '../common/Spinner';
import { CategoryIcon } from '../common/VayuIcons';
import ChartAxisLegend from '../common/ChartAxisLegend';
import { formatNumber, getLocalizedDisplayName } from '../../utils/formatters';

const CATEGORIES = [
  { id: 'TRANSPORTATION', key: 'activity.transportation' },
  { id: 'ELECTRICITY', key: 'activity.electricity' },
  { id: 'FOOD', key: 'activity.food' },
  { id: 'SHOPPING', key: 'activity.shopping' }
];

function isDistanceUnit(u) {
  const lower = String(u || '').toLowerCase();
  return lower === 'km' || lower === 'passenger-km' || lower === 'pkm';
}

function areUnitsCompatible(a, b, category) {
  if (!a || !b) return true;
  if (a.toLowerCase() === b.toLowerCase()) return true;
  if (category === 'TRANSPORTATION') {
    return isDistanceUnit(a) && isDistanceUnit(b);
  }
  return false;
}

function isCurrencyUnit(u) {
  const lower = String(u || '').toLowerCase();
  return lower === 'inr' || lower === 'usd';
}

function encodeFactorKey(f) {
  return `${f.activityType}||${f.unit}`;
}

function decodeFactorKey(val) {
  if (!val) return { activityType: '', unit: '' };
  const idx = val.indexOf('||');
  if (idx === -1) return { activityType: val, unit: '' };
  return { activityType: val.slice(0, idx), unit: val.slice(idx + 2) };
}

export default function WhatIfTab({ prefill = null }) {
  const { t, i18n } = useTranslation();
  const [category, setCategory] = useState('TRANSPORTATION');
  const [allFactors, setAllFactors] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsReason, setSuggestionsReason] = useState('');
  const [search, setSearch] = useState('');

  const [fromKey, setFromKey] = useState('');
  const [toKey, setToKey] = useState('');
  const [quantity, setQuantity] = useState('');
  const [occurrences, setOccurrences] = useState('');
  const [weeks, setWeeks] = useState('4');

  const [loadingInit, setLoadingInit] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (prefill && prefill.quantity !== undefined && prefill.quantity !== null) {
      setCategory(prefill.category || 'TRANSPORTATION');
      if (prefill.activityType) {
        setFromKey(`${prefill.activityType}||${prefill.unit || 'km'}`);
      }
      setQuantity(String(prefill.quantity));
      setResult(null);
      setError('');
    }
  }, [prefill]);

  useEffect(() => {
    let active = true;
    async function loadFactors() {
      setLoadingInit(true);
      try {
        const fRes = await emissionFactorService.getFactors().catch(() => []);
        if (!active) return;
        setAllFactors(Array.isArray(fRes) ? fRes : []);
      } finally {
        if (active) setLoadingInit(false);
      }
    }
    loadFactors();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    plannerService.getWhatIfSuggestions(category)
      .then((sRes) => {
        if (!active) return;
        setSuggestions(Array.isArray(sRes?.suggestions) ? sRes.suggestions : []);
        setSuggestionsReason(sRes?.reason || '');
      })
      .catch(() => {
        if (!active) return;
        setSuggestions([]);
        setSuggestionsReason('');
      });
    return () => {
      active = false;
    };
  }, [category]);

  const categoryFactors = useMemo(() => {
    return allFactors.filter((f) => !f.category || f.category === category);
  }, [allFactors, category]);

  const fromParsed = decodeFactorKey(fromKey);
  const toParsed = decodeFactorKey(toKey);

  const selectedFromFactor = useMemo(() => {
    if (!fromParsed.activityType) return null;
    return categoryFactors.find(
      (f) => f.activityType === fromParsed.activityType && (!fromParsed.unit || f.unit === fromParsed.unit)
    ) || null;
  }, [categoryFactors, fromParsed.activityType, fromParsed.unit]);

  const groupedFromFactors = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = categoryFactors.filter((f) => {
      if (!q) return true;
      return (
        getLocalizedDisplayName(f, i18n.language).toLowerCase().includes(q) ||
        (f.displayName || '').toLowerCase().includes(q) ||
        (f.modeGroup || '').toLowerCase().includes(q)
      );
    });
    const map = {};
    filtered.forEach((f) => {
      const grp = f.modeGroup || 'General';
      if (!map[grp]) map[grp] = [];
      map[grp].push(f);
    });
    return map;
  }, [categoryFactors, search, i18n.language]);

  const groupedToFactors = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = categoryFactors.filter((f) => {
      if (selectedFromFactor && !areUnitsCompatible(selectedFromFactor.unit, f.unit, category)) {
        return false;
      }
      if (!q) return true;
      return (
        getLocalizedDisplayName(f, i18n.language).toLowerCase().includes(q) ||
        (f.displayName || '').toLowerCase().includes(q) ||
        (f.modeGroup || '').toLowerCase().includes(q)
      );
    });
    const map = {};
    filtered.forEach((f) => {
      const grp = f.modeGroup || 'General';
      if (!map[grp]) map[grp] = [];
      map[grp].push(f);
    });
    return map;
  }, [categoryFactors, selectedFromFactor, category, search, i18n.language]);

  function handleCategoryChange(nextCat) {
    setCategory(nextCat);
    setFromKey('');
    setToKey('');
    setQuantity('');
    setOccurrences('');
    setSearch('');
    setError('');
    setResult(null);
  }

  function handleFromChange(val) {
    setFromKey(val);
    const nextFrom = decodeFactorKey(val);
    if (toParsed.unit && nextFrom.unit && !areUnitsCompatible(nextFrom.unit, toParsed.unit, category)) {
      setToKey('');
    }
  }

  async function handleSimulate(e) {
    e.preventDefault();
    setError('');
    setResult(null);

    const qtyNum = Number(quantity);
    const occNum = Number(occurrences);
    const weeksNum = Number(weeks);
    const activeUnit = selectedFromFactor?.unit || fromParsed.unit || '';
    const maxQty = isCurrencyUnit(activeUnit) ? 1000000 : 20000;

    if (!fromParsed.activityType || !toParsed.activityType) {
      setError('Please select both a current option and an alternative option.');
      return;
    }
    if (isNaN(qtyNum) || qtyNum <= 0 || qtyNum > maxQty) {
      setError(`Quantity per occurrence must be greater than 0 and at most ${maxQty}.`);
      return;
    }
    if (!Number.isInteger(occNum) || occNum < 1 || occNum > 14) {
      setError('Trips per week must be a whole number from 1 to 14.');
      return;
    }
    if (!Number.isInteger(weeksNum) || weeksNum < 1 || weeksNum > 52) {
      setError('Number of weeks must be a whole number from 1 to 52.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await plannerService.simulateWhatIf({
        category,
        fromActivityType: fromParsed.activityType,
        toActivityType: toParsed.activityType,
        unit: activeUnit || null,
        quantityPerOccurrence: qtyNum,
        occurrencesPerWeek: occNum,
        weeks: weeksNum
      });
      setResult(res);
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingInit) return <Spinner label={t('common.loading')} />;

  const baselineVal = Number(result?.baselineKg || 0);
  const altVal = Number(result?.alternativeKg || 0);
  const savingVal = Number(result?.savingKg || 0);
  const maxBar = Math.max(baselineVal, altVal, 0.0001);
  const activeUnit = selectedFromFactor?.unit || '';

  const qtyLabel = category === 'TRANSPORTATION'
    ? t('planner.distancePerTrip')
    : activeUnit
      ? `${t('planner.quantityPerOccurrence')} (${activeUnit})`
      : t('planner.quantityPerOccurrence');

  const occLabel = category === 'TRANSPORTATION'
    ? t('planner.tripsPerWeek')
    : t('planner.timesPerWeek');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Category Selector */}
      <div
        role="tablist"
        aria-label={t('planner.categoryLabel')}
        style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
      >
        {CATEGORIES.map((c) => {
          const active = category === c.id;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleCategoryChange(c.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '8px 14px',
                fontSize: '13.5px',
                fontWeight: active ? 700 : 500,
                borderRadius: '4px',
                cursor: 'pointer',
                border: `1px solid ${active ? 'var(--color-accent)' : 'var(--color-border)'}`,
                backgroundColor: active ? 'var(--color-green-50)' : 'var(--color-surface)',
                color: active ? 'var(--color-green-800)' : 'var(--color-text-muted)'
              }}
            >
              <CategoryIcon category={c.id} size={15} />
              <span>{t(c.key)}</span>
            </button>
          );
        })}
      </div>

      {/* Suggestions from recent activity */}
      <section className="studio-panel" style={{ padding: '16px 20px' }}>
        <h3 style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: 700 }}>
          {t('planner.fromRecentTitle')}
        </h3>
        {suggestions.length === 0 ? (
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--color-text-muted)' }}>
            {suggestionsReason || t('common.noData')}
          </p>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {suggestions.map((s) => (
              <button
                key={`${s.activityType}-${s.unit}`}
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  handleFromChange(`${s.activityType}||${s.unit}`);
                  setOccurrences('');
                }}
              >
                {getLocalizedDisplayName(s, i18n.language)} ({t('planner.avgPerWeek', { qty: formatNumber(s.averagePerWeek, 1), unit: s.unit })})
              </button>
            ))}
          </div>
        )}
      </section>

      <form onSubmit={handleSimulate} noValidate className="studio-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label" htmlFor="whatif-search">
            {category === 'TRANSPORTATION' ? t('planner.searchModes') : t('planner.searchOptions')}
          </label>
          <input
            id="whatif-search"
            type="text"
            className="form-input"
            placeholder={category === 'TRANSPORTATION' ? t('planner.searchModes') : t('planner.searchOptions')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="form-grid-two">
          <div className="form-group">
            <label className="form-label" htmlFor="whatif-from">
              {category === 'TRANSPORTATION' ? t('planner.currentMode') : t('planner.currentOption')}
            </label>
            <select
              id="whatif-from"
              className="form-select"
              value={fromKey}
              onChange={(e) => handleFromChange(e.target.value)}
              required
            >
              <option value="">Select option</option>
              {Object.entries(groupedFromFactors).map(([group, list]) => (
                <optgroup key={group} label={group}>
                  {list.map((f) => (
                    <option key={encodeFactorKey(f)} value={encodeFactorKey(f)}>
                      {getLocalizedDisplayName(f, i18n.language)} ({f.unit})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="whatif-to">
              {t('planner.switchToMode')}
            </label>
            <select
              id="whatif-to"
              className="form-select"
              value={toKey}
              onChange={(e) => setToKey(e.target.value)}
              required
            >
              <option value="">Select option</option>
              {Object.entries(groupedToFactors).map(([group, list]) => (
                <optgroup key={group} label={group}>
                  {list.map((f) => (
                    <option key={encodeFactorKey(f)} value={encodeFactorKey(f)}>
                      {getLocalizedDisplayName(f, i18n.language)} ({f.unit})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
          <div className="form-group">
            <label className="form-label" htmlFor="whatif-qty">
              {qtyLabel}
            </label>
            <input
              id="whatif-qty"
              type="number"
              step="any"
              min="0"
              max={isCurrencyUnit(activeUnit) ? '1000000' : '20000'}
              className="form-input"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="whatif-occ">
              {occLabel}
            </label>
            <input
              id="whatif-occ"
              type="number"
              min="1"
              max="14"
              step="1"
              className="form-input"
              value={occurrences}
              onChange={(e) => setOccurrences(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="whatif-weeks">
              {t('planner.weeksLabel')}
            </label>
            <input
              id="whatif-weeks"
              type="number"
              min="1"
              max="52"
              step="1"
              className="form-input"
              value={weeks}
              onChange={(e) => setWeeks(e.target.value)}
              required
            />
          </div>
        </div>

        {error && <Alert variant="danger">{error}</Alert>}

        <div>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? t('planner.simulating') : t('planner.simulateButton')}
          </Button>
        </div>
      </form>

      {result && (
        <section className="studio-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ padding: '12px 14px', backgroundColor: 'var(--color-green-50)', border: '1px solid var(--color-green-200)', borderRadius: '4px' }}>
            <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-green-800)' }}>
              {savingVal >= 0
                ? t('planner.savingLess', { amount: formatNumber(savingVal, 2) })
                : `${t('planner.emitsMore')}: ${t('planner.savingMore', { amount: formatNumber(Math.abs(savingVal), 2) })}`}
              {result.savingPercent !== null && result.savingPercent !== undefined && (
                <span> ({formatNumber(Math.abs(result.savingPercent), 1)}%)</span>
              )}
            </div>
            <p style={{ margin: '4px 0 0 0', fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
              {t('planner.estimateDisclaimer')}
            </p>
          </div>

          {/* Two bar comparison */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px' }}>
                <span>{t('planner.baselineLabel')}: {getLocalizedDisplayName(result.fromFactor, i18n.language)}</span>
                <strong>{formatNumber(baselineVal, 2)} {t('common.kgCo2e')}</strong>
              </div>
              <div style={{ height: '14px', backgroundColor: 'var(--color-surface-subtle)', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${(baselineVal / maxBar) * 100}%`, backgroundColor: 'var(--color-green-300)' }} />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px' }}>
                <span>{t('planner.alternativeLabel')}: {getLocalizedDisplayName(result.toFactor, i18n.language)}</span>
                <strong>{formatNumber(altVal, 2)} {t('common.kgCo2e')}</strong>
              </div>
              <div style={{ height: '14px', backgroundColor: 'var(--color-surface-subtle)', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${(altVal / maxBar) * 100}%`, backgroundColor: 'var(--color-green-600)' }} />
              </div>
            </div>

            <ChartAxisLegend
              xAxis="Estimated emissions (kg CO2e)"
              yAxis="Scenario comparison (Baseline vs Alternative)"
              compact
            />
          </div>

          <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', paddingTop: '10px', borderTop: '1px solid var(--color-border)' }}>
            <div>
              {getLocalizedDisplayName(result.fromFactor, i18n.language)}: {result.fromFactor.factorKgCo2e} kg/{result.fromFactor.unit} ({result.fromFactor.sourceName}, {result.fromFactor.sourceYear})
            </div>
            <div>
              {getLocalizedDisplayName(result.toFactor, i18n.language)}: {result.toFactor.factorKgCo2e} kg/{result.toFactor.unit} ({result.toFactor.sourceName}, {result.toFactor.sourceYear})
            </div>
          </div>

          {Array.isArray(result.assumptions) && result.assumptions.length > 0 && (
            <div>
              <h4 style={{ margin: '0 0 6px 0', fontSize: '13px', fontWeight: 700 }}>{t('planner.assumptionsTitle')}</h4>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                {result.assumptions.map((a, idx) => (
                  <li key={idx}>{a}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
