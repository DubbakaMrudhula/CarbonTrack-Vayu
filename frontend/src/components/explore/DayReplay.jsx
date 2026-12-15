import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import exploreService from '../../api/exploreService';
import Button from '../common/Button';
import Spinner from '../common/Spinner';
import Alert from '../common/Alert';
import { formatDate, formatNumber, todayISO } from '../../utils/formatters';
import '../../styles/fun.css';

function toMinutes(timeStr) {
  if (!timeStr) return null;
  const [hh, mm] = timeStr.split(':').map(Number);
  if (isNaN(hh) || isNaN(mm)) return null;
  return hh * 60 + mm;
}

export default function DayReplay() {
  const { t, i18n } = useTranslation();
  const [date, setDate] = useState(todayISO());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sweepMinute, setSweepMinute] = useState(1440);
  const rafRef = useRef(null);
  const lastFrameRef = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setPlaying(false);
    setPaused(false);
    setSweepMinute(1440);

    exploreService.getDayReplay(date)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err?.message || t('explore.dayLoadError'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [date, t]);

  useEffect(() => {
    if (!playing || paused) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastFrameRef.current = null;
      return undefined;
    }

    const durationMs = 10000;
    function step(ts) {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = ts;
      }
      const delta = ts - lastFrameRef.current;
      lastFrameRef.current = ts;
      setSweepMinute((prev) => {
        const next = prev + (delta / durationMs) * 1440;
        if (next >= 1440) {
          setPlaying(false);
          return 1440;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(step);
    }

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, paused]);

  function startReplay() {
    const reduced = typeof window !== 'undefined'
      && window.matchMedia
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setSweepMinute(1440);
      setPlaying(false);
      setPaused(false);
      return;
    }
    setSweepMinute(0);
    setPaused(false);
    setPlaying(true);
  }

  const { timed, untimed, maxKg } = useMemo(() => {
    const list = data?.entries || [];
    const tList = [];
    const uList = [];
    let maxVal = 0;
    list.forEach((e) => {
      const m = toMinutes(e.timeOfDay);
      if (m !== null) {
        tList.push({ ...e, minute: m });
        if (Number(e.kg) > maxVal) maxVal = Number(e.kg);
      } else {
        uList.push(e);
      }
    });
    return { timed: tList, untimed: uList, maxKg: maxVal > 0 ? maxVal : 1 };
  }, [data]);

  function localizedName(e) {
    if (i18n.language === 'hi' && e.nameHi) return e.nameHi;
    if (i18n.language === 'te' && e.nameTe) return e.nameTe;
    return e.name;
  }

  const handAngleRad = ((sweepMinute / 1440) * 360 - 90) * (Math.PI / 180);
  const handX = 140 + Math.cos(handAngleRad) * 98;
  const handY = 140 + Math.sin(handAngleRad) * 98;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
        <div>
          <h2 className="section-title">{t('explore.dayTitle')}</h2>
          <p className="section-note">{t('explore.spokeNote')}</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <label htmlFor="day-replay-date" className="form-label" style={{ margin: 0 }}>
            {t('explore.dateLabel')}
          </label>
          <input
            id="day-replay-date"
            type="date"
            className="form-input"
            value={date}
            max={todayISO()}
            onChange={(e) => setDate(e.target.value)}
            style={{ width: 'auto' }}
          />
          {timed.length > 0 && (
            <>
              <Button type="button" variant="primary" onClick={startReplay}>
                {t('explore.replay')}
              </Button>
              {playing && (
                <Button type="button" variant="secondary" onClick={() => setPaused((p) => !p)}>
                  {paused ? t('wrapped.resume') : t('wrapped.pause')}
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {loading && <Spinner label={t('common.loading')} />}
      {error && <Alert variant="danger">{error}</Alert>}

      {!loading && data && (
        data.entries.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-text">{t('explore.dayEmpty')}</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 320px) 1fr', gap: '20px', alignItems: 'start' }}>
            <div className="fun-surface">
              <div className="fun-clock-wrap">
                <svg width="280" height="280" viewBox="0 0 280 280" role="img" aria-label={t('explore.clockAria', { date: formatDate(data.date) })}>
                  <circle cx="140" cy="140" r="108" fill="#FFFFFF" stroke="#C7DBD0" strokeWidth="2" />
                  <circle cx="140" cy="140" r="4" fill="#14532D" />
                  <text x="140" y="24" textAnchor="middle" fontSize="11" fill="#475569">00:00</text>
                  <text x="260" y="144" textAnchor="middle" fontSize="11" fill="#475569">06:00</text>
                  <text x="140" y="268" textAnchor="middle" fontSize="11" fill="#475569">12:00</text>
                  <text x="20" y="144" textAnchor="middle" fontSize="11" fill="#475569">18:00</text>

                  {timed.map((entry) => {
                    const visible = entry.minute <= sweepMinute;
                    const len = 24 + (Number(entry.kg) / maxKg) * 76;
                    const ang = ((entry.minute / 1440) * 360 - 90) * (Math.PI / 180);
                    const x2 = 140 + Math.cos(ang) * len;
                    const y2 = 140 + Math.sin(ang) * len;
                    return (
                      <g key={entry.id} style={{ opacity: visible ? 1 : 0.1 }}>
                        <line x1="140" y1="140" x2={x2} y2={y2} stroke="#166534" strokeWidth="4" strokeLinecap="round" />
                        <circle cx={x2} cy={y2} r="4" fill="#F2C14E" stroke="#14532D" strokeWidth="1" />
                        <title>{`${entry.timeOfDay} ${localizedName(entry)}: ${formatNumber(entry.kg, 2)} kg`}</title>
                      </g>
                    );
                  })}

                  {playing && (
                    <line x1="140" y1="140" x2={handX} y2={handY} stroke="#2E6B56" strokeWidth="2" strokeDasharray="4 3" />
                  )}
                </svg>
              </div>
            </div>

            <div>
              <p style={{ fontWeight: 700, marginBottom: '12px' }}>
                {t('explore.dayTotal', { kg: formatNumber(data.totalKg, 2) })}
              </p>

              {timed.length > 0 && (
                <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 16px 0' }}>
                  {timed.map((e) => (
                    <li key={e.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between' }}>
                      <span><strong>{e.timeOfDay}</strong> {localizedName(e)}</span>
                      <span>{formatNumber(e.kg, 4)} kg</span>
                    </li>
                  ))}
                </ul>
              )}

              {untimed.length > 0 && (
                <div>
                  <h3 style={{ fontSize: '13.5px', fontWeight: 700, marginBottom: '8px', color: 'var(--color-text-muted)' }}>
                    {t('explore.noTimeRecorded')}
                  </h3>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                    {untimed.map((e) => (
                      <li key={e.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between' }}>
                        <span>{localizedName(e)}</span>
                        <span>{formatNumber(e.kg, 4)} kg</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
}
