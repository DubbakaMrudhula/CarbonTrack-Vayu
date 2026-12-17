import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import SelectField from '../common/SelectField';
import InputField from '../common/InputField';
import Button from '../common/Button';
import Vehicle3DAlert, { detectVehicleType } from '../common/Vehicle3DAlert';
import { todayISO, formatFactor, formatFactorWithUnit, getLocalizedDisplayName } from '../../utils/formatters';

export const UNIT_DETAILS = {
  km: {
    label: 'Distance (km)',
    hint: 'Distance in km'
  },
  'passenger-km': {
    label: 'Distance (passenger-km)',
    hint: 'Distance travelled as a passenger, in km'
  },
  kWh: {
    label: 'Energy used (kWh)',
    hint: 'Electricity used, in kWh'
  },
  litre: {
    label: 'Volume (litre)',
    hint: 'Fuel or liquid volume, in litres'
  },
  kg: {
    label: 'Weight (kg)',
    hint: 'Weight, in kg'
  },
  SCM: {
    label: 'Gas volume (SCM)',
    hint: 'Gas volume, in standard cubic metres (SCM)'
  },
  serving: {
    label: 'Quantity (serving)',
    hint: 'Number of servings'
  },
  cup: {
    label: 'Quantity (cup)',
    hint: 'Number of cups'
  },
  piece: {
    label: 'Quantity (piece)',
    hint: 'Number of pieces'
  },
  INR: {
    label: 'Spend amount (INR)',
    hint: 'Amount spent, in INR'
  },
  USD: {
    label: 'Spend amount (USD)',
    hint: 'Amount spent, in USD'
  }
};

function buildInitialState(initialValues, activeFactors) {
  if (!initialValues) {
    return {
      modeGroup: '',
      activityType: '',
      quantity: '',
      logDate: todayISO(),
      timeOfDay: '',
      notes: ''
    };
  }
  const matched = activeFactors.find((f) => f.activityType === initialValues.activityType);
  return {
    modeGroup: matched ? matched.modeGroup || 'General' : '',
    activityType: matched ? matched.activityType : '',
    quantity: initialValues.quantity !== undefined && initialValues.quantity !== null
      ? String(initialValues.quantity)
      : '',
    logDate: initialValues.logDate || todayISO(),
    timeOfDay: initialValues.timeOfDay || '',
    notes: initialValues.notes || ''
  };
}

export default function ModeSelectorForm({
  category,
  factors = [],
  currency = 'INR',
  initialValues = null,
  submitLabel = 'Log activity',
  onCancel = null,
  onSubmit,
  loading = false,
  serverErrors = {},
  idPrefix = '',
  categoryHelperText = '',
  showReferenceTable = true
}) {
  const { i18n } = useTranslation();
  const availableFactors = useMemo(() => {
    let list = factors.filter((f) => f.active !== false);
    if (category === 'SHOPPING') {
      list = list.filter((f) => f.unit === currency);
    }
    return list;
  }, [category, factors, currency]);

  const { groups, groupMap } = useMemo(() => {
    const map = {};
    availableFactors.forEach((factor) => {
      const groupName = factor.modeGroup || 'General';
      if (!map[groupName]) map[groupName] = [];
      map[groupName].push(factor);
    });

    Object.keys(map).forEach((groupName) => {
      map[groupName].sort((a, b) => {
        const orderDiff = (a.sortOrder ?? 0)-(b.sortOrder ?? 0);
        if (orderDiff !== 0) return orderDiff;
        return (a.displayName || '').localeCompare(b.displayName || '');
      });
    });

    const orderedGroupNames = Object.keys(map).sort((a, b) => {
      const minA = Math.min(...map[a].map((item) => item.sortOrder ?? 0));
      const minB = Math.min(...map[b].map((item) => item.sortOrder ?? 0));
      if (minA !== minB) return minA-minB;
      return a.localeCompare(b);
    });

    return {
      groups: orderedGroupNames.map((name) => ({ value: name, label: name })),
      groupMap: map
    };
  }, [availableFactors]);

  const orderedCategoryFactors = useMemo(() => {
    const list = [];
    groups.forEach((g) => {
      const items = groupMap[g.value] || [];
      items.forEach((item) => list.push(item));
    });
    return list;
  }, [groups, groupMap]);

  const [form, setForm] = useState(() => buildInitialState(initialValues, availableFactors));
  const [searchTerm, setSearchTerm] = useState('');
  const [errors, setErrors] = useState({});
  const [alertDismissedKey, setAlertDismissedKey] = useState(null);

  useEffect(() => {
    setForm(buildInitialState(initialValues, availableFactors));
    setSearchTerm('');
    setErrors({});
  }, [category, initialValues, availableFactors]);

  const prefix = idPrefix || `mode-${String(category || 'activity').toLowerCase()}`;
  const groupFactors = form.modeGroup ? groupMap[form.modeGroup] || [] : [];
  const typeOptions = groupFactors.map((f) => ({
    value: f.activityType,
    label: getLocalizedDisplayName(f, i18n.language)
  }));

  const filteredTypeOptions = useMemo(() => {
    if (!searchTerm.trim()) {
      return typeOptions;
    }
    const q = searchTerm.trim().toLowerCase();
    return typeOptions.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [typeOptions, searchTerm]);

  // Placeholder: early empty state handling moved later


  const selectedFactor = availableFactors.find((f) => f.activityType === form.activityType);

  const unitMeta = selectedFactor ? UNIT_DETAILS[selectedFactor.unit] : null;
  const quantityLabel = selectedFactor
    ? unitMeta?.label || `Quantity (${selectedFactor.unit})`
    : category === 'SHOPPING'
      ? `Spend amount (${currency})`
      : 'Quantity';
  const quantityHint = selectedFactor
    ? unitMeta?.hint || `Amount in ${selectedFactor.unit}`
    : 'Select a group and activity type to see the unit.';

  const isEditMode = Boolean(initialValues && !initialValues.isPrefill);
  const inactiveOldFactor =
    Boolean(isEditMode && initialValues?.activityType) &&
    !availableFactors.some((f) => f.activityType === initialValues.activityType);

  const initialQuantityStr = initialValues && initialValues.quantity !== undefined && initialValues.quantity !== null
    ? String(initialValues.quantity)
    : '';
  const isInputsModified = Boolean(
    isEditMode &&
    (form.activityType !== initialValues.activityType || form.quantity !== initialQuantityStr)
  );

  const detectedVehicle = useMemo(() => {
    if (category !== 'TRANSPORTATION') return null;
    return detectVehicleType({
      modeGroup: form.modeGroup,
      activityType: form.activityType,
      displayName: selectedFactor ? getLocalizedDisplayName(selectedFactor, i18n.language) : ''
    });
  }, [category, form.modeGroup, form.activityType, selectedFactor, i18n.language]);

  const currentVehicleKey = detectedVehicle ? `${detectedVehicle}-${form.modeGroup || ''}-${form.activityType || ''}` : null;
  const isVehicleAlertDismissed = Boolean(alertDismissedKey && alertDismissedKey === currentVehicleKey);

  function handleGroupChange(e) {
    const nextGroup = e.target.value;
    const nextItems = nextGroup ? groupMap[nextGroup] || [] : [];
    setSearchTerm('');
    setForm((prev) => ({
      ...prev,
      modeGroup: nextGroup,
      activityType: nextItems.length === 1 ? nextItems[0].activityType : ''
    }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.modeGroup;
      delete next.activityType;
      return next;
    });
  }

  function handleSearchKeyDown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const selectEl = document.getElementById(`${prefix}-type`);
      if (selectEl) {
        selectEl.focus();
        if (!form.activityType && filteredTypeOptions.length > 0) {
          setForm((prev) => ({ ...prev, activityType: filteredTypeOptions[0].value }));
        }
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredTypeOptions.length > 0) {
        const targetType = form.activityType && filteredTypeOptions.some((o) => o.value === form.activityType)
          ? form.activityType
          : filteredTypeOptions[0].value;
        setForm((prev) => ({ ...prev, activityType: targetType }));
        const qtyEl = document.getElementById(`${prefix}-quantity`);
        if (qtyEl) {
          qtyEl.focus();
        } else {
          document.getElementById(`${prefix}-type`)?.focus();
        }
      }
    }
  }

  function handleSelectKeyDown(e) {
    if (e.key === 'ArrowUp' && (e.target.selectedIndex <= 0 || !form.activityType)) {
      e.preventDefault();
      document.getElementById(`${prefix}-type-search`)?.focus();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById(`${prefix}-quantity`)?.focus();
    }
  }

  function setField(field) {
    return (e) => {
      const val = e.target.value;
      setForm((prev) => ({ ...prev, [field]: val }));
      setErrors((prev) => {
        if (!prev[field]) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      });
    };
  }

  function validate() {
    const e = {};
    if (!form.modeGroup) {
      e.modeGroup = 'Please select a group.';
    }
    if (!form.activityType) {
      e.activityType = 'Please select an activity type.';
    }

    const qty = parseFloat(form.quantity);
    if (!form.quantity) {
      e.quantity = 'Quantity is required.';
    } else if (isNaN(qty) || qty <= 0) {
      e.quantity = 'Quantity must be a positive number.';
    } else if (selectedFactor && qty > selectedFactor.maxQuantity) {
      e.quantity = `Quantity cannot exceed ${selectedFactor.maxQuantity} ${selectedFactor.unit}.`;
    }

    if (!form.logDate) {
      e.logDate = 'Date is required.';
    } else if (form.logDate > todayISO()) {
      e.logDate = 'Date cannot be in the future.';
    }

    return e;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    const payload = {
      category,
      activityType: form.activityType,
      quantity: parseFloat(form.quantity),
      unit: selectedFactor.unit,
      logDate: form.logDate,
      timeOfDay: form.timeOfDay ? form.timeOfDay : null,
      notes: form.notes ? form.notes : null
    };
    const ok = await onSubmit(payload);
    if (ok && !isEditMode) {
      setForm({
        modeGroup: '',
        activityType: '',
        quantity: '',
        logDate: todayISO(),
        timeOfDay: '',
        notes: ''
      });
      setSearchTerm('');
    }
  }

  const factorNoteId = selectedFactor ? `${prefix}-factor-note` : undefined;

  return (
    <div className="mode-selector-container">
      <form onSubmit={handleSubmit} noValidate>
        {inactiveOldFactor && (
          <p className="form-hint" style={{ marginBottom: '12px' }}>
            The previously selected activity type is no longer active. Please pick an active group and type to save changes.
          </p>
        )}

        {detectedVehicle && !isVehicleAlertDismissed && (
          <Vehicle3DAlert
            type={detectedVehicle}
            modeGroup={form.modeGroup}
            activityType={form.activityType}
            displayName={selectedFactor ? getLocalizedDisplayName(selectedFactor, i18n.language) : form.modeGroup}
            unit={selectedFactor?.unit}
            factorKgCo2e={selectedFactor?.factorKgCo2e}
            onDismiss={() => setAlertDismissedKey(currentVehicleKey)}
          />
        )}

        <SelectField
          id={`${prefix}-group`}
          label="Group"
          value={form.modeGroup}
          onChange={handleGroupChange}
          error={errors.modeGroup}
          options={groups}
          placeholder="Select group"
          required
        />

        {form.modeGroup && (
          <div className="form-group type-search-group">
            <label htmlFor={`${prefix}-type-search`} className="form-label">
              Search activity
            </label>
            <input
              id={`${prefix}-type-search`}
              type="text"
              className="form-input type-search-input"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search activity type"
              autoComplete="off"
            />
          </div>
        )}

        {form.modeGroup && searchTerm.trim() && filteredTypeOptions.length === 0 && (
          <p className="form-hint type-search-empty" role="status">
            No activity types match your search.
          </p>
        )}

        <SelectField
          id={`${prefix}-type`}
          label="Activity type"
          value={form.activityType}
          onChange={setField('activityType')}
          onKeyDown={handleSelectKeyDown}
          error={errors.activityType || serverErrors.activityType}
          options={filteredTypeOptions}
          placeholder={filteredTypeOptions.length > 0 ? 'Select activity type' : 'No activity types match your search'}
          disabled={!form.modeGroup || filteredTypeOptions.length === 0}
          className={groupFactors.length > 12 ? 'select-scrollable' : ''}
          size={groupFactors.length > 12 ? 8 : undefined}
          aria-describedby={factorNoteId}
          required
        />

        {selectedFactor && (
          <p id={factorNoteId} className="factor-note" role="note">
            Emission factor: {formatFactorWithUnit(selectedFactor.factorKgCo2e, selectedFactor.unit)}.
            {selectedFactor.sourceName ? (
              <>
                {' '}Source:{' '}
                {selectedFactor.sourceUrl ? (
                  <a
                    href={selectedFactor.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="factor-source-link"
                  >
                    {selectedFactor.sourceName}
                  </a>
                ) : (
                  <span>{selectedFactor.sourceName}</span>
                )}
                {selectedFactor.sourceYear ? `, ${selectedFactor.sourceYear}` : ''}.
              </>
            ) : null}
          </p>
        )}

        {isInputsModified && (
          <p className="edit-recalculate-hint" role="status">
            The result is recalculated with the current factor when you save.
          </p>
        )}

        <InputField
          id={`${prefix}-quantity`}
          label={quantityLabel}
          type="number"
          min="0.0001"
          step="any"
          value={form.quantity}
          onChange={setField('quantity')}
          error={errors.quantity || serverErrors.quantity}
          hint={quantityHint}
          required
        />

        <InputField
          id={`${prefix}-date`}
          label="Date"
          type="date"
          value={form.logDate}
          max={todayISO()}
          onChange={setField('logDate')}
          error={errors.logDate || serverErrors.logDate}
          required
        />

        <div className="form-group">
          <label htmlFor={`${prefix}-time`} className="form-label">
            Time (optional)
          </label>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <input
              id={`${prefix}-time`}
              type="time"
              className="form-input"
              value={form.timeOfDay || ''}
              onChange={setField('timeOfDay')}
            />
            {form.timeOfDay && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setForm((prev) => ({ ...prev, timeOfDay: '' }))}
              >
                Clear
              </Button>
            )}
          </div>
        </div>

        <InputField
          id={`${prefix}-notes`}
          label="Notes (optional)"
          type="text"
          value={form.notes}
          onChange={setField('notes')}
          error={errors.notes || serverErrors.notes}
          maxLength={500}
        />

        <div className={onCancel ? 'modal-actions' : undefined}>
          <Button type="submit" variant="primary" loading={loading}>
            {submitLabel}
          </Button>
          {onCancel && (
            <Button type="button" variant="secondary" onClick={onCancel} disabled={loading}>
              Cancel
            </Button>
          )}
        </div>

        {categoryHelperText && (
          <p className="category-form-helper-text" role="note">
            {categoryHelperText}
          </p>
        )}
      </form>

      {showReferenceTable && !isEditMode && (
        <details className="category-factors-details">
          <summary className="category-factors-summary">
            Emission factors for this category
          </summary>
          <div className="category-factors-content">
            {orderedCategoryFactors.length === 0 ? (
              <p className="empty-state-text">
                No active emission factors in this category yet.
              </p>
            ) : (
              <>
                <div className="category-factors-table-wrap">
                  <table className="data-table category-factors-table" aria-label="Category emission factors">
                    <thead>
                      <tr>
                        <th>Mode group</th>
                        <th>Type</th>
                        <th>Unit</th>
                        <th className="col-right">Factor (kg CO2e per unit)</th>
                        <th>Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orderedCategoryFactors.map((f) => (
                        <tr key={`${f.activityType}-${f.unit}`}>
                          <td>{f.modeGroup || 'General'}</td>
                          <td>{getLocalizedDisplayName(f, i18n.language)}</td>
                          <td>{f.unit}</td>
                          <td className="col-right td-strong">{formatFactor(f.factorKgCo2e)}</td>
                          <td>
                            {f.sourceName ? (
                              f.sourceUrl ? (
                                <a
                                  href={f.sourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="factor-source-link"
                                >
                                  {f.sourceName}{f.sourceYear ? `, ${f.sourceYear}` : ''}
                                </a>
                              ) : (
                                <span>{f.sourceName}{f.sourceYear ? `, ${f.sourceYear}` : ''}</span>
                              )
                            ) : (
                              <span className="activity-cell-meta">Not cited</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="category-factors-note">
                  Emissions are estimates. They are calculated as quantity multiplied by the factor.
                </p>
              </>
            )}
          </div>
        </details>
      )}
    </div>
  );
}
