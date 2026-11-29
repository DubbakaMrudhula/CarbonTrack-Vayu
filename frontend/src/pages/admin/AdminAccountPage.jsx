import React, { useEffect, useState } from 'react';
import useAuth from '../../hooks/useAuth';
import userService from '../../api/userService';
import InputField from '../../components/common/InputField';
import Button from '../../components/common/Button';
import Alert from '../../components/common/Alert';
import StatusLabel from '../../components/common/StatusLabel';
import { LockIcon, UserIcon } from '../../components/common/VayuIcons';
import { validatePassword } from '../../utils/validators';

export default function AdminAccountPage() {
  const { user } = useAuth();

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [pwErrors, setPwErrors] = useState({});
  const [pwSaving, setPwSaving] = useState(false);
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwServerError, setPwServerError] = useState('');

  useEffect(() => {
    document.title = 'Admin Account | Vayu';
  }, []);

  function setPw(field) {
    return (e) => {
      setPwForm((prev) => ({ ...prev, [field]: e.target.value }));
      setPwErrors((prev) => {
        if (!prev[field]) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      });
    };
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

  return (
    <div className="page-container">
      <div>
        <span className="hero-eyebrow">SECURITY</span>
        <h1 className="page-title">Admin Account</h1>
        <p className="page-sub">
          Review your administrator credentials and update your password. Administrator accounts do not hold personal preferences and cannot be deleted through the application.
        </p>
      </div>

      <div className="two-col-sections">
        <section className="settings-section" aria-labelledby="admin-identity-heading">
          <div className="section-heading-with-icon section-heading-compact">
            <span className="section-header-emblem" aria-hidden="true">
              <UserIcon size={15} />
            </span>
            <h2 id="admin-identity-heading" className="section-title">Account details</h2>
          </div>

          <div className="form-group">
            <span className="form-label">Name</span>
            <div className="readonly-field">{user?.name || 'Administrator'}</div>
          </div>

          <div className="form-group">
            <span className="form-label">Email address</span>
            <div className="readonly-field">{user?.email || ''}</div>
          </div>

          <div className="form-group">
            <span className="form-label">Role</span>
            <div>
              <StatusLabel status={user?.role || 'ADMIN'} variant="info" />
            </div>
          </div>
        </section>

        <section className="settings-section" aria-labelledby="admin-change-pw-heading">
          <div className="section-heading-with-icon section-heading-compact">
            <span className="section-header-emblem" aria-hidden="true">
              <LockIcon size={15} />
            </span>
            <h2 id="admin-change-pw-heading" className="section-title">Change password</h2>
          </div>

          {pwServerError && <Alert variant="danger" role="alert">{pwServerError}</Alert>}
          {pwSuccess && <Alert variant="success">{pwSuccess}</Alert>}

          <form onSubmit={handleChangePassword} noValidate>
            <InputField
              id="admin-current-password"
              label="Current password"
              type="password"
              value={pwForm.currentPassword}
              onChange={setPw('currentPassword')}
              error={pwErrors.currentPassword}
              autoComplete="current-password"
              required
            />
            <InputField
              id="admin-new-password"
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
              id="admin-confirm-new-password"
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
      </div>
    </div>
  );
}

