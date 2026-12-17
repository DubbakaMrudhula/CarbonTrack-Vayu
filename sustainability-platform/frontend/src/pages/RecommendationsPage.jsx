import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/common/PageHeader';
import SegmentedControl from '../components/common/SegmentedControl';
import Spinner from '../components/common/Spinner';
import Alert from '../components/common/Alert';
import Button from '../components/common/Button';
import recommendationService from '../api/recommendationService';
import {
  AwardIcon,
  TrendingUpIcon,
  CategoryIcon,
  PlusIcon
} from '../components/common/VayuIcons';

const RANGE_OPTIONS = [
  { value: '7', label: 'Past 7 days' },
  { value: '30', label: 'Past 30 days' },
  { value: '90', label: 'Past 90 days' }
];

const CATEGORY_LABELS = {
  TRANSPORTATION: 'Transportation',
  ELECTRICITY: 'Electricity',
  FOOD: 'Food and diet',
  SHOPPING: 'Shopping and goods',
  GENERAL: 'General'
};

const DIFFICULTY_STYLES = {
  EASY: {
    label: 'Easy step',
    bg: 'var(--color-green-50)',
    color: 'var(--color-green-800)',
    border: 'var(--color-green-200)'
  },
  MEDIUM: {
    label: 'Moderate step',
    bg: 'var(--color-surface-subtle)',
    color: 'var(--color-text)',
    border: 'var(--color-border)'
  },
  HIGH: {
    label: 'High commitment',
    bg: '#FEF3C7',
    color: '#92400E',
    border: '#FDE68A'
  }
};

export default function RecommendationsPage() {
  const [days, setDays] = useState('30');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);

  useEffect(() => {
    document.title = 'Recommendations | Vayu';
  }, []);

  useEffect(() => {
    loadRecommendations(Number(days));
  }, [days]);

  async function loadRecommendations(selectedDays) {
    setLoading(true);
    setError('');
    try {
      const res = await recommendationService.getRecommendations(selectedDays);
      setData(res);
    } catch (err) {
      setError(err?.message || 'Failed to load recommendations. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    setError('');
    try {
      const res = await recommendationService.refreshRecommendations(Number(days));
      setData(res);
    } catch (err) {
      setError(err?.message || 'Failed to refresh AI recommendations. Please try again.');
    } finally {
      setRefreshing(false);
    }
  }

  const daysNum = Number(days) || 30;
  const isGeminiActive = data?.source === 'GEMINI';
  const isFallbackMode = data?.source === 'FALLBACK';
  const aiRecommendations = data?.aiRecommendations || [];
  const ruleItems = data?.items || [];
  const totalPotentialSavings = aiRecommendations.reduce(
    (sum, rec) => sum + Math.max(0, Number(rec.estimatedSavingKgCo2e || 0)),
    0
  );
  const topDriver = ruleItems[0] || null;

  return (
    <div className="page-container">
      <PageHeader
        title="Personalized Recommendations"
        description="Actionable carbon reduction advice generated from your logged activities using Gemini AI and verified emission factors."
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <SegmentedControl
            options={RANGE_OPTIONS}
            value={days}
            onChange={setDays}
            ariaLabel="Recommendation timeframe"
          />
          <Button
            variant="secondary"
            onClick={handleRefresh}
            disabled={loading || refreshing}
          >
            {refreshing ? 'Analyzing...' : 'Refresh AI advice'}
          </Button>
        </div>
      </PageHeader>

      {loading && <Spinner label="Analyzing your activity ledger..." />}

      {error && !loading && (
        <div style={{ marginBottom: '24px' }}>
          <Alert variant="danger">{error}</Alert>
          <Button variant="secondary" onClick={() => loadRecommendations(daysNum)}>
            Retry
          </Button>
        </div>
      )}

      {!loading && !error && data && (
        <>
          {/* Source & Summary Banner */}
          <section
            className="studio-panel"
            style={{ marginBottom: '24px', padding: '18px 20px' }}
            aria-label="Recommendation engine status"
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: data.aiSummary || data.aiMessage ? '10px' : 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: '8px',
                    backgroundColor: isGeminiActive ? 'var(--color-green-50)' : '#FEF3C7',
                    color: isGeminiActive ? 'var(--color-green-800)' : '#92400E',
                    border: `1px solid ${isGeminiActive ? 'var(--color-green-200)' : '#FDE68A'}`
                  }}
                >
                  {isGeminiActive ? 'Live Gemini AI' : isFallbackMode ? 'Smart Data Fallback (Auto-Retrying Gemini)' : 'Standard Rules Mode'}
                </span>
                <span style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>
                  Window: Past {daysNum} days
                </span>
              </div>
              <Link to="/log-activity" className="btn btn-primary btn-sm">
                <PlusIcon size={14} />
                <span>Log new activity</span>
              </Link>
            </div>

            {data.aiSummary && (
              <p style={{ margin: 0, fontSize: '14px', color: 'var(--color-text)', lineHeight: '1.55' }}>
                {data.aiSummary}
              </p>
            )}

            {data.aiMessage && (
              <p style={{ margin: data.aiSummary ? '8px 0 0 0' : 0, fontSize: '13px', color: 'var(--color-text-muted)', lineHeight: '1.5' }}>
                {data.aiMessage}
              </p>
            )}
          </section>

          {aiRecommendations.length > 0 && (
            <div className="kpi-grid" style={{ marginBottom: '20px' }}>
              <div className="kpi-card">
                <div className="kpi-label">Potential Savings</div>
                <div className="kpi-value">{totalPotentialSavings.toFixed(1)} kg</div>
                <div className="kpi-meta">Over {daysNum} days across {aiRecommendations.length} actions</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Top Emission Driver</div>
                <div className="kpi-value">{topDriver ? `${Number(topDriver.sharePct || 0).toFixed(0)}%` : 'Active'}</div>
                <div className="kpi-meta">{topDriver ? topDriver.displayName : 'Based on your activity ledger'}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Advice Engine</div>
                <div className="kpi-value" style={{ fontSize: '20px' }}>{isGeminiActive ? 'Gemini AI' : 'Data Fallback'}</div>
                <div className="kpi-meta">{isGeminiActive ? 'Real-time personalized plan' : 'Auto-switches back to Gemini'}</div>
              </div>
            </div>
          )}

          {/* Empty State if no activities logged */}
          {ruleItems.length === 0 && aiRecommendations.length === 0 ? (
            <section className="studio-panel" style={{ padding: '32px 24px', textAlign: 'center' }}>
              <h2 className="section-title" style={{ marginBottom: '8px' }}>
                No activity data in the past {daysNum} days
              </h2>
              <p style={{ color: 'var(--color-text-muted)', fontSize: '14px', maxWidth: '520px', margin: '0 auto 18px auto', lineHeight: '1.5' }}>
                {data.reason || 'Record your daily travel, electricity usage, food choices, or purchases to unlock personalized Gemini AI recommendations and exact CO2e swap savings.'}
              </p>
              <Link to="/log-activity" className="btn btn-primary">
                <PlusIcon size={15} />
                <span>Log your first activity</span>
              </Link>
            </section>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {/* Gemini AI Personalized Recommendations */}
              {aiRecommendations.length > 0 && (
                <section className="studio-panel" aria-labelledby="gemini-recs-heading">
                  <div className="section-header">
                    <div className="section-heading-with-icon">
                      <span className="section-header-emblem" aria-hidden="true">
                        <AwardIcon size={16} />
                      </span>
                      <div>
                        <h2 id="gemini-recs-heading" className="section-title">
                          Gemini AI Action Plan
                        </h2>
                        <p className="section-note">
                          Tailored steps based on your recent activity ledger and profile preferences.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '16px' }}>
                    {aiRecommendations.map((rec, index) => {
                      const diffStyle = DIFFICULTY_STYLES[rec.difficulty] || DIFFICULTY_STYLES.MEDIUM;
                      const catLabel = CATEGORY_LABELS[rec.category] || rec.category || 'General';
                      const savingVal = Number(rec.estimatedSavingKgCo2e || 0);
                      const savingShare = totalPotentialSavings > 0
                        ? Math.min(100, Math.round((savingVal / totalPotentialSavings) * 100))
                        : 0;
                      return (
                        <article
                          key={`${rec.title}-${index}`}
                          style={{
                            padding: '18px',
                            border: '1px solid var(--color-border)',
                            borderTop: index === 0 ? '3px solid var(--color-accent)' : '1px solid var(--color-border)',
                            borderRadius: '14px',
                            backgroundColor: 'var(--color-surface)',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            gap: '12px'
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: 'var(--color-accent)' }}>
                                <span>#{index + 1}</span>
                                <CategoryIcon category={rec.category} size={14} />
                                <span>{catLabel}</span>
                              </span>
                              <span
                                style={{
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  padding: '3px 9px',
                                  borderRadius: '8px',
                                  backgroundColor: diffStyle.bg,
                                  color: diffStyle.color,
                                  border: `1px solid ${diffStyle.border}`
                                }}
                              >
                                {diffStyle.label}
                              </span>
                            </div>

                            <h3 style={{ margin: '0 0 6px 0', fontSize: '15.5px', fontWeight: 700, color: 'var(--color-text)' }}>
                              {rec.title}
                            </h3>
                            <p style={{ margin: 0, fontSize: '13px', color: 'var(--color-text-muted)', lineHeight: '1.55' }}>
                              {rec.advice}
                            </p>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {rec.estimatedSavingKgCo2e !== null && rec.estimatedSavingKgCo2e !== undefined && (
                              <div
                                style={{
                                  padding: '10px 12px',
                                  backgroundColor: 'var(--color-green-50)',
                                  border: '1px solid var(--color-green-200)',
                                  borderRadius: '10px',
                                  fontSize: '12.5px',
                                  color: 'var(--color-green-800)'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                                  <span>Estimated reduction</span>
                                  <strong>{savingVal.toFixed(1)} kg CO2e</strong>
                                </div>
                                <div style={{ height: '6px', borderRadius: '999px', background: 'rgba(21, 128, 61, 0.16)', overflow: 'hidden' }}>
                                  <div style={{ width: `${Math.max(12, savingShare)}%`, height: '100%', background: 'var(--color-accent)' }} />
                                </div>
                              </div>
                            )}
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                              <Link to="/goals" className="btn btn-secondary btn-sm">
                                Set Goal
                              </Link>
                              <Link to="/log-activity" className="btn btn-secondary btn-sm">
                                Log Swap
                              </Link>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Verified Ledger Drivers & Exact Factor Swaps */}
              {ruleItems.length > 0 && (
                <section className="studio-panel" aria-labelledby="verified-swaps-heading">
                  <div className="section-header">
                    <div className="section-heading-with-icon">
                      <span className="section-header-emblem" aria-hidden="true">
                        <TrendingUpIcon size={16} />
                      </span>
                      <div>
                        <h2 id="verified-swaps-heading" className="section-title">
                          Top Carbon Drivers and Verified Swaps
                        </h2>
                        <p className="section-note">
                          Exact savings calculated from official emission factors in your ledger.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {ruleItems.map((item) => (
                      <div
                        key={item.activityType}
                        style={{
                          padding: '16px',
                          border: '1px solid var(--color-border)',
                          borderRadius: '6px',
                          backgroundColor: 'var(--color-surface)'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <CategoryIcon category={item.category} size={16} />
                            <span style={{ fontWeight: 600, fontSize: '15px', color: 'var(--color-text)' }}>
                              {item.displayName}
                            </span>
                            <span
                              style={{
                                fontSize: '11.5px',
                                padding: '2px 6px',
                                borderRadius: '3px',
                                backgroundColor: 'var(--color-surface-subtle)',
                                color: 'var(--color-text-muted)'
                              }}
                            >
                              {Number(item.share || 0).toFixed(1)}% of total
                            </span>
                          </div>
                          <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--color-accent)' }}>
                            {Number(item.totalKgCo2e || 0).toFixed(2)} kg CO2e
                          </span>
                        </div>

                        {Array.isArray(item.tips) && item.tips.length > 0 ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {item.tips.map((tip) => (
                              <div
                                key={tip.id}
                                style={{
                                  padding: '10px 12px',
                                  backgroundColor: 'var(--color-green-50)',
                                  border: '1px solid var(--color-green-200)',
                                  borderRadius: '4px'
                                }}
                              >
                                <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--color-green-800)', marginBottom: '3px' }}>
                                  {tip.title}
                                </div>
                                <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--color-text-muted)', lineHeight: '1.45' }}>
                                  {tip.body}
                                </p>
                                {tip.potentialSaving && (
                                  <div style={{ marginTop: '6px', fontSize: '12px', color: 'var(--color-green-800)' }}>
                                    Verified swap saving: <strong>{Number(tip.potentialSaving.savingKgCo2e || 0).toFixed(2)} kg CO2e</strong> by switching to {tip.potentialSaving.alternativeDisplayName}.
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                            Consider reducing frequency or choosing a lower emission alternative for this activity.
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
