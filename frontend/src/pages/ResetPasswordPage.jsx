import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import authService from '../api/authService';
import { validatePassword, validateConfirmPassword } from '../utils/validators';
import InputField from '../components/common/InputField';
import Button from '../components/common/Button';
import Alert from '../components/common/Alert';
import { VayuMark } from '../components/common/VayuIcons';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') || '').trim();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [checkingToken, setCheckingToken] = useState(Boolean(token));
  const [tokenInvalidMsg, setTokenInvalidMsg] = useState('');
  const [serverError, setServerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'Choose new password | Vayu';
  }, []);

  useEffect(() => {
    let active = true;
    if (!token) {
      setCheckingToken(false);
      setTokenInvalidMsg('Missing password reset token. Please request a new reset link.');
      return () => {
        active = false;
      };
    }

    setCheckingToken(true);
    setTokenInvalidMsg('');
    authService
      .validateResetToken(token)
      .catch((err) => {
        if (active) {
          setTokenInvalidMsg(err?.message || 'Reset link is invalid or has expired. Please request a new one.');
        }
      })
      .finally(() => {
        if (active) setCheckingToken(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  function validate() {
    const e = {};
    const pwErr = validatePassword(newPassword);
    if (pwErr) e.newPassword = pwErr;
    const cpErr = validateConfirmPassword(newPassword, confirmPassword);
    if (cpErr) e.confirmPassword = cpErr;
    return e;
  }

  async function handleSubmit(evt) {
    evt.preventDefault();
    setServerError('');
    const e = validate();
    if (Object.keys(e).length > 0) {
      setErrors(e);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const data = await authService.resetPassword({ token, newPassword });
      setSuccessMsg(data?.message || 'Your password has been reset. You can now sign in.');
    } catch (err) {
      setServerError(err?.message || 'Failed to reset password. Request a new link and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card">
      <div className="auth-header">
        <div className="auth-card-mark" aria-hidden="true">
          <VayuMark size={20} />
        </div>
        <h1 className="auth-title">Set a new password</h1>
        <p className="auth-subtitle">
          Choose a strong password for your Vayu account.
        </p>
      </div>

      {checkingToken && (
        <p className="form-hint" role="status">
          Verifying reset link...
        </p>
      )}

      {!checkingToken && tokenInvalidMsg && (
        <>
          <Alert variant="danger" role="alert">
            {tokenInvalidMsg}
          </Alert>
          <div style={{ marginTop: '16px' }}>
            <Link to="/forgot-password" className="btn btn-primary btn-full">
              Request a new reset link
            </Link>
          </div>
        </>
      )}

      {successMsg && (
        <>
          <Alert variant="success" role="status">
            {successMsg}
          </Alert>
          <div style={{ marginTop: '16px' }}>
            <Link to="/login" className="btn btn-primary btn-full">
              Sign in with new password
            </Link>
          </div>
        </>
      )}

      {!checkingToken && !tokenInvalidMsg && !successMsg && (
        <>
          {serverError && (
            <Alert variant="danger" role="alert">
              {serverError}
            </Alert>
          )}
          <form onSubmit={handleSubmit} noValidate>
            <InputField
              id="new-password"
              label="New password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              error={errors.newPassword}
              hint="At least 8 characters, including one letter and one number."
              autoComplete="new-password"
              required
            />
            <InputField
              id="confirm-new-password"
              label="Confirm new password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={errors.confirmPassword}
              autoComplete="new-password"
              required
            />
            <Button type="submit" variant="primary" loading={loading} fullWidth>
              Update password
            </Button>
          </form>
        </>
      )}

      <div className="auth-links">
        <Link to="/login">Back to sign in</Link>
      </div>
    </div>
  );
}
