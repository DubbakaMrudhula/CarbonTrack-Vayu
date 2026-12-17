import React, { useEffect, useState, useMemo, useContext } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthContext } from '../context/AuthContext';
import PageHeader from '../components/common/PageHeader';
import StatCard from '../components/common/StatCard';
import Sparkline from '../components/common/Sparkline';
import AnalyticsFilterBar, {
  CATEGORY_LABELS,
  computeDaysInclusive
} from '../components/analytics/AnalyticsFilterBar';
import CategoryShareBars from '../components/analytics/CategoryShareBars';
import EquivalentLine from '../components/analytics/EquivalentLine';
import StreakGrid from '../components/analytics/StreakGrid';
import ActivityNotes from '../components/insights/ActivityNotes';
import Spinner from '../components/common/Spinner';
import Alert from '../components/common/Alert';
import Button from '../components/common/Button';
import analyticsService, { getDateRangeForDays, toLocalISODate } from '../api/analyticsService';
import benchmarkService from '../api/benchmarkService';
import activityService from '../api/activityService';
import notesService from '../api/notesService';
import reportService from '../api/reportService';
import {
  ActivityIcon,
  TrendingUpIcon,
  CalendarIcon,
  PieChartIcon,
  UsersIcon,
  ListIcon,
  AwardIcon,
  CategoryIcon
} from '../components/common/VayuIcons';
import { formatDate, formatCO2e, getLocalizedDisplayName } from '../utils/formatters';

function buildAllowedMonths(createdAt) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  let earliest = new Date(currentYear, currentMonth - 23, 1);
  if (createdAt) {
    const parsed = new Date(createdAt);
    if (!isNaN(parsed.getTime())) {
      const createdMonth = new Date(parsed.getFullYear(), parsed.getMonth(), 1);
      if (createdMonth > earliest) {
        earliest = createdMonth;
      }
    }
  }
  const options = [];
  for (let i = 0; i < 24; i += 1) {
    const d = new Date(currentYear, currentMonth - i, 1);
    if (d < earliest && i > 0) break;
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const label = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    options.push({ value: `${yyyy}-${mm}`, label });
  }
  return options;
}

export default function InsightsPage() {
  const { t, i18n } = useTranslation();
  const auth = useContext(AuthContext);
  const user = auth?.user || null;
  const initialRange = useMemo(() => getDateRangeForDays(30), []);
  const allowedMonths = useMemo(() => buildAllowedMonths(user?.createdAt), [user?.createdAt]);

  const [preset, setPreset] = useState('30');
  const [fromDate, setFromDate] = useState(initialRange.from);
  const [toDate, setToDate] = useState(initialRange.to);
  const [granularity, setGranularity] = useState('DAILY');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [filterError, setFilterError] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [totals, setTotals] = useState(null);
  const [periodCompare, setPeriodCompare] = useState(null);
  const [trendData, setTrendData] = useState([]);
  const [streakData, setStreakData] = useState(null);
  const [benchmark, setBenchmark] = useState(null);
  const [activitiesPage, setActivitiesPage] = useState(null);
  const [notesData, setNotesData] = useState(null);

  const [selectedMonth, setSelectedMonth] = useState(() => allowedMonths[0]?.value || '');
  const [reportLoading, setReportLoading] = useState(false);
  const [csvLoading, setCsvLoading] = useState(false);
  const [reportError, setReportError] = useState('');

  useEffect(() => {
    document.title = 'Analytics | Vayu';
  }, []);

  function handlePresetChange(newPreset) {
    setPreset(newPreset);
    setFilterError('');
    const range = getDateRangeForDays(Number(newPreset));
    setFromDate(range.from);
    setToDate(range.to);
  }

  function handleFromDateChange(value) {
    setPreset('CUSTOM');
    setFromDate(value);
  }

  function handleToDateChange(value) {
    setPreset('CUSTOM');
    setToDate(value);
  }

  function handleResetFilters() {
    const range = getDateRangeForDays(30);
    setPreset('30');
    setFromDate(range.from);
    setToDate(range.to);
    setGranularity('DAILY');
    setSelectedCategory('ALL');
    setFilterError('');
  }

  useEffect(() => {
    if (!fromDate || !toDate) return;
    if (fromDate > toDate) {
      setFilterError('Start date cannot be after end date.');
      return;
    }
    const spanDays = computeDaysInclusive(fromDate, toDate);
    if (spanDays > 366) {
      setFilterError('Date range cannot exceed 366 days.');
      return;
    }
    setFilterError('');
    loadData(fromDate, toDate, granularity, selectedCategory, spanDays);
  }, [fromDate, toDate, granularity, selectedCategory]);

  async function loadData(from, to, gran, category, spanDays) {
    setLoading(true);
    setError('');
    try {
      const benchDays = Math.min(90, Math.max(7, spanDays));
      const comparePeriod = spanDays <= 7 ? 'WEEK' : 'MONTH';
      const activityParams = {
        from,
        to,
        page: 0,
        size: 15
      };
      if (category && category !== 'ALL') {
        activityParams.category = category;
      }

      const results = await Promise.allSettled([
        analyticsService.getTotalsByRange(from, to),
        analyticsService.getPeriodCompare(comparePeriod, to),
        analyticsService.getTrendByRange(gran, from, to),
        analyticsService.getStreak(to),
        benchmarkService.getBenchmark(benchDays),
        activityService.listActivities(activityParams),
        notesService.getNotes(to)
      ]);

      const totalsRes = results[0].status === 'fulfilled' ? results[0].value : null;
      const compareRes = results[1].status === 'fulfilled' ? results[1].value : null;
      const trendRes = results[2].status === 'fulfilled' ? results[2].value : null;
      const streakRes = results[3].status === 'fulfilled' ? results[3].value : null;
      const benchRes = results[4].status === 'fulfilled' ? results[4].value : null;
      const actRes = results[5].status === 'fulfilled' ? results[5].value : null;
      const notesRes = results[6].status === 'fulfilled' ? results[6].value : null;

      if (!totalsRes && !compareRes && !trendRes) {
        const firstErr = results[0].status === 'rejected' ? results[0].reason : null;
        setError(firstErr?.message || 'Unable to load analytics data. Please check your connection and retry.');
      }

      setTotals(totalsRes);
      setPeriodCompare(compareRes);
      setTrendData(trendRes?.buckets || []);
      setStreakData(streakRes);
      setBenchmark(benchRes);
      setActivitiesPage(actRes);
      setNotesData(notesRes);
    } catch (err) {
      setError(err?.message || 'Failed to load analytics. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const daysInRange = computeDaysInclusive(fromDate, toDate);
  const overallTotalKg = Number(totals?.totalKgCo2e ?? totals?.totalKg ?? 0);

  // Build category map from backend perCategoryTotals
  const categoryMap = {};
  if (totals?.perCategoryTotals && typeof totals.perCategoryTotals === 'object') {
    Object.entries(totals.perCategoryTotals).forEach(([key, val]) => {
      categoryMap[key] = Number(val || 0);
    });
  } else if (Array.isArray(totals?.categoryTotals)) {
    totals.categoryTotals.forEach((c) => {
      categoryMap[c.category] = Number(c.totalKg ?? c.totalKgCo2e ?? 0);
    });
  }

  const isFilteredByCategory = selectedCategory !== 'ALL';
  const activeCategoryLabel = isFilteredByCategory
    ? (CATEGORY_LABELS[selectedCategory] || selectedCategory)
    : 'All categories';

  const displayedTotalKg = isFilteredByCategory
    ? Number(categoryMap[selectedCategory] || 0)
    : overallTotalKg;

  const displayedSharePct = isFilteredByCategory && overallTotalKg > 0
    ? (displayedTotalKg / overallTotalKg) * 100
    : 100;

  const displayedDailyAvg = isFilteredByCategory
    ? (displayedTotalKg / daysInRange)
    : (totals?.dailyAverage !== undefined && totals?.dailyAverage !== null
      ? Number(totals.dailyAverage)
      : (overallTotalKg / daysInRange));

  const factorUsed = Number(totals?.equivalentFactorUsed || 0.17048);
  const displayedCarKm = isFilteredByCategory
    ? (factorUsed > 0 ? displayedTotalKg / factorUsed : 0)
    : (totals?.equivalentKmPetrolCar !== undefined && totals?.equivalentKmPetrolCar !== null
      ? Number(totals.equivalentKmPetrolCar)
      : (displayedTotalKg / 0.17048));

  // Period comparison (overall or specific category delta)
  const categoryDeltaObj = isFilteredByCategory && periodCompare?.categoryDeltas
    ? periodCompare.categoryDeltas[selectedCategory]
    : null;
  const pctChangeRaw = isFilteredByCategory
    ? categoryDeltaObj?.percentageChange
    : (periodCompare?.percentageChange ?? periodCompare?.pctChange);
  const hasPctChange = pctChangeRaw !== null && pctChangeRaw !== undefined;
  const pctChangeVal = hasPctChange ? Number(pctChangeRaw) : null;
  const compareWindowLabel = daysInRange <= 7 ? 'previous week' : 'previous month';

  // Transform trend buckets to reflect selected category if filtered
  const displayedTrendBuckets = useMemo(() => {
    if (!Array.isArray(trendData)) return [];
    return trendData.map((bucket) => {
      if (!isFilteredByCategory) return bucket;
      const catVal = Number(bucket?.categoryTotals?.[selectedCategory] || 0);
      return {
        ...bucket,
        totalKgCo2e: catVal
      };
    });
  }, [trendData, isFilteredByCategory, selectedCategory]);

  const trendStats = useMemo(() => {
    if (!displayedTrendBuckets.length) {
      return { peak: 0, peakLabel: 'N/A', nonZeroCount: 0 };
    }
    let peak = 0;
    let peakLabel = displayedTrendBuckets[0].periodKey || '';
    let nonZeroCount = 0;
    displayedTrendBuckets.forEach((b) => {
      const val = Number(b.totalKgCo2e ?? b.totalKg ?? 0);
      if (val > 0) nonZeroCount += 1;
      if (val >= peak) {
        peak = val;
        peakLabel = b.periodKey || '';
      }
    });
    return { peak, peakLabel, nonZeroCount };
  }, [displayedTrendBuckets]);

  const filteredActivities = activitiesPage?.content || [];
  const filteredActivityCount = activitiesPage?.totalElements ?? (isFilteredByCategory ? filteredActivities.length : (totals?.activityCount ?? 0));

  const isBenchmarkAvailable = Boolean(benchmark && benchmark.available !== false && (
    benchmark.userDailyAverage !== null && benchmark.userDailyAverage !== undefined
    || benchmark.userDailyAvgKg !== null && benchmark.userDailyAvgKg !== undefined
  ));
  const userDailyBench = Number(benchmark?.userDailyAverage ?? benchmark?.userDailyAvgKg ?? 0);
  const platformDailyBench = Number(benchmark?.platformDailyAverage ?? benchmark?.platformDailyAvgKg ?? 0);
  const todayMax = toLocalISODate(new Date());

  async function handleDownloadReport() {
    if (!selectedMonth) return;
    setReportLoading(true);
    setReportError('');
    try {
      const { blob, filename } = await reportService.downloadMonthlyReport(selectedMonth);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setReportError(err?.message || 'Failed to generate monthly PDF report.');
    } finally {
      setReportLoading(false);
    }
  }

  async function handleDownloadCsv() {
    if (!selectedMonth) return;
    setCsvLoading(true);
    setReportError('');
    try {
      const { blob, filename } = await reportService.downloadMonthlyCsv(selectedMonth);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setReportError(err?.message || 'Failed to generate monthly CSV sheet.');
    } finally {
      setCsvLoading(false);
    }
  }

  return (
    <div className="page-container">
      <PageHeader
        title={t('insights.title')}
        description={t('insights.subtitle')}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <label htmlFor="monthly-report-select" className="sr-only">
              {t('insights.selectMonth')}
            </label>
            <select
              id="monthly-report-select"
              className="form-select"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              style={{ height: '36px', fontSize: '13px', minWidth: '150px' }}
              aria-label={t('insights.downloadReportTitle')}
            >
              {allowedMonths.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
            <Button
              type="button"
              variant="secondary"
              loading={reportLoading}
              onClick={handleDownloadReport}
            >
              {reportLoading ? t('insights.downloading') : t('insights.downloadReportTitle')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              loading={csvLoading}
              onClick={handleDownloadCsv}
            >
              {csvLoading ? t('insights.downloadingCsv') : t('insights.downloadCsvButton')}
            </Button>
            <span style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}>
              {t('insights.reportEnglishNote')}
            </span>
          </div>
          <Link to="/recommendations" className="btn btn-secondary">
            <AwardIcon size={15} />
            <span>AI Recommendations</span>
          </Link>
        </div>
      </PageHeader>

      {reportError && (
        <div style={{ marginBottom: '16px' }}>
          <Alert variant="danger">{reportError}</Alert>
        </div>
      )}

      {/* Comprehensive Filter Bar: Presets + Date Range + Category + Granularity */}
      <AnalyticsFilterBar
        idPrefix="analytics"
        ariaLabel="Analytics filters"
        preset={preset}
        onPresetChange={handlePresetChange}
        fromDate={fromDate}
        onFromDateChange={handleFromDateChange}
        toDate={toDate}
        onToDateChange={handleToDateChange}
        todayMax={todayMax}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        granularity={granularity}
        onGranularityChange={setGranularity}
        onReset={handleResetFilters}
        filterError={filterError}
      />

      {loading && <Spinner label="Loading analytics..." />}

      {error && !loading && (
        <div style={{ marginBottom: '24px' }}>
          <Alert variant="danger">{error}</Alert>
          <Button variant="secondary" onClick={() => loadData(fromDate, toDate, granularity, selectedCategory, daysInRange)}>
            Retry
          </Button>
        </div>
      )}

      {!loading && !error && !filterError && (
        <>
          {/* Key Stat Cards */}
          <div className="stat-cards-row">
            <StatCard
              accent
              label={isFilteredByCategory ? `${activeCategoryLabel} (${daysInRange}d)` : `Footprint (${daysInRange} days)`}
              value={`${displayedTotalKg.toFixed(2)} kg`}
              meta={
                isFilteredByCategory
                  ? `${displayedSharePct.toFixed(1)}% of ${overallTotalKg.toFixed(2)} kg total in range`
                  : `${fromDate} to ${toDate}`
              }
              icon={<ActivityIcon size={16} />}
            />
            <StatCard
              label="Daily average"
              value={`${displayedDailyAvg.toFixed(2)} kg/day`}
              meta={`Averaged across ${daysInRange} days (${activeCategoryLabel})`}
              icon={<CalendarIcon size={16} />}
            />
            <StatCard
              label="Period delta"
              value={
                hasPctChange
                  ? `${pctChangeVal <= 0 ? '' : '+'}${pctChangeVal.toFixed(1)}%`
                  : 'N/A'
              }
              meta={
                hasPctChange
                  ? `${pctChangeVal <= 0 ? 'Reduction' : 'Increase'} vs ${compareWindowLabel}`
                  : `No prior ${compareWindowLabel} baseline`
              }
              icon={<TrendingUpIcon size={16} />}
            />
            <StatCard
              label="Matching activities"
              value={String(filteredActivityCount)}
              meta={`Logged entries for ${activeCategoryLabel}`}
              icon={<ListIcon size={16} />}
            />
          </div>

          <div style={{ marginBottom: '24px' }}>
            <EquivalentLine petrolCarKm={displayedCarKm} />
          </div>

          {/* Bento Grid Row 1: Trend & Categories */}
          <div className="dashboard-bento-grid">
            <section className="studio-panel" aria-labelledby="trend-heading">
              <div className="section-header">
                <div className="section-heading-with-icon">
                  <span className="section-header-emblem" aria-hidden="true">
                    <TrendingUpIcon size={16} />
                  </span>
                  <div>
                    <h2 id="trend-heading" className="section-title">
                      {granularity.charAt(0) + granularity.slice(1).toLowerCase()} emissions trend
                    </h2>
                    <p className="section-note">
                      {activeCategoryLabel} emissions from {fromDate} to {toDate}.
                    </p>
                  </div>
                </div>
              </div>
              <Sparkline
                data={displayedTrendBuckets}
                baseline={granularity === 'DAILY' ? displayedDailyAvg : null}
                granularity={granularity}
                width={380}
                height={130}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--color-border)', fontSize: '12px', color: 'var(--color-text-muted)' }}>
                <span>
                  Peak period: <strong style={{ color: 'var(--color-text)' }}>{trendStats.peak.toFixed(2)} kg</strong> ({trendStats.peakLabel})
                </span>
                <span>
                  Active periods: <strong style={{ color: 'var(--color-text)' }}>{trendStats.nonZeroCount}</strong> of {displayedTrendBuckets.length}
                </span>
              </div>
            </section>

            <section className="studio-panel" aria-labelledby="categories-heading">
              <div className="section-header">
                <div className="section-heading-with-icon">
                  <span className="section-header-emblem" aria-hidden="true">
                    <PieChartIcon size={16} />
                  </span>
                  <div>
                    <h2 id="categories-heading" className="section-title">
                      Category distribution
                    </h2>
                    <p className="section-note">
                      {isFilteredByCategory
                        ? `Highlighting ${activeCategoryLabel} share across total footprint.`
                        : 'Proportions across transportation, electricity, food, and shopping.'}
                    </p>
                  </div>
                </div>
              </div>
              <CategoryShareBars
                categories={categoryMap}
                totalKg={overallTotalKg}
              />
            </section>
          </div>

          {/* Bento Grid Row 2: 28-Day Streak & Platform Benchmark */}
          <div className="dashboard-bento-grid" style={{ marginTop: '24px' }}>
            <section className="studio-panel" aria-labelledby="streak-heading">
              <div className="section-header">
                <div className="section-heading-with-icon">
                  <span className="section-header-emblem" aria-hidden="true">
                    <CalendarIcon size={16} />
                  </span>
                  <div>
                    <h2 id="streak-heading" className="section-title">
                      Activity streak
                    </h2>
                    <p className="section-note">
                      28-day logging consistency ending on {toDate}.
                    </p>
                  </div>
                </div>
              </div>
              <StreakGrid
                breakdown={streakData?.days || streakData?.breakdown28Days || []}
                currentStreak={streakData?.currentStreak || 0}
                longestStreak={streakData?.longestStreak || 0}
              />
            </section>

            <section className="studio-panel" aria-labelledby="benchmark-heading">
              <div className="section-header">
                <div className="section-heading-with-icon">
                  <span className="section-header-emblem" aria-hidden="true">
                    <UsersIcon size={16} />
                  </span>
                  <div>
                    <h2 id="benchmark-heading" className="section-title">
                      How you compare
                    </h2>
                    <p className="section-note">
                      Anonymous comparison with active platform members.
                    </p>
                  </div>
                </div>
              </div>

              {isBenchmarkAvailable ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 14px', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-control)' }}>
                    <div>
                      <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Your daily avg</span>
                      <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-text)' }}>
                        {userDailyBench.toFixed(2)} kg/day
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Platform daily avg</span>
                      <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-text)' }}>
                        {platformDailyBench.toFixed(2)} kg/day
                      </div>
                    </div>
                  </div>

                  {benchmark.lowerThanPct !== null && benchmark.lowerThanPct !== undefined && (
                    <div style={{ padding: '12px 14px', backgroundColor: 'var(--color-green-50)', border: '1px solid var(--color-green-200)', borderRadius: 'var(--radius-control)' }}>
                      <span style={{ fontWeight: 600, fontSize: '13.5px', color: 'var(--color-green-800)' }}>
                        Your daily emissions are lower than {Number(benchmark.lowerThanPct).toFixed(0)}% of active platform members.
                      </span>
                    </div>
                  )}

                  {Array.isArray(benchmark.categories) && benchmark.categories.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--color-text)' }}>
                        Category comparison vs platform daily avg:
                      </span>
                      {benchmark.categories
                        .filter((cat) => !isFilteredByCategory || cat.category === selectedCategory)
                        .map((cat) => {
                          const diff = cat.differenceKg !== undefined && cat.differenceKg !== null
                            ? Number(cat.differenceKg)
                            : (Number(cat.userDailyAverage || 0) - Number(cat.platformDailyAverage || 0));
                          return (
                            <div key={cat.category} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--color-text-muted)', borderBottom: '1px solid var(--color-border)', paddingBottom: '4px' }}>
                              <span>{CATEGORY_LABELS[cat.category] || cat.category}</span>
                              <span>
                                {diff <= 0 ? (
                                  <strong style={{ color: 'var(--color-success)' }}>
                                    {Math.abs(diff).toFixed(2)} kg/day lower
                                  </strong>
                                ) : (
                                  <strong style={{ color: 'var(--color-danger)' }}>
                                    {diff.toFixed(2)} kg/day higher
                                  </strong>
                                )}
                              </span>
                            </div>
                          );
                        })}
                    </div>
                  )}

                  <p style={{ margin: 0, fontSize: '11.5px', color: 'var(--color-text-muted)', lineHeight: '1.4' }}>
                    Based on anonymous comparison with {benchmark.cohortSize ?? 'active'} platform members who actively log activities. Minimum cohort size: 10 active accounts.
                  </p>
                </div>
              ) : (
                <div style={{ padding: '20px 14px', backgroundColor: 'var(--color-surface-subtle)', borderRadius: 'var(--radius-control)', color: 'var(--color-text-muted)', fontSize: '13px', lineHeight: '1.5' }}>
                  <p style={{ margin: '0 0 8px 0', fontWeight: 600, color: 'var(--color-text)' }}>
                    Benchmark currently unavailable
                  </p>
                  <p style={{ margin: 0 }}>
                    {benchmark?.reason || 'Log activities on at least 3 distinct days and reach the minimum active member cohort to view anonymous platform benchmarks.'}
                  </p>
                </div>
              )}
            </section>
          </div>

          {/* Unusual Activity Notes */}
          <ActivityNotes notesData={notesData} />

          {/* Filtered Activity Breakdown Table */}
          <section className="studio-panel" style={{ marginTop: '24px' }} aria-labelledby="filtered-activities-heading">
            <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
              <div className="section-heading-with-icon">
                <span className="section-header-emblem" aria-hidden="true">
                  <ListIcon size={16} />
                </span>
                <div>
                  <h2 id="filtered-activities-heading" className="section-title">
                    Filtered activity ledger
                  </h2>
                  <p className="section-note">
                    Showing {filteredActivities.length} of {filteredActivityCount} entries for {activeCategoryLabel} ({fromDate} to {toDate}).
                  </p>
                </div>
              </div>
              <Link to="/my-activities" className="btn btn-secondary btn-sm">
                Manage all activities
              </Link>
            </div>

            {filteredActivities.length === 0 ? (
              <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '13px' }}>
                No activities match the selected date range and category filter.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--color-border)', textAlign: 'left', color: 'var(--color-text-muted)' }}>
                      <th style={{ padding: '10px 8px', fontWeight: 600 }}>Date</th>
                      <th style={{ padding: '10px 8px', fontWeight: 600 }}>Category</th>
                      <th style={{ padding: '10px 8px', fontWeight: 600 }}>Activity</th>
                      <th style={{ padding: '10px 8px', fontWeight: 600 }}>Quantity</th>
                      <th style={{ padding: '10px 8px', fontWeight: 600, textAlign: 'right' }}>Emission</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredActivities.map((act) => (
                      <tr key={act.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                        <td style={{ padding: '10px 8px', whiteSpace: 'nowrap', color: 'var(--color-text-muted)' }}>
                          {formatDate(act.logDate)}
                        </td>
                        <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <CategoryIcon category={act.category} size={13} />
                            <span>{CATEGORY_LABELS[act.category] || act.category}</span>
                          </span>
                        </td>
                        <td style={{ padding: '10px 8px', fontWeight: 500, color: 'var(--color-text)' }}>
                          {getLocalizedDisplayName(act, i18n.language)}
                        </td>
                        <td style={{ padding: '10px 8px', color: 'var(--color-text-muted)' }}>
                          {Number(act.quantity || 0)} {act.unit}
                        </td>
                        <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 600, color: 'var(--color-accent)' }}>
                          {formatCO2e(act.emissionKgCo2e)} kg
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
