import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import adminService from '../../api/adminService';
import InputField from '../../components/common/InputField';
import SelectField from '../../components/common/SelectField';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import Alert from '../../components/common/Alert';
import Spinner from '../../components/common/Spinner';
import StatusLabel from '../../components/common/StatusLabel';
import { PlusIcon, ExternalLinkIcon } from '../../components/common/VayuIcons';
import { formatFactor } from '../../utils/formatters';

const CATEGORY_OPTIONS = [
  { value: '', label: 'All categories' },
  { value: 'TRANSPORTATION', label: 'Transportation' },
  { value: 'ELECTRICITY', label: 'Electricity and energy' },
  { value: 'FOOD', label: 'Food' },
  { value: 'SHOPPING', label: 'Shopping' }
];

const FORM_CATEGORY_OPTIONS = CATEGORY_OPTIONS.slice(1);

const VERIFIED_FILTER_OPTIONS = [
  { value: '', label: 'All verification states' },
  { value: 'true', label: 'Verified' },
  { value: 'false', label: 'Unverified' }
];

const ACTIVE_FILTER_OPTIONS = [
  { value: '', label: 'All active states' },
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' }
];

const EMPTY_FORM = {
  category: 'TRANSPORTATION',
  activityType: '',
  displayName: '',
  displayNameHi: '',
  displayNameTe: '',
  modeGroup: 'General',
  sortOrder: '0',
  unit: '',
  factorKgCo2e: '',
  maxQuantity: '',
  sourceName: '',
  sourceYear: '',
  sourceUrl: '',
  verified: false,
  active: false
};

function isValidHttpUrl(value) {
  if (!value || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (e) {
    return false;
  }
}

function formatFactorValue(val) {
  if (val === null || val === undefined) return '0';
  const formatted = formatFactor(val);
  return formatted || '0';
}

export default function AdminEmissionFactorsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialVerified = searchParams.get('verified') === 'false' ? 'false' : '';

  const [factors, setFactors] = useState([]);
  const [pagination, setPagination] = useState({ page: 0, totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [filters, setFilters] = useState({
    category: '',
    verified: initialVerified,
    active: '',
    search: ''
  });
  const [page, setPage] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingFactor, setEditingFactor] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [formServerError, setFormServerError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.title = 'Emission Factors | Vayu Admin';
  }, []);

  const loadFactors = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, size: 20 };
      if (filters.category) params.category = filters.category;
      if (filters.verified !== '') params.verified = filters.verified;
      if (filters.active !== '') params.active = filters.active;
      if (filters.search.trim()) params.search = filters.search.trim();

      const data = await adminService.getEmissionFactors(params);
      setFactors(data?.content || []);
      setPagination({
        page: data?.number ?? 0,
        totalPages: data?.totalPages ?? 0,
        totalElements: data?.totalElements ?? 0
      });
    } catch (err) {
      setError(err?.message || 'Failed to load emission factors.');
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    loadFactors();
  }, [loadFactors]);

  function handleFilterChange(field) {
    return (e) => {
      const val = e.target.value;
      setFilters((prev) => ({ ...prev, [field]: val }));
      setPage(0);
      if (field === 'verified' && searchParams.has('verified')) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('verified');
        setSearchParams(nextParams, { replace: true });
      }
    };
  }

  function clearFilters() {
    setFilters({ category: '', verified: '', active: '', search: '' });
    setPage(0);
    if (searchParams.has('verified')) {
      setSearchParams({}, { replace: true });
    }
  }

  function openAddModal() {
    setEditingFactor(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setFormServerError('');
    setModalOpen(true);
  }

  function openEditModal(factor) {
    setEditingFactor(factor);
    setForm({
      category: factor.category,
      activityType: factor.activityType,
      displayName: factor.displayName,
      displayNameHi: factor.displayNameHi || '',
      displayNameTe: factor.displayNameTe || '',
      modeGroup: factor.modeGroup || 'General',
      sortOrder: String(factor.sortOrder ?? 0),
      unit: factor.unit,
      factorKgCo2e: String(factor.factorKgCo2e ?? ''),
      maxQuantity: String(factor.maxQuantity ?? ''),
      sourceName: factor.sourceName || '',
      sourceYear: factor.sourceYear || '',
      sourceUrl: factor.sourceUrl || '',
      verified: Boolean(factor.verified),
      active: Boolean(factor.active)
    });
    setFormErrors({});
    setFormServerError('');
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditingFactor(null);
    setFormErrors({});
    setFormServerError('');
  }

  function setFormField(field) {
    return (e) => {
      const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      setForm((prev) => ({ ...prev, [field]: value }));
      setFormErrors((prev) => {
        if (!prev[field]) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      });
    };
  }

  function validateForm() {
    const errs = {};
    if (!form.category) errs.category = 'Category is required.';
    if (!form.activityType.trim()) {
      errs.activityType = 'Activity type code is required.';
    } else if (form.activityType.trim().length > 100) {
      errs.activityType = 'Activity type must not exceed 100 characters.';
    }

    if (!form.displayName.trim()) {
      errs.displayName = 'Display name is required.';
    } else if (form.displayName.trim().length > 255) {
      errs.displayName = 'Display name must not exceed 255 characters.';
    }
    if (form.displayNameHi && form.displayNameHi.trim().length > 120) {
      errs.displayNameHi = 'Hindi display name must not exceed 120 characters.';
    }
    if (form.displayNameTe && form.displayNameTe.trim().length > 120) {
      errs.displayNameTe = 'Telugu display name must not exceed 120 characters.';
    }

    if (!form.modeGroup.trim()) {
      errs.modeGroup = 'Mode group is required.';
    } else if (form.modeGroup.trim().length > 60) {
      errs.modeGroup = 'Mode group must not exceed 60 characters.';
    }

    const sortInt = Number(form.sortOrder);
    if (form.sortOrder === '' || !Number.isInteger(sortInt) || sortInt < 0) {
      errs.sortOrder = 'Sort order must be an integer 0 or greater.';
    }

    if (!form.unit.trim()) {
      errs.unit = 'Unit is required.';
    } else if (form.unit.trim().length > 50) {
      errs.unit = 'Unit must not exceed 50 characters.';
    }

    const factorStr = String(form.factorKgCo2e).trim();
    const factorNum = Number(factorStr);
    if (!factorStr) {
      errs.factorKgCo2e = 'Emission factor is required.';
    } else if (isNaN(factorNum) || factorNum < 0) {
      errs.factorKgCo2e = 'Emission factor must be zero or greater.';
    } else if (!/^\d+(\.\d{1,6})?$/.test(factorStr)) {
      errs.factorKgCo2e = 'Emission factor can have at most 6 decimal places.';
    }

    const maxQtyStr = String(form.maxQuantity).trim();
    const maxQtyNum = Number(maxQtyStr);
    if (!maxQtyStr) {
      errs.maxQuantity = 'Max quantity is required.';
    } else if (isNaN(maxQtyNum) || maxQtyNum <= 0) {
      errs.maxQuantity = 'Max quantity must be greater than zero.';
    } else if (!/^\d+(\.\d{1,4})?$/.test(maxQtyStr)) {
      errs.maxQuantity = 'Max quantity can have at most 4 decimal places.';
    }

    if (form.sourceUrl.trim() && !isValidHttpUrl(form.sourceUrl)) {
      errs.sourceUrl = 'Source URL must be a valid http or https URL.';
    }

    if (form.verified) {
      if (!form.sourceName.trim()) {
        errs.sourceName = 'Source name is required when verified is checked.';
      }
      if (!form.sourceYear.trim()) {
        errs.sourceYear = 'Source year is required when verified is checked.';
      }
      if (!form.sourceUrl.trim()) {
        errs.sourceUrl = 'Source URL is required when verified is checked.';
      } else if (!isValidHttpUrl(form.sourceUrl)) {
        errs.sourceUrl = 'Source URL must be a valid http or https URL.';
      }
    }

    if (form.active && !form.verified) {
      errs.active = 'A factor must be verified before it can be active.';
    }

    return errs;
  }

  async function handleSaveFactor(e) {
    e.preventDefault();
    setFormServerError('');
    const errs = validateForm();
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setFormErrors({});
    setSaving(true);
    setSuccessMessage('');

    const payload = {
      category: form.category,
      activityType: form.activityType.trim().toUpperCase(),
      displayName: form.displayName.trim(),
      displayNameHi: form.displayNameHi.trim() || null,
      displayNameTe: form.displayNameTe.trim() || null,
      modeGroup: form.modeGroup.trim(),
      sortOrder: Number(form.sortOrder),
      unit: form.unit.trim(),
      factorKgCo2e: Number(form.factorKgCo2e),
      maxQuantity: Number(form.maxQuantity),
      sourceName: form.sourceName.trim() || null,
      sourceYear: form.sourceYear.trim() || null,
      sourceUrl: form.sourceUrl.trim() || null,
      verified: Boolean(form.verified),
      active: Boolean(form.active)
    };

    try {
      if (editingFactor) {
        const res = await adminService.updateEmissionFactor(editingFactor.id, payload);
        setSuccessMessage(
          res?.message ||
            'Emission factor updated. Existing activity logs keep their recorded snapshot.'
        );
      } else {
        await adminService.createEmissionFactor(payload);
        setSuccessMessage('Emission factor created.');
      }
      setModalOpen(false);
      setEditingFactor(null);
      await loadFactors();
    } catch (err) {
      setFormServerError(err?.message || 'Failed to save emission factor.');
      if (Array.isArray(err?.fieldErrors)) {
        const mapped = {};
        err.fieldErrors.forEach(({ field, message }) => {
          mapped[field] = message;
        });
        setFormErrors(mapped);
      }
    } finally {
      setSaving(false);
    }
  }

  const hasFilters = Boolean(
    filters.category || filters.verified !== '' || filters.active !== '' || filters.search.trim()
  );
  const identityLocked = Boolean(editingFactor?.inUse);

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <span className="hero-eyebrow">FACTOR REGISTRY</span>
          <h1 className="page-title">Emission Factors</h1>
          <p className="page-sub">
            Review verified sources, fill missing emission factors, or add new activity modes. Factors in use are deactivated rather than deleted.
          </p>
        </div>
        <div className="page-header-actions">
          {!loading && (
            <span className="ledger-count-badge">
              {pagination.totalElements} {pagination.totalElements === 1 ? 'factor' : 'factors'}
            </span>
          )}
          <Button type="button" variant="primary" onClick={openAddModal}>
            <PlusIcon size={15} />
            <span>Add factor</span>
          </Button>
        </div>
      </div>

      <div className="filters-card">
        <div className="filters-row">
          <SelectField
            id="admin-factor-category"
            label="Category"
            value={filters.category}
            onChange={handleFilterChange('category')}
            options={CATEGORY_OPTIONS}
          />
          <SelectField
            id="admin-factor-verified"
            label="Verification"
            value={filters.verified}
            onChange={handleFilterChange('verified')}
            options={VERIFIED_FILTER_OPTIONS}
          />
          <SelectField
            id="admin-factor-active"
            label="Status"
            value={filters.active}
            onChange={handleFilterChange('active')}
            options={ACTIVE_FILTER_OPTIONS}
          />
          <InputField
            id="admin-factor-search"
            label="Search"
            type="text"
            value={filters.search}
            onChange={handleFilterChange('search')}
            placeholder="Code, name, group, or source"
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

      {successMessage && <Alert variant="success">{successMessage}</Alert>}
      {error && <Alert variant="danger" role="alert">{error}</Alert>}

      {loading ? (
        <Spinner label="Loading emission factors..." />
      ) : factors.length === 0 ? (
        <div className="empty-state">
          <p className="empty-state-text">No emission factors match the current filter.</p>
        </div>
      ) : (
        <>
          <div className="data-table-container">
            <table className="data-table" aria-label="Emission factors">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Activity</th>
                  <th>Group</th>
                  <th className="col-right">Sort</th>
                  <th>Unit</th>
                  <th className="col-right">Factor (kg CO2e)</th>
                  <th className="col-right">Max qty</th>
                  <th>Source</th>
                  <th>Verified</th>
                  <th>Active</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {factors.map((f) => {
                  const needsValue = Number(f.factorKgCo2e) === 0;
                  const safeUrl = isValidHttpUrl(f.sourceUrl) ? f.sourceUrl : null;
                  return (
                    <tr key={f.id}>
                      <td>{f.category}</td>
                      <td>
                        <div className="activity-cell-title">{f.displayName}</div>
                        <div className="activity-cell-meta">{f.activityType}</div>
                      </td>
                      <td>{f.modeGroup || 'General'}</td>
                      <td className="col-right">{f.sortOrder ?? 0}</td>
                      <td>{f.unit}</td>
                      <td className="col-right">
                        <div className="admin-factor-val-cell">
                          <span className="td-strong">{formatFactorValue(f.factorKgCo2e)}</span>
                          {needsValue && (
                            <StatusLabel status="Needs value" variant="warning" />
                          )}
                        </div>
                      </td>
                      <td className="col-right">{f.maxQuantity}</td>
                      <td>
                        <div className="admin-source-cell">
                          {f.sourceName ? (
                            <span>{f.sourceName}</span>
                          ) : (
                            <span className="activity-cell-meta">Not cited</span>
                          )}
                          {(f.sourceYear || safeUrl) && (
                            <div className="admin-source-meta">
                              {f.sourceYear && <span>{f.sourceYear}</span>}
                              {safeUrl && (
                                <a
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="admin-source-link"
                                >
                                  <span>Source</span>
                                  <ExternalLinkIcon size={12} />
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                      <td>
                        <StatusLabel
                          status={f.verified ? 'Verified' : 'Unverified'}
                          variant={f.verified ? 'success' : 'warning'}
                        />
                      </td>
                      <td>
                        <StatusLabel
                          status={f.active ? 'Active' : 'Inactive'}
                          variant={f.active ? 'info' : 'neutral'}
                        />
                      </td>
                      <td className="actions-cell">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => openEditModal(f)}
                        >
                          Edit
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="pagination" role="navigation" aria-label="Emission factors pagination">
              <Button
                type="button"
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
                type="button"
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
        isOpen={modalOpen}
        title={editingFactor ? `Edit factor: ${editingFactor.activityType}` : 'Add emission factor'}
        onClose={closeModal}
        className="admin-modal-wide"
      >
        <p className="admin-snapshot-note">
          Changing a factor affects new logs only. Existing logs keep the factor used when they were saved.
        </p>

        {formServerError && <Alert variant="danger" role="alert">{formServerError}</Alert>}

        <form onSubmit={handleSaveFactor} noValidate>
          <div className="form-grid-two">
            <SelectField
              id="factor-category"
              label="Category"
              value={form.category}
              onChange={setFormField('category')}
              options={FORM_CATEGORY_OPTIONS}
              error={formErrors.category}
              disabled={identityLocked}
              hint={identityLocked ? 'Locked because activity logs reference this factor.' : undefined}
              required
            />
            <InputField
              id="factor-activity-type"
              label="Activity type code"
              type="text"
              value={form.activityType}
              onChange={setFormField('activityType')}
              error={formErrors.activityType}
              disabled={identityLocked}
              placeholder="e.g. BUS_ELECTRIC"
              hint={identityLocked ? 'Locked while referenced by logs.' : 'Uppercase code unique per unit.'}
              required
            />
          </div>

          <InputField
            id="factor-display-name"
            label="Display name"
            type="text"
            value={form.displayName}
            onChange={setFormField('displayName')}
            error={formErrors.displayName}
            placeholder="e.g. Electric city bus"
            required
          />

          <div className="form-grid-two">
            <InputField
              id="factor-display-name-hi"
              label="Hindi display name (optional)"
              type="text"
              value={form.displayNameHi}
              onChange={setFormField('displayNameHi')}
              error={formErrors.displayNameHi}
              maxLength={120}
            />
            <InputField
              id="factor-display-name-te"
              label="Telugu display name (optional)"
              type="text"
              value={form.displayNameTe}
              onChange={setFormField('displayNameTe')}
              error={formErrors.displayNameTe}
              maxLength={120}
            />
          </div>

          <div className="form-grid-two">
            <InputField
              id="factor-mode-group"
              label="Mode group"
              type="text"
              value={form.modeGroup}
              onChange={setFormField('modeGroup')}
              error={formErrors.modeGroup}
              maxLength={60}
              required
            />
            <InputField
              id="factor-sort-order"
              label="Sort order"
              type="number"
              min="0"
              step="1"
              value={form.sortOrder}
              onChange={setFormField('sortOrder')}
              error={formErrors.sortOrder}
              required
            />
          </div>

          <div className="form-grid-two">
            <InputField
              id="factor-unit"
              label="Unit"
              type="text"
              value={form.unit}
              onChange={setFormField('unit')}
              error={formErrors.unit}
              disabled={identityLocked}
              placeholder="e.g. km, kWh, kg, INR"
              hint={identityLocked ? 'Locked while referenced by logs.' : undefined}
              required
            />
            <InputField
              id="factor-kg-co2e"
              label="Factor (kg CO2e per unit)"
              type="number"
              min="0"
              step="any"
              value={form.factorKgCo2e}
              onChange={setFormField('factorKgCo2e')}
              error={formErrors.factorKgCo2e}
              hint="Up to 6 decimal places."
              required
            />
          </div>

          <div className="form-grid-two">
            <InputField
              id="factor-max-quantity"
              label="Max quantity"
              type="number"
              min="0.0001"
              step="any"
              value={form.maxQuantity}
              onChange={setFormField('maxQuantity')}
              error={formErrors.maxQuantity}
              required
            />
            <InputField
              id="factor-source-year"
              label="Source year"
              type="text"
              value={form.sourceYear}
              onChange={setFormField('sourceYear')}
              error={formErrors.sourceYear}
              placeholder="e.g. 2024"
            />
          </div>

          <InputField
            id="factor-source-name"
            label="Source name"
            type="text"
            value={form.sourceName}
            onChange={setFormField('sourceName')}
            error={formErrors.sourceName}
            placeholder="Publication, table, or dataset name"
          />

          <InputField
            id="factor-source-url"
            label="Source URL"
            type="url"
            value={form.sourceUrl}
            onChange={setFormField('sourceUrl')}
            error={formErrors.sourceUrl}
            placeholder="https://..."
          />

          <div className="admin-checkbox-row">
            <label htmlFor="factor-verified" className="form-checkbox-label checkbox-tile">
              <input
                id="factor-verified"
                type="checkbox"
                className="form-checkbox"
                checked={form.verified}
                onChange={setFormField('verified')}
              />
              <span>Verified source and citation complete</span>
            </label>

            <label htmlFor="factor-active" className="form-checkbox-label checkbox-tile">
              <input
                id="factor-active"
                type="checkbox"
                className="form-checkbox"
                checked={form.active}
                onChange={setFormField('active')}
              />
              <span>Active (visible in Log Activity)</span>
            </label>
          </div>
          {formErrors.active && (
            <p className="form-error" aria-live="polite">{formErrors.active}</p>
          )}

          <div className="modal-actions">
            <Button type="submit" variant="primary" loading={saving}>
              {editingFactor ? 'Save changes' : 'Create factor'}
            </Button>
            <Button type="button" variant="secondary" onClick={closeModal} disabled={saving}>
              Cancel
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

