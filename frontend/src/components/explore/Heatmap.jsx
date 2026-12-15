import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import activityService from '../../api/activityService';
import exploreService from '../../api/exploreService';
import Spinner from '../common/Spinner';
import Alert from '../common/Alert';
import { formatCO2e, formatDate, formatNumber } from '../../utils/formatters';
import '../../styles/fun.css';

const LEVEL_COLORS = ['#E8F0EB', '#BBF7D0', '#4ADE80', '#16A34A', '#14532D'];

function getLevel(totalKg, quartiles) {
  if (!totalKg || totalKg <= 0) return 0;
  const [q1 = 0, q2 = 0, q3 = 0] = (quartiles || []).map(Number);
  if (totalKg <= q1) return 1;
  if (totalKg <= q2) return 2;
  if (totalKg <= q3) return 3;
  return 4;
}

export default function Heatmap() {
  const { t, i18n } = useTranslation();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDate, setSelectedDate] = useState(null);
  const [dayLogs, setDayLogs] = useState([]);
  const [dayLoading, setDayLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    exploreService.getHeatmap(year)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err?.message || t('explore.heatmapLoadError'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [year, t]);

  useEffect(() => {
    if (!selectedDate) {
      setDayLogs([]);
      return;
    }
    let active = true;
    setDayLoading(true);
    activityService.listActivities({ from: selectedDate, to: selectedDate, size: 50 })
      .then((res) => {
        if (active) setDayLogs(res?.content || []);
      })
      .catch(() => {
        if (active) setDayLogs([]);
      })
      .finally(() => {
        if (active) setDayLoading(false);
      });
    return () => { active = false; };
  }, [selectedDate]);

  const { gridCells, yearOptions } = useMemo(() => {
    const startOfYear = new Date(year, 0, 1);
    const jan1Day = (startOfYear.getDay() + 6) % 7; // Monday=0 .. Sunday=6
    const endOfYear = new Date(year, 11, 31);
    const dayMap = new Map();
    (data?.days || []).forEach((d) => {
      dayMap.set(d.date, d);
    });

    const cells = [];
    for (let week = 0; week < 53; week++) {
      for (let dow = 0; dow < 7; dow++) {
        const offset = week * 7 + dow - jan1Day;
        const d = new Date(year, 0, 1 + offset);
        const inYear = d.getFullYear() === year && d <= endOfYear;
        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const rec = inYear ? dayMap.get(iso) : null;
        cells.push({
          week,
          dow,
          inYear,
          iso,
          totalKg: rec ? Number(rec.totalKg) : 0,
          count: rec ? rec.count : 0
        });
      }
    }

    const regYear = data?.registrationYear || currentYear;
    const yrs = [];
    for (let y = currentYear; y >= regYear; y--) yrs.push(y);

    return { gridCells: cells, yearOptions: yrs.length ? yrs : [currentYear] };
  }, [data, year, currentYear]);

  function handleCellKeyDown(e, week, dow) {
    let nextW = week;
    let nextD = dow;
    if (e.key === 'ArrowRight') nextW++;
    else if (e.key === 'ArrowLeft') nextW--;
    else if (e.key === 'ArrowDown') nextD++;
    else if (e.key === 'ArrowUp') nextD--;
    else return;

    e.preventDefault();
    const target = document.getElementById(`hm-cell-${nextW}-${nextD}`);
    if (target) target.focus();
  }

  const quartiles = data?.quartiles || [0, 0, 0, 0];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
        <div>
          <h2 className="section-title">{t('explore.heatmapTitle')}</h2>
          {data && (
            <p className="section-note">
              {t('explore.yearSummary', {
                total: formatNumber(data.yearTotalKg, 2),
                days: formatNumber(data.activeDaysCount, 0)
              })}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="heatmap-year-select" className="form-label" style={{ marginRight: '8px' }}>
            {t('explore.yearLabel')}
          </label>
          <select
            id="heatmap-year-select"
            className="form-input"
            value={year}
            onChange={(e) => {
              setSelectedDate(null);
              setYear(Number(e.target.value));
            }}
            style={{ width: 'auto', display: 'inline-block' }}
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {loading && <Spinner label={t('common.loading')} />}
      {error && <Alert variant="danger">{error}</Alert>}

      {!loading && data && (
        <>
          {data.activeDaysCount < 7 && (
            <p className="form-hint" style={{ marginBottom: '12px' }}>
              {t('explore.heatmapFewDays')}
            </p>
          )}

          <div className="fun-surface">
            <div className="fun-heatmap-wrap">
              <svg
                width={53 * 14 + 34}
                height={7 * 14 + 26}
                viewBox={`0 0 ${53 * 14 + 34} ${7 * 14 + 26}`}
                role="grid"
                aria-label={t('explore.heatmapTitle')}
              >
                {['M', '', 'W', '', 'F', '', 'S'].map((lbl, rowIdx) => (
                  lbl ? (
                    <text key={rowIdx} x="4" y={rowIdx * 14 + 28} fontSize="9" fill="#64748B">{lbl}</text>
                  ) : null
                ))}

                {gridCells.map((cell) => {
                  if (!cell.inYear) return null;
                  const lvl = getLevel(cell.totalKg, quartiles);
                  const fill = LEVEL_COLORS[lvl];
                  const isSel = selectedDate === cell.iso;
                  return (
                    <g
                      key={cell.iso}
                      id={`hm-cell-${cell.week}-${cell.dow}`}
                      role="gridcell"
                      tabIndex={0}
                      aria-label={`${formatDate(cell.iso)}: ${formatNumber(cell.totalKg, 2)} kg CO2e`}
                      onClick={() => setSelectedDate(cell.iso)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedDate(cell.iso);
                        } else {
                          handleCellKeyDown(e, cell.week, cell.dow);
                        }
                      }}
                      style={{ cursor: 'pointer', outline: 'none' }}
                    >
                      <rect
                        x={cell.week * 14 + 24}
                        y={cell.dow * 14 + 18}
                        width="11"
                        height="11"
                        rx="2"
                        fill={fill}
                        stroke={isSel ? '#0F172A' : 'transparent'}
                        strokeWidth={isSel ? 1.5 : 0}
                      >
                        <title>{`${formatDate(cell.iso)}: ${formatNumber(cell.totalKg, 2)} kg CO2e (${cell.count})`}</title>
                      </rect>
                    </g>
                  );
                })}
              </svg>

              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '10px', fontSize: '12px', color: 'var(--color-text-muted)' }}>
                <span>0 kg</span>
                <span>0.01 - {formatNumber(quartiles[0], 2)} kg</span>
                <span>{formatNumber(quartiles[0], 2)} - {formatNumber(quartiles[1], 2)} kg</span>
                <span>{formatNumber(quartiles[1], 2)} - {formatNumber(quartiles[2], 2)} kg</span>
                <span>{formatNumber(quartiles[2], 2)} - {formatNumber(quartiles[3], 2)} kg</span>
              </div>
            </div>
          </div>

          {/* Visually hidden accessible data table */}
          <table className="visually-hidden" aria-label={t('explore.heatmapTableLabel')}>
            <thead>
              <tr>
                <th>Date</th>
                <th>Total kg CO2e</th>
                <th>Entries</th>
              </tr>
            </thead>
            <tbody>
              {(data.days || []).map((d) => (
                <tr key={d.date}>
                  <td>{formatDate(d.date)}</td>
                  <td>{formatNumber(d.totalKg, 4)}</td>
                  <td>{d.count}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {selectedDate && (
            <div className="studio-panel" style={{ marginTop: '16px', padding: '16px' }}>
              <h3 className="section-title" style={{ marginBottom: '10px' }}>
                {t('explore.selectedDayHeading', { date: formatDate(selectedDate) })}
              </h3>
              {dayLoading ? (
                <Spinner label={t('common.loading')} />
              ) : dayLogs.length === 0 ? (
                <p className="section-note">{t('explore.dayEmpty')}</p>
              ) : (
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {dayLogs.map((item) => (
                    <li
                      key={item.id}
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--color-border)', paddingBottom: '6px' }}
                    >
                      <span>
                        <strong>{i18n.language === 'hi' && item.displayNameHi ? item.displayNameHi : i18n.language === 'te' && item.displayNameTe ? item.displayNameTe : item.displayName}</strong>
                        {' '}({formatNumber(item.quantity, 2)} {item.unit})
                      </span>
                      <span style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                        <span>{formatCO2e(item.emissionKgCo2e)} kg</span>
                        <Link to={`/my-activities?from=${selectedDate}&to=${selectedDate}`} className="btn-link">
                          {t('common.edit')}
                        </Link>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
