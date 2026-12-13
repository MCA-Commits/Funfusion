import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BrandSvg } from '../components/BrandLogo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { authApi } from '../services/api.js';
import {
  EMAIL_PATTERN,
  evaluatePasswordRules,
  isPasswordValid,
  sanitizeNextUrl
} from '../utils/passwordRules.js';

export function LoginPage({ initialMode = 'login' }) {
  const { login, register, providers } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [mode, setMode] = useState(initialMode);
  const [feedback, setFeedback] = useState({ message: '', isSuccess: false });
  const [busy, setBusy] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginRememberMe, setLoginRememberMe] = useState(false);
  const [loginConnected, setLoginConnected] = useState(false);
  const [loginShowPw, setLoginShowPw] = useState(false);
  const [loginErrorField, setLoginErrorField] = useState('');

  // Signup state
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');
  const [signupShowPw, setSignupShowPw] = useState(false);
  const [signupShowConfirmPw, setSignupShowConfirmPw] = useState(false);
  const [signupConnected, setSignupConnected] = useState(false);
  const [signupErrorField, setSignupErrorField] = useState('');

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStep, setForgotStep] = useState('request'); // 'request' | 'reset'
  const [pendingResetEmail, setPendingResetEmail] = useState('');
  const [demoBannerText, setDemoBannerText] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [resetShowPw, setResetShowPw] = useState(false);
  const [resetShowConfirmPw, setResetShowConfirmPw] = useState(false);
  const [forgotErrorField, setForgotErrorField] = useState('');

  const loginEmailRef = useRef(null);
  const loginPasswordRef = useRef(null);
  const signupNameRef = useRef(null);
  const signupEmailRef = useRef(null);
  const signupPasswordRef = useRef(null);
  const signupConfirmRef = useRef(null);
  const forgotEmailRef = useRef(null);
  const resetCodeRef = useRef(null);
  const resetNewPwRef = useRef(null);
  const resetConfirmPwRef = useRef(null);

  useEffect(() => {
    document.body.classList.add('ff-login-body');
    return () => {
      document.body.classList.remove('ff-login-body');
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('mode') === 'signup' || initialMode === 'signup') {
      setMode('signup');
    } else {
      setMode('login');
    }
    if (params.get('reason') === 'expired') {
      setFeedback({ message: 'Your session expired. Please sign in again.', isSuccess: false });
    } else if (params.get('error')) {
      setFeedback({ message: params.get('error'), isSuccess: false });
    }
  }, [location.search, initialMode]);

  function getPostAuthTarget() {
    const params = new URLSearchParams(location.search);
    return sanitizeNextUrl(params.get('next'), '/home');
  }

  function switchMode(nextMode, preserveFeedback = false) {
    setMode(nextMode);
    if (!preserveFeedback) {
      setFeedback({ message: '', isSuccess: false });
    }
    setLoginErrorField('');
    setSignupErrorField('');
    setForgotErrorField('');
    if (nextMode === 'forgot') {
      setForgotStep('request');
      setDemoBannerText('');
      if (loginEmail.trim()) {
        setForgotEmail(loginEmail.trim());
      }
      window.setTimeout(() => forgotEmailRef.current?.focus(), 0);
    } else if (nextMode === 'signup') {
      window.setTimeout(() => signupNameRef.current?.focus(), 0);
    } else {
      window.setTimeout(() => loginEmailRef.current?.focus(), 0);
    }
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setFeedback({ message: '', isSuccess: false });
    setLoginErrorField('');

    const email = loginEmail.trim();
    if (!EMAIL_PATTERN.test(email)) {
      setLoginErrorField('email');
      setFeedback({ message: 'Please enter a valid email address.', isSuccess: false });
      loginEmailRef.current?.focus();
      return;
    }
    if (!loginPassword) {
      setLoginErrorField('password');
      setFeedback({ message: 'Please enter your password.', isSuccess: false });
      loginPasswordRef.current?.focus();
      return;
    }

    setBusy(true);
    try {
      await login({ email, password: loginPassword, rememberMe: loginRememberMe });
      setLoginConnected(true);
      setFeedback({ message: 'Welcome back! Redirecting to FunFusion Home...', isSuccess: true });
      const target = getPostAuthTarget();
      window.setTimeout(() => navigate(target, { replace: true }), 220);
    } catch (err) {
      setBusy(false);
      setFeedback({ message: err.message || 'Invalid email or password.', isSuccess: false });
    }
  }

  async function handleSignupSubmit(e) {
    e.preventDefault();
    setFeedback({ message: '', isSuccess: false });
    setSignupErrorField('');

    const fullName = signupName.trim();
    const email = signupEmail.trim();

    if (fullName.length < 2) {
      setSignupErrorField('name');
      setFeedback({ message: 'Please enter your full name (at least 2 characters).', isSuccess: false });
      signupNameRef.current?.focus();
      return;
    }
    if (!EMAIL_PATTERN.test(email)) {
      setSignupErrorField('email');
      setFeedback({ message: 'Please enter a valid email address.', isSuccess: false });
      signupEmailRef.current?.focus();
      return;
    }
    if (!isPasswordValid(signupPassword)) {
      setSignupErrorField('password');
      setFeedback({
        message: 'Password must be 8+ chars with uppercase, lowercase, number, and symbol.',
        isSuccess: false
      });
      signupPasswordRef.current?.focus();
      return;
    }
    if (signupPassword !== signupConfirmPassword) {
      setSignupErrorField('confirm');
      setFeedback({ message: 'Passwords do not match.', isSuccess: false });
      signupConfirmRef.current?.focus();
      return;
    }

    setBusy(true);
    try {
      await register({
        fullName,
        email,
        password: signupPassword,
        confirmPassword: signupConfirmPassword,
        rememberMe: true
      });
      setSignupConnected(true);
      setFeedback({ message: 'Account created! Redirecting to FunFusion Home...', isSuccess: true });
      const target = getPostAuthTarget();
      window.setTimeout(() => navigate(target, { replace: true }), 220);
    } catch (err) {
      setBusy(false);
      setFeedback({ message: err.message || 'Could not create account.', isSuccess: false });
    }
  }

  async function handleForgotRequest(e) {
    e.preventDefault();
    setFeedback({ message: '', isSuccess: false });
    setForgotErrorField('');

    const email = forgotEmail.trim();
    if (!EMAIL_PATTERN.test(email)) {
      setForgotErrorField('forgotEmail');
      setFeedback({ message: 'Please enter a valid registered email address.', isSuccess: false });
      forgotEmailRef.current?.focus();
      return;
    }

    setBusy(true);
    try {
      const data = await authApi.forgotPassword({ email });
      setPendingResetEmail(email);
      setForgotStep('reset');
      if (data.deliveryMode === 'smtp') {
        setDemoBannerText(
          `Verification code sent to ${email}. Check your inbox and enter the 6-digit code below.`
        );
      } else if (data.deliveryMode === 'console') {
        setDemoBannerText(
          'Local development mode: check the FunFusion server terminal for your 6-digit verification code (valid 10 min).'
        );
      } else {
        setDemoBannerText(
          'Check your configured email/delivery channel for the 6-digit verification code.'
        );
      }
      setFeedback({ message: data.message || 'Verification code generated.', isSuccess: true });
      window.setTimeout(() => resetCodeRef.current?.focus(), 0);
    } catch (err) {
      setFeedback({ message: err.message || 'Could not generate reset code.', isSuccess: false });
    } finally {
      setBusy(false);
    }
  }

  async function handleResetSubmit(e) {
    e.preventDefault();
    setFeedback({ message: '', isSuccess: false });
    setForgotErrorField('');

    const code = resetCode.trim();
    if (!/^\d{6}$/.test(code)) {
      setForgotErrorField('code');
      setFeedback({ message: 'Please enter the 6-digit verification code.', isSuccess: false });
      resetCodeRef.current?.focus();
      return;
    }
    if (!isPasswordValid(resetNewPassword)) {
      setForgotErrorField('newPassword');
      setFeedback({
        message: 'New password must be 8+ chars with uppercase, lowercase, number, and symbol.',
        isSuccess: false
      });
      resetNewPwRef.current?.focus();
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setForgotErrorField('confirmPassword');
      setFeedback({ message: 'Passwords do not match.', isSuccess: false });
      resetConfirmPwRef.current?.focus();
      return;
    }

    setBusy(true);
    try {
      const targetEmail = pendingResetEmail || forgotEmail.trim();
      const data = await authApi.resetPassword({
        email: targetEmail,
        code,
        newPassword: resetNewPassword,
        confirmPassword: resetConfirmPassword
      });
      setResetCode('');
      setResetNewPassword('');
      setResetConfirmPassword('');
      if (targetEmail) setLoginEmail(targetEmail);
      switchMode('login', true);
      setFeedback({ message: data.message || 'Password updated! Please sign in.', isSuccess: true });
      window.setTimeout(() => loginPasswordRef.current?.focus(), 0);
    } catch (err) {
      setFeedback({ message: err.message || 'Could not reset password.', isSuccess: false });
    } finally {
      setBusy(false);
    }
  }

  function handleSocialClick(provider) {
    setFeedback({ message: '', isSuccess: false });
    if (provider === 'Google' && providers.google) {
      setBusy(true);
      setFeedback({ message: 'Redirecting to Google sign-in...', isSuccess: true });
      window.location.href = '/api/auth/oauth/google';
      return;
    }
    setFeedback({
      message: `${provider} OAuth sign-in requires external provider keys in .env. Please sign in or create an account using your personal email.`,
      isSuccess: false
    });
  }

  const pwRules = evaluatePasswordRules(signupPassword);
  const passwordsMatch = signupConfirmPassword && signupPassword === signupConfirmPassword;

  const titleText =
    mode === 'signup' ? 'Create Account' : mode === 'forgot' ? 'Reset Password' : 'Welcome Back';
  const subtitleText =
    mode === 'signup'
      ? 'Join FunFusion to unlock movies, watchlists, and critic reviews'
      : mode === 'forgot'
      ? 'Verify your email and choose a new secure password'
      : 'Sign in to access your movies, watchlist, and reviews';

  return (
    <main className="page-wrapper ff-login-page">
      <section className="login-card" aria-label="FunFusion Authentication">
        <div className="poster-panel" aria-hidden="true">
          <img
            src="/assets/poster-collage.jpg"
            alt="Cinematic movie poster collage"
            className="poster-image"
          />
          <div className="poster-vignette" />
          <div className="poster-overlay-copy">
            <span className="poster-pill">Movies · Series · Editorial Reviews</span>
            <p className="poster-tagline">
              Your curated cinema hub, personal watchlist, and spoiler-safe reviews.
            </p>
          </div>
        </div>

        <div className="auth-panel">
          <div className="auth-container">
            <header className="auth-header">
              <div className="brand-logo" aria-label="FunFusion">
                <span className="brand-mark" aria-hidden="true">
                  <BrandSvg prefix="ff-login" includeRing={true} />
                </span>
                <span>
                  Fun<span className="brand-accent">Fusion</span>
                </span>
              </div>

              <div className="auth-mode-tabs" role="tablist" aria-label="Authentication mode">
                <button
                  type="button"
                  role="tab"
                  className={`mode-tab${mode === 'login' || mode === 'forgot' ? ' is-active' : ''}`}
                  aria-selected={mode === 'login' || mode === 'forgot' ? 'true' : 'false'}
                  onClick={() => switchMode('login')}
                >
                  Login
                </button>
                <button
                  type="button"
                  role="tab"
                  className={`mode-tab${mode === 'signup' ? ' is-active' : ''}`}
                  aria-selected={mode === 'signup' ? 'true' : 'false'}
                  onClick={() => switchMode('signup')}
                >
                  Sign Up
                </button>
              </div>

              <h1 className="auth-title">{titleText}</h1>
              <p className="auth-subtitle">{subtitleText}</p>
            </header>

            <p
              className={`form-feedback${feedback.message ? ' visible' : ''}${
                feedback.isSuccess ? ' success' : ''
              }`}
              role="alert"
              aria-live="polite"
            >
              {feedback.message}
            </p>

            {/* LOGIN VIEW */}
            <div className={`auth-view${mode === 'login' ? ' is-active' : ''}`} hidden={mode !== 'login'}>
              <form className="auth-form" onSubmit={handleLoginSubmit} noValidate>
                <div className="input-group">
                  <label htmlFor="loginEmail" className="field-label">
                    Email address
                  </label>
                  <input
                    ref={loginEmailRef}
                    type="email"
                    id="loginEmail"
                    name="email"
                    className={`text-input${loginErrorField === 'email' ? ' input-error' : ''}`}
                    placeholder="you@example.com"
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="input-group">
                  <label htmlFor="loginPassword" className="field-label">
                    Password
                  </label>
                  <div className="password-wrap">
                    <input
                      ref={loginPasswordRef}
                      type={loginShowPw ? 'text' : 'password'}
                      id="loginPassword"
                      name="password"
                      className={`text-input text-input--password${
                        loginErrorField === 'password' ? ' input-error' : ''
                      }`}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="pw-toggle-btn"
                      aria-label={loginShowPw ? 'Hide password' : 'Show password'}
                      aria-pressed={loginShowPw ? 'true' : 'false'}
                      onClick={() => setLoginShowPw((v) => !v)}
                    >
                      {loginShowPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <div className="form-options-row">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      id="loginRememberMe"
                      name="rememberMe"
                      checked={loginRememberMe}
                      onChange={(e) => setLoginRememberMe(e.target.checked)}
                    />
                    <span>Remember me</span>
                  </label>
                  <button
                    type="button"
                    className="text-link-btn"
                    onClick={() => switchMode('forgot')}
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  className={`primary-btn${busy && mode === 'login' ? ' is-loading' : ''}${
                    loginConnected ? ' connected' : ''
                  }`}
                  disabled={busy}
                >
                  <span className="btn-spinner" aria-hidden="true" />
                  <span className="btn-label">
                    {loginConnected ? 'Signed In ✓' : busy && mode === 'login' ? 'Signing in...' : 'Login'}
                  </span>
                </button>
              </form>

              <div className="divider" role="separator" aria-label="or">
                <span>OR</span>
              </div>

              <div className="social-buttons">
                <button
                  type="button"
                  className="social-btn"
                  disabled={busy}
                  onClick={() => handleSocialClick('Google')}
                >
                  <span className="social-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="18" height="18">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                      />
                    </svg>
                  </span>
                  <span>Continue With Google</span>
                </button>

                <button
                  type="button"
                  className="social-btn"
                  disabled={busy}
                  onClick={() => handleSocialClick('Facebook')}
                >
                  <span className="social-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="18" height="18">
                      <circle cx="12" cy="12" r="11" fill="#1877F2" />
                      <path
                        fill="#FFFFFF"
                        d="M13.39 19v-6.38h2.14l.32-2.49h-2.46V8.54c0-.72.2-1.21 1.23-1.21h1.32V5.1c-.23-.03-1.01-.1-1.92-.1-1.9 0-3.2 1.16-3.2 3.29v1.84H8.67v2.49h2.15V19h2.57z"
                      />
                    </svg>
                  </span>
                  <span>Continue With Facebook</span>
                </button>

                <button
                  type="button"
                  className="social-btn"
                  disabled={busy}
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
                <button type="button" className="signup-link" onClick={() => switchMode('signup')}>
                  Create an account
                </button>
              </footer>
            </div>

            {/* SIGN UP VIEW */}
            <div className={`auth-view${mode === 'signup' ? ' is-active' : ''}`} hidden={mode !== 'signup'}>
              <form className="auth-form" onSubmit={handleSignupSubmit} noValidate>
                <div className="input-group">
                  <label htmlFor="signupName" className="field-label">
                    Full name
                  </label>
                  <input
                    ref={signupNameRef}
                    type="text"
                    id="signupName"
                    name="fullName"
                    className={`text-input${signupErrorField === 'name' ? ' input-error' : ''}`}
                    placeholder="Alex Mercer"
                    autoComplete="name"
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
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
                    ref={signupEmailRef}
                    type="email"
                    id="signupEmail"
                    name="email"
                    className={`text-input${signupErrorField === 'email' ? ' input-error' : ''}`}
                    placeholder="you@example.com"
                    autoComplete="email"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="input-group">
                  <label htmlFor="signupPassword" className="field-label">
                    Password
                  </label>
                  <div className="password-wrap">
                    <input
                      ref={signupPasswordRef}
                      type={signupShowPw ? 'text' : 'password'}
                      id="signupPassword"
                      name="password"
                      className={`text-input text-input--password${
                        signupErrorField === 'password' ? ' input-error' : ''
                      }`}
                      placeholder="Create a strong password"
                      autoComplete="new-password"
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="pw-toggle-btn"
                      aria-label={signupShowPw ? 'Hide password' : 'Show password'}
                      aria-pressed={signupShowPw ? 'true' : 'false'}
                      onClick={() => setSignupShowPw((v) => !v)}
                    >
                      {signupShowPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <ul className="pw-rules" aria-label="Password requirements">
                  <li className={pwRules.length ? 'is-met' : ''}>8+ chars</li>
                  <li className={pwRules.upper ? 'is-met' : ''}>Uppercase</li>
                  <li className={pwRules.lower ? 'is-met' : ''}>Lowercase</li>
                  <li className={pwRules.number ? 'is-met' : ''}>Number</li>
                  <li className={pwRules.special ? 'is-met' : ''}>Symbol</li>
                </ul>

                <div className="input-group">
                  <label htmlFor="signupConfirmPassword" className="field-label">
                    Confirm password
                  </label>
                  <div className="password-wrap">
                    <input
                      ref={signupConfirmRef}
                      type={signupShowConfirmPw ? 'text' : 'password'}
                      id="signupConfirmPassword"
                      name="confirmPassword"
                      className={`text-input text-input--password${
                        signupErrorField === 'confirm' ? ' input-error' : ''
                      }`}
                      placeholder="Re-enter your password"
                      autoComplete="new-password"
                      value={signupConfirmPassword}
                      onChange={(e) => setSignupConfirmPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="pw-toggle-btn"
                      aria-label={signupShowConfirmPw ? 'Hide password' : 'Show password'}
                      aria-pressed={signupShowConfirmPw ? 'true' : 'false'}
                      onClick={() => setSignupShowConfirmPw((v) => !v)}
                    >
                      {signupShowConfirmPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <p
                    className={`match-hint${passwordsMatch ? ' is-match' : ''}`}
                    aria-live="polite"
                  >
                    {signupConfirmPassword
                      ? passwordsMatch
                        ? 'Passwords match'
                        : 'Passwords do not match'
                      : ''}
                  </p>
                </div>

                <button
                  type="submit"
                  className={`primary-btn${busy && mode === 'signup' ? ' is-loading' : ''}${
                    signupConnected ? ' connected' : ''
                  }`}
                  disabled={busy}
                >
                  <span className="btn-spinner" aria-hidden="true" />
                  <span className="btn-label">
                    {signupConnected
                      ? 'Account Created ✓'
                      : busy && mode === 'signup'
                      ? 'Creating account...'
                      : 'Create Account'}
                  </span>
                </button>
              </form>

              <footer className="auth-footer">
                <span>Already have an account?</span>
                <button type="button" className="signup-link" onClick={() => switchMode('login')}>
                  Login
                </button>
              </footer>
            </div>

            {/* FORGOT PASSWORD VIEW */}
            <div className={`auth-view${mode === 'forgot' ? ' is-active' : ''}`} hidden={mode !== 'forgot'}>
              <form
                className="auth-form"
                hidden={forgotStep !== 'request'}
                onSubmit={handleForgotRequest}
                noValidate
              >
                <div className="input-group">
                  <label htmlFor="forgotEmail" className="field-label">
                    Registered email address
                  </label>
                  <input
                    ref={forgotEmailRef}
                    type="email"
                    id="forgotEmail"
                    name="email"
                    className={`text-input${forgotErrorField === 'forgotEmail' ? ' input-error' : ''}`}
                    placeholder="you@example.com"
                    autoComplete="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className={`primary-btn${busy && mode === 'forgot' ? ' is-loading' : ''}`}
                  disabled={busy}
                >
                  <span className="btn-spinner" aria-hidden="true" />
                  <span className="btn-label">
                    {busy && mode === 'forgot' ? 'Sending code...' : 'Send Reset Code'}
                  </span>
                </button>
              </form>

              <form
                className="auth-form"
                hidden={forgotStep !== 'reset'}
                onSubmit={handleResetSubmit}
                noValidate
              >
                {demoBannerText && <div className="demo-code-banner">{demoBannerText}</div>}

                <div className="input-group">
                  <label htmlFor="resetCodeInput" className="field-label">
                    6-digit verification code
                  </label>
                  <input
                    ref={resetCodeRef}
                    type="text"
                    id="resetCodeInput"
                    name="code"
                    className={`text-input${forgotErrorField === 'code' ? ' input-error' : ''}`}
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
                      ref={resetNewPwRef}
                      type={resetShowPw ? 'text' : 'password'}
                      id="resetNewPassword"
                      name="newPassword"
                      className={`text-input text-input--password${
                        forgotErrorField === 'newPassword' ? ' input-error' : ''
                      }`}
                      placeholder="Enter new strong password"
                      autoComplete="new-password"
                      value={resetNewPassword}
                      onChange={(e) => setResetNewPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="pw-toggle-btn"
                      aria-label={resetShowPw ? 'Hide password' : 'Show password'}
                      aria-pressed={resetShowPw ? 'true' : 'false'}
                      onClick={() => setResetShowPw((v) => !v)}
                    >
                      {resetShowPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <div className="input-group">
                  <label htmlFor="resetConfirmPassword" className="field-label">
                    Confirm new password
                  </label>
                  <div className="password-wrap">
                    <input
                      ref={resetConfirmPwRef}
                      type={resetShowConfirmPw ? 'text' : 'password'}
                      id="resetConfirmPassword"
                      name="confirmPassword"
                      className={`text-input text-input--password${
                        forgotErrorField === 'confirmPassword' ? ' input-error' : ''
                      }`}
                      placeholder="Confirm new password"
                      autoComplete="new-password"
                      value={resetConfirmPassword}
                      onChange={(e) => setResetConfirmPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="pw-toggle-btn"
                      aria-label={resetShowConfirmPw ? 'Hide password' : 'Show password'}
                      aria-pressed={resetShowConfirmPw ? 'true' : 'false'}
                      onClick={() => setResetShowConfirmPw((v) => !v)}
                    >
                      {resetShowConfirmPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className={`primary-btn${busy && mode === 'forgot' ? ' is-loading' : ''}`}
                  disabled={busy}
                >
                  <span className="btn-spinner" aria-hidden="true" />
                  <span className="btn-label">
                    {busy && mode === 'forgot' ? 'Updating...' : 'Update Password'}
                  </span>
                </button>
              </form>

              <footer className="auth-footer">
                <span>Remembered your password?</span>
                <button type="button" className="signup-link" onClick={() => switchMode('login')}>
                  Back to Login
                </button>
              </footer>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
