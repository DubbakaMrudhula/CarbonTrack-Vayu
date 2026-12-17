import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import adminService from '../../api/adminService';
import { getDateRangeForDays, toLocalISODate } from '../../api/analyticsService';
import { useTheme } from '../../context/ThemeContext';
import AnalyticsFilterBar, {
  CATEGORY_LABELS,
  computeDaysInclusive
} from '../../components/analytics/AnalyticsFilterBar';
import StatCard from '../../components/common/StatCard';
import CategorySummary from '../../components/dashboard/CategorySummary';
import EarthGlobe3D from '../../components/landing/EarthGlobe3D';
import Sparkline from '../../components/common/Sparkline';
import CategoryShareBars from '../../components/analytics/CategoryShareBars';
import EquivalentLine from '../../components/analytics/EquivalentLine';
import StreakGrid from '../../components/analytics/StreakGrid';
import InputField from '../../components/common/InputField';
import SelectField from '../../components/common/SelectField';
import StatusLabel from '../../components/common/StatusLabel';
import Spinner from '../../components/common/Spinner';
import Alert from '../../components/common/Alert';
import Button from '../../components/common/Button';
import {
  ActivityIcon,
  TrendingUpIcon,
  CalendarIcon,
  PieChartIcon,
  ListIcon,
  CategoryIcon,
  BarChartIcon,
  UsersIcon,
  ArrowRightIcon
} from '../../components/common/VayuIcons';
import { formatDate, formatCO2e, formatNumber, getInitials } from '../../utils/formatters';

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Disabled' }
];

const DASHBOARD_CATEGORIES = [
  { id: 'TRANSPORTATION', label: 'Transportation', mod: 'transport' },
  { id: 'ELECTRICITY', label: 'Electricity', mod: 'electricity' },
  { id: 'FOOD', label: 'Food', mod: 'food' },
  { id: 'SHOPPING', label: 'Shopping', mod: 'shopping' }
];

function AdminCombinedAnalyticsDashboard() {
  const { isDark } = useTheme();
  const initialRange = useMemo(() => getDateRangeForDays(30), []);

  const [preset, setPreset] = useState('30');
  const [fromDate, setFromDate] = useState(initialRange.from);
  const [toDate, setToDate] = useState(initialRange.to);
  const [granularity, setGranularity] = useState('DAILY');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [filterError, setFilterError] = useState('');

  const [platformData, setPlatformData] = useState(null);
  const [platformLoading, setPlatformLoading] = useState(true);
  const [platformError, setPlatformError] = useState('');

  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 0, totalPages: 0, totalElements: 0 });
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState('');
  const [search, setSearch] = useState('');
  const [enabledFilter, setEnabledFilter] = useState('');
  const [page, setPage] = useState(0);

  useEffect(() => {
    document.title = 'Platform Analytics | Vayu Admin';
  }, []);

  function handlePresetChange(newPreset) {
    setPreset(newPreset);
    setFilterError('');
    const range = getDateRangeForDays(Number(newPreset));
    setFromDate(range.from);
    setToDate(range.to);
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

  const loadPlatformAnalytics = useCallback(async () => {
    if (!fromDate || !toDate) return;
    if (fromDate > toDate) {
      setFilterError('Start date cannot be after end date.');
      return;
    }
    const span = computeDaysInclusive(fromDate, toDate);
    if (span > 366) {
      setFilterError('Date range cannot exceed 366 days.');
      return;
    }
    setFilterError('');
    setPlatformLoading(true);
    setPlatformError('');
    try {
      const data = await adminService.getPlatformAnalytics({
        from: fromDate,
        to: toDate,
        granularity
      });
      setPlatformData(data);
    } catch (err) {
      setPlatformError(err?.message || 'Failed to load combined platform analytics.');
    } finally {
      setPlatformLoading(false);
    }
  }, [fromDate, toDate, granularity]);

  useEffect(() => {
    loadPlatformAnalytics();
  }, [loadPlatformAnalytics]);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError('');
    try {
      const params = { page, size: 10 };
      if (search.trim()) params.search = search.trim();
      if (enabledFilter !== '') params.enabled = enabledFilter;
      const data = await adminService.getUsers(params);
      setUsers(data?.content || []);
      setPagination({
        page: data?.number ?? 0,
        totalPages: data?.totalPages ?? 0,
        totalElements: data?.totalElements ?? 0
      });
    } catch (err) {
      setUsersError(err?.message || 'Failed to load users list.');
    } finally {
      setUsersLoading(false);
    }
  }, [page, search, enabledFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const daysInRange = computeDaysInclusive(fromDate, toDate);
  const totals = platformData?.totals || null;
  const periodCompare = platformData?.periodCompare || null;
  const overallTotalKg = Number(totals?.totalKgCo2e ?? 0);
  const totalRegisteredUsers = Number(platformData?.totalRegisteredUsers ?? 0);
  const activeContributors = Number(platformData?.activeContributors ?? 0);

  const perCategoryTotalsMap = useMemo(() => {
    const map = {};
    DASHBOARD_CATEGORIES.forEach((cat) => {
      map[cat.id] = Number(totals?.perCategoryTotals?.[cat.id] ?? 0);
    });
    return map;
  }, [totals]);

  const categorySummaryList = useMemo(
    () =>
      DASHBOARD_CATEGORIES.map((cat) => ({
        category: cat.id,
        totalEmissionKgCo2e: perCategoryTotalsMap[cat.id] ?? 0
      })),
    [perCategoryTotalsMap]
  );

  const isFilteredByCategory = selectedCategory !== 'ALL';
  const activeCategoryLabel = isFilteredByCategory
    ? (CATEGORY_LABELS[selectedCategory] || selectedCategory)
    : 'All categories';

  const displayedTotalKg = isFilteredByCategory
    ? (perCategoryTotalsMap[selectedCategory] ?? 0)
    : overallTotalKg;

  const displayedActivityCount = isFilteredByCategory
    ? Number(platformData?.categoryCounts?.[selectedCategory] ?? 0)
    : Number(totals?.totalActivityCount ?? 0);

  const displayedDailyAvg = isFilteredByCategory
    ? displayedTotalKg / daysInRange
    : Number(totals?.dailyAverage ?? (overallTotalKg / daysInRange));

  const factorUsed = Number(totals?.equivalentFactorUsed || 0.17048);
  const displayedCarKm = isFilteredByCategory
    ? (factorUsed > 0 ? displayedTotalKg / factorUsed : 0)
    : Number(totals?.equivalentKmPetrolCar ?? (displayedTotalKg / 0.17048));

  const categoryDeltaObj = isFilteredByCategory && periodCompare?.categoryDeltas
    ? periodCompare.categoryDeltas[selectedCategory]
    : null;
  const pctChangeRaw = isFilteredByCategory
    ? categoryDeltaObj?.percentageChange
    : periodCompare?.percentageChange;
  const hasPctChange = pctChangeRaw !== null && pctChangeRaw !== undefined;
  const pctChangeVal = hasPctChange ? Number(pctChangeRaw) : null;
  const compareWindowLabel = daysInRange <= 7 ? 'previous week' : 'previous month';

  const avgPerContributor = activeContributors > 0 ? displayedTotalKg / activeContributors : 0;

  let topCategoryLabel = 'No activity yet';
  let topCategoryMeta = 'No emissions logged in this period';
  if (overallTotalKg > 0) {
    const sorted = DASHBOARD_CATEGORIES
      .map((c) => ({ ...c, value: perCategoryTotalsMap[c.id] || 0 }))
      .sort((a, b) => b.value - a.value);
    if (sorted[0].value > 0) {
      const share = Math.round((sorted[0].value / overallTotalKg) * 100);
      topCategoryLabel = sorted[0].label;
      topCategoryMeta = `${share}% share across all users`;
    }
  }

  const trendBuckets = platformData?.trend?.buckets || [];
  const displayedTrendBuckets = useMemo(() => {
    return trendBuckets.map((bucket) => {
      if (!isFilteredByCategory) return bucket;
      return {
        ...bucket,
        totalKgCo2e: Number(bucket?.categoryTotals?.[selectedCategory] || 0)
      };
    });
  }, [trendBuckets, isFilteredByCategory, selectedCategory]);

  const trendStats = useMemo(() => {
    if (!displayedTrendBuckets.length) {
      return { peak: 0, peakLabel: 'N/A', nonZeroCount: 0 };
    }
    let peak = 0;
    let peakLabel = displayedTrendBuckets[0].periodKey || '';
    let nonZeroCount = 0;
    displayedTrendBuckets.forEach((b) => {
      const val = Number(b.totalKgCo2e ?? 0);
      if (val > 0) nonZeroCount += 1;
      if (val >= peak) {
        peak = val;
        peakLabel = b.periodKey || '';
      }
    });
    return { peak, peakLabel, nonZeroCount };
  }, [displayedTrendBuckets]);

  const topActivities = useMemo(() => {
    const list = platformData?.topActivities || [];
    if (!isFilteredByCategory) return list;
    return list.filter((item) => item.category === selectedCategory);
  }, [platformData?.topActivities, isFilteredByCategory, selectedCategory]);

  const todayMax = toLocalISODate(new Date());
  const dateWindowLabel = fromDate === toDate
    ? formatDate(toDate)
    : `${formatDate(fromDate)} – ${formatDate(toDate)}`;
  const hasUserFilters = Boolean(search.trim() || enabledFilter !== '');

  return (
    <div className="page-container">
      {/* Dashboard-style Hero Card Combined Across All Users */}
      <section className="dashboard-hero" style={{ marginBottom: '20px' }} aria-label="Combined platform analytics overview">
        <div className="dashboard-hero-copy">
          <div className="hero-eyebrow-row">
            <span className="hero-date-chip">
              <CalendarIcon size={13} />
              <span>{dateWindowLabel}</span>
            </span>
          </div>
          <h1 className="page-title dashboard-hero-title">
            Platform Analytics
          </h1>
          <p className="dashboard-hero-sub">
            Combined travel, electricity, food, and shopping emissions across all {formatNumber(totalRegisteredUsers, 0)} registered Vayu users.
          </p>
          <div className="hero-actions">
            <Link to="/admin" className="btn btn-primary">
              <PieChartIcon size={15} />
              <span>Platform overview</span>
            </Link>
            <Link to="/admin/users" className="btn btn-secondary">
              <UsersIcon size={15} />
              <span>Manage users</span>
            </Link>
          </div>
        </div>

        <div className="hero-stage">
          <EarthGlobe3D variant={isDark ? 'dark' : 'light'} compact showHint={false} />
        </div>
      </section>

      {/* Same Filter Bar as User Analytics: Presets + Date Range + Category + Granularity */}
      <AnalyticsFilterBar
        idPrefix="admin-platform"
        ariaLabel="Platform analytics filters"
        preset={preset}
        onPresetChange={handlePresetChange}
        fromDate={fromDate}
        onFromDateChange={(val) => {
          setPreset('CUSTOM');
          setFromDate(val);
        }}
        toDate={toDate}
        onToDateChange={(val) => {
          setPreset('CUSTOM');
          setToDate(val);
        }}
        todayMax={todayMax}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        granularity={granularity}
        onGranularityChange={setGranularity}
        onReset={handleResetFilters}
        filterError={filterError}
      />

      {platformLoading && <Spinner label="Loading combined platform analytics..." />}

      {platformError && !platformLoading && (
        <div style={{ marginBottom: '20px' }}>
          <Alert variant="danger" role="alert">{platformError}</Alert>
          <Button type="button" variant="secondary" onClick={loadPlatformAnalytics}>
            Retry
          </Button>
        </div>
      )}

      {!platformLoading && !platformError && !filterError && platformData && (
        <>
          {/* Combined KPI Stat Cards Row */}
          <div className="stat-cards-row">
            <StatCard
              accent
              label={isFilteredByCategory ? `Combined ${activeCategoryLabel} (${daysInRange}d)` : `Combined CO2e (${daysInRange}d)`}
              value={`${formatCO2e(displayedTotalKg)} kg`}
              meta={
                isFilteredByCategory && overallTotalKg > 0
                  ? `${((displayedTotalKg / overallTotalKg) * 100).toFixed(1)}% of ${formatCO2e(overallTotalKg)} kg platform total`
                  : `${formatCO2e(displayedDailyAvg)} kg/day across all users`
              }
              icon={<ActivityIcon size={16} />}
            />
            <StatCard
              label="Total activities"
              value={formatNumber(displayedActivityCount, 0)}
              meta={`Logged across ${formatNumber(activeContributors, 0)} active users`}
              icon={<CalendarIcon size={16} />}
            />
            <StatCard
              label="Period delta"
              value={
                hasPctChange
                  ? `${pctChangeVal <= 0 ? '' : '+'}${pctChangeVal.toFixed(1)}%`
                  : topCategoryLabel
              }
              meta={
                hasPctChange
                  ? `${pctChangeVal <= 0 ? 'Reduction' : 'Increase'} vs ${compareWindowLabel}`
                  : topCategoryMeta
              }
              icon={<TrendingUpIcon size={16} />}
            />
            <StatCard
              label="Avg per active user"
              value={`${formatCO2e(avgPerContributor)} kg`}
              meta={`${formatNumber(activeContributors, 0)} of ${formatNumber(totalRegisteredUsers, 0)} users contributed`}
              icon={<UsersIcon size={16} />}
            />
          </div>

          {/* Bento Grid matching Dashboard: Combined Donut Ring + Interactive Category Cards */}
          <div className="dashboard-bento-grid">
            <section className="studio-panel" aria-labelledby="combined-cat-summary-heading">
              <div className="section-header">
                <div className="section-heading-with-icon">
                  <span className="section-header-emblem" aria-hidden="true">
                    <PieChartIcon size={16} />
                  </span>
                  <div>
                    <h2 id="combined-cat-summary-heading" className="section-title">
                      Combined emissions by category
                    </h2>
                    <p className="section-note">
                      Proportional breakdown across all platform users ({fromDate} to {toDate}).
                    </p>
                  </div>
                </div>
              </div>
              <CategorySummary
                categoryTotals={categorySummaryList}
                emptyCaption="No emissions recorded in this period"
              />
            </section>

            <aside className="studio-panel" aria-labelledby="combined-cat-cards-heading">
              <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                <div className="section-heading-with-icon">
                  <span className="section-header-emblem" aria-hidden="true">
                    <BarChartIcon size={16} />
                  </span>
                  <div>
                    <h2 id="combined-cat-cards-heading" className="section-title">
                      Category totals across users
                    </h2>
                    <p className="section-note quicklog-note">
                      Click a category to filter the metrics, trend, and top activities.
                    </p>
                  </div>
                </div>
                {isFilteredByCategory && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setSelectedCategory('ALL')}
                  >
                    Show all
                  </button>
                )}
              </div>

              <div className="quick-log-grid">
                {DASHBOARD_CATEGORIES.map((cat) => {
                  const val = perCategoryTotalsMap[cat.id] ?? 0;
                  const count = Number(platformData?.categoryCounts?.[cat.id] ?? 0);
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className={`quick-log-card ${active ? 'is-selected' : ''}`}
                      onClick={() => setSelectedCategory((prev) => (prev === cat.id ? 'ALL' : cat.id))}
                      aria-pressed={active}
                      style={{ textAlign: 'left', width: '100%' }}
                    >
                      <span className={`quick-log-icon cat-icon-${cat.mod}`} aria-hidden="true">
                        <CategoryIcon category={cat.id} size={18} />
                      </span>
                      <span className="quick-log-info">
                        <span className="quick-log-name">{cat.label}</span>
                        <span className="quick-log-hint">
                          {formatCO2e(val)} kg ({formatNumber(count, 0)} logs)
                        </span>
                      </span>
                      <ArrowRightIcon size={14} className="quick-log-arrow" />
                    </button>
                  );
                })}
              </div>
            </aside>
          </div>

          <div style={{ marginTop: '20px', marginBottom: '20px' }}>
            <EquivalentLine petrolCarKm={displayedCarKm} />
          </div>

          {/* Combined Trend + Top Emitting Activities */}
          <div className="dashboard-bento-grid">
            <section className="studio-panel" aria-labelledby="platform-trend-heading">
              <div className="section-header">
                <div className="section-heading-with-icon">
                  <span className="section-header-emblem" aria-hidden="true">
                    <TrendingUpIcon size={16} />
                  </span>
                  <div>
                    <h2 id="platform-trend-heading" className="section-title">
                      {granularity.charAt(0) + granularity.slice(1).toLowerCase()} combined trend
                    </h2>
                    <p className="section-note">
                      {activeCategoryLabel} across all users ({fromDate} to {toDate}).
                    </p>
                  </div>
                </div>
              </div>

              <Sparkline
                data={displayedTrendBuckets}
                baseline={granularity === 'DAILY' ? displayedDailyAvg : null}
                granularity={granularity}
                yAxisLabel="Combined emissions (kg CO2e)"
                width={380}
                height={130}
              />

              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--color-border)', fontSize: '12px', color: 'var(--color-text-muted)' }}>
                <span>
                  Peak period: <strong style={{ color: 'var(--color-text)' }}>{formatCO2e(trendStats.peak)} kg</strong> ({trendStats.peakLabel})
                </span>
                <span>
                  Active periods: <strong style={{ color: 'var(--color-text)' }}>{trendStats.nonZeroCount}</strong> of {displayedTrendBuckets.length}
                </span>
              </div>
            </section>

            <section className="studio-panel" aria-labelledby="platform-top-activities-heading">
              <div className="section-header">
                <div className="section-heading-with-icon">
                  <span className="section-header-emblem" aria-hidden="true">
                    <ListIcon size={16} />
                  </span>
                  <div>
                    <h2 id="platform-top-activities-heading" className="section-title">
                      Top emitting activities (all users)
                    </h2>
                    <p className="section-note">
                      Highest combined footprint sources for {activeCategoryLabel}.
                    </p>
                  </div>
                </div>
              </div>

              {topActivities.length === 0 ? (
                <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '13px' }}>
                  No activities logged for {activeCategoryLabel} in this period.
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Activity</th>
                        <th>Category</th>
                        <th className="col-right">Logs</th>
                        <th className="col-right">Total CO2e</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topActivities.map((item) => (
                        <tr key={`${item.category}-${item.activityType}`}>
                          <td style={{ fontWeight: 500, color: 'var(--color-text)' }}>
                            {item.displayName || item.activityType}
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                              <CategoryIcon category={item.category} size={13} />
                              <span>{CATEGORY_LABELS[item.category] || item.category}</span>
                            </span>
                          </td>
                          <td className="col-right">{formatNumber(item.activityCount ?? 0, 0)}</td>
                          <td className="col-right" style={{ fontWeight: 600, color: 'var(--color-accent)' }}>
                            {formatCO2e(item.totalKgCo2e)} kg
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* Individual User Drill-Down Table */}
      <section className="studio-panel" style={{ marginTop: '24px' }} aria-labelledby="users-analytics-table-heading">
        <div className="section-header" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '14px' }}>
          <div className="section-heading-with-icon">
            <span className="section-header-emblem" aria-hidden="true">
              <UsersIcon size={16} />
            </span>
            <div>
              <h2 id="users-analytics-table-heading" className="section-title">
                Inspect individual user ({formatNumber(pagination.totalElements, 0)})
              </h2>
              <p className="section-note">
                Select any member to inspect their personal trend, streaks, and activity ledger.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'flex-end' }}>
            <div style={{ minWidth: '210px' }}>
              <InputField
                id="admin-analytics-search"
                label="Search user"
                placeholder="Name or email..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
              />
            </div>
            <div style={{ minWidth: '150px' }}>
              <SelectField
                id="admin-analytics-status"
                label="Status"
                value={enabledFilter}
                options={STATUS_OPTIONS}
                onChange={(e) => {
                  setEnabledFilter(e.target.value);
                  setPage(0);
                }}
              />
            </div>
            {hasUserFilters && (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch('');
                  setEnabledFilter('');
                  setPage(0);
                }}
              >
                Clear
              </Button>
            )}
          </div>
        </div>

        {usersLoading && <Spinner label="Loading platform users..." />}

        {usersError && !usersLoading && (
          <div style={{ marginTop: '12px' }}>
            <Alert variant="danger">{usersError}</Alert>
            <Button variant="secondary" onClick={loadUsers}>
              Retry
            </Button>
          </div>
        )}

        {!usersLoading && !usersError && (
          <>
            {users.length === 0 ? (
              <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '13.5px' }}>
                No users match your filter criteria.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Logged activities</th>
                      <th>Joined</th>
                      <th style={{ textAlign: 'right' }}>Analytics</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span className="sidebar-user-avatar" style={{ width: '32px', height: '32px', fontSize: '12px' }} aria-hidden="true">
                              {getInitials(u.name)}
                            </span>
                            <div>
                              <div style={{ fontWeight: 600, color: 'var(--color-text)' }}>{u.name}</div>
                              <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{u.email}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span
                            style={{
                              fontSize: '11.5px',
                              fontWeight: 600,
                              padding: '2px 7px',
                              borderRadius: '3px',
                              backgroundColor: u.role === 'ADMIN' ? 'var(--color-surface-sage)' : 'var(--color-surface-subtle)',
                              color: u.role === 'ADMIN' ? 'var(--color-accent)' : 'var(--color-text-muted)',
                              border: '1px solid var(--color-border)'
                            }}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td>
                          <StatusLabel variant={u.enabled ? 'success' : 'danger'}>
                            {u.enabled ? 'Active' : 'Disabled'}
                          </StatusLabel>
                        </td>
                        <td style={{ fontWeight: 600 }}>
                          {formatNumber(u.activityCount ?? 0, 0)}
                        </td>
                        <td style={{ color: 'var(--color-text-muted)' }}>
                          {u.createdAt ? formatDate(u.createdAt.slice(0, 10)) : 'N/A'}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <Link
                            to={`/admin/analytics/${u.id}`}
                            className="btn btn-secondary btn-sm"
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {pagination.totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', paddingTop: '12px', borderTop: '1px solid var(--color-border)' }}>
                <span style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                  Page {pagination.page + 1} of {pagination.totalPages}
                </span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <Button
                    variant="secondary"
                    disabled={pagination.page <= 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={pagination.page + 1 >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function AdminUserAnalyticsDetail({ userId }) {
  const initialRange = useMemo(() => getDateRangeForDays(30), []);

  const [preset, setPreset] = useState('30');
  const [fromDate, setFromDate] = useState(initialRange.from);
  const [toDate, setToDate] = useState(initialRange.to);
  const [granularity, setGranularity] = useState('DAILY');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [filterError, setFilterError] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);

  useEffect(() => {
    document.title = data?.user?.name
      ? `${data.user.name} Analytics | Vayu Admin`
      : 'User Analytics | Vayu Admin';
  }, [data?.user?.name]);

  function handlePresetChange(newPreset) {
    setPreset(newPreset);
    setFilterError('');
    const range = getDateRangeForDays(Number(newPreset));
    setFromDate(range.from);
    setToDate(range.to);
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

  const loadAnalytics = useCallback(async () => {
    if (!fromDate || !toDate) return;
    if (fromDate > toDate) {
      setFilterError('Start date cannot be after end date.');
      return;
    }
    const span = computeDaysInclusive(fromDate, toDate);
    if (span > 366) {
      setFilterError('Date range cannot exceed 366 days.');
      return;
    }
    setFilterError('');
    setLoading(true);
    setError('');
    try {
      const params = {
        from: fromDate,
        to: toDate,
        granularity,
        page: 0,
        size: 20
      };
      if (selectedCategory !== 'ALL') {
        params.category = selectedCategory;
      }
      const res = await adminService.getUserAnalytics(userId, params);
      setData(res);
    } catch (err) {
      setError(err?.message || 'Failed to load user analytics.');
    } finally {
      setLoading(false);
    }
  }, [userId, fromDate, toDate, granularity, selectedCategory]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const daysInRange = computeDaysInclusive(fromDate, toDate);
  const totals = data?.totals || null;
  const periodCompare = data?.periodCompare || null;
  const trendBuckets = data?.trend?.buckets || [];
  const streakData = data?.streak || null;
  const targetUser = data?.user || null;

  const overallTotalKg = Number(totals?.totalKgCo2e ?? 0);
  const categoryMap = {};
  if (totals?.perCategoryTotals && typeof totals.perCategoryTotals === 'object') {
    Object.entries(totals.perCategoryTotals).forEach(([key, val]) => {
      categoryMap[key] = Number(val || 0);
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
    : Number(totals?.dailyAverage ?? (overallTotalKg / daysInRange));

  const factorUsed = Number(totals?.equivalentFactorUsed || 0.17048);
  const displayedCarKm = isFilteredByCategory
    ? (factorUsed > 0 ? displayedTotalKg / factorUsed : 0)
    : Number(totals?.equivalentKmPetrolCar ?? (displayedTotalKg / 0.17048));

  const categoryDeltaObj = isFilteredByCategory && periodCompare?.categoryDeltas
    ? periodCompare.categoryDeltas[selectedCategory]
    : null;
  const pctChangeRaw = isFilteredByCategory
    ? categoryDeltaObj?.percentageChange
    : periodCompare?.percentageChange;
  const hasPctChange = pctChangeRaw !== null && pctChangeRaw !== undefined;
  const pctChangeVal = hasPctChange ? Number(pctChangeRaw) : null;
  const compareWindowLabel = daysInRange <= 7 ? 'previous week' : 'previous month';

  const displayedTrendBuckets = useMemo(() => {
    return trendBuckets.map((bucket) => {
      if (!isFilteredByCategory) return bucket;
      return {
        ...bucket,
        totalKgCo2e: Number(bucket?.categoryTotals?.[selectedCategory] || 0)
      };
    });
  }, [trendBuckets, isFilteredByCategory, selectedCategory]);

  const trendStats = useMemo(() => {
    if (!displayedTrendBuckets.length) {
      return { peak: 0, peakLabel: 'N/A', nonZeroCount: 0 };
    }
    let peak = 0;
    let peakLabel = displayedTrendBuckets[0].periodKey || '';
    let nonZeroCount = 0;
    displayedTrendBuckets.forEach((b) => {
      const val = Number(b.totalKgCo2e ?? 0);
      if (val > 0) nonZeroCount += 1;
      if (val >= peak) {
        peak = val;
        peakLabel = b.periodKey || '';
      }
    });
    return { peak, peakLabel, nonZeroCount };
  }, [displayedTrendBuckets]);

  const activities = data?.activities || [];
  const totalMatchingActivities = data?.totalMatchingActivities ?? activities.length;
  const todayMax = toLocalISODate(new Date());

  return (
    <div className="page-container">
      <div style={{ marginBottom: '14px' }}>
        <Link to="/admin/analytics" className="btn btn-secondary btn-sm">
          &larr; Back to platform analytics
        </Link>
      </div>

      {/* User Summary Header */}
      {targetUser && (
        <section className="studio-panel" style={{ padding: '18px 22px', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <span className="sidebar-user-avatar" style={{ width: '44px', height: '44px', fontSize: '15px' }} aria-hidden="true">
              {getInitials(targetUser.name)}
            </span>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <h1 className="page-title" style={{ margin: 0, fontSize: '20px' }}>
                  {targetUser.name}
                </h1>
                <StatusLabel variant={targetUser.enabled ? 'success' : 'danger'}>
                  {targetUser.enabled ? 'Active' : 'Disabled'}
                </StatusLabel>
              </div>
              <div style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                {targetUser.email} | {formatNumber(targetUser.activityCount ?? 0, 0)} lifetime activities
                {targetUser.createdAt ? ` | Joined ${formatDate(targetUser.createdAt.slice(0, 10))}` : ''}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Filter Bar */}
      <AnalyticsFilterBar
        idPrefix="admin"
        ariaLabel="User analytics filters"
        preset={preset}
        onPresetChange={handlePresetChange}
        fromDate={fromDate}
        onFromDateChange={(val) => {
          setPreset('CUSTOM');
          setFromDate(val);
        }}
        toDate={toDate}
        onToDateChange={(val) => {
          setPreset('CUSTOM');
          setToDate(val);
        }}
        todayMax={todayMax}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        granularity={granularity}
        onGranularityChange={setGranularity}
        onReset={handleResetFilters}
        filterError={filterError}
      />

      {loading && <Spinner label="Loading user analytics..." />}

      {error && !loading && (
        <div style={{ marginBottom: '24px' }}>
          <Alert variant="danger">{error}</Alert>
          <Button variant="secondary" onClick={loadAnalytics}>
            Retry
          </Button>
        </div>
      )}

      {!loading && !error && !filterError && data && (
        <>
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
              value={String(totalMatchingActivities)}
              meta={`Logged entries for ${activeCategoryLabel}`}
              icon={<ListIcon size={16} />}
            />
          </div>

          <div style={{ marginBottom: '24px' }}>
            <EquivalentLine petrolCarKm={displayedCarKm} />
          </div>

          <div className="dashboard-bento-grid">
            <section className="studio-panel" aria-labelledby="admin-trend-heading">
              <div className="section-header">
                <div className="section-heading-with-icon">
                  <span className="section-header-emblem" aria-hidden="true">
                    <TrendingUpIcon size={16} />
                  </span>
                  <div>
                    <h2 id="admin-trend-heading" className="section-title">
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
                yAxisLabel="Emissions (kg CO2e)"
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

            <section className="studio-panel" aria-labelledby="admin-categories-heading">
              <div className="section-header">
                <div className="section-heading-with-icon">
                  <span className="section-header-emblem" aria-hidden="true">
                    <PieChartIcon size={16} />
                  </span>
                  <div>
                    <h2 id="admin-categories-heading" className="section-title">
                      Category distribution
                    </h2>
                    <p className="section-note">
                      Proportions across transportation, electricity, food, and shopping.
                    </p>
                  </div>
                </div>
              </div>
              <CategoryShareBars categories={categoryMap} totalKg={overallTotalKg} />
            </section>
          </div>

          <div style={{ marginTop: '24px' }}>
            <section className="studio-panel" aria-labelledby="admin-streak-heading">
              <div className="section-header">
                <div className="section-heading-with-icon">
                  <span className="section-header-emblem" aria-hidden="true">
                    <CalendarIcon size={16} />
                  </span>
                  <div>
                    <h2 id="admin-streak-heading" className="section-title">
                      Activity streak
                    </h2>
                    <p className="section-note">
                      28-day logging consistency ending on {toDate}.
                    </p>
                  </div>
                </div>
              </div>
              <StreakGrid
                breakdown={streakData?.days || []}
                currentStreak={streakData?.currentStreak || 0}
                longestStreak={streakData?.longestStreak || 0}
              />
            </section>
          </div>

          <section className="studio-panel" style={{ marginTop: '24px' }} aria-labelledby="admin-ledger-heading">
            <div className="section-header">
              <div className="section-heading-with-icon">
                <span className="section-header-emblem" aria-hidden="true">
                  <ListIcon size={16} />
                </span>
                <div>
                  <h2 id="admin-ledger-heading" className="section-title">
                    Logged activities ({totalMatchingActivities})
                  </h2>
                  <p className="section-note">
                    Showing {activities.length} of {totalMatchingActivities} entries for {activeCategoryLabel} ({fromDate} to {toDate}).
                  </p>
                </div>
              </div>
            </div>

            {activities.length === 0 ? (
              <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '13px' }}>
                No activities match the selected date range and category filter.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Category</th>
                      <th>Activity</th>
                      <th>Quantity</th>
                      <th style={{ textAlign: 'right' }}>Emission</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activities.map((act) => (
                      <tr key={act.id}>
                        <td style={{ whiteSpace: 'nowrap', color: 'var(--color-text-muted)' }}>
                          {formatDate(act.logDate)}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <CategoryIcon category={act.category} size={13} />
                            <span>{CATEGORY_LABELS[act.category] || act.category}</span>
                          </span>
                        </td>
                        <td style={{ fontWeight: 500, color: 'var(--color-text)' }}>
                          {act.displayName || act.activityType}
                        </td>
                        <td style={{ color: 'var(--color-text-muted)' }}>
                          {Number(act.quantity || 0)} {act.unit}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--color-accent)' }}>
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

export default function AdminAnalyticsPage() {
  const { userId } = useParams();
  if (userId) {
    return <AdminUserAnalyticsDetail userId={userId} />;
  }
  return <AdminCombinedAnalyticsDashboard />;
}
