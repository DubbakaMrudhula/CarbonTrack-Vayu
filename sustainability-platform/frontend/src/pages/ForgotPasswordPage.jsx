import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import authService from '../api/authService';
import { validateEmail } from '../utils/validators';
import InputField from '../components/common/InputField';
import Button from '../components/common/Button';
import Alert from '../components/common/Alert';
import { VayuMark } from '../components/common/VayuIcons';

function extractResetPath(resetUrl) {
  if (!resetUrl) return '';
  try {
    const parsed = new URL(resetUrl);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return resetUrl;
  }
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [serverError, setServerError] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'Forgot password | Vayu';
  }, []);

  async function handleSubmit(evt) {
    evt.preventDefault();
    setServerError('');
    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await authService.forgotPassword(email.trim().toLowerCase());
      setResult(data);
    } catch (err) {
      setServerError(err?.message || 'Unable to process password reset request. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const devResetPath = result?.resetUrl ? extractResetPath(result.resetUrl) : '';

  return (
    <div className="auth-card">
      <div className="auth-header">
        <div className="auth-card-mark" aria-hidden="true">
          <VayuMark size={20} />
        </div>
        <h1 className="auth-title">Reset your password</h1>
        <p className="auth-subtitle">
          Enter the email linked to your Vayu account and we&apos;ll send password reset instructions.
        </p>
      </div>

      {serverError && (
        <Alert variant="danger" role="alert">
          {serverError}
        </Alert>
      )}

      {result && (
        <Alert variant="success" role="status">
          {result.message || 'If an account exists for that email address, password reset instructions have been sent.'}
        </Alert>
      )}

      {devResetPath && (
        <div className="auth-dev-preview">
          <p className="auth-dev-preview-title">Local dev preview (email delivery disabled)</p>
          <p className="auth-dev-preview-text">
            Use this one-time link within {result.expiresInMinutes || 15} minutes to reset your password:
          </p>
          <Link to={devResetPath} className="auth-dev-preview-link">
            Open password reset page
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <InputField
          id="forgot-email"
          label="Email address"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error}
          autoComplete="email"
          required
        />
        <Button type="submit" variant="primary" loading={loading} fullWidth>
          Send reset link
        </Button>
      </form>

      <div className="auth-links">
        <span>Remembered your password?</span>{' '}
        <Link to="/login">Back to sign in</Link>
      </div>
    </div>
  );
}
