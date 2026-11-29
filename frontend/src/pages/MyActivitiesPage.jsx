import React, { useEffect, useState, useCallback, useContext } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthContext } from '../context/AuthContext';
import useActivities from '../hooks/useActivities';
import ModeSelectorForm from '../components/activity/ModeSelectorForm';
import Modal from '../components/common/Modal';
import Button from '../components/common/Button';
import SelectField from '../components/common/SelectField';
import InputField from '../components/common/InputField';
import Alert from '../components/common/Alert';
import Spinner from '../components/common/Spinner';
import StatusLabel from '../components/common/StatusLabel';
import { CategoryIcon, PlusIcon } from '../components/common/VayuIcons';
import { formatDate, formatCO2e, formatQuantity, formatFactor, todayISO, getLocalizedDisplayName } from '../utils/formatters';
import activityService from '../api/activityService';
import emissionFactorService from '../api/emissionFactorService';
import userService from '../api/userService';
import { listPendingActivities, removePendingActivity } from '../offline/queue';

const CATEGORY_OPTIONS = [
  { value: '', label: 'All categories' },
  { value: 'TRANSPORTATION', label: 'Transportation' },
  { value: 'ELECTRICITY', label: 'Electricity and energy' },
  { value: 'FOOD', label: 'Food' },
  { value: 'SHOPPING', label: 'Shopping' }
];

const CATEGORY_LABELS = {
  TRANSPORTATION: 'Transportation',
  ELECTRICITY: 'Electricity and energy',
  FOOD: 'Food',
  SHOPPING: 'Shopping'
};

const CATEGORY_VARIANT = {
  TRANSPORTATION: 'info',
  ELECTRICITY: 'warning',
  FOOD: 'success',
  SHOPPING: 'neutral'
};

export default function MyActivitiesPage() {
  const { t, i18n } = useTranslation();
  const auth = useContext(AuthContext);
  const user = auth?.user || null;
  const { activities, pagination, loading, error, fetchActivities } = useActivities();
  const [pendingItems, setPendingItems] = useState([]);

  const [factorsByCategory, setFactorsByCategory] = useState({});
  const [currency, setCurrency] = useState('INR');

  const [filters, setFilters] = useState({ category: '', from: '', to: '' });
  const [page, setPage] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const [editTarget, setEditTarget] = useState(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState('');
  const [editFieldErrors, setEditFieldErrors] = useState({});

  useEffect(() => {
    document.title = 'My Activities | Vayu';
    Promise.all([
      emissionFactorService.getFactors().catch(() => []),
      userService.getPreferences().catch(() => null)
    ]).then(([factors, prefs]) => {
      const grouped = {};
      (factors || []).forEach((f) => {
        if (!grouped[f.category]) grouped[f.category] = [];
        grouped[f.category].push(f);
      });
      setFactorsByCategory(grouped);
      if (prefs?.currency) {
        setCurrency(prefs.currency);
      }
    });
  }, []);

  const load = useCallback(() => {
    const params = { page, size: 20 };
    if (filters.category) params.category = filters.category;
    if (filters.from) params.from = filters.from;
    if (filters.to) params.to = filters.to;
    fetchActivities(params);
  }, [page, filters, fetchActivities]);

  useEffect(() => {
    load();
  }, [load]);

  const loadPending = useCallback(async () => {
    if (!user?.id) {
      setPendingItems([]);
      return;
    }
    const items = await listPendingActivities(user.id);
    setPendingItems(items);
  }, [user?.id]);

  useEffect(() => {
    loadPending();
    const handleQueueChanged = () => loadPending();
    const handleSyncCompleted = () => {
      loadPending();
      load();
    };
    window.addEventListener('vayu:queue-changed', handleQueueChanged);
    window.addEventListener('vayu:sync-completed', handleSyncCompleted);
    return () => {
      window.removeEventListener('vayu:queue-changed', handleQueueChanged);
      window.removeEventListener('vayu:sync-completed', handleSyncCompleted);
    };
  }, [loadPending, load]);

  async function handleDiscardPending(clientRequestId) {
    await removePendingActivity(clientRequestId);
    await loadPending();
  }

  function handleFilterChange(field) {
    return (e) => {
      setFilters((prev) => ({ ...prev, [field]: e.target.value }));
      setPage(0);
    };
  }

  function clearFilters() {
    setFilters({ category: '', from: '', to: '' });
    setPage(0);
  }

  const hasActiveFilters = Boolean(filters.category || filters.from || filters.to);

  function openDeleteModal(activity) {
    setDeleteTarget(activity);
    setDeleteError('');
  }

  function closeDeleteModal() {
    setDeleteTarget(null);
    setDeleteError('');
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    setDeleteError('');
    try {
      await activityService.deleteActivity(deleteTarget.id);
      closeDeleteModal();
      load();
    } catch (err) {
      setDeleteError(err?.message || 'Failed to delete activity.');
    } finally {
      setDeleteLoading(false);
    }
  }

  function openEditModal(activity) {
    setEditTarget(activity);
    setEditError('');
    setEditFieldErrors({});
  }

  function closeEditModal() {
    if (editLoading) return;
    setEditTarget(null);
    setEditError('');
    setEditFieldErrors({});
  }

  async function confirmEdit(payload) {
    if (!editTarget) return false;
    setEditLoading(true);
    setEditError('');
    setEditFieldErrors({});
    try {
      await activityService.updateActivity(editTarget.id, payload);
      setEditTarget(null);
      load();
      return true;
    } catch (err) {
      setEditError(err?.message || 'Failed to update activity.');
      if (Array.isArray(err?.fieldErrors)) {
        const mapped = {};
        err.fieldErrors.forEach(({ field, message }) => {
          mapped[field] = message;
        });
        setEditFieldErrors(mapped);
      }
      return false;
    } finally {
      setEditLoading(false);
    }
  }

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <span className="hero-eyebrow">ACTIVITY LEDGER</span>
          <h1 className="page-title">My Activities</h1>
          <p className="page-sub">
            Review, filter, edit, or delete your logged emission records.
          </p>
        </div>
        <div className="page-header-actions">
          {!loading && (
            <span className="ledger-count-badge">
              {pagination.totalElements} {pagination.totalElements === 1 ? 'record' : 'records'}
            </span>
          )}
          <Link to="/log-activity" className="btn btn-primary">
            <PlusIcon size={15} />
            <span>Log activity</span>
          </Link>
        </div>
      </div>

      <div className="filters-card">
        <div className="filters-row">
          <SelectField
            id="filter-category"
            label="Category"
            value={filters.category}
            onChange={handleFilterChange('category')}
            options={CATEGORY_OPTIONS}
          />
          <InputField
            id="filter-from"
            label="From date"
            type="date"
            value={filters.from}
            onChange={handleFilterChange('from')}
            max={todayISO()}
          />
          <InputField
            id="filter-to"
            label="To date"
            type="date"
            value={filters.to}
            onChange={handleFilterChange('to')}
            max={todayISO()}
          />
        </div>
        {hasActiveFilters && (
          <div className="filters-reset-row">
            <Button variant="secondary" onClick={clearFilters}>
              Clear filters
            </Button>
          </div>
        )}
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      {pendingItems.length > 0 && (
        <section className="studio-panel" style={{ marginBottom: '20px', padding: '16px 20px' }} aria-labelledby="pending-sync-heading">
          <div style={{ marginBottom: '12px' }}>
            <h2 id="pending-sync-heading" className="section-title">{t('activities.pendingSyncTitle')}</h2>
            <p className="section-note">{t('activities.pendingSyncNote')}</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {pendingItems.map((item) => (
              <div
                key={item.clientRequestId}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                  padding: '10px 12px',
                  border: '1px solid var(--color-border)',
                  borderRadius: '4px',
                  backgroundColor: 'var(--color-surface)'
                }}
              >
                <div>
                  <strong style={{ fontSize: '13.5px', color: 'var(--color-text)' }}>
                    {item.displayName || item.payload?.activityType}
                  </strong>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                    {formatQuantity(item.payload?.quantity)} {item.payload?.unit} | {formatDate(item.payload?.logDate)}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleDiscardPending(item.clientRequestId)}
                >
                  {t('activities.discard')}
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {loading ? (
        <Spinner label="Loading activities..." />
      ) : activities.length === 0 ? (
        <div className="empty-state">
          <p className="empty-state-text">No activities logged yet.</p>
          <Link to="/log-activity" className="btn btn-primary">
            Log your first activity
          </Link>
        </div>
      ) : (
        <>
          <div className="data-table-container">
            <table className="data-table" aria-label="Activity log">
              <thead>
                <tr>
                  <th>Activity</th>
                  <th>Category</th>
                  <th className="col-right">Quantity</th>
                  <th>Unit</th>
                  <th className="col-right" title="kg CO2e per unit">
                    Factor <span className="th-caption" aria-hidden="true">(kg CO2e per unit)</span>
                  </th>
                  <th className="col-right">CO2e (kg)</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {activities.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <div className="activity-cell-wrap">
                        <span className="activity-cell-icon" aria-hidden="true">
                          <CategoryIcon category={a.category} size={14} />
                        </span>
                        <div>
                          <div className="activity-cell-title">
                            {getLocalizedDisplayName(a, i18n.language)}
                            {a.source === 'ROUTINE' && (
                              <span className="source-tag">{t('activities.autoLogged')}</span>
                            )}
                            {a.source === 'OFFLINE_SYNC' && (
                              <span className="source-tag">{t('activities.syncedOffline')}</span>
                            )}
                          </div>
                          {a.notes && <div className="activity-cell-meta">{a.notes}</div>}
                        </div>
                      </div>
                    </td>
                    <td>
                      <StatusLabel
                        variant={CATEGORY_VARIANT[a.category] || 'neutral'}
                        status={CATEGORY_LABELS[a.category] || a.category}
                      />
                    </td>
                    <td className="col-right">{formatQuantity(a.quantity)}</td>
                    <td>{a.unit}</td>
                    <td className="col-right td-strong">{formatFactor(a.factorUsed)}</td>
                    <td className="col-right td-strong">{formatCO2e(a.emissionKgCo2e)}</td>
                    <td>{formatDate(a.logDate)}</td>
                    <td className="actions-cell">
                      <button
                        type="button"
                        className="btn-link"
                        onClick={() => openEditModal(a)}
                        aria-label={`Edit ${a.displayName || a.activityType}`}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-link btn-link-danger"
                        onClick={() => openDeleteModal(a)}
                        aria-label={`Delete ${a.displayName || a.activityType}`}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="pagination" role="navigation" aria-label="Pagination">
              <Button
                variant="secondary"
                disabled={page === 0}
                onClick={() => setPage((p) => p-1)}
              >
                Previous
              </Button>
              <span className="pagination-label">
                Page {pagination.page + 1} of {pagination.totalPages}
              </span>
              <Button
                variant="secondary"
                disabled={page >= pagination.totalPages-1}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}

      <Modal
        isOpen={!!editTarget}
        title={editTarget ? `Edit: ${editTarget.displayName || editTarget.activityType}` : 'Edit activity'}
        onClose={closeEditModal}
      >
        {editTarget && (
          <>
            {editError && <Alert variant="danger">{editError}</Alert>}
            <ModeSelectorForm
              category={editTarget.category}
              factors={factorsByCategory[editTarget.category] || []}
              currency={
                editTarget.category === 'SHOPPING' &&
                (editTarget.unit === 'INR' || editTarget.unit === 'USD')
                  ? editTarget.unit
                  : currency
              }
              initialValues={editTarget}
              submitLabel="Save changes"
              onCancel={closeEditModal}
              onSubmit={confirmEdit}
              loading={editLoading}
              serverErrors={editFieldErrors}
              idPrefix="edit-activity"
              showReferenceTable={false}
            />
          </>
        )}
      </Modal>

      <Modal
        isOpen={!!deleteTarget}
        title="Delete activity"
        onClose={closeDeleteModal}
      >
        {deleteTarget && (
          <>
            {deleteError && <Alert variant="danger">{deleteError}</Alert>}
            <p>
              Delete <strong>{deleteTarget.displayName || deleteTarget.activityType}</strong> logged
              on {formatDate(deleteTarget.logDate)}? This action cannot be undone.
            </p>
            <div className="modal-actions">
              <Button
                variant="danger"
                loading={deleteLoading}
                onClick={confirmDelete}
              >
                Delete
              </Button>
              <Button variant="secondary" onClick={closeDeleteModal}>
                Cancel
              </Button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
