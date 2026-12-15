import React, { useEffect, useState, useCallback } from 'react';
import supportService from '../../api/supportService';
import Button from '../../components/common/Button';
import Alert from '../../components/common/Alert';
import Spinner from '../../components/common/Spinner';
import Modal from '../../components/common/Modal';
import SegmentedControl from '../../components/common/SegmentedControl';
import { formatDate } from '../../utils/formatters';

const STATUS_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'OPEN', label: 'Open' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'CLOSED', label: 'Closed' }
];

const EDITABLE_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

export default function AdminSupportPage() {
  const [filter, setFilter] = useState('ALL');
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [activeTicket, setActiveTicket] = useState(null);
  const [nextStatus, setNextStatus] = useState('IN_PROGRESS');
  const [replyText, setReplyText] = useState('');
  const [saving, setSaving] = useState(false);

  const loadTickets = useCallback(async (statusFilter) => {
    setLoading(true);
    setError('');
    try {
      const list = await supportService.listAdminTickets(statusFilter);
      setTickets(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err?.message || 'Failed to load support tickets.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Support Desk | Vayu Admin';
    loadTickets(filter);
  }, [filter, loadTickets]);

  function openReplyModal(ticket) {
    setActiveTicket(ticket);
    setNextStatus(ticket.status || 'IN_PROGRESS');
    setReplyText(ticket.adminReply || '');
    setNotice('');
    setError('');
  }

  async function handleSaveReply(e) {
    e.preventDefault();
    if (!activeTicket) return;
    setSaving(true);
    setError('');
    try {
      const updated = await supportService.replyAdminTicket(activeTicket.id, {
        status: nextStatus,
        adminReply: replyText.trim()
      });
      setActiveTicket(null);
      setNotice(
        `Ticket ${updated.ticketCode} updated to ${updated.status} (Email status: ${updated.emailStatus}).`
      );
      await loadTickets(filter);
    } catch (err) {
      setError(err?.message || 'Failed to update ticket.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <span className="hero-eyebrow">SUPPORT DESK</span>
          <h1 className="page-title">Support Tickets</h1>
          <p className="page-sub">
            Review support requests from Personal Users and Organizations, update resolution status, and email updates.
          </p>
        </div>
        <SegmentedControl
          options={STATUS_FILTERS}
          value={filter}
          onChange={setFilter}
          ariaLabel="Filter support tickets by status"
        />
      </div>

      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <Alert variant="danger">{error}</Alert>}

      {loading ? (
        <Spinner label="Loading tickets..." />
      ) : tickets.length === 0 ? (
        <div className="studio-panel" style={{ padding: '24px' }}>
          <p style={{ margin: 0, color: 'var(--color-text-muted)' }}>No support tickets match the selected filter.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {tickets.map((tk) => (
            <article key={tk.id} className="studio-panel" style={{ padding: '16px 20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: '15px', fontWeight: 700 }}>
                    {tk.ticketCode}: {tk.subject}
                  </div>
                  <div style={{ fontSize: '12.5px', color: 'var(--color-text-muted)', marginTop: '3px' }}>
                    {tk.creatorName} ({tk.creatorRole}) | {tk.contactEmail} | {tk.category} | Priority: {tk.priority}
                    {tk.organizationName ? ` | Org: ${tk.organizationName}` : ''}
                    {tk.createdAt ? ` | Created: ${formatDate(tk.createdAt)}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  {tk.escalatedToAdmin && (
                    <span style={{ fontSize: '11.5px', fontWeight: 700, padding: '3px 8px', border: '1px solid var(--color-accent)', color: 'var(--color-accent)', borderRadius: '4px' }}>
                      ESCALATED FROM ORG
                    </span>
                  )}
                  <span style={{ fontSize: '12px', fontWeight: 700, padding: '3px 8px', border: '1px solid var(--color-border)', borderRadius: '4px' }}>
                    {tk.status}
                  </span>
                  <Button type="button" variant="secondary" className="btn-sm" onClick={() => openReplyModal(tk)}>
                    Reply & update
                  </Button>
                </div>
              </div>
              <p style={{ margin: '10px 0 0 0', fontSize: '13.5px', whiteSpace: 'pre-wrap' }}>{tk.message}</p>
              {tk.orgReply && (
                <div style={{ marginTop: '10px', padding: '10px 12px', backgroundColor: 'var(--color-surface-subtle)', borderLeft: '3px solid var(--color-border-strong)', fontSize: '13px' }}>
                  <strong>Organization Note ({tk.organizationName || 'Org'}):</strong> {tk.orgReply}
                </div>
              )}
              {tk.escalationReason && (
                <div style={{ marginTop: '8px', padding: '8px 12px', backgroundColor: 'var(--color-surface-subtle)', borderLeft: '3px solid var(--color-accent)', fontSize: '12.5px' }}>
                  <strong>Escalation Reason:</strong> {tk.escalationReason}
                </div>
              )}
              {tk.adminReply && (
                <div style={{ marginTop: '10px', padding: '10px 12px', backgroundColor: 'var(--color-surface-subtle)', borderLeft: '3px solid var(--color-accent)', fontSize: '13px' }}>
                  <strong>Response ({tk.repliedByName || 'Admin'}):</strong> {tk.adminReply}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {activeTicket && (
        <Modal
          isOpen={Boolean(activeTicket)}
          onClose={() => setActiveTicket(null)}
          title={`Update ${activeTicket.ticketCode}`}
        >
          <form onSubmit={handleSaveReply} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" htmlFor="admin-ticket-status">Status</label>
              <select
                id="admin-ticket-status"
                className="form-select"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
              >
                {EDITABLE_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" htmlFor="admin-ticket-reply">Reply message (emailed to requester)</label>
              <textarea
                id="admin-ticket-reply"
                rows={4}
                maxLength={3000}
                className="form-input"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <Button type="button" variant="secondary" onClick={() => setActiveTicket(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={saving}>
                Save update
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
