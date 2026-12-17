import React, { useEffect, useState, useCallback } from 'react';
import useAuth from '../../hooks/useAuth';
import adminService from '../../api/adminService';
import InputField from '../../components/common/InputField';
import SelectField from '../../components/common/SelectField';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import Alert from '../../components/common/Alert';
import Spinner from '../../components/common/Spinner';
import StatusLabel from '../../components/common/StatusLabel';
import { formatDate, formatNumber } from '../../utils/formatters';

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Disabled' }
];

const ROLE_FILTER_OPTIONS = [
  { value: '', label: 'All account types' },
  { value: 'ORGANIZATION', label: 'Organization Accounts' },
  { value: 'MANAGER', label: 'Organization Managers' },
  { value: 'USER', label: 'Personal Users' },
  { value: 'ADMIN', label: 'Admins' }
];

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 0, totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const [search, setSearch] = useState('');
  const [enabledFilter, setEnabledFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(0);

  const [confirmTarget, setConfirmTarget] = useState(null);
  const [updating, setUpdating] = useState(false);
  const [modalError, setModalError] = useState('');

  useEffect(() => {
    document.title = 'Users | Vayu Admin';
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, size: 20 };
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
      setError(err?.message || 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [page, search, enabledFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  function handleSearchChange(e) {
    setSearch(e.target.value);
    setPage(0);
  }

  function handleStatusFilterChange(e) {
    setEnabledFilter(e.target.value);
    setPage(0);
  }

  function clearFilters() {
    setSearch('');
    setEnabledFilter('');
    setRoleFilter('');
    setPage(0);
  }

  function openConfirmModal(target) {
    setConfirmTarget(target);
    setModalError('');
    setActionMessage('');
  }

  function closeConfirmModal() {
    if (updating) return;
    setConfirmTarget(null);
    setModalError('');
  }

  async function handleConfirmStatusChange() {
    if (!confirmTarget) return;
    setUpdating(true);
    setModalError('');
    try {
      const nextEnabled = !confirmTarget.enabled;
      await adminService.updateUserStatus(confirmTarget.id, nextEnabled);
      setActionMessage(
        `${confirmTarget.name} (${confirmTarget.email}) has been ${nextEnabled ? 'enabled' : 'disabled'}.`
      );
      setConfirmTarget(null);
      await loadUsers();
    } catch (err) {
      setModalError(err?.message || 'Failed to update user status.');
    } finally {
      setUpdating(false);
    }
  }

  const hasFilters = Boolean(search.trim() || enabledFilter !== '' || roleFilter !== '');

  const visibleUsers = users.filter((row) => {
    if (!roleFilter) return true;
    if (roleFilter === 'MANAGER') return row.organizationRole === 'MANAGER';
    if (roleFilter === 'ORGANIZATION') return row.role === 'ORGANIZATION';
    if (roleFilter === 'ADMIN') return row.role === 'ADMIN';
    if (roleFilter === 'USER') return row.role === 'USER' && row.organizationRole !== 'MANAGER';
    return true;
  });

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <span className="hero-eyebrow">ACCOUNT DIRECTORY</span>
          <h1 className="page-title">Users</h1>
          <p className="page-sub">
            Review registered accounts and manage access. Activity entries and user preferences are never displayed.
          </p>
        </div>
        {!loading && (
          <span className="ledger-count-badge">
            {pagination.totalElements} {pagination.totalElements === 1 ? 'account' : 'accounts'}
          </span>
        )}
      </div>

      <div className="filters-card">
        <div className="filters-row">
          <InputField
            id="admin-user-search"
            label="Search by name or email"
            type="text"
            value={search}
            onChange={handleSearchChange}
            placeholder="Name or email"
          />
          <SelectField
            id="admin-user-status"
            label="Status"
            value={enabledFilter}
            onChange={handleStatusFilterChange}
            options={STATUS_OPTIONS}
          />
          <SelectField
            id="admin-user-role-filter"
            label="Account / Role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            options={ROLE_FILTER_OPTIONS}
          />
        </div>
        {hasFilters && (
          <div className="filters-reset-row">
            <Button type="button" variant="secondary" onClick={clearFilters}>
              Clear filters
            </Button>
          </div>
        )}
      </div>

      {actionMessage && <Alert variant="success">{actionMessage}</Alert>}
      {error && <Alert variant="danger" role="alert">{error}</Alert>}

      {loading ? (
        <Spinner label="Loading users..." />
      ) : visibleUsers.length === 0 ? (
        <div className="empty-state">
          <p className="empty-state-text">No users match the current filter.</p>
        </div>
      ) : (
        <>
          <div className="data-table-container">
            <table className="data-table" aria-label="Registered users">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Registered date</th>
                  <th className="col-right">Activity count</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleUsers.map((row) => {
                  const isSelf =
                    (currentUser?.id && row.id === currentUser.id) ||
                    (currentUser?.email && row.email === currentUser.email);
                  const isAdminAccount = row.role === 'ADMIN';
                  const isOrgAccount = row.role === 'ORGANIZATION';
                  const isManager = row.organizationRole === 'MANAGER';
                  const canToggle = !isSelf && !isAdminAccount;

                  const roleLabel = isAdminAccount
                    ? 'Admin'
                    : isOrgAccount
                      ? 'Organization'
                      : isManager
                        ? 'Org Manager'
                        : 'User';
                  const roleVariant = isAdminAccount
                    ? 'info'
                    : isOrgAccount
                      ? 'success'
                      : isManager
                        ? 'warning'
                        : 'neutral';

                  return (
                    <tr key={row.id}>
                      <td className="td-strong">{row.name}</td>
                      <td>{row.email}</td>
                      <td>
                        <StatusLabel
                          status={roleLabel}
                          variant={roleVariant}
                        />
                        {isOrgAccount && (
                          <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)', marginTop: '3px' }}>
                            Organization Account{row.organizationName ? `: ${row.organizationName}` : ''}
                          </div>
                        )}
                        {isManager && (
                          <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)', marginTop: '3px' }}>
                            Manager{row.organizationName ? ` at ${row.organizationName}` : ''}
                          </div>
                        )}
                        {!isOrgAccount && !isManager && row.organizationRole === 'MEMBER' && row.organizationName && (
                          <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)', marginTop: '3px' }}>
                            Member of {row.organizationName}
                          </div>
                        )}
                      </td>
                      <td>
                        <StatusLabel
                          status={row.enabled ? 'Active' : 'Disabled'}
                          variant={row.enabled ? 'success' : 'danger'}
                        />
                      </td>
                      <td>{formatDate(row.createdAt)}</td>
                      <td className="col-right">{formatNumber(row.activityCount ?? 0, 0)}</td>
                      <td className="actions-cell">
                        {canToggle ? (
                          <Button
                            type="button"
                            size="sm"
                            variant={row.enabled ? 'danger' : 'secondary'}
                            onClick={() => openConfirmModal(row)}
                          >
                            {row.enabled ? 'Disable' : 'Enable'}
                          </Button>
                        ) : (
                          <span className="admin-protected-note">
                            {isSelf ? 'Current account' : 'Admin protected'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="pagination" role="navigation" aria-label="Users pagination">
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

      <Modal
        isOpen={!!confirmTarget}
        title={confirmTarget?.enabled ? 'Disable user account' : 'Enable user account'}
        onClose={closeConfirmModal}
      >
        {confirmTarget && (
          <>
            {modalError && <Alert variant="danger" role="alert">{modalError}</Alert>}
            <p className="admin-modal-copy">
              {confirmTarget.enabled ? (
                <>
                  Disable <strong>{confirmTarget.name}</strong> ({confirmTarget.email})? They will be
                  signed out on their next request and unable to sign in until re-enabled.
                </>
              ) : (
                <>
                  Enable <strong>{confirmTarget.name}</strong> ({confirmTarget.email})? They will be
                  able to sign in again.
                </>
              )}
            </p>
            <div className="modal-actions">
              <Button
                type="button"
                variant={confirmTarget.enabled ? 'danger' : 'primary'}
                loading={updating}
                onClick={handleConfirmStatusChange}
              >
                {confirmTarget.enabled ? 'Disable account' : 'Enable account'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={updating}
                onClick={closeConfirmModal}
              >
                Cancel
              </Button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}

