import React, { useEffect, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import plannerService from '../../api/plannerService';
import emissionFactorService from '../../api/emissionFactorService';
import ModeComparisonChart from './ModeComparisonChart';
import Button from '../common/Button';
import Alert from '../common/Alert';
import Spinner from '../common/Spinner';
import { CategoryIcon } from '../common/VayuIcons';
import { getLocalizedDisplayName } from '../../utils/formatters';

const CATEGORIES = [
  { id: 'TRANSPORTATION', key: 'activity.transportation', defaultUnit: 'km', defaultQty: '12' },
  { id: 'ELECTRICITY', key: 'activity.electricity', defaultUnit: 'kWh', defaultQty: '50' },
  { id: 'FOOD', key: 'activity.food', defaultUnit: 'kg', defaultQty: '1' },
  { id: 'SHOPPING', key: 'activity.shopping', defaultUnit: 'INR', defaultQty: '1000' }
];

function isCurrencyUnit(u) {
  const lower = String(u || '').toLowerCase();
  return lower === 'inr' || lower === 'usd';
}

export default function CompareModesTab({ prefill = null }) {
  const { t, i18n } = useTranslation();
  const [category, setCategory] = useState('TRANSPORTATION');
  const [allFactors, setAllFactors] = useState([]);
  const [unit, setUnit] = useState('km');
  const [quantity, setQuantity] = useState('12');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (prefill && prefill.quantity !== undefined && prefill.quantity !== null) {
      setCategory(prefill.category || 'TRANSPORTATION');
      setUnit(prefill.unit || 'km');
      setQuantity(String(prefill.quantity));
      setResult(null);
      setError('');
    }
  }, [prefill]);

  useEffect(() => {
    let active = true;
    emissionFactorService.getFactors()
      .then((list) => {
        if (active && Array.isArray(list)) {
          setAllFactors(list);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const availableUnits = useMemo(() => {
    if (category === 'TRANSPORTATION') {
      return ['km'];
    }
    const catFactors = allFactors.filter((f) => f.category === category && f.unit);
    const unique = Array.from(new Set(catFactors.map((f) => f.unit)));
    if (unique.length > 0) {
      return unique;
    }
    const meta = CATEGORIES.find((c) => c.id === category);
    return [meta ? meta.defaultUnit : 'kg'];
  }, [allFactors, category]);

  function handleCategoryChange(nextCat) {
    setCategory(nextCat);
    setResult(null);
    setError('');
    const meta = CATEGORIES.find((c) => c.id === nextCat);
    const catFactors = allFactors.filter((f) => f.category === nextCat && f.unit);
    const unique = nextCat === 'TRANSPORTATION'
      ? ['km']
      : Array.from(new Set(catFactors.map((f) => f.unit)));
    const nextUnit = unique.includes(meta?.defaultUnit)
      ? meta.defaultUnit
      : (unique[0] || meta?.defaultUnit || 'km');
    setUnit(nextUnit);
    setQuantity(meta?.defaultQty || '10');
  }

  async function handleCompare(e) {
    e.preventDefault();
    setError('');
    const num = Number(quantity);
    const maxVal = isCurrencyUnit(unit) ? 1000000 : 20000;
    const decimalsOk = /^\d+(\.\d{1,2})?$/.test(String(quantity).trim());
    if (!decimalsOk || isNaN(num) || num <= 0 || num > maxVal) {
      setError(
        category === 'TRANSPORTATION'
          ? t('planner.distanceError')
          : `Enter a quantity greater than 0 and at most ${maxVal} ${unit} with up to 2 decimals.`
      );
      return;
    }

    setLoading(true);
    try {
      const data = await plannerService.compareModes({ category, quantity: num, unit });
      setResult(data);
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setLoading(false);
    }
  }

  const quantityLabel =
    category === 'TRANSPORTATION'
      ? t('planner.distanceLabel')
      : `${t('planner.quantityLabel')} (${unit})`;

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

      <form onSubmit={handleCompare} noValidate className="studio-panel" style={{ padding: '18px 20px', display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'flex-end' }}>
        <div className="form-group" style={{ margin: 0, minWidth: '220px', flex: '0 1 260px' }}>
          <label className="form-label" htmlFor="compare-distance-input">
            {quantityLabel}
          </label>
          <input
            id="compare-distance-input"
            type="number"
            step="any"
            min="0"
            max={isCurrencyUnit(unit) ? '1000000' : '20000'}
            className="form-input"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            required
          />
        </div>

        {availableUnits.length > 1 && (
          <div className="form-group" style={{ margin: 0, minWidth: '140px' }}>
            <label className="form-label" htmlFor="compare-unit-select">
              {t('planner.unitLabel')}
            </label>
            <select
              id="compare-unit-select"
              className="form-select"
              value={unit}
              onChange={(e) => {
                setUnit(e.target.value);
                setResult(null);
              }}
            >
              {availableUnits.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </div>
        )}

        <Button type="submit" variant="primary" disabled={loading}>
          {loading ? t('planner.comparing') : t('planner.compareButton')}
        </Button>
      </form>

      {error && <Alert variant="danger">{error}</Alert>}
      {loading && <Spinner label={t('planner.comparing')} />}

      {!loading && result && (
        <section className="studio-panel" style={{ padding: '20px' }}>
          {result.message ? (
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--color-text-muted)' }}>
              {result.message}
            </p>
          ) : (
            <>
              <ModeComparisonChart
                rows={result.rows}
                distance={result.distance}
                unit={result.unit}
                category={result.category || category}
              />

              {Array.isArray(result.assumptions) && result.assumptions.length > 0 && (
                <div style={{ marginTop: '20px', paddingTop: '14px', borderTop: '1px solid var(--color-border)' }}>
                  <h3 style={{ fontSize: '13.5px', fontWeight: 700, marginBottom: '6px' }}>
                    {t('planner.assumptionsTitle')}
                  </h3>
                  <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                    {result.assumptions.map((a, idx) => (
                      <li key={idx}>{a}</li>
                    ))}
                  </ul>
                </div>
              )}

              {Array.isArray(result.rows) && result.rows.length > 0 && (
                <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid var(--color-border)' }}>
                  <h3 style={{ fontSize: '13.5px', fontWeight: 700, marginBottom: '6px' }}>
                    {t('planner.sourcesTitle')}
                  </h3>
                  <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12px', color: 'var(--color-text-muted)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {result.rows.map((r) => (
                      <li key={`${r.activityType}-${r.unit}`}>
                        {getLocalizedDisplayName(r, i18n.language)}:{' '}
                        {r.sourceUrl ? (
                          <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer">
                            {r.sourceName} ({r.sourceYear})
                          </a>
                        ) : (
                          <span>{r.sourceName} ({r.sourceYear})</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
