import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import challengeService from '../api/challengeService';
import PageHeader from '../components/common/PageHeader';
import Spinner from '../components/common/Spinner';
import Alert from '../components/common/Alert';
import Button from '../components/common/Button';
import StatusLabel from '../components/common/StatusLabel';
import { formatDate, formatNumber, todayISO } from '../utils/formatters';

function getRuleAssumptionKey(ruleType) {
  if (ruleType === 'DAY_WITHOUT_GROUPS') return 'challenges.assumptions.dayWithoutGroups';
  if (ruleType === 'WEEK_TOTAL_BELOW_OWN_AVERAGE') return 'challenges.assumptions.belowAvg';
  return null;
}

export default function ChallengesPage() {
  const { t } = useTranslation();
  const [available, setAvailable] = useState([]);
  const [current, setCurrent] = useState([]);
  const [history, setHistory] = useState([]);
  const [histPage, setHistPage] = useState(0);
  const [histTotalPages, setHistTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [busyId, setBusyId] = useState(null);

  async function loadAll(pageNum = histPage) {
    setLoading(true);
    setError('');
    const today = todayISO();
    try {
      const [availRes, curRes, histRes] = await Promise.all([
        challengeService.getAvailable(today),
        challengeService.getCurrent(today),
        challengeService.getHistory(pageNum, 10)
      ]);
      setAvailable(Array.isArray(availRes) ? availRes : []);
      setCurrent(Array.isArray(curRes) ? curRes : []);
      setHistory(Array.isArray(histRes?.content) ? histRes.content : []);
      setHistTotalPages(histRes?.totalPages || 0);
    } catch (err) {
      setError(err?.message || t('challenges.loadError'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    document.title = `${t('challenges.pageTitle')} | Vayu`;
    loadAll(histPage);
  }, [histPage]);

  async function handleJoin(templateId) {
    setBusyId(templateId);
    setActionMsg('');
    setError('');
    try {
      await challengeService.join(templateId, todayISO());
      setActionMsg(t('challenges.joinedNotice'));
      await loadAll(histPage);
    } catch (err) {
      setError(err?.message || t('challenges.joinError'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleLeave(id) {
    setBusyId(`leave-${id}`);
    setActionMsg('');
    setError('');
    try {
      await challengeService.leave(id);
      setActionMsg(t('challenges.leftNotice'));
      await loadAll(histPage);
    } catch (err) {
      setError(err?.message || t('challenges.leaveError'));
    } finally {
      setBusyId(null);
    }
  }

  function statusLabelText(st) {
    if (st === 'ACTIVE') return t('challenges.status.ACTIVE');
    if (st === 'COMPLETED') return t('challenges.status.COMPLETED');
    return t('challenges.status.NOT_COMPLETED');
  }

  function statusVariant(st) {
    if (st === 'COMPLETED') return 'success';
    if (st === 'ACTIVE') return 'neutral';
    return 'warning';
  }

  return (
    <div className="page-container">
      <PageHeader
        eyebrow={t('challenges.eyebrow')}
        title={t('challenges.pageTitle')}
        subtitle={t('challenges.subtitle')}
      />

      {error && <Alert variant="danger">{error}</Alert>}
      {actionMsg && <Alert variant="success">{actionMsg}</Alert>}

      {loading ? (
        <Spinner label={t('common.loading')} />
      ) : (
        <>
          <section className="studio-panel" style={{ padding: '20px', marginBottom: '24px' }} aria-labelledby="active-challenges-heading">
            <h2 id="active-challenges-heading" className="section-title" style={{ marginBottom: '12px' }}>
              {t('challenges.currentHeading')}
            </h2>

            {current.length === 0 ? (
              <p className="section-note">{t('challenges.noneActive')}</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {current.map((c) => {
                  const assumptionKey = getRuleAssumptionKey(c.ruleType);
                  const segTotal = Math.max(1, c.target || 1);
                  const segFilled = Math.min(segTotal, c.progress || 0);
                  return (
                    <div key={c.id} style={{ border: '1px solid var(--color-border)', borderRadius: '4px', padding: '14px 16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '15px' }}>
                            {t(`challenges.templates.${c.code}.title`, c.code)}
                          </div>
                          <p style={{ fontSize: '13px', color: 'var(--color-text-muted)', margin: '4px 0 8px 0' }}>
                            {t(`challenges.templates.${c.code}.description`, '')}
                          </p>
                        </div>
                        <StatusLabel variant={statusVariant(c.status)} status={statusLabelText(c.status)} />
                      </div>

                      {/* Segmented day progress bar */}
                      <div style={{ display: 'flex', gap: '4px', marginBottom: '6px' }} aria-hidden="true">
                        {Array.from({ length: segTotal }).map((_, idx) => (
                          <div
                            key={idx}
                            style={{
                              flex: 1,
                              height: '10px',
                              borderRadius: '2px',
                              backgroundColor: idx < segFilled ? '#166534' : 'var(--color-border)'
                            }}
                          />
                        ))}
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '13px' }}>
                        <span>
                          {c.ruleType === 'WEEK_TOTAL_BELOW_OWN_AVERAGE'
                            ? t('challenges.targetSingleLabel', { progress: segFilled, target: segTotal })
                            : t('challenges.progressDaysLabel', { progress: segFilled, target: segTotal })}
                        </span>

                        {c.canLeave && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            loading={busyId === `leave-${c.id}`}
                            onClick={() => handleLeave(c.id)}
                          >
                            {t('challenges.leave')}
                          </Button>
                        )}
                      </div>

                      {(c.status === 'FAILED' || c.status === 'NOT_COMPLETED') && (
                        <p className="form-hint" style={{ marginTop: '6px' }}>
                          {t('challenges.notReached')}
                        </p>
                      )}
                      {assumptionKey && (
                        <p className="form-hint" style={{ marginTop: '6px' }}>
                          {t(assumptionKey)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="studio-panel" style={{ padding: '20px', marginBottom: '24px' }} aria-labelledby="available-challenges-heading">
            <h2 id="available-challenges-heading" className="section-title" style={{ marginBottom: '12px' }}>
              {t('challenges.availableHeading')}
            </h2>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
              {available.map((tpl) => {
                const assumptionKey = getRuleAssumptionKey(tpl.ruleType);
                return (
                  <div key={tpl.templateId} style={{ border: '1px solid var(--color-border)', borderRadius: '4px', padding: '14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '10px' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '14.5px', marginBottom: '4px' }}>
                        {t(`challenges.templates.${tpl.code}.title`, tpl.code)}
                      </div>
                      <p style={{ fontSize: '13px', color: 'var(--color-text-muted)', margin: '0 0 6px 0' }}>
                        {t(`challenges.templates.${tpl.code}.description`, '')}
                      </p>
                      {tpl.referenceAverageKg !== null && tpl.referenceAverageKg !== undefined && (
                        <p style={{ fontSize: '12.5px', color: 'var(--color-text-muted)', margin: '0 0 6px 0' }}>
                          {t('challenges.yourPrevAvg', { kg: formatNumber(tpl.referenceAverageKg, 2) })}
                        </p>
                      )}
                      {assumptionKey && (
                        <p className="form-hint" style={{ margin: 0 }}>{t(assumptionKey)}</p>
                      )}
                    </div>

                    <div>
                      {tpl.joinable ? (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          loading={busyId === tpl.templateId}
                          onClick={() => handleJoin(tpl.templateId)}
                        >
                          {t('challenges.join')}
                        </Button>
                      ) : (
                        <span style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                          {t(`challenges.reasons.${tpl.reason}`, tpl.reason)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="studio-panel" style={{ padding: '20px' }} aria-labelledby="history-challenges-heading">
            <h2 id="history-challenges-heading" className="section-title" style={{ marginBottom: '12px' }}>
              {t('challenges.historyHeading')}
            </h2>

            {history.length === 0 ? (
              <p className="section-note">{t('challenges.historyEmpty')}</p>
            ) : (
              <>
                <div className="data-table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{t('challenges.colWeek')}</th>
                        <th>{t('challenges.colChallenge')}</th>
                        <th>{t('challenges.colProgress')}</th>
                        <th>{t('challenges.colStatus')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((h) => (
                        <tr key={h.id}>
                          <td>{formatDate(h.weekStart)}</td>
                          <td>{t(`challenges.templates.${h.code}.title`, h.code)}</td>
                          <td>{h.progress} / {h.target}</td>
                          <td>
                            <StatusLabel variant={statusVariant(h.status)} status={statusLabelText(h.status)} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {histTotalPages > 1 && (
                  <div className="pagination">
                    <Button type="button" variant="secondary" disabled={histPage === 0} onClick={() => setHistPage((p) => p - 1)}>
                      {t('wrapped.prev')}
                    </Button>
                    <span className="pagination-label">{histPage + 1} / {histTotalPages}</span>
                    <Button type="button" variant="secondary" disabled={histPage >= histTotalPages - 1} onClick={() => setHistPage((p) => p + 1)}>
                      {t('wrapped.next')}
                    </Button>
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
