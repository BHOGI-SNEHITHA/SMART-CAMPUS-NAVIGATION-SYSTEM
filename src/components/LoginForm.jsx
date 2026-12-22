import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Compass,
} from 'lucide-react';
import AitamLogo from './AitamLogo.jsx';
import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';

export default function LoginForm({
  roleTitle,
  idLabel,
  idPlaceholder,
  idIcon: IdIcon,
  heading,
  subheading,
  asideTitle,
  asideDescription,
  asideHighlights = [],
  switchLabel,
  switchLinkText,
  switchTo,
  adminPanelLink = false,
  onSubmitCredentials,
}) {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedId = userId.trim();
    if (!trimmedId || !password) {
      setError(`Please enter both your ${idLabel} and password.`);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitCredentials(trimmedId, password);
    } catch (err) {
      setError(err?.message || 'Unable to sign in. Please verify your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <Navbar showTopStrip={false} />

      <main className="auth-main">
        <div className="auth-shell">
          <aside className="auth-aside">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <AitamLogo size={46} variant="dark" />
                <div>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.02rem', color: '#fff' }}>
                    AITAM Smart Campus
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'rgba(219,234,254,0.85)' }}>
                    {roleTitle}
                  </div>
                </div>
              </div>

              <div className="auth-aside-photo-wrap">
                <img
                  src="/images/aitam-campus.jpg"
                  alt="Aditya Institute of Technology and Management campus building"
                  className="auth-aside-photo"
                />
              </div>

              <h2 className="auth-aside-title">{asideTitle}</h2>
              <p className="auth-aside-text">{asideDescription}</p>
            </div>

            <div>
              <ul className="auth-aside-list">
                {asideHighlights.map((item) => (
                  <li key={item}>
                    <CheckCircle2 size={17} style={{ color: '#93c5fd', flexShrink: 0 }} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div
                style={{
                  marginTop: '1.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  fontSize: '0.78rem',
                  color: 'rgba(219,234,254,0.8)',
                }}
              >
                <ShieldCheck size={15} />
                <span>Protected by database-backed session authentication</span>
              </div>
            </div>
          </aside>

          <section className="auth-form-pane">
            <Link to="/" className="auth-back-link">
              <ArrowLeft size={16} />
              <span>Back to Homepage</span>
            </Link>

            <div className="auth-brand-top">
              <AitamLogo size={72} variant="light" />
              <div className="auth-form-header" style={{ marginBottom: 0 }}>
                <h1>{heading}</h1>
                <p>{subheading}</p>
              </div>
            </div>

            {error && (
              <div className="alert-error" role="alert" style={{ marginBottom: '1.1rem' }}>
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="form-stack" noValidate>
              <div className="form-group">
                <label htmlFor="login-user-id" className="form-label">
                  {idLabel}
                </label>
                <div className="input-wrapper">
                  <span className="input-icon">
                    <IdIcon size={17} />
                  </span>
                  <input
                    id="login-user-id"
                    name="userId"
                    type="text"
                    className="form-input"
                    placeholder={idPlaceholder}
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="login-password" className="form-label">
                  Password
                </label>
                <div className="input-wrapper">
                  <span className="input-icon">
                    <Lock size={17} />
                  </span>
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    className="form-input has-trailing"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="input-action-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-lg btn-block"
                disabled={submitting}
                style={{ marginTop: '0.35rem' }}
              >
                {submitting ? (
                  <>
                    <span className="spinner spinner-sm" aria-hidden="true" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <span>Enter Portal</span>
                )}
              </button>
            </form>

            <div className="auth-divider"><span>or</span></div>

            <Link to="/navigate" className="btn btn-secondary btn-lg btn-block auth-quick-nav-btn">
              <Compass size={18} />
              <span>Skip Login — Quick Navigation</span>
            </Link>

            {adminPanelLink && (
              <div
                style={{
                  marginTop: '1.1rem',
                  padding: '0.85rem 1rem',
                  borderRadius: '0.65rem',
                  background: '#F0F7FF',
                  border: '1px solid #BFDBFE',
                  textAlign: 'center',
                  fontSize: '0.9rem',
                  color: 'var(--navy-900)',
                }}
              >
                Administrator?{' '}
                <Link
                  to="/admin/login"
                  style={{ fontWeight: 700, color: '#1554A1', textDecoration: 'underline' }}
                >
                  Open Admin Panel
                </Link>
              </div>
            )}

            <div className="auth-switch-row">
              {switchLabel}{' '}
              <Link to={switchTo}>{switchLinkText}</Link>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
