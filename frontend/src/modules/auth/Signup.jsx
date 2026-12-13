import React, { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { sanitizeNextUrl } from '../../services/authService';
import { BrandMarkSvg } from '../../components/Navbar';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Signup() {
  const { isAuthenticated, signup } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [feedback, setFeedback] = useState({ message: '', isSuccess: false });
  const [fieldError, setFieldError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const nextTarget = sanitizeNextUrl(searchParams.get('next'), '/home');

  const rules = useMemo(
    () => ({
      length: password.length >= 8 && password.length <= 128,
      upper: /[A-Z]/.test(password),
      lower: /[a-z]/.test(password),
      number: /[0-9]/.test(password),
      special: /[^A-Za-z0-9\s]/.test(password)
    }),
    [password]
  );

  const passwordValid = rules.length && rules.upper && rules.lower && rules.number && rules.special;

  if (isAuthenticated) {
    return <Navigate to={nextTarget} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback({ message: '', isSuccess: false });
    setFieldError('');

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setFieldError('signupName');
      setFeedback({ message: 'Please enter your full name (at least 2 characters).', isSuccess: false });
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setFieldError('signupEmail');
      setFeedback({ message: 'Please enter a valid email address.', isSuccess: false });
      return;
    }
    if (!passwordValid) {
      setFieldError('signupPassword');
      setFeedback({
        message: 'Password must be 8+ chars with uppercase, lowercase, number, and symbol.',
        isSuccess: false
      });
      return;
    }
    if (password !== confirmPassword) {
      setFieldError('signupConfirmPassword');
      setFeedback({ message: 'Passwords do not match.', isSuccess: false });
      return;
    }

    setSubmitting(true);
    try {
      await signup({
        fullName: trimmedName,
        email: trimmedEmail,
        password,
        confirmPassword,
        rememberMe: true
      });
      setFeedback({ message: 'Account created! Redirecting to FunFusion Home...', isSuccess: true });
      navigate(nextTarget, { replace: true });
    } catch (err) {
      setFeedback({ message: err.message || 'Could not create account.', isSuccess: false });
    } finally {
      setSubmitting(false);
    }
  }

  const passwordsMatch = Boolean(confirmPassword) && password === confirmPassword;

  return (
    <main className="page-wrapper">
      <section className="login-card" aria-label="FunFusion Registration">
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
                  <BrandMarkSvg prefix="ff-signup" includeRing />
                </span>
                <span>
                  Fun<span className="brand-accent">Fusion</span>
                </span>
              </div>

              <div className="auth-mode-tabs" role="tablist" aria-label="Authentication mode">
                <Link
                  to={`/login${nextTarget !== '/home' ? `?next=${encodeURIComponent(nextTarget)}` : ''}`}
                  role="tab"
                  aria-selected="false"
                  className="mode-tab"
                >
                  Login
                </Link>
                <Link
                  to={`/signup${nextTarget !== '/home' ? `?next=${encodeURIComponent(nextTarget)}` : ''}`}
                  role="tab"
                  aria-selected="true"
                  className="mode-tab is-active"
                >
                  Sign Up
                </Link>
              </div>

              <h1 className="auth-title">Create Account</h1>
              <p className="auth-subtitle">Join FunFusion to unlock movies, watchlists, and critic reviews</p>
            </header>

            {feedback.message && (
              <p className={`form-feedback visible${feedback.isSuccess ? ' success' : ''}`} role="alert" aria-live="polite">
                {feedback.message}
              </p>
            )}

            <div className="auth-view is-active">
              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <div className="input-group">
                  <label htmlFor="signupName" className="field-label">
                    Full name
                  </label>
                  <input
                    type="text"
                    id="signupName"
                    name="fullName"
                    className={`text-input${fieldError === 'signupName' ? ' input-error' : ''}`}
                    placeholder="Alex Mercer"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    minLength={2}
                    maxLength={80}
                  />
                </div>

                <div className="input-group">
                  <label htmlFor="signupEmail" className="field-label">
                    Email address
                  </label>
                  <input
                    type="email"
                    id="signupEmail"
                    name="email"
                    className={`text-input${fieldError === 'signupEmail' ? ' input-error' : ''}`}
                    placeholder="you@example.com"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="input-group">
                  <label htmlFor="signupPassword" className="field-label">
                    Password
                  </label>
                  <div className="password-wrap">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="signupPassword"
                      name="password"
                      className={`text-input text-input--password${fieldError === 'signupPassword' ? ' input-error' : ''}`}
                      placeholder="Create a strong password"
                      autoComplete="new-password"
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

                <ul className="pw-rules" aria-label="Password requirements">
                  <li className={rules.length ? 'is-met' : ''}>8+ chars</li>
                  <li className={rules.upper ? 'is-met' : ''}>Uppercase</li>
                  <li className={rules.lower ? 'is-met' : ''}>Lowercase</li>
                  <li className={rules.number ? 'is-met' : ''}>Number</li>
                  <li className={rules.special ? 'is-met' : ''}>Symbol</li>
                </ul>

                <div className="input-group">
                  <label htmlFor="signupConfirmPassword" className="field-label">
                    Confirm password
                  </label>
                  <div className="password-wrap">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      id="signupConfirmPassword"
                      name="confirmPassword"
                      className={`text-input text-input--password${fieldError === 'signupConfirmPassword' ? ' input-error' : ''}`}
                      placeholder="Re-enter your password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="pw-toggle-btn"
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showConfirmPassword ? 'true' : 'false'}
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                    >
                      {showConfirmPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <p className={`match-hint${passwordsMatch ? ' is-match' : ''}`} aria-live="polite">
                    {confirmPassword ? (passwordsMatch ? 'Passwords match' : 'Passwords do not match') : ''}
                  </p>
                </div>

                <button
                  type="submit"
                  className={`primary-btn${submitting ? ' is-loading' : ''}`}
                  disabled={submitting}
                >
                  <span className="btn-spinner" aria-hidden="true" />
                  <span className="btn-label">{submitting ? 'Creating account...' : 'Create Account'}</span>
                </button>
              </form>

              <footer className="auth-footer">
                <span>Already have an account?</span>
                <Link to="/login" className="signup-link">
                  Login
                </Link>
              </footer>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
