import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  fetchProviders,
  requestPasswordReset,
  resetPassword,
  sanitizeNextUrl
} from '../../services/authService';
import { BrandMarkSvg } from '../../components/Navbar';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isStrongPassword(pw) {
  const val = String(pw || '');
  return (
    val.length >= 8 &&
    val.length <= 128 &&
    /[A-Z]/.test(val) &&
    /[a-z]/.test(val) &&
    /[0-9]/.test(val) &&
    /[^A-Za-z0-9\s]/.test(val)
  );
}

export default function Login() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [view, setView] = useState('login'); // 'login' | 'forgot'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStep, setForgotStep] = useState(1);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [deliveryBanner, setDeliveryBanner] = useState('');

  const [feedback, setFeedback] = useState({ message: '', isSuccess: false });
  const [fieldError, setFieldError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [providers, setProviders] = useState({ google: false, facebook: false, apple: false });

  const nextTarget = sanitizeNextUrl(searchParams.get('next'), '/home');

  useEffect(() => {
    fetchProviders().then(setProviders);
    const reason = searchParams.get('reason');
    const urlError = searchParams.get('error');
    if (reason === 'expired') {
      setFeedback({ message: 'Your session expired. Please sign in again.', isSuccess: false });
    } else if (urlError) {
      setFeedback({ message: urlError, isSuccess: false });
    }
  }, [searchParams]);

  if (isAuthenticated) {
    return <Navigate to={nextTarget} replace />;
  }

  async function handleLoginSubmit(event) {
    event.preventDefault();
    setFeedback({ message: '', isSuccess: false });
    setFieldError('');

    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setFieldError('loginEmail');
      setFeedback({ message: 'Please enter a valid email address.', isSuccess: false });
      return;
    }
    if (!password) {
      setFieldError('loginPassword');
      setFeedback({ message: 'Please enter your password.', isSuccess: false });
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: trimmedEmail, password, rememberMe });
      setFeedback({ message: 'Welcome back! Redirecting to FunFusion Home...', isSuccess: true });
      navigate(nextTarget, { replace: true });
    } catch (err) {
      setFeedback({ message: err.message || 'Invalid email or password.', isSuccess: false });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotRequest(event) {
    event.preventDefault();
    setFeedback({ message: '', isSuccess: false });
    setFieldError('');

    const targetEmail = forgotEmail.trim();
    if (!EMAIL_PATTERN.test(targetEmail)) {
      setFieldError('forgotEmail');
      setFeedback({ message: 'Please enter a valid registered email address.', isSuccess: false });
      return;
    }

    setSubmitting(true);
    try {
      const data = await requestPasswordReset(targetEmail);
      setForgotStep(2);
      if (data.deliveryMode === 'smtp') {
        setDeliveryBanner(
          `Verification code sent to ${targetEmail}. Check your inbox and enter the 6-digit code below.`
        );
      } else if (data.deliveryMode === 'console') {
        setDeliveryBanner(
          'Local development mode: check the FunFusion server terminal for your 6-digit verification code (valid 10 min).'
        );
      } else {
        setDeliveryBanner('Check your configured email/delivery channel for the 6-digit verification code.');
      }
      setFeedback({ message: data.message || 'Verification code generated.', isSuccess: true });
    } catch (err) {
      setFeedback({ message: err.message || 'Could not generate reset code.', isSuccess: false });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotReset(event) {
    event.preventDefault();
    setFeedback({ message: '', isSuccess: false });
    setFieldError('');

    const code = resetCode.trim();
    if (!/^\d{6}$/.test(code)) {
      setFieldError('resetCode');
      setFeedback({ message: 'Please enter the 6-digit verification code.', isSuccess: false });
      return;
    }
    if (!isStrongPassword(newPassword)) {
      setFieldError('resetNewPassword');
      setFeedback({
        message: 'New password must be 8+ chars with uppercase, lowercase, number, and symbol.',
        isSuccess: false
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setFieldError('resetConfirmPassword');
      setFeedback({ message: 'Passwords do not match.', isSuccess: false });
      return;
    }

    setSubmitting(true);
    try {
      const data = await resetPassword({
        email: forgotEmail.trim(),
        code,
        newPassword,
        confirmPassword: confirmNewPassword
      });
      setEmail(forgotEmail.trim());
      setPassword('');
      setResetCode('');
      setNewPassword('');
      setConfirmNewPassword('');
      setForgotStep(1);
      setDeliveryBanner('');
      setView('login');
      setFeedback({ message: data.message || 'Password updated! Please sign in.', isSuccess: true });
    } catch (err) {
      setFeedback({ message: err.message || 'Could not reset password.', isSuccess: false });
    } finally {
      setSubmitting(false);
    }
  }

  function handleSocialClick(provider) {
    setFeedback({ message: '', isSuccess: false });
    const key = provider.toLowerCase();
    if (key === 'google' && providers.google) {
      setSubmitting(true);
      setFeedback({ message: 'Redirecting to Google sign-in...', isSuccess: true });
      window.location.href = '/api/auth/oauth/google';
      return;
    }
    setFeedback({
      message: `${provider} OAuth sign-in requires external provider keys in .env. Please sign in or create an account using your personal email.`,
      isSuccess: false
    });
  }

  return (
    <main className="page-wrapper">
      <section className="login-card" aria-label="FunFusion Authentication">
        <div className="poster-panel" aria-hidden="true">
          <img src="/assets/poster-collage.jpg" alt="Cinematic movie poster collage" className="poster-image" />
          <div className="poster-vignette" />
          <div className="poster-overlay-copy">
            <span className="poster-pill">Movies · Series · Editorial Reviews</span>
            <p className="poster-tagline">Your curated cinema hub, personal watchlist, and spoiler-safe reviews.</p>
          </div>
        </div>

        <div className="auth-panel">
          <div className="auth-container">
            <header className="auth-header">
              <div className="brand-logo" aria-label="FunFusion">
                <span className="brand-mark" aria-hidden="true">
                  <BrandMarkSvg prefix="ff-login" includeRing />
                </span>
                <span>
                  Fun<span className="brand-accent">Fusion</span>
                </span>
              </div>

              <div className="auth-mode-tabs" role="tablist" aria-label="Authentication mode">
                <Link
                  to={`/login${nextTarget !== '/home' ? `?next=${encodeURIComponent(nextTarget)}` : ''}`}
                  role="tab"
                  aria-selected="true"
                  className="mode-tab is-active"
                >
                  Login
                </Link>
                <Link
                  to={`/signup${nextTarget !== '/home' ? `?next=${encodeURIComponent(nextTarget)}` : ''}`}
                  role="tab"
                  aria-selected="false"
                  className="mode-tab"
                >
                  Sign Up
                </Link>
              </div>

              <h1 className="auth-title">{view === 'forgot' ? 'Reset Password' : 'Welcome Back'}</h1>
              <p className="auth-subtitle">
                {view === 'forgot'
                  ? 'Verify your email and choose a new secure password'
                  : 'Sign in to access your movies, watchlist, and reviews'}
              </p>
            </header>

            {feedback.message && (
              <p className={`form-feedback visible${feedback.isSuccess ? ' success' : ''}`} role="alert" aria-live="polite">
                {feedback.message}
              </p>
            )}

            {view === 'login' ? (
              <div className="auth-view is-active">
                <form className="auth-form" onSubmit={handleLoginSubmit} noValidate>
                  <div className="input-group">
                    <label htmlFor="loginEmail" className="field-label">
                      Email address
                    </label>
                    <input
                      type="email"
                      id="loginEmail"
                      name="email"
                      className={`text-input${fieldError === 'loginEmail' ? ' input-error' : ''}`}
                      placeholder="you@example.com"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label htmlFor="loginPassword" className="field-label">
                      Password
                    </label>
                    <div className="password-wrap">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        id="loginPassword"
                        name="password"
                        className={`text-input text-input--password${fieldError === 'loginPassword' ? ' input-error' : ''}`}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="pw-toggle-btn"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword ? 'true' : 'false'}
                        onClick={() => setShowPassword((prev) => !prev)}
                      >
                        {showPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>

                  <div className="form-options-row">
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                      />
                      <span>Remember me</span>
                    </label>
                    <button
                      type="button"
                      className="text-link-btn"
                      onClick={() => {
                        setFeedback({ message: '', isSuccess: false });
                        setFieldError('');
                        setForgotEmail(email.trim());
                        setForgotStep(1);
                        setView('forgot');
                      }}
                    >
                      Forgot password?
                    </button>
                  </div>

                  <button
                    type="submit"
                    className={`primary-btn${submitting ? ' is-loading' : ''}`}
                    disabled={submitting}
                  >
                    <span className="btn-spinner" aria-hidden="true" />
                    <span className="btn-label">{submitting ? 'Signing in...' : 'Login'}</span>
                  </button>
                </form>

                <div className="divider" role="separator" aria-label="or">
                  <span>OR</span>
                </div>

                <div className="social-buttons">
                  <button
                    type="button"
                    className="social-btn"
                    disabled={submitting}
                    onClick={() => handleSocialClick('Google')}
                  >
                    <span className="social-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="18" height="18">
                        <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
                        <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
                        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
                      </svg>
                    </span>
                    <span>Continue With Google</span>
                  </button>

                  <button
                    type="button"
                    className="social-btn"
                    disabled={submitting}
                    onClick={() => handleSocialClick('Facebook')}
                  >
                    <span className="social-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="18" height="18">
                        <circle cx="12" cy="12" r="11" fill="#1877F2" />
                        <path fill="#FFFFFF" d="M13.39 19v-6.38h2.14l.32-2.49h-2.46V8.54c0-.72.2-1.21 1.23-1.21h1.32V5.1c-.23-.03-1.01-.1-1.92-.1-1.9 0-3.2 1.16-3.2 3.29v1.84H8.67v2.49h2.15V19h2.57z" />
                      </svg>
                    </span>
                    <span>Continue With Facebook</span>
                  </button>

                  <button
                    type="button"
                    className="social-btn"
                    disabled={submitting}
                    onClick={() => handleSocialClick('Apple')}
                  >
                    <span className="social-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="#111111">
                        <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
                      </svg>
                    </span>
                    <span>Continue With Apple</span>
                  </button>
                </div>

                <footer className="auth-footer">
                  <span>New to FunFusion?</span>
                  <Link to="/signup" className="signup-link">
                    Create an account
                  </Link>
                </footer>
              </div>
            ) : (
              <div className="auth-view is-active">
                {forgotStep === 1 ? (
                  <form className="auth-form" onSubmit={handleForgotRequest} noValidate>
                    <div className="input-group">
                      <label htmlFor="forgotEmail" className="field-label">
                        Registered email address
                      </label>
                      <input
                        type="email"
                        id="forgotEmail"
                        name="email"
                        className={`text-input${fieldError === 'forgotEmail' ? ' input-error' : ''}`}
                        placeholder="you@example.com"
                        autoComplete="email"
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      className={`primary-btn${submitting ? ' is-loading' : ''}`}
                      disabled={submitting}
                    >
                      <span className="btn-spinner" aria-hidden="true" />
                      <span className="btn-label">{submitting ? 'Sending code...' : 'Send Reset Code'}</span>
                    </button>
                  </form>
                ) : (
                  <form className="auth-form" onSubmit={handleForgotReset} noValidate>
                    {deliveryBanner && <div className="demo-code-banner">{deliveryBanner}</div>}

                    <div className="input-group">
                      <label htmlFor="resetCodeInput" className="field-label">
                        6-digit verification code
                      </label>
                      <input
                        type="text"
                        id="resetCodeInput"
                        name="code"
                        className={`text-input${fieldError === 'resetCode' ? ' input-error' : ''}`}
                        placeholder="Enter 6-digit code"
                        inputMode="numeric"
                        maxLength={6}
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value)}
                        required
                      />
                    </div>

                    <div className="input-group">
                      <label htmlFor="resetNewPassword" className="field-label">
                        New password
                      </label>
                      <div className="password-wrap">
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          id="resetNewPassword"
                          name="newPassword"
                          className={`text-input text-input--password${fieldError === 'resetNewPassword' ? ' input-error' : ''}`}
                          placeholder="Enter new strong password"
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          required
                        />
                        <button
                          type="button"
                          className="pw-toggle-btn"
                          aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                          aria-pressed={showNewPassword ? 'true' : 'false'}
                          onClick={() => setShowNewPassword((prev) => !prev)}
                        >
                          {showNewPassword ? 'Hide' : 'Show'}
                        </button>
                      </div>
                    </div>

                    <div className="input-group">
                      <label htmlFor="resetConfirmPassword" className="field-label">
                        Confirm new password
                      </label>
                      <div className="password-wrap">
                        <input
                          type={showConfirmNewPassword ? 'text' : 'password'}
                          id="resetConfirmPassword"
                          name="confirmPassword"
                          className={`text-input text-input--password${fieldError === 'resetConfirmPassword' ? ' input-error' : ''}`}
                          placeholder="Confirm new password"
                          autoComplete="new-password"
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          required
                        />
                        <button
                          type="button"
                          className="pw-toggle-btn"
                          aria-label={showConfirmNewPassword ? 'Hide password' : 'Show password'}
                          aria-pressed={showConfirmNewPassword ? 'true' : 'false'}
                          onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                        >
                          {showConfirmNewPassword ? 'Hide' : 'Show'}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className={`primary-btn${submitting ? ' is-loading' : ''}`}
                      disabled={submitting}
                    >
                      <span className="btn-spinner" aria-hidden="true" />
                      <span className="btn-label">{submitting ? 'Updating...' : 'Update Password'}</span>
                    </button>
                  </form>
                )}

                <footer className="auth-footer">
                  <span>Remembered your password?</span>
                  <button
                    type="button"
                    className="signup-link"
                    onClick={() => {
                      setFeedback({ message: '', isSuccess: false });
                      setFieldError('');
                      setView('login');
                    }}
                  >
                    Back to Login
                  </button>
                </footer>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
