import React, { useEffect, useState, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageHeader from '../components/common/PageHeader';
import Button from '../components/common/Button';
import Alert from '../components/common/Alert';
import Spinner from '../components/common/Spinner';
import Modal from '../components/common/Modal';
import RoutineList from '../components/routines/RoutineList';
import RoutineForm from '../components/routines/RoutineForm';
import routineService from '../api/routineService';
import emissionFactorService from '../api/emissionFactorService';
import { formatCO2e } from '../utils/formatters';

const MAX_ROUTINES = 20;

export default function RoutinesPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const [routines, setRoutines] = useState([]);
  const [factors, setFactors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [loggingId, setLoggingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    document.title = `${t('routines.title')} | Vayu`;
  }, [t]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [rRes, fRes] = await Promise.all([
        routineService.listRoutines(),
        emissionFactorService.getFactors()
      ]);
      setRoutines(Array.isArray(rRes) ? rRes : []);
      setFactors(Array.isArray(fRes) ? fRes : []);
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const prefill = location.state?.prefillRoutine;
    if (prefill && !loading) {
      setEditingRoutine({
        name: '',
        category: prefill.category || 'TRANSPORTATION',
        activityType: prefill.activityType || '',
        unit: prefill.unit || '',
        quantity: prefill.quantity ?? '',
        daysOfWeek: ['MON', 'TUE', 'WED', 'THU', 'FRI'],
        autoLog: false
      });
      setFormError('');
      setFormOpen(true);
    }
  }, [location.state, loading]);

  async function handleSaveRoutine(payload) {
    setSubmitting(true);
    setFormError('');
    try {
      if (editingRoutine?.id) {
        await routineService.updateRoutine(editingRoutine.id, payload);
      } else {
        await routineService.createRoutine(payload);
      }
      setFormOpen(false);
      setEditingRoutine(null);
      await loadData();
    } catch (err) {
      setFormError(err?.message || t('errors.generic'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogNow(routine) {
    setLoggingId(routine.id);
    setError('');
    setNotice('');
    try {
      const res = await routineService.logRoutine(routine.id);
      setNotice(
        t('routines.quickLogSuccess', {
          name: routine.name,
          co2e: formatCO2e(res?.emissionKgCo2e ?? 0)
        })
      );
      await loadData();
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setLoggingId(null);
    }
  }

  async function handleToggleActive(routine) {
    setError('');
    try {
      await routineService.toggleActive(routine.id, !routine.active);
      await loadData();
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await routineService.deleteRoutine(deleteTarget.id);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err?.message || t('errors.generic'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="page-container">
      <PageHeader title={t('routines.title')} description={t('routines.subtitle')}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
            {t('routines.usageCount', { used: routines.length, max: MAX_ROUTINES })}
          </span>
          <Button
            variant="primary"
            disabled={routines.length >= MAX_ROUTINES}
            onClick={() => {
              setEditingRoutine(null);
              setFormError('');
              setFormOpen(true);
            }}
          >
            {t('routines.newRoutine')}
          </Button>
        </div>
      </PageHeader>

      {notice && (
        <div style={{ marginBottom: '16px' }}>
          <Alert variant="success">{notice}</Alert>
        </div>
      )}

      {error && (
        <div style={{ marginBottom: '16px' }}>
          <Alert variant="danger">{error}</Alert>
        </div>
      )}

      {loading ? (
        <Spinner label={t('common.loading')} />
      ) : (
        <RoutineList
          routines={routines}
          loggingId={loggingId}
          onLogNow={handleLogNow}
          onEdit={(r) => {
            setEditingRoutine(r);
            setFormError('');
            setFormOpen(true);
          }}
          onToggleActive={handleToggleActive}
          onDelete={(r) => setDeleteTarget(r)}
        />
      )}

      <RoutineForm
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingRoutine(null);
        }}
        onSubmit={handleSaveRoutine}
        factors={factors}
        initialRoutine={editingRoutine}
        submitting={submitting}
        apiError={formError}
      />

      {deleteTarget && (
        <Modal
          title={t('routines.deleteTitle')}
          isOpen={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
        >
          <p style={{ margin: '0 0 18px 0', fontSize: '14px', color: 'var(--color-text)' }}>
            {t('routines.deleteConfirm')}
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={handleConfirmDelete} disabled={deleting}>
              {t('common.delete')}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
