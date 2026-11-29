import React, { useEffect, useState, useCallback } from 'react';
import adminService from '../../api/adminService';
import SelectField from '../../components/common/SelectField';
import Button from '../../components/common/Button';
import Alert from '../../components/common/Alert';
import Spinner from '../../components/common/Spinner';
import StatusLabel from '../../components/common/StatusLabel';
import { formatDateTime } from '../../utils/formatters';

const ACTION_OPTIONS = [
  { value: '', label: 'All actions' },
  { value: 'USER_ENABLED', label: 'User enabled' },
  { value: 'USER_DISABLED', label: 'User disabled' },
  { value: 'FACTOR_CREATED', label: 'Factor created' },
  { value: 'FACTOR_UPDATED', label: 'Factor updated' },
  { value: 'COMMUNITY_HIDDEN', label: 'Community hidden' },
  { value: 'COMMUNITY_UNHIDDEN', label: 'Community unhidden' },
  { value: 'USERNAME_RESET', label: 'Username reset' },
  { value: 'ORG_CREATED', label: 'Organization created' },
  { value: 'ORG_DELETED', label: 'Organization deleted' },
  { value: 'ORG_CODE_REGENERATED', label: 'Org code regenerated' }
];

const ACTION_VARIANTS = {
  USER_ENABLED: 'success',
  USER_DISABLED: 'danger',
  FACTOR_CREATED: 'info',
  FACTOR_UPDATED: 'warning',
  COMMUNITY_HIDDEN: 'danger',
  COMMUNITY_UNHIDDEN: 'success',
  USERNAME_RESET: 'warning',
  ORG_CREATED: 'info',
  ORG_DELETED: 'danger',
  ORG_CODE_REGENERATED: 'warning'
};

export default function AdminAuditLogPage() {
  const [entries, setEntries] = useState([]);
  const [pagination, setPagination] = useState({ page: 0, totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [actionFilter, setActionFilter] = useState('');
  const [page, setPage] = useState(0);

  useEffect(() => {
    document.title = 'Audit Log | Vayu Admin';
  }, []);

  const loadAuditLog = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, size: 20 };
      if (actionFilter) params.action = actionFilter;
      const data = await adminService.getAuditLog(params);
      setEntries(data?.content || []);
      setPagination({
        page: data?.number ?? 0,
        totalPages: data?.totalPages ?? 0,
        totalElements: data?.totalElements ?? 0
      });
    } catch (err) {
      setError(err?.message || 'Failed to load audit log.');
    } finally {
      setLoading(false);
    }
  }, [page, actionFilter]);

  useEffect(() => {
    loadAuditLog();
  }, [loadAuditLog]);

  function handleActionFilterChange(e) {
    setActionFilter(e.target.value);
    setPage(0);
  }

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <span className="hero-eyebrow">COMPLIANCE TRAIL</span>
          <h1 className="page-title">Audit Log</h1>
          <p className="page-sub">
            Newest administrator changes to user account status and emission factor configuration.
          </p>
        </div>
        {!loading && (
          <span className="ledger-count-badge">
            {pagination.totalElements} {pagination.totalElements === 1 ? 'entry' : 'entries'}
          </span>
        )}
      </div>

      <div className="filters-card">
        <div className="filters-row">
          <SelectField
            id="audit-action-filter"
            label="Action"
            value={actionFilter}
            onChange={handleActionFilterChange}
            options={ACTION_OPTIONS}
          />
        </div>
      </div>

      {error && <Alert variant="danger" role="alert">{error}</Alert>}

      {loading ? (
        <Spinner label="Loading audit log..." />
      ) : entries.length === 0 ? (
        <div className="empty-state">
          <p className="empty-state-text">No audit log entries recorded yet.</p>
        </div>
      ) : (
        <>
          <div className="data-table-container">
            <table className="data-table" aria-label="Administrator audit log">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Admin email</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="admin-nowrap">{formatDateTime(entry.createdAt)}</td>
                    <td className="td-strong">{entry.adminEmail}</td>
                    <td>
                      <StatusLabel
                        status={entry.action}
                        variant={ACTION_VARIANTS[entry.action] || 'neutral'}
                      />
                    </td>
                    <td className="admin-nowrap">
                      {entry.targetType} #{entry.targetId}
                    </td>
                    <td className="admin-audit-details">{entry.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="pagination" role="navigation" aria-label="Audit log pagination">
              <Button
                type="button"
                variant="secondary"
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="pagination-label">
                Page {pagination.page + 1} of {pagination.totalPages}
              </span>
              <Button
                type="button"
                variant="secondary"
                disabled={page >= pagination.totalPages - 1}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

