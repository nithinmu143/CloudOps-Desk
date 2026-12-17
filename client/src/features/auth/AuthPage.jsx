import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { getErrorMessage } from '../../services/api.js';
import Icon from '../../components/Icons.jsx';

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, loading, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) return <Navigate to="/dashboard" replace />;

  const update = (event) => {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (isRegister && new TextEncoder().encode(values.password).length > 72) {
      setError('Password must be no more than 72 bytes.');
      return;
    }
    setSubmitting(true);
    try {
      const currentUser = isRegister
        ? await register({ name: values.name.trim(), email: values.email.trim(), password: values.password })
        : await login({ email: values.email.trim(), password: values.password });
      navigate(location.state?.from?.pathname || '/dashboard', { replace: true });
      return currentUser;
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to sign in. Check your details and try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-aside">
        <div className="brand auth-brand"><span className="brand-mark">C</span><span>CloudOps <small>DESK</small></span></div>
        <div className="auth-pitch">
          <span className="auth-kicker">IT SERVICE MANAGEMENT</span>
          <h1>Keep your operations<br />moving forward.</h1>
          <p>One calm, clear workspace for incidents, requests, and the teams resolving them.</p>
        </div>
        <div className="auth-aside-footer">Reliable support starts with visibility.</div>
      </div>
      <main className="auth-main">
        <div className="auth-card">
          <span className="auth-icon"><Icon name="ticket" size={22} /></span>
          <p className="eyebrow">{isRegister ? 'GET STARTED' : 'WELCOME BACK'}</p>
          <h2>{isRegister ? 'Create your account' : 'Sign in to your workspace'}</h2>
          <p className="auth-subtitle">{isRegister ? 'Join your IT support workspace.' : 'Enter your credentials to continue.'}</p>
          {error && <div className="form-error" role="alert">{error}</div>}
          <form onSubmit={submit} className="form-stack">
            {isRegister && (
              <label className="field">
                <span>Full name</span>
                <input name="name" autoComplete="name" required minLength={2} maxLength={80} value={values.name} onChange={update} placeholder="e.g. Alex Morgan" />
              </label>
            )}
            <label className="field">
              <span>Email address</span>
              <input name="email" type="email" autoComplete="email" required maxLength={254} value={values.email} onChange={update} placeholder="you@company.com" />
            </label>
            <label className="field">
              <span>Password</span>
              <input name="password" type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} required minLength={isRegister ? 8 : undefined} value={values.password} onChange={update} placeholder={isRegister ? 'At least 8 characters' : 'Enter your password'} />
            </label>
            <button className="button button-primary auth-submit" type="submit" disabled={submitting}>
              {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
              {!submitting && <Icon name="chevron" size={17} />}
            </button>
          </form>
          <p className="auth-switch">
            {isRegister ? 'Already have an account?' : 'New to CloudOps Desk?'}{' '}
            <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create an account'}</Link>
          </p>
          <p className="auth-safe">Your workspace is protected with secure authentication.</p>
        </div>
      </main>
    </div>
  );
}
