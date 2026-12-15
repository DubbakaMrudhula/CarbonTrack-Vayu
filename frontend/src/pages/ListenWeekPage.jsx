import React, { useEffect, useMemo, useRef, useState } from 'react';
import activityService from '../api/activityService';
import PageHeader from '../components/common/PageHeader';
import Button from '../components/common/Button';
import Alert from '../components/common/Alert';
import Spinner from '../components/common/Spinner';
import { formatCO2e } from '../utils/formatters';

const INSTRUMENTS = {
  TRANSPORTATION: { label: 'Transport (Triangle Synth)', wave: 'triangle', baseFreq: 196, color: '#2563eb' },
  ELECTRICITY: { label: 'Electricity (Sine Chime)', wave: 'sine', baseFreq: 293.66, color: '#eab308' },
  FOOD: { label: 'Food (Warm Flute)', wave: 'sine', baseFreq: 261.63, color: '#16a34a' },
  SHOPPING: { label: 'Shopping (Filtered Pluck)', wave: 'sawtooth', baseFreq: 329.63, color: '#9333ea' }
};

function toIsoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getWeekDays(weekOffset) {
  const days = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i - (weekOffset * 7));
    const iso = toIsoDate(d);
    const label = d.toLocaleDateString(undefined, { weekday: 'short' });
    days.push({ iso, label, date: d });
  }
  return days;
}

export default function ListenWeekPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bars, setBars] = useState([]);
  const [playing, setPlaying] = useState(false);
  const [activeBarIndex, setActiveBarIndex] = useState(-1);
  const [tempoBpm, setTempoBpm] = useState(110);
  const [muted, setMuted] = useState({});
  const [weekOffset, setWeekOffset] = useState(0);

  const timerRef = useRef(null);
  const ctxRef = useRef(null);

  useEffect(() => {
    document.title = 'Listen to Your Week | Vayu';
    let active = true;
    setLoading(true);
    setError('');
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
    setActiveBarIndex(-1);

    const days = getWeekDays(weekOffset);
    activityService.listActivities({
      page: 0,
      size: 1000,
      from: days[0].iso,
      to: days[days.length - 1].iso,
      sort: 'logDate,desc'
    })
      .then((res) => {
        if (!active) return;
        const items = Array.isArray(res?.content) ? res.content : [];
        const grouped = days.map((d) => {
          const cats = { TRANSPORTATION: 0, ELECTRICITY: 0, FOOD: 0, SHOPPING: 0 };
          items.forEach((item) => {
            if (String(item.logDate || '').startsWith(d.iso)) {
              const cat = item.category || 'TRANSPORTATION';
              cats[cat] = (cats[cat] || 0) + Number(item.emissionKgCo2e || 0);
            }
          });
          const totalKg = Object.values(cats).reduce((a, b) => a + b, 0);
          return { ...d, cats, totalKg };
        });
        setBars(grouped);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Could not load weekly activities.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [weekOffset]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (ctxRef.current && ctxRef.current.state !== 'closed') {
        ctxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const maxCategoryKg = useMemo(() => {
    let m = 5;
    bars.forEach((b) => {
      Object.values(b.cats).forEach((v) => {
        if (v > m) m = v;
      });
    });
    return m;
  }, [bars]);

  const selectedDays = useMemo(() => getWeekDays(weekOffset), [weekOffset]);
  const weekLabel = useMemo(() => {
    const first = selectedDays[0]?.date;
    const last = selectedDays[selectedDays.length - 1]?.date;
    if (!first || !last) return '';
    const formatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
    return `${first.toLocaleDateString(undefined, formatOptions)} - ${last.toLocaleDateString(undefined, formatOptions)}`;
  }, [selectedDays]);

  function playDayBar(bar) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctxRef.current || ctxRef.current.state === 'closed') {
      ctxRef.current = new AudioCtx();
    }
    const audioCtx = ctxRef.current;
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    const now = audioCtx.currentTime;
    Object.entries(INSTRUMENTS).forEach(([catKey, spec], idx) => {
      if (muted[catKey]) return;
      const kg = Number(bar.cats[catKey] || 0);
      if (kg <= 0.01) return;

      const ratio = Math.min(1, kg / maxCategoryKg);
      const freq = spec.baseFreq * (1 + ratio * 1.45);
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = spec.wave;
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);

      gain.gain.setValueAtTime(0.001, now + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.05 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.36);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.38);
    });
  }

  function handleStop() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
    setActiveBarIndex(-1);
  }

  function handlePlay() {
    if (playing) {
      handleStop();
      return;
    }
    if (bars.length === 0) return;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      setError('Web Audio API is not supported in this browser.');
      return;
    }

    setError('');
    setPlaying(true);
    let idx = 0;
    setActiveBarIndex(0);
    playDayBar(bars[0]);

    const stepMs = Math.round((60 / tempoBpm) * 1000);
    timerRef.current = setInterval(() => {
      idx += 1;
      if (idx >= bars.length) {
        handleStop();
        return;
      }
      setActiveBarIndex(idx);
      playDayBar(bars[idx]);
    }, stepMs);
  }

  return (
    <div className="page-container">
      <PageHeader
        title="Listen to Your Week (Sonification)"
        description="Hear your past 7 days as browser-synthesized Web Audio music. Each category is an instrument, higher emissions play higher pitches, and each day is one bar."
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <section className="studio-panel" style={{ padding: '20px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '16px' }}>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setWeekOffset((offset) => offset + 1)}
            aria-label="Previous week"
          >
            Previous Week
          </Button>
          <div style={{ minWidth: '220px', textAlign: 'center' }}>
            <strong style={{ display: 'block' }}>{weekLabel}</strong>
            <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
              {weekOffset === 0 ? 'Current 7-day week' : `${weekOffset} ${weekOffset === 1 ? 'week' : 'weeks'} ago`}
            </span>
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setWeekOffset((offset) => Math.max(0, offset - 1))}
            disabled={weekOffset === 0 || loading}
            aria-label="Next week"
          >
            Next Week
          </Button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <Button type="button" variant="primary" onClick={handlePlay} disabled={loading || bars.length === 0}>
              {playing ? 'Stop Playback' : 'Play My Week'}
            </Button>
            <label style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>Tempo: {tempoBpm} BPM</span>
              <input
                type="range"
                min={70}
                max={160}
                value={tempoBpm}
                onChange={(e) => setTempoBpm(Number(e.target.value))}
                disabled={playing}
              />
            </label>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {Object.entries(INSTRUMENTS).map(([key, spec]) => (
              <button
                key={key}
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setMuted((m) => ({ ...m, [key]: !m[key] }))}
                style={{ opacity: muted[key] ? 0.5 : 1 }}
              >
                {muted[key] ? `Muted: ${key}` : spec.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <Spinner label="Composing your weekly soundscape..." />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(70px, 1fr))', gap: '10px' }}>
            {bars.map((bar, idx) => {
              const isActive = idx === activeBarIndex;
              return (
                <div
                  key={bar.iso}
                  style={{
                    padding: '12px 8px',
                    borderRadius: '10px',
                    border: isActive ? '2px solid var(--color-green-700)' : '1px solid var(--color-border)',
                    background: isActive ? 'var(--color-surface-subtle)' : 'var(--color-surface)',
                    textAlign: 'center',
                    transition: 'transform 150ms ease',
                    transform: isActive ? 'translateY(-4px)' : 'none'
                  }}
                >
                  <div style={{ fontSize: '12px', fontWeight: 700 }}>{bar.label}</div>
                  <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginBottom: '8px' }}>{bar.iso.slice(5)}</div>
                  <div style={{ height: '90px', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: '3px', marginBottom: '6px' }}>
                    {Object.entries(INSTRUMENTS).map(([catKey, spec]) => {
                      const kg = Number(bar.cats[catKey] || 0);
                      const h = kg > 0 ? Math.max(10, Math.min(86, Math.round((kg / maxCategoryKg) * 86))) : 4;
                      return (
                        <div
                          key={catKey}
                          title={`${catKey}: ${formatCO2e(kg)} kg`}
                          style={{
                            width: '10px',
                            height: `${h}px`,
                            borderRadius: '3px',
                            background: muted[catKey] ? '#cbd5e1' : spec.color,
                            opacity: kg > 0 ? 1 : 0.25
                          }}
                        />
                      );
                    })}
                  </div>
                  <strong style={{ fontSize: '12px' }}>{formatCO2e(bar.totalKg)} kg</strong>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
