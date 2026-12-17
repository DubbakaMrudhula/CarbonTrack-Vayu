import React, { useContext, useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import supportService from '../api/supportService';
import { AuthContext } from '../context/AuthContext';
import PageHeader from '../components/common/PageHeader';
import InputField from '../components/common/InputField';
import Button from '../components/common/Button';
import Alert from '../components/common/Alert';
import Spinner from '../components/common/Spinner';
import Modal from '../components/common/Modal';
import SegmentedControl from '../components/common/SegmentedControl';
import { formatDate } from '../utils/formatters';

const CATEGORIES = [
  { value: 'ISSUE', key: 'support.catIssue' },
  { value: 'DATA_CORRECTION', key: 'support.catData' },
  { value: 'ORGANIZATION', key: 'support.catOrg' },
  { value: 'FEATURE_REQUEST', key: 'support.catFeature' },
  { value: 'OTHER', key: 'support.catOther' }
];

const PRIORITIES = [
  { value: 'LOW', key: 'support.priLow' },
  { value: 'MEDIUM', key: 'support.priMedium' },
  { value: 'HIGH', key: 'support.priHigh' }
];

const ORG_STATUS_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'OPEN', label: 'Open' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'CLOSED', label: 'Closed' }
];

const EDITABLE_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

export default function SupportPage() {
  const { t } = useTranslation();
  const auth = useContext(AuthContext);
  const user = auth?.user || null;
  const isOrgAccount = user?.role === 'ORGANIZATION';

  const [orgTab, setOrgTab] = useState('member');
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [memberTickets, setMemberTickets] = useState([]);
  const [memberFilter, setMemberFilter] = useState('ALL');
  const [memberLoading, setMemberLoading] = useState(false);
  const [memberError, setMemberError] = useState('');
  const [memberNotice, setMemberNotice] = useState('');

  const [replyTarget, setReplyTarget] = useState(null);
  const [replyStatus, setReplyStatus] = useState('IN_PROGRESS');
  const [replyText, setReplyText] = useState('');
  const [replySaving, setReplySaving] = useState(false);

  const [escalateTarget, setEscalateTarget] = useState(null);
  const [escalateReason, setEscalateReason] = useState('');
  const [escalating, setEscalating] = useState(false);

  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('ISSUE');
  const [priority, setPriority] = useState('MEDIUM');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [createdBanner, setCreatedBanner] = useState(null);

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const list = await supportService.listMyTickets();
      setTickets(Array.isArray(list) ? list : []);
    } catch (err) {
      setLoadError(err?.message || t('errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  const fetchMemberTickets = useCallback(async (statusFilter) => {
    if (!isOrgAccount) return;
    setMemberLoading(true);
    setMemberError('');
    try {
      const list = await supportService.listOrgMemberTickets(statusFilter);
      setMemberTickets(Array.isArray(list) ? list : []);
    } catch (err) {
      setMemberError(err?.message || t('errors.generic'));
    } finally {
      setMemberLoading(false);
    }
  }, [isOrgAccount, t]);

  useEffect(() => {
    document.title = `${t('support.pageTitle')} | Vayu`;
    fetchTickets();
  }, [fetchTickets, t]);

  useEffect(() => {
    if (isOrgAccount) {
      fetchMemberTickets(memberFilter);
    }
  }, [isOrgAccount, memberFilter, fetchMemberTickets]);

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setCreatedBanner(null);

    const subj = subject.trim();
    const msg = message.trim();
    if (subj.length < 3 || subj.length > 150) {
      setFormError(t('support.subjectValidation'));
      return;
    }
    if (msg.length < 10 || msg.length > 3000) {
      setFormError(t('support.messageValidation'));
      return;
    }

    setSubmitting(true);
    try {
      const created = await supportService.createTicket({
        subject: subj,
        category,
        priority,
        message: msg
      });
      setCreatedBanner(created);
      setSubject('');
      setMessage('');
      setPriority('MEDIUM');
      await fetchTickets();
    } catch (err) {
      setFormError(err?.message || t('errors.generic'));
    } finally {
      setSubmitting(false);
    }
  }

  function openOrgReplyModal(tk) {
    setReplyTarget(tk);
    setReplyStatus(tk.status || 'IN_PROGRESS');
    setReplyText(tk.orgReply || '');
    setMemberError('');
    setMemberNotice('');
  }

  async function handleOrgReplySubmit(e) {
    e.preventDefault();
    if (!replyTarget) return;
    setReplySaving(true);
    setMemberError('');
    try {
      const updated = await supportService.replyOrgMemberTicket(replyTarget.id, {
        status: replyStatus,
        orgReply: replyText.trim()
      });
      setReplyTarget(null);
      setMemberNotice(`Ticket ${updated.ticketCode} updated to ${updated.status}.`);
      await fetchMemberTickets(memberFilter);
    } catch (err) {
      setMemberError(err?.message || t('errors.generic'));
    } finally {
      setReplySaving(false);
    }
  }

  function openEscalateModal(tk) {
    setEscalateTarget(tk);
    setEscalateReason('');
    setMemberError('');
    setMemberNotice('');
  }

  async function handleEscalateSubmit(e) {
    e.preventDefault();
    if (!escalateTarget) return;
    setEscalating(true);
    setMemberError('');
    try {
      const updated = await supportService.escalateOrgMemberTicket(escalateTarget.id, {
        reason: escalateReason.trim()
      });
      setEscalateTarget(null);
      setMemberNotice(`Ticket ${updated.ticketCode} escalated to Vayu Admin.`);
      await fetchMemberTickets(memberFilter);
    } catch (err) {
      setMemberError(err?.message || t('errors.generic'));
    } finally {
      setEscalating(false);
    }
  }

  function renderRoutingLabel(tk) {
    if (tk.escalatedToAdmin) {
      return `Escalated to Admin${tk.organizationName ? ` (via ${tk.organizationName})` : ''}`;
    }
    if (tk.targetLevel === 'ORGANIZATION') {
      return `Routed to ${tk.organizationName || 'Organization'}`;
    }
    return 'Routed to Admin';
  }

  return (
    <div className="page-container">
      <PageHeader
        title={t('support.pageTitle')}
        description={t('support.subtitle')}
      />

      {isOrgAccount && (
        <div style={{ marginBottom: '16px' }}>
          <SegmentedControl
            options={[
              { value: 'member', label: `Member Tickets (${memberTickets.length})` },
              { value: 'admin', label: 'Raise Ticket to Admin' }
            ]}
            value={orgTab}
            onChange={setOrgTab}
            ariaLabel="Organization support sections"
          />
        </div>
      )}

      {isOrgAccount && orgTab === 'member' ? (
        <section className="studio-panel" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
            <div>
              <h2 className="section-title" style={{ margin: 0 }}>Member Support Tickets</h2>
              <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--color-text-muted)' }}>
                Resolve tickets from your members directly, or escalate unresolved tickets to Vayu Admin.
              </p>
            </div>
            <SegmentedControl
              options={ORG_STATUS_FILTERS}
              value={memberFilter}
              onChange={setMemberFilter}
              ariaLabel="Filter member support tickets by status"
            />
          </div>

          {memberNotice && <Alert variant="success">{memberNotice}</Alert>}
          {memberError && <Alert variant="danger">{memberError}</Alert>}

          {memberLoading ? (
            <Spinner label={t('common.loading')} />
          ) : memberTickets.length === 0 ? (
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--color-text-muted)' }}>
              No member support tickets match the selected filter.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {memberTickets.map((tk) => (
                <article
                  key={tk.id}
                  style={{
                    padding: '14px 16px',
                    border: '1px solid var(--color-border)',
                    borderRadius: '4px',
                    backgroundColor: 'var(--color-surface)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                    <div>
                      <strong>{tk.ticketCode}</strong> | <span>{tk.subject}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      {tk.escalatedToAdmin && (
                        <span style={{ fontSize: '11.5px', fontWeight: 700, padding: '2px 8px', border: '1px solid var(--color-accent)', color: 'var(--color-accent)', borderRadius: '4px' }}>
                          ESCALATED TO ADMIN
                        </span>
                      )}
                      <span style={{ fontSize: '12px', fontWeight: 700, padding: '2px 8px', border: '1px solid var(--color-border)', borderRadius: '4px' }}>
                        {tk.status}
                      </span>
                      <Button type="button" variant="secondary" className="btn-sm" onClick={() => openOrgReplyModal(tk)}>
                        Reply & update
                      </Button>
                      {!tk.escalatedToAdmin && tk.status !== 'RESOLVED' && tk.status !== 'CLOSED' && (
                        <Button type="button" variant="primary" className="btn-sm" onClick={() => openEscalateModal(tk)}>
                          Escalate to Admin
                        </Button>
                      )}
                    </div>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                    {tk.creatorName} ({tk.contactEmail}) | {tk.category} | {tk.priority} | {tk.createdAt ? formatDate(tk.createdAt) : ''}
                  </div>
                  <p style={{ margin: '8px 0 0 0', fontSize: '13.5px', whiteSpace: 'pre-wrap' }}>{tk.message}</p>
                  {tk.orgReply && (
                    <div style={{ marginTop: '10px', padding: '10px 12px', borderLeft: '3px solid var(--color-accent)', backgroundColor: 'var(--color-surface-subtle)', fontSize: '13px' }}>
                      <strong>Organization Response:</strong> {tk.orgReply}
                    </div>
                  )}
                  {tk.escalationReason && (
                    <div style={{ marginTop: '8px', padding: '8px 12px', borderLeft: '3px solid var(--color-border-strong)', backgroundColor: 'var(--color-surface-subtle)', fontSize: '12.5px' }}>
                      <strong>Escalation Note:</strong> {tk.escalationReason}
                    </div>
                  )}
                  {tk.adminReply && (
                    <div style={{ marginTop: '8px', padding: '10px 12px', borderLeft: '3px solid var(--color-accent)', backgroundColor: 'var(--color-surface-subtle)', fontSize: '13px' }}>
                      <strong>Admin Response ({tk.repliedByName || 'Admin'}):</strong> {tk.adminReply}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <section className="studio-panel" style={{ padding: '20px' }}>
            <h2 className="section-title" style={{ marginBottom: '12px' }}>{t('support.newTicketHeading')}</h2>

            {formError && <Alert variant="danger">{formError}</Alert>}
            {createdBanner && (
              <Alert variant={createdBanner.emailStatus === 'SENT' ? 'success' : 'warning'}>
                {t('support.createdSuccess', { code: createdBanner.ticketCode })}{' '}
                ({renderRoutingLabel(createdBanner)}).{' '}
                {createdBanner.emailStatus === 'SENT'
                  ? t('support.emailSentNote', { email: createdBanner.contactEmail })
                  : t('support.emailSkippedNote')}
              </Alert>
            )}

            <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '640px' }}>
              <InputField
                id="support-subject"
                label={t('support.subjectLabel')}
                type="text"
                maxLength={150}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
              />

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" htmlFor="support-category">{t('support.categoryLabel')}</label>
                  <select
                    id="support-category"
                    className="form-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>{t(c.key)}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" htmlFor="support-priority">{t('support.priorityLabel')}</label>
                  <select
                    id="support-priority"
                    className="form-select"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p.value} value={p.value}>{t(p.key)}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" htmlFor="support-message">{t('support.messageLabel')}</label>
                <textarea
                  id="support-message"
                  rows={4}
                  maxLength={3000}
                  className="form-input"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                />
              </div>

              <div>
                <Button type="submit" variant="primary" loading={submitting}>
                  {t('support.submitButton')}
                </Button>
              </div>
            </form>
          </section>

          <section className="studio-panel" style={{ padding: '20px' }}>
            <h2 className="section-title" style={{ marginBottom: '12px' }}>{t('support.myTicketsHeading')}</h2>

            {loadError && <Alert variant="danger">{loadError}</Alert>}
            {loading ? (
              <Spinner label={t('common.loading')} />
            ) : tickets.length === 0 ? (
              <p style={{ margin: 0, fontSize: '14px', color: 'var(--color-text-muted)' }}>
                {t('support.noTickets')}
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {tickets.map((tk) => (
                  <article
                    key={tk.id}
                    style={{
                      padding: '14px 16px',
                      border: '1px solid var(--color-border)',
                      borderRadius: '4px',
                      backgroundColor: 'var(--color-surface)'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                      <div>
                        <strong>{tk.ticketCode}</strong> | <span>{tk.subject}</span>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '11.5px', fontWeight: 600, padding: '2px 8px', border: '1px solid var(--color-border)', borderRadius: '4px', color: 'var(--color-text-muted)' }}>
                          {renderRoutingLabel(tk)}
                        </span>
                        <span style={{ fontSize: '12px', fontWeight: 700, padding: '2px 8px', border: '1px solid var(--color-border)', borderRadius: '4px' }}>
                          {tk.status}
                        </span>
                      </div>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                      {tk.category} | {tk.priority} | {tk.createdAt ? formatDate(tk.createdAt) : ''} | {t('support.emailLabel')}: {tk.emailStatus}
                    </div>
                    <p style={{ margin: '8px 0 0 0', fontSize: '13.5px', whiteSpace: 'pre-wrap' }}>{tk.message}</p>
                    {tk.orgReply && (
                      <div
                        style={{
                          marginTop: '10px',
                          padding: '10px 12px',
                          borderLeft: '3px solid var(--color-accent)',
                          backgroundColor: 'var(--color-surface-subtle)',
                          fontSize: '13px'
                        }}
                      >
                        <strong>{tk.organizationName || 'Organization'} Response:</strong> {tk.orgReply}
                      </div>
                    )}
                    {tk.adminReply && (
                      <div
                        style={{
                          marginTop: '10px',
                          padding: '10px 12px',
                          borderLeft: '3px solid var(--color-accent)',
                          backgroundColor: 'var(--color-surface-subtle)',
                          fontSize: '13px'
                        }}
                      >
                        <strong>{t('support.replyHeading')}:</strong> {tk.adminReply}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {replyTarget && (
        <Modal
          isOpen={Boolean(replyTarget)}
          onClose={() => setReplyTarget(null)}
          title={`Update ${replyTarget.ticketCode}`}
        >
          <form onSubmit={handleOrgReplySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" htmlFor="org-ticket-status">Status</label>
              <select
                id="org-ticket-status"
                className="form-select"
                value={replyStatus}
                onChange={(e) => setReplyStatus(e.target.value)}
              >
                {EDITABLE_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" htmlFor="org-ticket-reply">Organization Response</label>
              <textarea
                id="org-ticket-reply"
                rows={4}
                maxLength={3000}
                className="form-input"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <Button type="button" variant="secondary" onClick={() => setReplyTarget(null)}>Cancel</Button>
              <Button type="submit" variant="primary" loading={replySaving}>Save update</Button>
            </div>
          </form>
        </Modal>
      )}

      {escalateTarget && (
        <Modal
          isOpen={Boolean(escalateTarget)}
          onClose={() => setEscalateTarget(null)}
          title={`Escalate ${escalateTarget.ticketCode} to Admin`}
        >
          <form onSubmit={handleEscalateSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--color-text-muted)' }}>
              Forward this member ticket to Vayu Admin if your organization could not resolve it directly.
            </p>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" htmlFor="org-escalate-reason">Escalation Reason (optional)</label>
              <textarea
                id="org-escalate-reason"
                rows={3}
                maxLength={1000}
                className="form-input"
                value={escalateReason}
                onChange={(e) => setEscalateReason(e.target.value)}
                placeholder="Explain what was checked or why Admin help is needed..."
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <Button type="button" variant="secondary" onClick={() => setEscalateTarget(null)}>Cancel</Button>
              <Button type="submit" variant="primary" loading={escalating}>Escalate to Admin</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
