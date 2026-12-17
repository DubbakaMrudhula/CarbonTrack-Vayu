import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import PageHeader from '../components/common/PageHeader';
import ProgressTrack from '../components/common/ProgressTrack';
import Spinner from '../components/common/Spinner';
import Alert from '../components/common/Alert';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import goalService from '../api/goalService';
import { toLocalISODate } from '../api/analyticsService';
import { TargetIcon, ShieldCheckIcon, CalendarIcon } from '../components/common/VayuIcons';

const DURATION_OPTIONS = [1, 7, 14, 30, 60, 90];
const REDUCTION_OPTIONS = [5, 10, 15, 20, 25];

function addDaysISO(isoDateStr, daysToAdd) {
  const base = new Date(`${isoDateStr}T00:00:00`);
  base.setDate(base.getDate() + daysToAdd);
  return toLocalISODate(base);
}

export default function GoalsPage() {
  const location = useLocation();
  const todayStr = toLocalISODate(new Date());
  const suggestedPct = location.state?.suggestedPct;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');

  const [activeGoals, setActiveGoals] = useState([]);
  const [activeGoal, setActiveGoal] = useState(null);
  const [progress, setProgress] = useState(null);
  const [history, setHistory] = useState([]);

  // Creation form state
  const [targetPct, setTargetPct] = useState(
    suggestedPct && REDUCTION_OPTIONS.includes(Number(suggestedPct)) ? Number(suggestedPct) : 10
  );
  const [periodDays, setPeriodDays] = useState(30);
  const [startDate, setStartDate] = useState(todayStr);
  const [customTitle, setCustomTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Cancellation modal state
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    document.title = 'Goals | Vayu';
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [activeRes, goalsListRes] = await Promise.all([
        goalService.getActiveGoal().catch(() => null),
        goalService.getGoals().catch(() => [])
      ]);

      const allGoals = Array.isArray(goalsListRes) ? goalsListRes : [];
      const activeList = allGoals.filter((g) => g.status === 'ACTIVE');
      setActiveGoals(activeList);

      if (activeRes && activeRes.goal) {
        setActiveGoal(activeRes.goal);
        setProgress(activeRes);
      } else if (activeRes && activeRes.id) {
        setActiveGoal(activeRes);
        const progRes = await goalService.getGoalProgress(activeRes.id).catch(() => null);
        setProgress(progRes);
      } else if (activeList.length > 0) {
        setActiveGoal(activeList[0]);
        const progRes = await goalService.getGoalProgress(activeList[0].id).catch(() => null);
        setProgress(progRes);
      } else {
        setActiveGoal(null);
        setProgress(null);
      }

      setHistory(allGoals.filter((g) => g.status !== 'ACTIVE'));
    } catch (err) {
      setError(err?.message || 'Failed to load goals data. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectActiveGoal(goalItem) {
    setActiveGoal(goalItem);
    try {
      const progRes = await goalService.getGoalProgress(goalItem.id);
      setProgress(progRes);
    } catch {
      // Keep existing progress on transient error
    }
  }

  const computedEndDate = addDaysISO(startDate || todayStr, Math.max(1, Number(periodDays) || 30) - 1);

  async function handleCreateGoal(e) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const dayWord = Number(periodDays) === 1 ? 'day' : 'days';
      const title = customTitle.trim() || `${targetPct}% reduction over ${periodDays} ${dayWord}`;
      await goalService.createGoal({
        title,
        targetReductionPct: Number(targetPct),
        startDate: startDate || todayStr,
        endDate: computedEndDate
      });
      setCustomTitle('');
      await loadAll();
    } catch (err) {
      const detail = err?.fieldErrors
        ? Object.values(err.fieldErrors).join('. ')
        : null;
      setFormError(detail || err?.message || 'Failed to create goal. Log at least one activity in the last 30 days to establish your baseline.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelGoal() {
    if (!activeGoal) return;
    setCancelling(true);
    try {
      await goalService.cancelGoal(activeGoal.id);
      setCancelModalOpen(false);
      await loadAll();
    } catch (err) {
      setError(err?.message || 'Failed to cancel goal.');
    } finally {
      setCancelling(false);
    }
  }

  const actualTotal = Number(progress?.actualTotalKgCo2e ?? progress?.actualTotalKg ?? 0);
  const expectedTotal = Number(progress?.expectedTotalKgCo2e ?? progress?.expectedTotalKg ?? 0);
  const allowanceTotal = Number(progress?.allowanceTotalKgCo2e ?? progress?.allowanceTotalKg ?? 0);
  const remainingAllowance = Number(progress?.remainingAllowanceKgCo2e ?? progress?.remainingAllowanceKg ?? 0);
  const projectedTotal = Number(progress?.projectedTotalKgCo2e ?? 0);
  const dailyPaceAvailable = progress?.dailyAllowanceAvailable !== false && progress?.dailyAllowanceFromNow !== null && progress?.dailyAllowanceFromNow !== undefined;
  const dailyPaceValue = dailyPaceAvailable
    ? `${Number(progress.dailyAllowanceFromNow).toFixed(2)} kg/day`
    : (progress?.dailyAllowanceFromNowKg !== undefined
      ? `${Number(progress.dailyAllowanceFromNowKg).toFixed(2)} kg/day`
      : 'Limit reached');
  const hasUnloggedDays = Boolean(
    progress && ((progress.daysLogged !== undefined && progress.daysLogged < progress.daysElapsed) || progress.hasUnloggedDays)
  );
  const todayActual = Number(progress?.todayActualKgCo2e ?? 0);
  const todayTarget = Number(progress?.todayTargetKgCo2e ?? activeGoal?.targetDailyKg ?? 0);
  const todayOnTrack = progress?.todayOnTrack !== false;
  const daysLogged = Number(progress?.daysLogged ?? 0);

  return (
    <div className="page-container">
      <PageHeader
        title="Reduction Goals"
        description="Set measurable carbon reduction goals based on your historical baseline and track your weekly pace."
      >
        <Link to="/badges" className="btn btn-secondary">
          <ShieldCheckIcon size={15} />
          <span>View Milestone Badges</span>
        </Link>
      </PageHeader>

      {loading && <Spinner label="Loading goals and milestones..." />}

      {error && !loading && (
        <div style={{ marginBottom: '24px' }}>
          <Alert variant="danger">{error}</Alert>
          <Button variant="secondary" onClick={loadAll}>
            Retry
          </Button>
        </div>
      )}

      {!loading && !error && (
        <>
          {/* Active Goals Switcher (when multiple active goals exist) */}
          {activeGoals.length > 1 && (
            <section className="studio-panel" style={{ padding: '14px 18px', marginBottom: '16px' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '8px' }}>
                Active Goals ({activeGoals.length})
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {activeGoals.map((g) => {
                  const selected = activeGoal?.id === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className={`btn btn-sm ${selected ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => handleSelectActiveGoal(g)}
                    >
                      {g.title}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Active Goal Progress */}
          {activeGoal && progress && (
            <section className="studio-panel" style={{ marginBottom: '32px' }} aria-labelledby="active-goal-heading">
              <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                <div className="section-heading-with-icon">
                  <span className="section-header-emblem" aria-hidden="true">
                    <TargetIcon size={18} />
                  </span>
                  <div>
                    <h2 id="active-goal-heading" className="section-title">
                      {activeGoal.title}
                    </h2>
                    <p className="section-note">
                      Period: {progress.periodDays} days (Day {progress.daysElapsed} of {progress.periodDays}, ends {activeGoal.endDate})
                    </p>
                    {activeGoal.baselineSource === 'QUIZ' && (
                      <p className="section-note" style={{ marginTop: '2px' }}>
                        Based on your quiz estimate
                      </p>
                    )}
                  </div>
                </div>
                <Button
                  variant="secondary"
                  className="btn-sm"
                  onClick={() => setCancelModalOpen(true)}
                >
                  Cancel goal
                </Button>
              </div>

              {/* Progress Track */}
              <div style={{ margin: '16px 0 20px 0' }}>
                <ProgressTrack
                  periodDays={progress.periodDays}
                  daysElapsed={progress.daysElapsed}
                  actualTotal={actualTotal}
                  expectedTotal={expectedTotal}
                  allowanceTotal={allowanceTotal}
                  status={progress.status}
                />
              </div>

              {/* Instant Today's Daily Goal Check (updates immediately on Day 1) */}
              <div
                role="region"
                aria-label="Today's daily goal check"
                style={{
                  marginBottom: '20px',
                  padding: '14px 16px',
                  borderRadius: '10px',
                  border: `1px solid ${todayActual === 0 ? 'var(--color-border)' : (todayOnTrack ? 'var(--color-success, #2E6B56)' : 'var(--color-warning, #B45309)')}`,
                  background: todayActual === 0
                    ? 'var(--color-surface-subtle, rgba(15, 23, 42, 0.03))'
                    : (todayOnTrack ? 'rgba(46, 107, 86, 0.08)' : 'rgba(217, 119, 6, 0.08)'),
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '12px'
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-text)' }}>
                      Today's Goal Check ({todayStr})
                    </span>
                    <span
                      style={{
                        fontSize: '11.5px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        background: todayActual === 0
                          ? 'rgba(100, 116, 139, 0.14)'
                          : (todayOnTrack ? 'rgba(46, 107, 86, 0.16)' : 'rgba(217, 119, 6, 0.18)'),
                        color: todayActual === 0
                          ? 'var(--color-text-muted)'
                          : (todayOnTrack ? 'var(--color-success, #2E6B56)' : '#B45309')
                      }}
                    >
                      {todayActual === 0
                        ? 'Awaiting today log'
                        : (todayOnTrack ? 'Within daily target' : 'Exceeded daily target')}
                    </span>
                  </div>
                  <div style={{ fontSize: '13.5px', color: 'var(--color-text)' }}>
                    <strong>Today: {todayActual.toFixed(2)} / {todayTarget.toFixed(2)} kg CO2e</strong>
                    <span style={{ color: 'var(--color-text-muted)', marginLeft: '8px' }}>
                      ({daysLogged} {daysLogged === 1 ? 'day' : 'days'} logged in period)
                    </span>
                  </div>
                  {progress.status === 'TOO_EARLY' && (
                    <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                      Multi-day trend status activates on Day 3; today's daily check updates live with every logged activity.
                    </div>
                  )}
                </div>
                <Link to="/log-activity" className="btn btn-secondary btn-sm">
                  Log activity
                </Link>
              </div>

              {/* Metrics Grid */}
              <div className="stat-cards-row" style={{ marginBottom: '20px' }}>
                <div className="stat-card">
                  <span className="stat-label">Baseline daily rate</span>
                  <div className="stat-value">{Number(activeGoal.baselineDailyKg || 0).toFixed(2)} kg/day</div>
                  <span className="stat-meta">Historical 30-day baseline</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Target daily rate</span>
                  <div className="stat-value">{Number(activeGoal.targetDailyKg || 0).toFixed(2)} kg/day</div>
                  <span className="stat-meta">{activeGoal.targetReductionPct}% planned reduction</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Remaining allowance</span>
                  <div className="stat-value">{Math.max(0, remainingAllowance).toFixed(1)} kg</div>
                  <span className="stat-meta">Ceiling: {allowanceTotal.toFixed(1)} kg CO2e</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Pace required from now</span>
                  <div className="stat-value">{dailyPaceValue}</div>
                  <span className="stat-meta">
                    Projected: {projectedTotal.toFixed(1)} kg ({progress.projectedOnTrack ? 'On track' : 'Above ceiling'})
                  </span>
                </div>
              </div>

              {/* Weekly Progress Breakdown */}
              {Array.isArray(progress.weeklyProgress) && progress.weeklyProgress.length > 0 && (
                <div style={{ marginTop: '20px' }}>
                  <h3 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text)', marginBottom: '10px' }}>
                    Weekly pace breakdown
                  </h3>
                  <div className="table-responsive">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Week</th>
                          <th>Days</th>
                          <th>Actual emissions</th>
                          <th>Target allowance</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {progress.weeklyProgress.map((w) => {
                          const wkNum = w.weekNumber ?? w.week;
                          const wkDays = w.daysInWeek ?? w.daysElapsed ?? 7;
                          const wkActual = Number(w.actualKgCo2e ?? w.actualTotalKg ?? 0);
                          const wkAllowance = Number(w.expectedKgCo2e ?? w.allowanceKg ?? 0);
                          const wkStatus = w.status || 'ON_TRACK';
                          return (
                            <tr key={wkNum}>
                              <td style={{ fontWeight: 600 }}>Week {wkNum}</td>
                              <td>{wkDays} days</td>
                              <td>{wkActual.toFixed(2)} kg</td>
                              <td>{wkAllowance.toFixed(2)} kg</td>
                              <td>
                                <span className={`progress-status-badge status-${wkStatus.toLowerCase().replace('_', '-')}`}>
                                  {wkStatus.replace('_', ' ')}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Unlogged Days Advisory */}
              {hasUnloggedDays && (
                <div style={{ marginTop: '16px', padding: '10px 14px', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-control)', fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                  {progress.unloggedDaysNote || 'Unlogged days in the active period are counted as 0 kg emitted. Keep logging your daily travel, power, meals, and goods to maintain an accurate carbon ledger.'}
                </div>
              )}
            </section>
          )}

          <section className="studio-panel" style={{ marginBottom: '32px' }} aria-labelledby="create-goal-heading">
              <div className="section-header">
                <div className="section-heading-with-icon">
                  <span className="section-header-emblem" aria-hidden="true">
                    <TargetIcon size={18} />
                  </span>
                  <div>
                    <h2 id="create-goal-heading" className="section-title">
                      Set a reduction goal
                    </h2>
                    <p className="section-note">
                      Create an evidence-based emission reduction target based on your past 30 days of logging.
                    </p>
                  </div>
                </div>
              </div>

              {formError && (
                <div style={{ marginBottom: '16px' }}>
                  <Alert variant="danger">{formError}</Alert>
                </div>
              )}

              <form onSubmit={handleCreateGoal} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div className="form-grid-two">
                  <div className="form-group">
                    <label className="form-label" htmlFor="goal-reduction-select">
                      Target reduction percentage
                    </label>
                    <select
                      id="goal-reduction-select"
                      className="form-select"
                      value={targetPct}
                      onChange={(e) => setTargetPct(Number(e.target.value))}
                    >
                      {REDUCTION_OPTIONS.map((pct) => (
                        <option key={pct} value={pct}>
                          {pct}% reduction
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="goal-duration-select">
                      Goal duration
                    </label>
                    <select
                      id="goal-duration-select"
                      className="form-select"
                      value={periodDays}
                      onChange={(e) => setPeriodDays(Number(e.target.value))}
                    >
                      {DURATION_OPTIONS.map((d) => (
                        <option key={d} value={d}>
                          {d === 1
                            ? '1 day (Single-day goal)'
                            : `${d} days (${Math.round(d / 7)} ${Math.round(d / 7) === 1 ? 'week' : 'weeks'})`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-grid-two">
                  <div className="form-group">
                    <label className="form-label" htmlFor="goal-start-date">
                      Start date
                    </label>
                    <input
                      id="goal-start-date"
                      type="date"
                      className="form-input"
                      min={todayStr}
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="goal-end-date">
                      End date (computed)
                    </label>
                    <input
                      id="goal-end-date"
                      type="date"
                      className="form-input"
                      value={computedEndDate}
                      readOnly
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="goal-title-input">
                    Goal title (optional)
                  </label>
                  <input
                    id="goal-title-input"
                    type="text"
                    className="form-input"
                    placeholder={`${targetPct}% reduction over ${periodDays} days`}
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                  />
                </div>

                <div style={{ padding: '14px 16px', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-control)', fontSize: '13px', color: 'var(--color-text-muted)' }}>
                  <strong>Baseline calculation:</strong> Your daily baseline is calculated automatically from your logged activities in the last 30 days (including today). Log at least 1 activity to start tracking a reduction goal.
                </div>

                <div>
                  <Button type="submit" variant="primary" disabled={submitting}>
                    {submitting ? 'Starting goal...' : 'Start reduction goal'}
                  </Button>
                </div>
              </form>
            </section>

          {/* Goal History Table */}
          <section className="studio-panel" style={{ marginBottom: '32px' }} aria-labelledby="history-heading">
            <div className="section-header">
              <div className="section-heading-with-icon">
                <span className="section-header-emblem" aria-hidden="true">
                  <CalendarIcon size={16} />
                </span>
                <div>
                  <h2 id="history-heading" className="section-title">
                    Goal history
                  </h2>
                  <p className="section-note">
                    Past completed, achieved, and cancelled reduction goals.
                  </p>
                </div>
              </div>
            </div>

            {history.length === 0 ? (
              <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '13px' }}>
                No past goals on record.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Duration</th>
                      <th>Target reduction</th>
                      <th>Target daily</th>
                      <th>Final emissions</th>
                      <th>Status</th>
                      <th>Completed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((g) => (
                      <tr key={g.id}>
                        <td style={{ fontWeight: 600 }}>{g.title}</td>
                        <td>{g.periodDays} days</td>
                        <td>{g.targetReductionPct}%</td>
                        <td>{Number(g.targetDailyKg || 0).toFixed(2)} kg/day</td>
                        <td>{g.finalTotalKg !== null && g.finalTotalKg !== undefined ? `${Number(g.finalTotalKg).toFixed(1)} kg` : 'N/A'}</td>
                        <td>
                          <span className={`progress-status-badge status-${g.status.toLowerCase()}`}>
                            {g.status}
                          </span>
                        </td>
                        <td>{g.completedAt ? new Date(g.completedAt).toLocaleDateString() : 'N/A'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Cancellation Confirmation Modal */}
          {cancelModalOpen && (
            <Modal
              title="Cancel reduction goal"
              isOpen={cancelModalOpen}
              onClose={() => setCancelModalOpen(false)}
            >
              <p style={{ fontSize: '14px', color: 'var(--color-text)', lineHeight: '1.45', margin: '0 0 20px 0' }}>
                Are you sure you want to cancel your active reduction goal? The goal will be archived as cancelled in your history, and your active tracking period will end.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <Button variant="secondary" onClick={() => setCancelModalOpen(false)} disabled={cancelling}>
                  Keep goal
                </Button>
                <Button variant="danger" onClick={handleCancelGoal} disabled={cancelling}>
                  {cancelling ? 'Cancelling...' : 'Confirm cancellation'}
                </Button>
              </div>
            </Modal>
          )}
        </>
      )}
    </div>
  );
}
