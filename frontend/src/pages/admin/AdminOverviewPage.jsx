import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import adminService from '../../api/adminService';
import StatCard from '../../components/common/StatCard';
import StatusLabel from '../../components/common/StatusLabel';
import Alert from '../../components/common/Alert';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import {
  UsersIcon,
  ActivityIcon,
  DatabaseIcon,
  LeafIcon,
  CategoryIcon
} from '../../components/common/VayuIcons';
import { formatCO2e, formatNumber } from '../../utils/formatters';

const CATEGORY_LABELS = {
  TRANSPORTATION: 'Transportation',
  ELECTRICITY: 'Electricity and energy',
  FOOD: 'Food',
  SHOPPING: 'Shopping'
};

export default function AdminOverviewPage() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminService.getOverview();
      setOverview(data);
    } catch (err) {
      setError(err?.message || 'Failed to load platform overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Admin Overview | Vayu';
    fetchOverview();
  }, [fetchOverview]);

  if (loading) {
    return (
      <div className="page-container">
        <Spinner label="Loading platform overview..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <Alert variant="danger" role="alert">
          {error}
        </Alert>
        <div>
          <Button type="button" variant="secondary" onClick={fetchOverview}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const categoryRows = overview?.categoryBreakdown || [];

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <span className="hero-eyebrow">PLATFORM OVERVIEW</span>
          <h1 className="page-title">Administration Overview</h1>
          <p className="page-sub">
            Aggregated platform metrics and emission factor governance. Individual activity logs are never shown here.
          </p>
        </div>
      </div>

      <div className="admin-stat-grid">
        <StatCard
          label="Total users"
          value={formatNumber(overview?.totalUsers ?? 0, 0)}
          meta="Registered regular accounts"
          icon={<UsersIcon size={16} />}
          accent
        />
        <StatCard
          label="Active users"
          value={formatNumber(overview?.activeUsers ?? 0, 0)}
          meta="Accounts enabled"
          icon={<UsersIcon size={16} />}
        />
        <StatCard
          label="Disabled users"
          value={formatNumber(overview?.disabledUsers ?? 0, 0)}
          meta="Accounts suspended"
          icon={<UsersIcon size={16} />}
        />
        <StatCard
          label="Total activities"
          value={formatNumber(overview?.totalActivities ?? 0, 0)}
          meta="All recorded entries"
          icon={<ActivityIcon size={16} />}
        />
        <StatCard
          label="Total kg CO2e"
          value={`${formatCO2e(overview?.totalKgCo2e ?? 0)} kg`}
          meta="Platform cumulative total"
          icon={<LeafIcon size={16} />}
          accent
        />
      </div>

      <div className="admin-overview-grid">
        <section className="studio-panel" aria-labelledby="admin-cat-heading">
          <div className="panel-head-row">
            <div>
              <h2 id="admin-cat-heading" className="section-title">Category totals</h2>
              <p className="section-note">Activity counts and total kg CO2e across all users</p>
            </div>
          </div>

          <div className="data-table-container">
            <table className="data-table" aria-label="Platform category totals">
              <thead>
                <tr>
                  <th>Category</th>
                  <th className="col-right">Activities</th>
                  <th className="col-right">Total CO2e (kg)</th>
                </tr>
              </thead>
              <tbody>
                {categoryRows.map((row) => (
                  <tr key={row.category}>
                    <td>
                      <div className="activity-cell-wrap">
                        <span className="activity-cell-icon" aria-hidden="true">
                          <CategoryIcon category={row.category} size={14} />
                        </span>
                        <span className="td-strong">
                          {CATEGORY_LABELS[row.category] || row.category}
                        </span>
                      </div>
                    </td>
                    <td className="col-right">{formatNumber(row.activityCount ?? 0, 0)}</td>
                    <td className="col-right td-strong">{formatCO2e(row.totalKgCo2e ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="studio-panel" aria-labelledby="admin-factors-heading">
          <div className="panel-head-row">
            <div>
              <h2 id="admin-factors-heading" className="section-title">Emission factors</h2>
              <p className="section-note">Configuration and verification readiness</p>
            </div>
            <span className="stat-icon-box" aria-hidden="true">
              <DatabaseIcon size={16} />
            </span>
          </div>

          <div className="admin-factor-summary-list">
            <div className="admin-factor-summary-row">
              <span>Active factors</span>
              <div className="admin-factor-summary-right">
                <StatusLabel status="Active" variant="success" />
                <strong>{formatNumber(overview?.activeFactors ?? 0, 0)}</strong>
              </div>
            </div>
            <div className="admin-factor-summary-row">
              <span>Inactive factors</span>
              <div className="admin-factor-summary-right">
                <StatusLabel status="Inactive" variant="neutral" />
                <strong>{formatNumber(overview?.inactiveFactors ?? 0, 0)}</strong>
              </div>
            </div>
            <div className="admin-factor-summary-row">
              <span>Unverified factors</span>
              <div className="admin-factor-summary-right">
                <StatusLabel status="Unverified" variant="warning" />
                <strong>{formatNumber(overview?.unverifiedFactors ?? 0, 0)}</strong>
              </div>
            </div>
          </div>

          <div className="admin-factor-cta-row">
            <Link
              to="/admin/emission-factors?verified=false"
              className="btn btn-secondary"
            >
              Review unverified factors
            </Link>
            <Link to="/admin/emission-factors" className="btn btn-primary">
              Manage all factors
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

