import React, { useEffect, useState, useMemo, useContext } from 'react';
import { Link, useSearchParams, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthContext } from '../context/AuthContext';
import CategoryTabs from '../components/activity/CategoryTabs';
import TransportForm from '../components/activity/TransportForm';
import ElectricityForm from '../components/activity/ElectricityForm';
import FoodForm from '../components/activity/FoodForm';
import ShoppingForm from '../components/activity/ShoppingForm';
import EmissionResultCard from '../components/activity/EmissionResultCard';
import QuickLogBar from '../components/routines/QuickLogBar';
import VoiceLogButton from '../components/voice/VoiceLogButton';
import ImageLogScanner from '../components/activity/ImageLogScanner';
import Alert from '../components/common/Alert';
import Spinner from '../components/common/Spinner';
import { CategoryIcon, TargetIcon, ShieldCheckIcon } from '../components/common/VayuIcons';
import emissionFactorService from '../api/emissionFactorService';
import activityService from '../api/activityService';
import goalService from '../api/goalService';
import badgeService from '../api/badgeService';
import userService from '../api/userService';
import { getLocalizedDisplayName } from '../utils/formatters';
import { enqueuePendingActivity, generateClientRequestId } from '../offline/queue';
import { isNetworkError } from '../offline/syncService';

const TABS = [
  { id: 'TRANSPORTATION', label: 'Transportation' },
  { id: 'ELECTRICITY', label: 'Electricity and energy' },
  { id: 'FOOD', label: 'Food' },
  { id: 'SHOPPING', label: 'Shopping' }
];

const VALID_TAB_IDS = new Set(TABS.map((t) => t.id));

export default function ActivityLoggingPage() {
  const { t, i18n } = useTranslation();
  const auth = useContext(AuthContext);
  const user = auth?.user || null;
  const location = useLocation();
  const [prefill, setPrefill] = useState(location.state?.prefill || null);
  const [searchParams] = useSearchParams();
  const initialCategory = prefill?.category || searchParams.get('category');
  const [activeTab, setActiveTab] = useState(
    VALID_TAB_IDS.has(initialCategory) ? initialCategory : 'TRANSPORTATION'
  );
  const [factorsByCategory, setFactorsByCategory] = useState({});
  const [currency, setCurrency] = useState('INR');
  const [factorsLoading, setFactorsLoading] = useState(true);
  const [factorsError, setFactorsError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitResult, setSubmitResult] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [liveFeedback, setLiveFeedback] = useState(null);

  async function loadLiveFeedback() {
    try {
      const [activeRes, badgesRes] = await Promise.all([
        goalService.getActiveGoal().catch(() => null),
        badgeService.getBadges().catch(() => [])
      ]);

      let activeGoal = null;
      let goalProgress = null;
      if (activeRes && activeRes.goal) {
        activeGoal = activeRes.goal;
        goalProgress = activeRes;
      } else if (activeRes && activeRes.id) {
        activeGoal = activeRes;
        goalProgress = await goalService.getGoalProgress(activeRes.id).catch(() => null);
      }

      const badgeList = Array.isArray(badgesRes) ? badgesRes : [];
      const earnedBadges = badgeList.filter((b) => b.earned);
      const firstActivityBadge = badgeList.find((b) => b.code === 'FIRST_ACTIVITY') || null;
      setLiveFeedback({
        activeGoal,
        goalProgress,
        earnedBadges,
        totalBadges: badgeList.length,
        firstActivityBadge
      });
    } catch {
      // Non-blocking feedback panel
    }
  }

  useEffect(() => {
    document.title = 'Activity Logging | Vayu';
    loadInitialData();
  }, []);

  useEffect(() => {
    if (VALID_TAB_IDS.has(initialCategory)) {
      setActiveTab(initialCategory);
    }
  }, [initialCategory]);

  async function loadInitialData() {
    setFactorsLoading(true);
    setFactorsError('');
    try {
      const [factors, prefs] = await Promise.all([
        emissionFactorService.getFactors(),
        userService.getPreferences().catch(() => null)
      ]);
      const grouped = {};
      (factors || []).forEach((f) => {
        if (!grouped[f.category]) grouped[f.category] = [];
        grouped[f.category].push(f);
      });
      setFactorsByCategory(grouped);
      if (prefs?.currency) {
        setCurrency(prefs.currency);
      }
    } catch (err) {
      setFactorsError(err?.message || 'Failed to load activity types. Please reload the page.');
    } finally {
      setFactorsLoading(false);
    }
  }

  async function handleSubmit(payload) {
    setSubmitting(true);
    setSubmitError('');
    setFieldErrors({});
    setSubmitResult(null);
    setSuccessMessage('');
    const clientRequestId = generateClientRequestId();
    const requestPayload = { ...payload, clientRequestId };
    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const offlineErr = new Error('Offline');
        offlineErr.status = 0;
        throw offlineErr;
      }
      const result = await activityService.createActivity(requestPayload);
      setSubmitResult(result);
      setSuccessMessage('Activity logged successfully.');
      window.dispatchEvent(new CustomEvent('vayu:activity-logged'));
      await loadLiveFeedback();
      return true;
    } catch (err) {
      if (isNetworkError(err) && user?.id && user?.role !== 'ADMIN') {
        const matched = (factorsByCategory[payload.category] || []).find(
          (f) => f.activityType === payload.activityType
        );
        await enqueuePendingActivity({
          userId: user.id,
          payload: requestPayload,
          displayName: matched ? getLocalizedDisplayName(matched, i18n.language) : payload.activityType
        });
        setSuccessMessage(t('activity.savedOffline'));
        return true;
      }
      const msg = err?.message || 'Failed to log activity.';
      setSubmitError(msg);
      if (err?.fieldErrors && Array.isArray(err.fieldErrors)) {
        const mapped = {};
        err.fieldErrors.forEach(({ field, message }) => {
          mapped[field] = message;
        });
        setFieldErrors(mapped);
      }
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  const currentFactors = factorsByCategory[activeTab] || [];
  const asideFactors = useMemo(() => {
    if (activeTab === 'SHOPPING') {
      return currentFactors.filter((f) => f.unit === currency);
    }
    return currentFactors;
  }, [activeTab, currentFactors, currency]);

  const asideGroups = useMemo(() => {
    const map = {};
    asideFactors.forEach((f) => {
      const groupName = f.modeGroup || 'General';
      if (!map[groupName]) map[groupName] = [];
      map[groupName].push(f);
    });
    return Object.entries(map);
  }, [asideFactors]);

  const allActiveFactors = useMemo(() => {
    return Object.values(factorsByCategory).flat();
  }, [factorsByCategory]);

  const activeTabInfo = TABS.find((t) => t.id === activeTab);

  const prefillForActiveTab = useMemo(() => {
    if (!prefill || prefill.category !== activeTab) return null;
    return {
      activityType: prefill.activityType,
      quantity: prefill.quantity,
      logDate: prefill.logDate,
      unit: prefill.unit,
      isPrefill: true
    };
  }, [prefill, activeTab]);

  function renderForm() {
    const props = {
      factors: currentFactors,
      initialValues: prefillForActiveTab,
      onSubmit: handleSubmit,
      loading: submitting,
      serverErrors: fieldErrors
    };
    switch (activeTab) {
      case 'TRANSPORTATION':
        return <TransportForm {...props} />;
      case 'ELECTRICITY':
        return <ElectricityForm {...props} />;
      case 'FOOD':
        return <FoodForm {...props} />;
      case 'SHOPPING':
        return (
          <ShoppingForm
            {...props}
            currency={
              prefill?.category === 'SHOPPING' && (prefill?.unit === 'INR' || prefill?.unit === 'USD')
                ? prefill.unit
                : currency
            }
          />
        );
      default:
        return null;
    }
  }

  if (factorsLoading) {
    return (
      <div className="page-container">
        <Spinner label="Loading activity types..." />
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <span className="hero-eyebrow">DAILY TRACKER</span>
          <h1 className="page-title">Log Activity</h1>
          <p className="page-sub">
            Choose a category and record your everyday activity to track its footprint.
          </p>
        </div>
        <Link to="/my-activities" className="btn btn-secondary">
          My Activities
        </Link>
      </div>

      {factorsError && <Alert variant="danger">{factorsError}</Alert>}
      {successMessage && <Alert variant="success">{successMessage}</Alert>}
      {submitError && <Alert variant="danger">{submitError}</Alert>}

      <QuickLogBar onLogged={loadLiveFeedback} />

      <div className="log-studio-grid">
        <div className="log-activity-card">
          <VoiceLogButton
            factors={allActiveFactors}
            onPrefill={(picked) => {
              setPrefill(picked);
              if (VALID_TAB_IDS.has(picked.category)) {
                setActiveTab(picked.category);
              }
            }}
          />
          <ImageLogScanner
            onPrefill={(picked) => {
              setPrefill(picked);
              if (VALID_TAB_IDS.has(picked.category)) {
                setActiveTab(picked.category);
              }
            }}
            onLogged={async (scanResult) => {
              setSuccessMessage(
                `Logged ${scanResult.displayName}: ${Number(scanResult.estimatedEmissionKgCo2e || 0).toFixed(4)} kg CO2e from uploaded photo.`
              );
              window.dispatchEvent(new CustomEvent('vayu:activity-logged'));
              await loadLiveFeedback();
            }}
          />
          <CategoryTabs
            tabs={TABS}
            activeTab={activeTab}
            onChange={(tab) => {
              setActiveTab(tab);
              setSubmitResult(null);
              setLiveFeedback(null);
              setSubmitError('');
              setFieldErrors({});
              setSuccessMessage('');
            }}
          >
            {renderForm()}
          </CategoryTabs>
        </div>

        <aside className="log-studio-aside" aria-label="Supported activities">
          {submitResult && <EmissionResultCard result={submitResult} />}

          {liveFeedback && (
            <div
              className="studio-panel"
              style={{ marginBottom: '16px', padding: '16px 18px' }}
              role="region"
              aria-label="Live goals and badges update"
            >
              <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--color-text-muted)', marginBottom: '10px' }}>
                Goals &amp; Badges Status
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <TargetIcon size={16} />
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--color-text)' }}>
                        {liveFeedback.activeGoal ? liveFeedback.activeGoal.title : 'Reduction goal'}
                      </div>
                      {liveFeedback.activeGoal && liveFeedback.goalProgress ? (
                        <div style={{ color: 'var(--color-text-muted)', marginTop: '2px' }}>
                          Today: {Number(liveFeedback.goalProgress.todayActualKgCo2e ?? 0).toFixed(2)} /{' '}
                          {Number(liveFeedback.goalProgress.todayTargetKgCo2e ?? liveFeedback.activeGoal.targetDailyKg ?? 0).toFixed(2)} kg CO2e (
                          {liveFeedback.goalProgress.todayOnTrack !== false ? 'Within daily target' : 'Exceeded daily target'})
                        </div>
                      ) : (
                        <div style={{ color: 'var(--color-text-muted)', marginTop: '2px' }}>
                          No active goal set yet.
                        </div>
                      )}
                    </div>
                  </div>
                  <Link to="/goals" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                    {liveFeedback.activeGoal ? 'View goal' : 'Set goal'}
                  </Link>
                </div>

                <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <ShieldCheckIcon size={16} />
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--color-text)' }}>
                        {liveFeedback.earnedBadges.length} of {liveFeedback.totalBadges} badges earned
                      </div>
                      <div style={{ color: 'var(--color-text-muted)', marginTop: '2px' }}>
                        {liveFeedback.firstActivityBadge?.earned
                          ? `Unlocked: ${liveFeedback.firstActivityBadge.name}`
                          : 'Track activities cleanly to unlock milestone badges.'}
                      </div>
                    </div>
                  </div>
                  <Link to="/badges" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                    View badges
                  </Link>
                </div>
              </div>
            </div>
          )}

          <div className="studio-panel factor-guide-card">
            <div className="factor-guide-header">
              <span className="factor-guide-icon" aria-hidden="true">
                <CategoryIcon category={activeTab} size={16} />
              </span>
              <div>
                <h2 className="section-title">
                  {activeTabInfo?.label || activeTab} choices
                </h2>
                <p className="factor-guide-sub">
                  Verified everyday activities grouped for quick selection
                </p>
              </div>
            </div>

            {activeTab === 'SHOPPING' && (
              <div className="factor-currency-note">
                <span>Preferred currency</span>
                <strong>{currency}</strong>
              </div>
            )}

            {asideGroups.length === 0 ? (
              <p className="section-note">No activity choices are available right now.</p>
            ) : (
              <div className="factor-group-stack">
                {asideGroups.map(([groupName, items]) => (
                  <div key={groupName} className="factor-group-block">
                    <div className="factor-group-heading">{groupName}</div>
                    <ul className="factor-list" role="list">
                      {items.map((f) => (
                        <li
                          key={`${f.activityType}-${f.unit}`}
                          className="factor-list-item"
                          role="listitem"
                        >
                          <div className="factor-item-name">{getLocalizedDisplayName(f, i18n.language)}</div>
                          <div className="factor-item-meta">
                            <span>Unit: {f.unit}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
