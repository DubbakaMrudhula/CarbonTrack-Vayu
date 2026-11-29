import React, { useEffect, useState, useCallback, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthContext } from '../../context/AuthContext';
import routineService from '../../api/routineService';
import { enqueuePendingActivity } from '../../offline/queue';
import { isNetworkError } from '../../offline/syncService';
import Alert from '../common/Alert';
import { formatCO2e, formatQuantity, todayISO } from '../../utils/formatters';

export default function QuickLogBar({ onLogged }) {
  const { t } = useTranslation();
  const auth = useContext(AuthContext);
  const user = auth?.user || null;
  const [dueRoutines, setDueRoutines] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadDue = useCallback(async () => {
    try {
      const list = await routineService.listRoutines();
      if (!Array.isArray(list)) return;
      const due = list
        .filter((r) => r.active && r.dueToday && !r.loggedToday && r.factorAvailable)
        .slice(0, 5);
      setDueRoutines(due);
    } catch {
      // Hide bar silently if routines cannot be fetched
      setDueRoutines([]);
    }
  }, []);

  useEffect(() => {
    loadDue();
  }, [loadDue]);

  async function handleQuickLog(routine) {
    setBusyId(routine.id);
    setFeedback('');
    setError('');
    try {
      const res = await routineService.logRoutine(routine.id);
      setFeedback(
        t('routines.quickLogSuccess', {
          name: routine.name,
          co2e: formatCO2e(res?.emissionKgCo2e ?? 0)
        })
      );
      await loadDue();
      window.dispatchEvent(new CustomEvent('vayu:activity-logged'));
      if (onLogged) onLogged(res);
    } catch (err) {
      if (isNetworkError(err) && user?.id && routine.category) {
        await enqueuePendingActivity({
          userId: user.id,
          displayName: routine.name,
          payload: {
            category: routine.category,
            activityType: routine.activityType,
            quantity: Number(routine.quantity),
            unit: routine.unit,
            logDate: todayISO(),
            notes: routine.name
          }
        });
        setFeedback(t('activity.savedOffline'));
        setDueRoutines((prev) => prev.filter((item) => item.id !== routine.id));
      } else {
        setError(err?.message || t('errors.generic'));
      }
    } finally {
      setBusyId(null);
    }
  }

  if (dueRoutines.length === 0 && !feedback && !error) {
    return null;
  }

  return (
    <section
      className="studio-panel"
      style={{ padding: '14px 18px', marginBottom: '20px' }}
      aria-label={t('routines.quickLogTitle')}
    >
      {dueRoutines.length > 0 && (
        <>
          <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--color-text-muted)', marginBottom: '10px' }}>
            {t('routines.quickLogTitle')}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {dueRoutines.map((r) => (
              <button
                key={r.id}
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busyId === r.id}
                onClick={() => handleQuickLog(r)}
              >
                {t('routines.quickLogButton', {
                  name: r.name,
                  quantity: formatQuantity(r.quantity),
                  unit: r.unit
                })}
              </button>
            ))}
          </div>
        </>
      )}

      {feedback && (
        <div style={{ marginTop: dueRoutines.length > 0 ? '10px' : 0 }}>
          <Alert variant="success">{feedback}</Alert>
        </div>
      )}

      {error && (
        <div style={{ marginTop: dueRoutines.length > 0 ? '10px' : 0 }}>
          <Alert variant="danger">{error}</Alert>
        </div>
      )}
    </section>
  );
}
