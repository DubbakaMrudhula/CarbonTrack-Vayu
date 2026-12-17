import React, { useEffect, useState, useMemo, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import organizationService from '../../api/organizationService';
import StatCard from '../common/StatCard';
import Button from '../common/Button';
import Alert from '../common/Alert';
import Spinner from '../common/Spinner';
import { ActivityIcon, UsersIcon, TrendingUpIcon, CalendarIcon } from '../common/VayuIcons';
import { formatCO2e, formatNumber } from '../../utils/formatters';

const OrgDashboardCharts = React.lazy(() => import('./OrgDashboardCharts'));

function buildRecentMonths(count = 25) {
  const months = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    months.push(`${yyyy}-${mm}`);
  }
  return months;
}

export default function OrgDashboardView({
  fetchDashboard = null,
  exportCsv = null
} = {}) {
  const { t } = useTranslation();
  const monthOptions = useMemo(() => buildRecentMonths(25), []);
  const [month, setMonth] = useState(monthOptions[0]);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortAsc, setSortAsc] = useState(true);

  useEffect(() => {
    loadDashboard(month);
  }, [month]);

  async function loadDashboard(selectedMonth) {
    setLoading(true);
    setError('');
    try {
      const res = fetchDashboard
        ? await fetchDashboard(selectedMonth)
        : await organizationService.getDashboard(selectedMonth);
      setDashboard(res);
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setLoading(false);
    }
  }

  async function handleExportCsv() {
    setExporting(true);
    setError('');
    try {
      const blob = exportCsv
        ? await exportCsv(month)
        : await organizationService.exportDashboardCsv(month);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `vayu-org-${month}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setExporting(false);
    }
  }

  function handleSort(column) {
    if (sortBy === column) {
      setSortAsc(!sortAsc);
    } else {
      setSortBy(column);
      setSortAsc(column === 'name');
    }
  }

  const sortedRows = useMemo(() => {
    const rows = Array.isArray(dashboard?.perEmployee) ? [...dashboard.perEmployee] : [];
    rows.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'total') {
        cmp = Number(a.totalKg || 0) - Number(b.totalKg || 0);
      } else {
        cmp = String(a.displayName || '').toLowerCase().localeCompare(String(b.displayName || '').toLowerCase());
      }
      return sortAsc ? cmp : -cmp;
    });
    return rows;
  }, [dashboard, sortBy, sortAsc]);

  return (
    <div>
      <section
        className="studio-panel"
        style={{
          padding: '14px 18px',
          marginBottom: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px'
        }}
      >
        <div className="section-heading-with-icon" style={{ gap: '10px' }}>
          <span className="section-header-emblem" aria-hidden="true">
            <CalendarIcon size={16} />
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <label htmlFor="org-month-select" className="form-label" style={{ margin: 0 }}>
              {t('insights.selectMonth')}
            </label>
            <select
              id="org-month-select"
              className="form-select"
              style={{ width: 'auto', minWidth: '140px' }}
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            >
              {monthOptions.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
        </div>

        {dashboard?.available && (
          <Button type="button" variant="secondary" loading={exporting} onClick={handleExportCsv}>
            {t('org.exportCsv')}
          </Button>
        )}
      </section>

      {error && <Alert variant="danger">{error}</Alert>}
      {loading && <Spinner label={t('common.loading')} />}

      {!loading && !error && dashboard && !dashboard.available && (
        <section className="studio-panel" aria-live="polite">
          <h3 className="section-title" style={{ marginBottom: '6px' }}>{t('org.dashboardTitle')}</h3>
          <p style={{ margin: 0, fontSize: '14px', color: 'var(--color-text-muted)' }}>
            {t('org.needsMoreMembers')}
          </p>
        </section>
      )}

      {!loading && !error && dashboard && dashboard.available && (
        <>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '16px',
              marginBottom: '20px'
            }}
          >
            <StatCard
              accent
              label={t('org.teamTotalLabel')}
              value={`${formatCO2e(dashboard.teamTotalKg)} kg`}
              meta={dashboard.month}
              icon={<ActivityIcon size={16} />}
            />
            <StatCard
              label={t('org.sharingMembersLabel')}
              value={`${formatNumber(dashboard.sharingMemberCount, 0)} / ${formatNumber(dashboard.memberCount, 0)}`}
              meta={t('org.sharingMembersMeta')}
              icon={<UsersIcon size={16} />}
            />
            <StatCard
              label={t('org.avgPerMemberLabel')}
              value={`${formatCO2e(dashboard.averageKgPerSharingMember)} kg`}
              meta={t('org.avgPerMemberMeta')}
              icon={<CalendarIcon size={16} />}
            />
            <StatCard
              label={t('org.changePrevMonthLabel')}
              value={
                dashboard.changeVsPreviousMonthPct !== null && dashboard.changeVsPreviousMonthPct !== undefined
                  ? `${Number(dashboard.changeVsPreviousMonthPct) > 0 ? '+' : ''}${formatNumber(dashboard.changeVsPreviousMonthPct, 1)}%`
                  : 'N/A'
              }
              meta={t('org.changePrevMonthMeta')}
              icon={<TrendingUpIcon size={16} />}
            />
          </div>

          <Suspense fallback={<Spinner label={t('common.loading')} />}>
            <OrgDashboardCharts byCategory={dashboard.byCategory || []} trend={dashboard.trend || []} />
          </Suspense>

          <section className="studio-panel" aria-labelledby="org-employee-table-heading">
            <h3 id="org-employee-table-heading" className="section-title" style={{ marginBottom: '12px' }}>
              {t('org.perEmployeeHeading')}
            </h3>
            <div className="data-table-container">
              <table className="data-table" aria-label={t('org.perEmployeeHeading')}>
                <thead>
                  <tr>
                    <th>
                      <button type="button" className="table-sort-btn" onClick={() => handleSort('name')}>
                        {t('org.colMemberName')} {sortBy === 'name' ? (sortAsc ? '(A-Z)' : '(Z-A)') : ''}
                      </button>
                    </th>
                    <th className="col-right">{t('habits.categories.TRANSPORTATION')}</th>
                    <th className="col-right">{t('habits.categories.ELECTRICITY')}</th>
                    <th className="col-right">{t('habits.categories.FOOD')}</th>
                    <th className="col-right">{t('habits.categories.SHOPPING')}</th>
                    <th className="col-right">
                      <button type="button" className="table-sort-btn" onClick={() => handleSort('total')}>
                        {t('org.colTotalKg')} {sortBy === 'total' ? (sortAsc ? '(Low-High)' : '(High-Low)') : ''}
                      </button>
                    </th>
                    <th className="col-right">{t('leaderboard.colDaysLogged')}</th>
                    <th className="col-right">{t('org.colVsAverage')}</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedRows.map((row) => {
                    const diff = Number(row.differenceFromTeamAverageKg || 0);
                    const absDiff = Math.abs(diff);
                    const cats = row.byCategory || {};
                    return (
                      <tr key={row.memberId}>
                        <td><strong>{row.displayName}</strong></td>
                        <td className="col-right">{formatCO2e(cats.TRANSPORTATION || 0)}</td>
                        <td className="col-right">{formatCO2e(cats.ELECTRICITY || 0)}</td>
                        <td className="col-right">{formatCO2e(cats.FOOD || 0)}</td>
                        <td className="col-right">{formatCO2e(cats.SHOPPING || 0)}</td>
                        <td className="col-right td-strong">{formatCO2e(row.totalKg)}</td>
                        <td className="col-right">{formatNumber(row.daysLogged, 0)}</td>
                        <td className="col-right">
                          {formatCO2e(absDiff)} {diff >= 0 ? t('org.aboveAvg') : t('org.belowAvg')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
