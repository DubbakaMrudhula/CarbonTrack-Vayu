import React from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../common/Button';
import { formatDate, formatQuantity, getLocalizedDisplayName } from '../../utils/formatters';

export default function RoutineList({
  routines = [],
  loggingId = null,
  onLogNow,
  onEdit,
  onToggleActive,
  onDelete
}) {
  const { t, i18n } = useTranslation();

  if (routines.length === 0) {
    return (
      <section className="studio-panel" style={{ padding: '28px 20px', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '13.5px' }}>
        {t('routines.empty')}
      </section>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {routines.map((r) => {
        const display = getLocalizedDisplayName(r, i18n.language);
        const dayLabels = (r.daysOfWeek || []).map((d) => t(`routines.days.${d}`)).join(', ');
        const cannotLog = !r.factorAvailable || r.loggedToday || !r.active || loggingId === r.id;

        return (
          <article
            key={r.id}
            className="studio-panel"
            style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '4px' }}>
                  <strong style={{ fontSize: '15px', color: 'var(--color-text)' }}>{r.name}</strong>
                  <span className="source-tag" style={{ marginLeft: 0 }}>
                    {r.active ? t('common.active') : t('common.paused')}
                  </span>
                  <span className="source-tag" style={{ marginLeft: 0 }}>
                    {r.autoLog ? t('routines.autoLogBadge') : t('routines.manualOnlyBadge')}
                  </span>
                  {r.loggedToday && (
                    <span className="source-tag" style={{ marginLeft: 0 }}>
                      {t('routines.loggedToday')}
                    </span>
                  )}
                  {!r.factorAvailable && (
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        padding: '2px 6px',
                        borderRadius: '3px',
                        backgroundColor: 'var(--color-danger-bg)',
                        color: 'var(--color-danger)'
                      }}
                    >
                      {t('routines.needsAttention')}
                    </span>
                  )}
                </div>

                <div style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>
                  {display}: {formatQuantity(r.quantity)} {r.unit} | {dayLabels}
                  {r.nextDueDate && ` | ${t('routines.nextDue', { date: formatDate(r.nextDueDate) })}`}
                </div>

                {!r.factorAvailable && (
                  <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: 'var(--color-danger)' }}>
                    {t('routines.factorUnavailable')}
                  </p>
                )}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <Button
                  variant="primary"
                  className="btn-sm"
                  disabled={cannotLog}
                  onClick={() => onLogNow(r)}
                >
                  {t('routines.logNow')}
                </Button>
                <Button variant="secondary" className="btn-sm" onClick={() => onEdit(r)}>
                  {t('common.edit')}
                </Button>
                <Button
                  variant="secondary"
                  className="btn-sm"
                  onClick={() => onToggleActive(r)}
                >
                  {r.active ? t('routines.pause') : t('routines.resume')}
                </Button>
                <Button variant="danger" className="btn-sm" onClick={() => onDelete(r)}>
                  {t('common.delete')}
                </Button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
