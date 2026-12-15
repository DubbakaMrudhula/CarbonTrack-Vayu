import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import useAuth from '../hooks/useAuth';
import userService from '../api/userService';
import InputField from '../components/common/InputField';
import Button from '../components/common/Button';
import Alert from '../components/common/Alert';
import Modal from '../components/common/Modal';
import InstallPrompt from '../components/common/InstallPrompt';
import CommunitySettingsCard from '../components/community/CommunitySettingsCard';
import baselineService from '../api/baselineService';
import reportService from '../api/reportService';
import { LockIcon, FileTextIcon, AlertTriangleIcon } from '../components/common/VayuIcons';
import { validatePassword } from '../utils/validators';
import { formatDate } from '../utils/formatters';
import { clearPendingActivitiesForUser } from '../offline/queue';

export default function SettingsPage() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwErrors, setPwErrors] = useState({});
  const [pwSaving, setPwSaving] = useState(false);
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwServerError, setPwServerError] = useState('');

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [baseline, setBaseline] = useState(null);
  const [baselineMsg, setBaselineMsg] = useState('');

  const [digestPrefs, setDigestPrefs] = useState({ emailReportsEnabled: true, lastWeeklyDigestDate: null, lastMonthlyDigestMonth: null });
  const [digestSaving, setDigestSaving] = useState(false);
  const [digestSending, setDigestSending] = useState('');
  const [digestFeedback, setDigestFeedback] = useState(null);

  useEffect(() => {
    document.title = 'Settings | Vayu';
    baselineService.getBaseline().then(setBaseline).catch(() => setBaseline(null));
    reportService.getEmailDigestPreferences().then(setDigestPrefs).catch(() => {});
  }, []);

  async function handleToggleDigestEmails(nextVal) {
    setDigestSaving(true);
    setDigestFeedback(null);
    try {
      const updated = await reportService.updateEmailDigestPreferences(nextVal);
      setDigestPrefs(updated);
      setDigestFeedback({
        variant: 'success',
        text: nextVal
          ? 'Automatic 7-day summary and monthly CSV email reports enabled.'
          : 'Automatic scheduled email reports paused.'
      });
    } catch (err) {
      setDigestFeedback({ variant: 'danger', text: err?.message || 'Failed to update email report settings.' });
    } finally {
      setDigestSaving(false);
    }
  }

  async function handleSendDigestNow(period) {
    setDigestSending(period);
    setDigestFeedback(null);
    try {
      const now = new Date();
      const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const res = await reportService.sendEmailDigestNow(period, period === 'MONTHLY' ? ym : null);
      setDigestFeedback({
        variant: res.sent ? 'success' : 'warning',
        text: res.detailMessage
      });
      const latest = await reportService.getEmailDigestPreferences().catch(() => null);
      if (latest) setDigestPrefs(latest);
    } catch (err) {
      setDigestFeedback({ variant: 'danger', text: err?.message || 'Unable to send email digest right now.' });
    } finally {
      setDigestSending('');
    }
  }

  async function handleDownloadCurrentMonthCsv() {
    setDigestSending('CSV');
    setDigestFeedback(null);
    try {
      const now = new Date();
      const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const { blob, filename } = await reportService.downloadMonthlyCsv(ym);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setDigestFeedback({ variant: 'danger', text: err?.message || 'Unable to download monthly CSV sheet.' });
    } finally {
      setDigestSending('');
    }
  }

  async function handleDeleteBaseline() {
    setBaselineMsg('');
    try {
      await baselineService.deleteBaseline();
      setBaseline(null);
      setBaselineMsg('Baseline estimate removed.');
    } catch {
      setBaselineMsg('Unable to remove baseline estimate right now.');
    }
  }

  function setPw(field) {
    return (e) => setPwForm((prev) => ({ ...prev, [field]: e.target.value }));
  }

  function validatePwForm() {
    const e = {};
    if (!pwForm.currentPassword) e.currentPassword = 'Current password is required.';
    const newPwErr = validatePassword(pwForm.newPassword);
    if (newPwErr) e.newPassword = newPwErr;
    if (!pwForm.confirmPassword) {
      e.confirmPassword = 'Please confirm your new password.';
    } else if (pwForm.newPassword !== pwForm.confirmPassword) {
      e.confirmPassword = 'Passwords do not match.';
    }
    return e;
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwSuccess('');
    setPwServerError('');
    const errs = validatePwForm();
    if (Object.keys(errs).length > 0) {
      setPwErrors(errs);
      return;
    }
    setPwErrors({});
    setPwSaving(true);
    try {
      await userService.changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword
      });
      setPwSuccess('Password changed successfully.');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPwServerError(err?.message || 'Failed to change password.');
    } finally {
      setPwSaving(false);
    }
  }

  async function handleDeleteAccount() {
    if (!deletePassword) {
      setDeleteError('Password is required to confirm deletion.');
      return;
    }
    setDeleteLoading(true);
    setDeleteError('');
    try {
      await userService.deleteAccount({ password: deletePassword });
      if (user?.id) {
        await clearPendingActivitiesForUser(user.id);
      }
      logout();
      navigate('/login', { replace: true });
    } catch (err) {
      setDeleteError(err?.message || 'Failed to delete account. Check your password and try again.');
      setDeleteLoading(false);
    }
  }

  return (
    <div className="page-container">
      <div>
        <span className="hero-eyebrow">SECURITY & PRIVACY</span>
        <h1 className="page-title">Settings</h1>
        <p className="page-sub">
          Update your account password, review legal terms, or permanently erase your data.
        </p>
      </div>

      <div className="two-col-sections">
        <section className="settings-section" aria-labelledby="change-pw-heading">
          <div className="section-heading-with-icon section-heading-compact">
            <span className="section-header-emblem" aria-hidden="true">
              <LockIcon size={15} />
            </span>
            <h2 id="change-pw-heading" className="section-title">Change password</h2>
          </div>
          {pwServerError && <Alert variant="danger">{pwServerError}</Alert>}
          {pwSuccess && <Alert variant="success">{pwSuccess}</Alert>}
          <form onSubmit={handleChangePassword} noValidate>
            <InputField
              id="current-password"
              label="Current password"
              type="password"
              value={pwForm.currentPassword}
              onChange={setPw('currentPassword')}
              error={pwErrors.currentPassword}
              autoComplete="current-password"
              required
            />
            <InputField
              id="new-password"
              label="New password"
              type="password"
              value={pwForm.newPassword}
              onChange={setPw('newPassword')}
              error={pwErrors.newPassword}
              autoComplete="new-password"
              hint="At least 8 characters, including one letter and one number."
              required
            />
            <InputField
              id="confirm-new-password"
              label="Confirm new password"
              type="password"
              value={pwForm.confirmPassword}
              onChange={setPw('confirmPassword')}
              error={pwErrors.confirmPassword}
              autoComplete="new-password"
              required
            />
            <Button type="submit" variant="primary" loading={pwSaving}>
              Change password
            </Button>
          </form>
        </section>

        <div className="settings-right-col">
          <section className="settings-section" aria-labelledby="app-install-heading">
            <h2 id="app-install-heading" className="section-title">{t('settings.appSection')}</h2>
            <p className="section-note">
              Install Vayu on your home screen or desktop for faster access and offline activity logging.
            </p>
            <InstallPrompt variant="settings" />
          </section>

          <section className="settings-section" aria-labelledby="legal-heading">
            <div className="section-heading-with-icon section-heading-compact">
              <span className="section-header-emblem" aria-hidden="true">
                <FileTextIcon size={15} />
              </span>
              <h2 id="legal-heading" className="section-title">Legal</h2>
            </div>
            <p className="section-note">
              Review our privacy commitments and service terms.
            </p>
            <ul className="settings-link-list">
              <li><Link to="/privacy">Privacy Policy</Link></li>
              <li><Link to="/terms">Terms of Service</Link></li>
            </ul>
          </section>

          <section className="settings-section settings-danger-zone" aria-labelledby="delete-heading">
            <div className="section-heading-with-icon section-heading-compact">
              <span className="section-header-emblem section-header-danger" aria-hidden="true">
                <AlertTriangleIcon size={15} />
              </span>
              <h2 id="delete-heading" className="section-title">Delete account</h2>
            </div>
            <p>
              Deleting your account permanently removes your name, email address, hashed password,
              all activity logs, and all preferences. This action cannot be undone.
              It also constitutes withdrawal of your consent to process your data.
            </p>
            <Button
              variant="danger"
              onClick={() => {
                setDeletePassword('');
                setDeleteError('');
                setShowDeleteModal(true);
              }}
            >
              Delete my account
            </Button>
          </section>
        </div>
      </div>

      <div style={{ marginTop: '24px' }}>
        <CommunitySettingsCard />
      </div>

      <section className="studio-panel" style={{ marginTop: '24px', padding: '18px 20px' }} aria-labelledby="baseline-settings-heading">
        <h2 id="baseline-settings-heading" className="section-title" style={{ marginBottom: '6px' }}>
          Starting baseline estimate
        </h2>
        <p className="section-note" style={{ marginBottom: '12px' }}>
          {baseline
            ? `Current quiz estimate: ${Number(baseline.dailyKgEstimate).toFixed(2)} kg CO2e per day.`
            : 'No baseline quiz estimate saved yet.'}
        </p>
        {baselineMsg && <Alert variant="success">{baselineMsg}</Alert>}
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Link to="/baseline" className="btn btn-secondary">
            Redo or remove my estimate
          </Link>
          {baseline && (
            <Button type="button" variant="danger" onClick={handleDeleteBaseline}>
              Remove my estimate
            </Button>
          )}
        </div>
      </section>

      <section className="studio-panel" style={{ marginTop: '24px', padding: '18px 20px' }} aria-labelledby="email-digest-settings-heading">
        <h2 id="email-digest-settings-heading" className="section-title" style={{ marginBottom: '6px' }}>
          Email reports & monthly CSV data sheet
        </h2>
        <p className="section-note" style={{ marginBottom: '12px' }}>
          Receive a 7-day carbon digest email every 7 days and a full 1-month CSV data sheet at the start of each month.
        </p>

        {digestFeedback && <Alert variant={digestFeedback.variant}>{digestFeedback.text}</Alert>}

        <label className="form-checkbox-label" htmlFor="digest-emails-toggle" style={{ marginBottom: '12px' }}>
          <input
            id="digest-emails-toggle"
            type="checkbox"
            className="form-checkbox"
            checked={Boolean(digestPrefs.emailReportsEnabled)}
            disabled={digestSaving}
            onChange={(e) => handleToggleDigestEmails(e.target.checked)}
          />
          <span>Enable automatic 7-day email digest and monthly CSV report</span>
        </label>

        <div style={{ fontSize: '12.5px', color: 'var(--color-text-muted)', marginBottom: '14px', display: 'flex', gap: '18px', flexWrap: 'wrap' }}>
          <span>
            Last 7-day digest: <strong>{digestPrefs.lastWeeklyDigestDate ? formatDate(digestPrefs.lastWeeklyDigestDate) : 'Not sent yet'}</strong>
          </span>
          <span>
            Last monthly sheet: <strong>{digestPrefs.lastMonthlyDigestMonth || 'Not sent yet'}</strong>
          </span>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Button
            type="button"
            variant="secondary"
            loading={digestSending === 'WEEKLY'}
            disabled={Boolean(digestSending)}
            onClick={() => handleSendDigestNow('WEEKLY')}
          >
            Email 7-day digest now
          </Button>
          <Button
            type="button"
            variant="secondary"
            loading={digestSending === 'MONTHLY'}
            disabled={Boolean(digestSending)}
            onClick={() => handleSendDigestNow('MONTHLY')}
          >
            Email monthly CSV sheet
          </Button>
          <Button
            type="button"
            variant="secondary"
            loading={digestSending === 'CSV'}
            disabled={Boolean(digestSending)}
            onClick={handleDownloadCurrentMonthCsv}
          >
            Download current month CSV
          </Button>
        </div>
      </section>

      <Modal
        isOpen={showDeleteModal}
        title="Delete account"
        onClose={() => setShowDeleteModal(false)}
      >
        <p>
          This will permanently delete your account and all your data.
          Enter your password to confirm.
        </p>
        {deleteError && <Alert variant="danger">{deleteError}</Alert>}
        <InputField
          id="delete-confirm-password"
          label="Your password"
          type="password"
          value={deletePassword}
          onChange={(e) => setDeletePassword(e.target.value)}
          autoComplete="current-password"
          required
        />
        <div className="modal-actions">
          <Button
            variant="danger"
            loading={deleteLoading}
            onClick={handleDeleteAccount}
          >
            Permanently delete account
          </Button>
          <Button
            variant="secondary"
            onClick={() => setShowDeleteModal(false)}
            disabled={deleteLoading}
          >
            Cancel
          </Button>
        </div>
      </Modal>
    </div>
  );
}
