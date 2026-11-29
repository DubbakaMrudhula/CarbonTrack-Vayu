
import React, { useEffect, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '../common/Modal';
import Button from '../common/Button';
import Alert from '../common/Alert';
import Vehicle3DAlert, { detectVehicleType } from '../common/Vehicle3DAlert';
import Energy3DAlert from '../common/Energy3DAlert';
import { getLocalizedDisplayName } from '../../utils/formatters';

const CATEGORIES = ['TRANSPORTATION', 'ELECTRICITY', 'FOOD', 'SHOPPING'];
const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export default function RoutineForm({
  isOpen,
  onClose,
  onSubmit,
  factors = [],
  initialRoutine = null,
  submitting = false,
  apiError = ''
}) {
  const { t, i18n } = useTranslation();

  const [name, setName] = useState('');
  const [category, setCategory] = useState('TRANSPORTATION');
  const [activityType, setActivityType] = useState('');
  const [unit, setUnit] = useState('');
  const [quantity, setQuantity] = useState('');
  const [daysOfWeek, setDaysOfWeek] = useState(['MON', 'TUE', 'WED', 'THU', 'FRI']);
  const [autoLog, setAutoLog] = useState(false);
  const [localError, setLocalError] = useState('');
  // State for dismissing energy alerts
  const [energyAlertDismissedKey, setEnergyAlertDismissedKey] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setLocalError('');
    if (initialRoutine) {
      setName(initialRoutine.name || '');
      setCategory(initialRoutine.category || 'TRANSPORTATION');
      setActivityType(initialRoutine.activityType || '');
      setUnit(initialRoutine.unit || '');
      setQuantity(
        initialRoutine.quantity !== undefined && initialRoutine.quantity !== null && initialRoutine.quantity !== ''
          ? String(Number(initialRoutine.quantity))
          : ''
      );
      setDaysOfWeek(initialRoutine.daysOfWeek || ['MON']);
      setAutoLog(Boolean(initialRoutine.autoLog));
    } else {
      setName('');
      setCategory('TRANSPORTATION');
      setActivityType('');
      setUnit('');
      setQuantity('');
      setDaysOfWeek(['MON', 'TUE', 'WED', 'THU', 'FRI']);
      setAutoLog(false);
    }
  }, [isOpen, initialRoutine]);

  const categoryFactors = useMemo(() => {
    return factors.filter((f) => f.category === category);
  }, [factors, category]);

  const groupedFactors = useMemo(() => {
    const map = {};
    categoryFactors.forEach((f) => {
      const grp = f.modeGroup || 'General';
      if (!map[grp]) map[grp] = [];
      map[grp].push(f);
    });
    return map;
  }, [categoryFactors]);

  const selectedFactor = useMemo(() => {
    return categoryFactors.find((f) => f.activityType === activityType && (!unit || f.unit === unit))
      || categoryFactors.find((f) => f.activityType === activityType)
      || null;
  }, [categoryFactors, activityType, unit]);

  const isElectricityCategory = category === 'ELECTRICITY';
  const currentEnergyKey = isElectricityCategory && selectedFactor ? `${selectedFactor.activityType}-${selectedFactor.unit}` : null;
  const isEnergyAlertDismissed = Boolean(energyAlertDismissedKey && energyAlertDismissedKey === currentEnergyKey);

  const detectedVehicle = useMemo(() => {
    if (category !== 'TRANSPORTATION') return null;
    return detectVehicleType({
      modeGroup: selectedFactor?.modeGroup,
      activityType: selectedFactor?.activityType || activityType,
      displayName: selectedFactor ? getLocalizedDisplayName(selectedFactor, i18n.language) : ''
    });
  }, [category, selectedFactor, activityType, i18n.language]);

  function handleCategoryChange(nextCat) {
    setCategory(nextCat);
    setActivityType('');
    setUnit('');
  }

  function handleFactorSelect(val) {
    const [type, u] = val.split('||');
    setActivityType(type || '');
    setUnit(u || '');
  }

  function toggleDay(day) {
    setDaysOfWeek((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }

  function handleSubmit(e) {
    e.preventDefault();
    setLocalError('');
    if (!name.trim() || name.trim().length > 60) {
      setLocalError('Routine name is required and must be at most 60 characters.');
      return;
    }
    if (!selectedFactor) {
      setLocalError('Select an active activity type.');
      return;
    }
    const qty = Number(quantity);
    if (isNaN(qty) || qty <= 0) {
      setLocalError('Quantity must be greater than zero.');
      return;
    }
    if (selectedFactor.maxQuantity && qty > Number(selectedFactor.maxQuantity)) {
      setLocalError(`Quantity cannot exceed ${selectedFactor.maxQuantity} ${selectedFactor.unit}.`);
      return;
    }
    if (daysOfWeek.length === 0) {
      setLocalError('Select at least one weekday.');
      return;
    }

    onSubmit({
      name: name.trim(),
      activityType: selectedFactor.activityType,
      unit: selectedFactor.unit,
      quantity: qty,
      daysOfWeek,
      autoLog
    });
  }

  const selectValue = selectedFactor ? `${selectedFactor.activityType}||${selectedFactor.unit}` : '';

  return (
    <Modal
      title={initialRoutine ? t('routines.editRoutine') : t('routines.newRoutine')}
      isOpen={isOpen}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {(localError || apiError) && (
          <Alert variant="danger">{localError || apiError}</Alert>
        )}

        {/* Energy 3‑D alert for electricity category */}
        {isElectricityCategory && selectedFactor && !isEnergyAlertDismissed && (
          <Energy3DAlert
            activityLabel={getLocalizedDisplayName(selectedFactor, i18n.language)}
            unit={selectedFactor.unit}
            factorKgCo2e={selectedFactor.factorKgCo2e}
            onDismiss={() => setEnergyAlertDismissedKey(currentEnergyKey)}
          />
        )}


        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label" htmlFor="routine-name-input">
            {t('routines.nameLabel')}
          </label>
          <input
            id="routine-name-input"
            type="text"
            maxLength={60}
            className="form-input"
            placeholder="Home to office"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="form-grid-two">
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" htmlFor="routine-cat-select">
              {t('routines.categoryLabel')}
            </label>
            <select
              id="routine-cat-select"
              className="form-select"
              value={category}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(`activity.${c.toLowerCase()}`)}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" htmlFor="routine-type-select">
              {t('routines.activityTypeLabel')}
            </label>
            <select
              id="routine-type-select"
              className="form-select"
              value={selectValue}
              onChange={(e) => handleFactorSelect(e.target.value)}
              required
            >
              <option value="">Select type</option>
              {Object.entries(groupedFactors).map(([grp, list]) => (
                <optgroup key={grp} label={grp}>
                  {list.map((f) => (
                    <option key={`${f.activityType}-${f.unit}`} value={`${f.activityType}||${f.unit}`}>
                      {getLocalizedDisplayName(f, i18n.language)} ({f.unit})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>

        {detectedVehicle && (
          <Vehicle3DAlert
            type={detectedVehicle}
            modeGroup={selectedFactor?.modeGroup}
            activityType={selectedFactor?.activityType || activityType}
            displayName={selectedFactor ? getLocalizedDisplayName(selectedFactor, i18n.language) : ''}
            unit={selectedFactor?.unit}
            factorKgCo2e={selectedFactor?.factorKgCo2e}
          />
        )}

        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label" htmlFor="routine-qty-input">
            {t('routines.quantityLabel')} {selectedFactor ? `(${selectedFactor.unit})` : ''}
          </label>
          <input
            id="routine-qty-input"
            type="number"
            step="any"
            min="0"
            className="form-input"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            required
          />
        </div>

        <div>
          <span className="form-label" style={{ display: 'block', marginBottom: '6px' }}>
            {t('routines.daysLabel')}
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {WEEKDAYS.map((day) => {
              const checked = daysOfWeek.includes(day);
              return (
                <label
                  key={day}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '5px 9px',
                    borderRadius: '4px',
                    border: `1px solid ${checked ? 'var(--color-accent)' : 'var(--color-border)'}`,
                    backgroundColor: checked ? 'var(--color-green-50)' : 'var(--color-surface)',
                    fontSize: '12.5px',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleDay(day)}
                  />
                  <span>{t(`routines.days.${day}`)}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={autoLog}
              onChange={(e) => setAutoLog(e.target.checked)}
            />
            <span>{t('routines.autoLogLabel')}</span>
          </label>
          {autoLog && (
            <p style={{ margin: 0, fontSize: '12px', color: 'var(--color-text-muted)', padding: '8px 10px', backgroundColor: 'var(--color-surface-subtle)', borderRadius: '4px' }}>
              {t('routines.autoLogHint')}
            </p>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
