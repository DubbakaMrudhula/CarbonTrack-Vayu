import React, { useEffect, useMemo, useState } from 'react';
import analyticsService from '../api/analyticsService';
import goalService from '../api/goalService';
import PageHeader from '../components/common/PageHeader';
import Spinner from '../components/common/Spinner';
import Alert from '../components/common/Alert';
import { formatNumber } from '../utils/formatters';

function WorldGlobeVisual({ title, subtitle, tonnes2035, hazeOpacity, treeCount, accent }) {
  return (
    <div className="studio-panel" style={{ padding: '20px', textAlign: 'center', borderColor: accent }}>
      <h2 className="section-title" style={{ marginBottom: '4px' }}>{title}</h2>
      <p style={{ fontSize: '12.5px', color: 'var(--color-text-muted)', marginTop: 0 }}>{subtitle}</p>

      <div style={{ position: 'relative', width: '170px', height: '170px', margin: '16px auto' }}>
        <svg viewBox="0 0 180 180" style={{ width: '100%', height: '100%' }} aria-hidden="true">
          <circle cx="90" cy="90" r="74" fill="#0ea5e9" opacity={1 - hazeOpacity * 0.45} />
          <path d="M55 60 Q85 40 115 65 Q130 90 105 120 Q75 130 55 100 Z" fill="#16a34a" />
          <path d="M120 85 Q145 95 138 125 Q122 135 112 112 Z" fill="#22c55e" />
          <circle cx="90" cy="90" r="74" fill="#64748b" opacity={hazeOpacity} />
        </svg>
      </div>

      <div style={{ fontSize: '26px', fontWeight: 800, color: accent }}>
        {formatNumber(tonnes2035, 2)} t CO2e
      </div>
      <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginBottom: '12px' }}>
        Projected cumulative emissions (2026 to 2035)
      </div>

      <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--color-surface-subtle)', fontSize: '13px' }}>
        <strong>Garden Vitality:</strong> {treeCount} thriving trees in your 2035 garden
      </div>
    </div>
  );
}

export default function FutureYouPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dailyAvgKg, setDailyAvgKg] = useState(6.5);
  const [reductionPct, setReductionPct] = useState(30);
  const [goalNote, setGoalNote] = useState('');

  useEffect(() => {
    document.title = 'Future You (2035) | Vayu';
    let active = true;
    setLoading(true);
    Promise.allSettled([
      analyticsService.getTotals(30),
      goalService.getActiveGoal()
    ])
      .then(([totRes, goalRes]) => {
        if (!active) return;
        const tot = totRes.status === 'fulfilled' ? totRes.value : null;
        const totalKg = Number(tot?.totalKg || tot?.totalCo2eKg || 0);
        const days = Math.max(1, Number(tot?.daysLogged || 30));
        if (totalKg > 0) {
          setDailyAvgKg(totalKg / days);
        }

        const goal = goalRes.status === 'fulfilled' ? goalRes.value : null;
        if (goal?.targetReductionPct) {
          setReductionPct(Math.min(75, Math.max(5, Math.round(Number(goal.targetReductionPct)))));
          setGoalNote(`Loaded from your active goal (${goal.targetReductionPct}% reduction target).`);
        }
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Could not load baseline totals.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const projection = useMemo(() => {
    const years = 9; // 2026 -> 2035
    const annualCurrentTonnes = (dailyAvgKg * 365) / 1000;
    const totalCurrent2035 = annualCurrentTonnes * years;
    const totalGoal2035 = totalCurrent2035 * (1 - reductionPct / 100);
    const totalSavedTonnes = Math.max(0, totalCurrent2035 - totalGoal2035);
    const treesEquivalent = Math.round((totalSavedTonnes * 1000) / 21);

    return {
      totalCurrent2035,
      totalGoal2035,
      totalSavedTonnes,
      treesEquivalent,
      currentHaze: Math.min(0.65, 0.2 + dailyAvgKg * 0.03),
      goalHaze: Math.max(0.04, 0.2 * (1 - reductionPct / 100)),
      currentTrees: Math.max(2, Math.round(14 - dailyAvgKg * 0.5)),
      goalTrees: Math.min(48, Math.round(12 + reductionPct * 0.55))
    };
  }, [dailyAvgKg, reductionPct]);

  return (
    <div className="page-container">
      <PageHeader
        title="Future You: 2035 Projection"
        description="Straight-line projection from your own daily emission pace comparing 2035 if you keep your current pace versus meeting your reduction goal."
      />

      {error && <Alert variant="warning">{error}</Alert>}
      {goalNote && <Alert variant="info">{goalNote}</Alert>}

      <section className="studio-panel" style={{ padding: '16px 20px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>Your current daily pace</div>
            <strong style={{ fontSize: '20px' }}>{formatNumber(dailyAvgKg, 2)} kg CO2e / day</strong>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13.5px', fontWeight: 600 }}>
            <span>Goal Reduction Target: {reductionPct}%</span>
            <input
              type="range"
              min={5}
              max={75}
              value={reductionPct}
              onChange={(e) => setReductionPct(Number(e.target.value))}
            />
          </label>
        </div>
      </section>

      {loading ? (
        <Spinner label="Projecting your 2035 worlds..." />
      ) : (
        <>
          <div className="two-col-sections" style={{ marginBottom: '20px' }}>
            <WorldGlobeVisual
              title="2035: Current Pace"
              subtitle="If daily habits stay unchanged"
              tonnes2035={projection.totalCurrent2035}
              hazeOpacity={projection.currentHaze}
              treeCount={projection.currentTrees}
              accent="#b45309"
            />
            <WorldGlobeVisual
              title="2035: Goal Pace"
              subtitle={`If you achieve a ${reductionPct}% reduction`}
              tonnes2035={projection.totalGoal2035}
              hazeOpacity={projection.goalHaze}
              treeCount={projection.goalTrees}
              accent="#15803d"
            />
          </div>

          <section className="studio-panel" style={{ padding: '20px', textAlign: 'center', borderColor: 'var(--color-green-700)' }}>
            <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--color-green-700)', textTransform: 'uppercase' }}>
              Total Saved by 2035
            </div>
            <div style={{ fontSize: '32px', fontWeight: 800, margin: '4px 0' }}>
              {formatNumber(projection.totalSavedTonnes, 2)} tonnes CO2e
            </div>
            <div style={{ fontSize: '13.5px', color: 'var(--color-text-muted)' }}>
              Equivalent to approximately {formatNumber(projection.treesEquivalent, 0)} mature trees absorbing carbon for a year.
            </div>
          </section>
        </>
      )}
    </div>
  );
}
