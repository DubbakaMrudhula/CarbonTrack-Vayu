import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { validateEmail, validatePassword, validateName, validateConfirmPassword } from '../utils/validators';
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

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [accountType, setAccountType] = useState(() =>
    location.state?.accountType === 'ORGANIZATION' ? 'ORGANIZATION' : 'USER'
  );
  const [form, setForm] = useState({
    name: '',
    organizationName: '',
    email: '',
    password: '',
    confirmPassword: '',
    acceptedTerms: false
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = accountType === 'ORGANIZATION' ? 'Register organization | Vayu' : 'Create account | Vayu';
  }, [accountType]);

  function set(field) {
    return (e) => {
      const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      setForm((prev) => ({ ...prev, [field]: val }));
      setErrors((prev) => {
        if (!prev[field]) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      });
    };
  }

  function validate() {
    const e = {};
    const nameErr = validateName(form.name);
    if (nameErr) e.name = nameErr;
    if (accountType === 'ORGANIZATION') {
      const trimmedOrg = form.organizationName.trim();
      if (!trimmedOrg || trimmedOrg.length < 2 || trimmedOrg.length > 80) {
        e.organizationName = 'Organization name must be between 2 and 80 characters.';
      }
    }
    const emailErr = validateEmail(form.email);
    if (emailErr) e.email = emailErr;
    const pwErr = validatePassword(form.password);
    if (pwErr) e.password = pwErr;
    const cpErr = validateConfirmPassword(form.password, form.confirmPassword);
    if (cpErr) e.confirmPassword = cpErr;
    if (!form.acceptedTerms) e.acceptedTerms = 'You must accept the terms to continue.';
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
      const payload = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        acceptedTerms: form.acceptedTerms,
        accountType
      };
      if (accountType === 'ORGANIZATION') {
        payload.organizationName = form.organizationName.trim();
      }
      const data = await register(payload);
      navigate(data?.user?.role === 'ORGANIZATION' ? '/org' : '/dashboard', { replace: true });
    } catch (err) {
      if (err?.fieldErrors && Array.isArray(err.fieldErrors) && err.fieldErrors.length > 0) {
        const fe = {};
        err.fieldErrors.forEach(({ field, message }) => {
          fe[field] = message;
        });
        setErrors(fe);
        if (err.message) {
          setServerError(err.message);
        }
      } else {
        const msg = err?.message || 'Registration failed. Please try again.';
        if (err?.status === 409) {
          setErrors((prev) => ({ ...prev, email: msg }));
        }
        setServerError(msg);
      }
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
        <h1 className="auth-title">
          {accountType === 'ORGANIZATION' ? 'Register organization' : 'Create account'}
        </h1>
        <p className="auth-subtitle">
          {accountType === 'ORGANIZATION'
            ? 'Create an organization workspace to manage invite codes and monitor team emissions.'
            : 'Track your daily carbon footprint with Vayu.'}
        </p>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
        <SegmentedControl
          options={ACCOUNT_OPTIONS}
          value={accountType}
          onChange={(val) => {
            setAccountType(val);
            setErrors({});
            setServerError('');
          }}
          ariaLabel="Registration account type"
        />
      </div>

      {serverError && (
        <Alert variant="danger">
          {serverError}
        </Alert>
      )}

      <GoogleContinueButton
        disabled={loading}
        accountType={accountType}
        organizationName={form.organizationName.trim()}
        onSuccess={(data) =>
          navigate(data?.user?.role === 'ORGANIZATION' ? '/org' : '/dashboard', { replace: true })
        }
        onError={(msg) => setServerError(msg)}
      />

      <p className="auth-google-legal">
        By continuing with Google, you agree to the{' '}
        <Link to="/privacy" target="_blank" rel="noopener noreferrer">
          Privacy Policy
        </Link>{' '}
        and{' '}
        <Link to="/terms" target="_blank" rel="noopener noreferrer">
          Terms of Service
        </Link>
        .
      </p>

      <div className="auth-divider" aria-hidden="true">
        <span>or</span>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        {accountType === 'ORGANIZATION' && (
          <InputField
            id="organizationName"
            label="Organization name"
            type="text"
            value={form.organizationName}
            onChange={set('organizationName')}
            error={errors.organizationName}
            autoComplete="organization"
            required
          />
        )}
        <InputField
          id="name"
          label={accountType === 'ORGANIZATION' ? 'Contact person name' : 'Full name'}
          type="text"
          value={form.name}
          onChange={set('name')}
          error={errors.name}
          autoComplete="name"
          required
        />
        <InputField
          id="email"
          label={accountType === 'ORGANIZATION' ? 'Organization email' : 'Email address'}
          type="email"
          value={form.email}
          onChange={set('email')}
          error={errors.email}
          autoComplete="email"
          required
        />
        <InputField
          id="password"
          label="Password"
          type="password"
          value={form.password}
          onChange={set('password')}
          error={errors.password}
          autoComplete="new-password"
          hint="At least 8 characters, including one letter and one number."
          required
        />
        <InputField
          id="confirmPassword"
          label="Confirm password"
          type="password"
          value={form.confirmPassword}
          onChange={set('confirmPassword')}
          error={errors.confirmPassword}
          autoComplete="new-password"
          required
        />

        <div className="form-group">
          <label className="form-checkbox-label" htmlFor="acceptedTerms">
            <input
              id="acceptedTerms"
              type="checkbox"
              className="form-checkbox"
              checked={form.acceptedTerms}
              onChange={set('acceptedTerms')}
              aria-describedby={errors.acceptedTerms ? 'acceptedTerms-error' : undefined}
            />
            <span>
              I have read and agree to the{' '}
              <Link to="/privacy" target="_blank" rel="noopener noreferrer">
                Privacy Policy
              </Link>{' '}
              and{' '}
              <Link to="/terms" target="_blank" rel="noopener noreferrer">
                Terms of Service
              </Link>
              .
            </span>
          </label>
          {errors.acceptedTerms && (
            <span className="form-error" id="acceptedTerms-error" aria-live="polite">
              {errors.acceptedTerms}
            </span>
          )}
        </div>

        <Button type="submit" variant="primary" loading={loading} fullWidth>
          {accountType === 'ORGANIZATION' ? 'Create organization account' : 'Create account'}
        </Button>
      </form>

      <div className="auth-links">
        <span>Already have an account?</span>{' '}
        <Link to="/login" state={{ accountType }}>Sign in</Link>
      </div>
    </div>
  );
}
