import React, { useEffect, useState, useCallback } from 'react';
import levelService from '../api/levelService';
import PageHeader from '../components/common/PageHeader';
import Button from '../components/common/Button';
import Alert from '../components/common/Alert';
import Spinner from '../components/common/Spinner';

export default function LevelsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [savingTheme, setSavingTheme] = useState('');

  const loadLevels = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await levelService.getOverview();
      setData(res);
    } catch (err) {
      setError(err?.message || 'Failed to load level progress.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Levels, Themes & Quests | Vayu';
    loadLevels();
  }, [loadLevels]);

  async function handleSelectTheme(themeId) {
    setSavingTheme(themeId);
    setError('');
    setNotice('');
    try {
      const updated = await levelService.selectTheme(themeId);
      setData(updated);
      setNotice('Cosmetic theme updated for your Eco-World & Trophy Room!');
    } catch (err) {
      setError(err?.message || 'Could not switch theme.');
    } finally {
      setSavingTheme('');
    }
  }

  return (
    <div className="page-container">
      <PageHeader
        title="Level-Up System, Themes & Seasonal Quests"
        description="Earn XP from daily logging (+15 XP), badges (+50 XP), and tree pledges (+40 XP) to unlock cosmetic themes and complete seasonal quests."
      />

      {error && <Alert variant="danger">{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      {loading ? (
        <Spinner label="Loading XP and quests..." />
      ) : data && (
        <>
          <section className="studio-panel" style={{ padding: '20px', marginBottom: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
              <div>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-green-700)' }}>
                  LEVEL {data.level}
                </div>
                <h2 className="section-title" style={{ margin: 0 }}>{data.levelTitle}</h2>
              </div>
              <div style={{ textAlign: 'right' }}>
                <strong style={{ fontSize: '22px' }}>{data.totalXp} XP</strong>
                <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                  {data.currentLevelXp} / {data.nextLevelXp} XP to next level
                </div>
              </div>
            </div>
            <div style={{ height: '12px', borderRadius: '999px', background: 'var(--color-border)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${Math.min(100, Math.round((data.currentLevelXp / Math.max(1, data.nextLevelXp)) * 100))}%`,
                  height: '100%',
                  background: 'var(--color-green-700)'
                }}
              />
            </div>
          </section>

          <section className="studio-panel" style={{ padding: '20px', marginBottom: '20px' }}>
            <h2 className="section-title" style={{ marginBottom: '12px' }}>Seasonal Quest Line</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {(data.seasonalQuests || []).map((q) => {
                const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
                return (
                  <div key={q.id} style={{ padding: '12px 14px', border: '1px solid var(--color-border)', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <div>
                        <strong>{q.title}</strong>
                        <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{q.description}</div>
                      </div>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: q.completed ? 'var(--color-green-700)' : 'var(--color-text-muted)' }}>
                        {q.completed ? 'Completed' : `+${q.xpReward} XP (${q.progress}/${q.target})`}
                      </span>
                    </div>
                    <div style={{ height: '7px', borderRadius: '999px', background: 'var(--color-border)', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: 'var(--color-green-700)' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="studio-panel" style={{ padding: '20px' }}>
            <h2 className="section-title" style={{ marginBottom: '12px' }}>Unlockable Cosmetic Themes</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
              {(data.themes || []).map((theme) => (
                <div
                  key={theme.id}
                  style={{
                    padding: '14px',
                    borderRadius: '10px',
                    border: theme.selected ? `2px solid ${theme.primaryHex}` : '1px solid var(--color-border)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                    <span style={{ width: '14px', height: '14px', borderRadius: '999px', background: theme.primaryHex, display: 'inline-block' }} />
                    <strong>{theme.name}</strong>
                  </div>
                  <p style={{ fontSize: '12.5px', color: 'var(--color-text-muted)', margin: '0 0 10px 0' }}>
                    {theme.description}
                  </p>
                  {theme.selected ? (
                    <span style={{ fontSize: '12px', fontWeight: 700, color: theme.primaryHex }}>Active Theme</span>
                  ) : (
                    <Button
                      type="button"
                      variant="secondary"
                      className="btn-sm"
                      disabled={!theme.unlocked || Boolean(savingTheme)}
                      loading={savingTheme === theme.id}
                      onClick={() => handleSelectTheme(theme.id)}
                    >
                      {theme.unlocked ? 'Equip Theme' : `Unlocks at Level ${theme.unlockLevel}`}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
