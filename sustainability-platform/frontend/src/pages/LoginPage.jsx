import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { validateEmail } from '../utils/validators';
import InputField from '../components/common/InputField';
import Button from '../components/common/Button';
import Alert from '../components/common/Alert';
import SegmentedControl from '../components/common/SegmentedControl';
import GoogleContinueButton from '../components/auth/GoogleContinueButton';
import { VayuMark } from '../components/common/VayuIcons';

const ACCOUNT_OPTIONS = [
  { value: 'USER', label: 'Personal User' },
  { value: 'ORGANIZATION', label: 'Organization' }
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [accountType, setAccountType] = useState(() =>
    location.state?.accountType === 'ORGANIZATION' ? 'ORGANIZATION' : 'USER'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'Sign in | Vayu';
  }, []);

  function resolveDestination(userData) {
    const role = userData?.role;
    const requestedPath = location.state?.from?.pathname;
    if (requestedPath) {
      if (role === 'ADMIN' && requestedPath.startsWith('/admin')) return requestedPath;
      if (role === 'ORGANIZATION' && requestedPath.startsWith('/org')) return requestedPath;
      if (role === 'USER' && !requestedPath.startsWith('/admin') && !requestedPath.startsWith('/org')) {
        return requestedPath;
      }
    }
    if (role === 'ADMIN') return '/admin';
    if (role === 'ORGANIZATION') return '/org';
    return '/dashboard';
  }

  function validate() {
    const e = {};
    const emailErr = validateEmail(email);
    if (emailErr) e.email = emailErr;
    if (!password) e.password = 'Password is required.';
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
      const data = await login({
        email: email.trim().toLowerCase(),
        password,
        accountType
      });
      navigate(resolveDestination(data?.user), { replace: true });
    } catch (err) {
      const msg = err?.message || 'Sign in failed. Please try again.';
      setServerError(msg);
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
        <h1 className="auth-title">Vayu</h1>
        <p className="auth-subtitle">
          {accountType === 'ORGANIZATION'
            ? 'Sign in to your organization dashboard, manage invites, and track team sustainability.'
            : 'Log daily activities and see your carbon footprint in kg CO2e.'}
        </p>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
        <SegmentedControl
          options={ACCOUNT_OPTIONS}
          value={accountType}
          onChange={(val) => {
            setAccountType(val);
            setServerError('');
          }}
          ariaLabel="Account sign-in type"
        />
      </div>

      {serverError && (
        <Alert variant="danger" role="alert">
          {serverError}
        </Alert>
      )}

      <GoogleContinueButton
        disabled={loading}
        accountType={accountType}
        onSuccess={(data) => navigate(resolveDestination(data?.user), { replace: true })}
        onError={(msg) => setServerError(msg)}
      />

      <div className="auth-divider" aria-hidden="true">
        <span>or</span>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <InputField
          id="email"
          label={accountType === 'ORGANIZATION' ? 'Organization email' : 'Email address'}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          autoComplete="email"
          required
        />
        <InputField
          id="password"
          label="Password"
          labelAction={
            <Link to="/forgot-password" className="auth-forgot-link">
              Forgot password?
            </Link>
          }
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          autoComplete="current-password"
          required
        />
        <Button type="submit" variant="primary" loading={loading} fullWidth>
          Sign in
        </Button>
      </form>

      <div className="auth-links">
        <span>New to Vayu?</span>{' '}
        <Link to="/register" state={{ accountType }}>
          {accountType === 'ORGANIZATION' ? 'Register organization' : 'Create an account'}
        </Link>
      </div>
    </div>
  );
}
