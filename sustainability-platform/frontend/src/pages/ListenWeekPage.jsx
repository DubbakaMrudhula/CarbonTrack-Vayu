import React, { useEffect, useMemo, useRef, useState } from 'react';
import activityService from '../api/activityService';
import PageHeader from '../components/common/PageHeader';
import Button from '../components/common/Button';
import Alert from '../components/common/Alert';
import Spinner from '../components/common/Spinner';
import { formatCO2e } from '../utils/formatters';

// Indian Raga scales (ratios relative to Sa = 261.63 Hz)
const RAGAS = {
  BHUPALI: {
    label: 'Raga Bhupali (Peaceful)',
    ratios: [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2] // Sa Re Ga Pa Dha Sa'
  },
  YAMAN: {
    label: 'Raga Yaman (Evening)',
    ratios: [1, 9 / 8, 5 / 4, 45 / 32, 3 / 2, 5 / 3, 15 / 8, 2] // Sa Re Ga Ma# Pa Dha Ni Sa'
  },
  BHAIRAV: {
    label: 'Raga Bhairav (Morning)',
    ratios: [1, 16 / 15, 5 / 4, 4 / 3, 3 / 2, 8 / 5, 15 / 8, 2] // Sa re Ga Ma Pa dha Ni Sa'
  }
};

const INSTRUMENTS = {
  TRANSPORTATION: { label: 'Sitar (Transport)', color: '#2563eb' },
  ELECTRICITY: { label: 'Santoor (Electricity)', color: '#eab308' },
  FOOD: { label: 'Bansuri Flute (Food)', color: '#16a34a' },
  SHOPPING: { label: 'Tabla Bols (Shopping)', color: '#9333ea' }
};

function getWeekDays(weekOffset = 0) {
  const days = [];
  const now = new Date();
  now.setDate(now.getDate() - weekOffset * 7);
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString(undefined, { weekday: 'short' });
    days.push({ iso, label });
  }
  return days;
}

export default function ListenWeekPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bars, setBars] = useState([]);
  const [playing, setPlaying] = useState(false);
  const [activeBarIndex, setActiveBarIndex] = useState(-1);
  const [tempoBpm, setTempoBpm] = useState(72);
  const [weekOffset, setWeekOffset] = useState(0);
  const [ragaKey, setRagaKey] = useState('BHUPALI');
  const [loopWeek, setLoopWeek] = useState(false);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const [muted, setMuted] = useState({});

  const timerRef = useRef(null);
  const ctxRef = useRef(null);
  const droneNodesRef = useRef([]);

  useEffect(() => {
    document.title = 'Listen to Your Week | Vayu';
    let active = true;
    setLoading(true);
    activityService.listActivities({ page: 0, size: 100 })
      .then((res) => {
        if (!active) return;
        const items = Array.isArray(res?.content) ? res.content : [];
        const days = getWeekDays(weekOffset);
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

  function stopDrone() {
    droneNodesRef.current.forEach((node) => {
      try {
        node.stop();
      } catch {
        // Ignore already stopped oscillators
      }
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    });
    droneNodesRef.current = [];
  }

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      stopDrone();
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

  function startTanpuraDrone(audioCtx) {
    stopDrone();
    const droneFreqs = [130.81, 196.0, 261.63]; // Sa (low), Pa, Sa (mid)
    const masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.055, audioCtx.currentTime);
    const lp = audioCtx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, audioCtx.currentTime);
    lp.connect(masterGain);
    masterGain.connect(audioCtx.destination);

    droneFreqs.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      osc.type = i === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      osc.detune.setValueAtTime((i - 1) * 4, audioCtx.currentTime);
      osc.connect(lp);
      osc.start();
      droneNodesRef.current.push(osc);
    });
  }

  function pickRagaFreq(kg) {
    const scale = RAGAS[ragaKey]?.ratios || RAGAS.BHUPALI.ratios;
    const ratio = Math.min(1, Math.max(0, kg / maxCategoryKg));
    const idx = Math.min(scale.length - 1, Math.floor(ratio * (scale.length - 1)));
    return 261.63 * scale[idx];
  }

  function playSitarPhrase(audioCtx, startTime, freq, durationSec) {
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, startTime);
    filter.frequency.exponentialRampToValueAtTime(650, startTime + durationSec);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(0.14, startTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

    const osc = audioCtx.createOscillator();
    osc.type = 'sawtooth';
    // Meend (Indian string slide) from slightly below target swara
    osc.frequency.setValueAtTime(freq * 0.92, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq, startTime + 0.14);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.04);
  }

  function playBansuriPhrase(audioCtx, startTime, freq, durationSec) {
    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    const vib = audioCtx.createOscillator();
    const vibGain = audioCtx.createGain();
    vib.frequency.setValueAtTime(5.2, startTime);
    vibGain.gain.setValueAtTime(5, startTime);
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(0.13, startTime + 0.18);
    gain.gain.setValueAtTime(0.11, startTime + durationSec * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    vib.start(startTime);
    osc.start(startTime);
    vib.stop(startTime + durationSec + 0.04);
    osc.stop(startTime + durationSec + 0.04);
  }

  function playSantoorChime(audioCtx, startTime, freq, durationSec) {
    [0, 0.22, 0.44].forEach((offset, step) => {
      const t = startTime + offset;
      const osc = audioCtx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(step === 1 ? freq * 1.125 : freq, t);
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + Math.min(0.85, durationSec * 0.6));
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }

  function playTablaTheka(audioCtx, startTime, barDurationSec) {
    const beats = 4;
    const step = barDurationSec / beats;
    for (let b = 0; b < beats; b++) {
      const t = startTime + b * step;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      // Bayan (Dha/Ge) on beats 0 & 2, Dayan (Tin/Na) on beats 1 & 3
      if (b % 2 === 0) {
        osc.frequency.setValueAtTime(165, t);
        osc.frequency.exponentialRampToValueAtTime(72, t + 0.18);
      } else {
        osc.frequency.setValueAtTime(340, t);
        osc.frequency.exponentialRampToValueAtTime(240, t + 0.11);
      }
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    }
  }

  function triggerVibration(bar) {
    if (!hapticsEnabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    try {
      if (bar.totalKg >= 10) {
        navigator.vibrate([80, 50, 110, 50, 80]);
      } else if (bar.totalKg > 0) {
        navigator.vibrate([50, 60, 60]);
      } else {
        navigator.vibrate(25);
      }
    } catch {
      // Ignore vibration errors on unsupported browsers
    }
  }

  function playDayBar(bar, barDurationMs) {
    triggerVibration(bar);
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
    const durSec = Math.max(1.2, barDurationMs / 1000);

    if (!muted.TRANSPORTATION && bar.cats.TRANSPORTATION > 0.01) {
      playSitarPhrase(audioCtx, now, pickRagaFreq(bar.cats.TRANSPORTATION), durSec * 0.85);
    }
    if (!muted.FOOD && bar.cats.FOOD > 0.01) {
      playBansuriPhrase(audioCtx, now + 0.15, pickRagaFreq(bar.cats.FOOD), durSec * 0.8);
    }
    if (!muted.ELECTRICITY && bar.cats.ELECTRICITY > 0.01) {
      playSantoorChime(audioCtx, now + 0.25, pickRagaFreq(bar.cats.ELECTRICITY), durSec * 0.75);
    }
    if (!muted.SHOPPING) {
      playTablaTheka(audioCtx, now, durSec);
    }
  }

  function handleStop() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopDrone();
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(0);
      } catch {
        // Ignore
      }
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
    if (!ctxRef.current || ctxRef.current.state === 'closed') {
      ctxRef.current = new AudioCtx();
    }
    if (ctxRef.current.state === 'suspended') {
      ctxRef.current.resume().catch(() => {});
    }

    setError('');
    setPlaying(true);
    startTanpuraDrone(ctxRef.current);

    // 2 beats per bar at slower Indian classical tempo -> ~1.6s to 2.4s per day (~12-17s for full week)
    const barDurationMs = Math.round((120 / tempoBpm) * 1000);
    let idx = 0;
    setActiveBarIndex(0);
    playDayBar(bars[0], barDurationMs);

    timerRef.current = setInterval(() => {
      idx += 1;
      if (idx >= bars.length) {
        if (loopWeek) {
          idx = 0;
        } else {
          handleStop();
          return;
        }
      }
      setActiveBarIndex(idx);
      playDayBar(bars[idx], barDurationMs);
    }, barDurationMs);
  }

  return (
    <div className="page-container">
      <PageHeader
        title="Listen to Your Week (Indian Raga Sonification)"
        description="Hear your past 7 days as an Indian classical composition with Tanpura drone, Sitar meend, Bansuri flute, Santoor chimes, Tabla beats, and haptic vibrations."
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <section className="studio-panel" style={{ padding: '20px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <Button type="button" variant="primary" onClick={handlePlay} disabled={loading || bars.length === 0}>
              {playing ? 'Stop Raga' : 'Play My Week'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="btn-sm"
              disabled={playing}
              onClick={() => setWeekOffset((w) => w + 1)}
            >
              Previous week
            </Button>
            <span style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
              {weekOffset === 0 ? 'Current week' : `${weekOffset} ${weekOffset === 1 ? 'week' : 'weeks'} ago`}
            </span>
            <Button
              type="button"
              variant="secondary"
              className="btn-sm"
              disabled={playing || weekOffset === 0}
              onClick={() => setWeekOffset((w) => Math.max(0, w - 1))}
            >
              Next week
            </Button>
            <select
              className="form-input"
              aria-label="Select Raga"
              value={ragaKey}
              onChange={(e) => setRagaKey(e.target.value)}
              disabled={playing}
              style={{ width: 'auto' }}
            >
              {Object.entries(RAGAS).map(([key, val]) => (
                <option key={key} value={key}>{val.label}</option>
              ))}
            </select>
            <label style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>Tempo: {tempoBpm} BPM</span>
              <input
                type="range"
                min={50}
                max={120}
                value={tempoBpm}
                onChange={(e) => setTempoBpm(Number(e.target.value))}
                disabled={playing}
              />
            </label>
            <label style={{ fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <input type="checkbox" checked={hapticsEnabled} onChange={(e) => setHapticsEnabled(e.target.checked)} />
              <span>Vibrations</span>
            </label>
            <label style={{ fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <input type="checkbox" checked={loopWeek} onChange={(e) => setLoopWeek(e.target.checked)} disabled={playing} />
              <span>Loop week</span>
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
          <Spinner label="Composing your weekly Indian raga..." />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(70px, 1fr))', gap: '10px' }}>
            {bars.map((bar, idx) => {
              const isActive = idx === activeBarIndex;
              return (
                <div
                  key={bar.iso}
                  style={{
                    padding: '12px 8px',
                    borderRadius: '12px',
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
                            borderRadius: '4px',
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
