(function () {
  'use strict';

  var DEFAULT_HOME_URL = '../home/index.html';
  var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var sessionApi = window.FunFusionSession;

  var authTitle = document.getElementById('authTitle');
  var authSubtitle = document.getElementById('authSubtitle');
  var formFeedback = document.getElementById('formFeedback');
  var tabLogin = document.getElementById('tabLogin');
  var tabSignup = document.getElementById('tabSignup');

  var loginView = document.getElementById('loginView');
  var signupView = document.getElementById('signupView');
  var forgotView = document.getElementById('forgotView');

  var loginForm = document.getElementById('loginForm');
  var loginEmail = document.getElementById('loginEmail');
  var loginPassword = document.getElementById('loginPassword');
  var loginRememberMe = document.getElementById('loginRememberMe');
  var loginSubmitBtn = document.getElementById('loginSubmitBtn');
  var forgotPasswordBtn = document.getElementById('forgotPasswordBtn');
  var socialButtons = document.querySelectorAll('.social-btn');

  var signupForm = document.getElementById('signupForm');
  var signupName = document.getElementById('signupName');
  var signupEmail = document.getElementById('signupEmail');
  var signupPassword = document.getElementById('signupPassword');
  var signupConfirmPassword = document.getElementById('signupConfirmPassword');
  var signupPwRules = document.getElementById('signupPwRules');
  var signupMatchHint = document.getElementById('signupMatchHint');
  var signupSubmitBtn = document.getElementById('signupSubmitBtn');

  var forgotRequestForm = document.getElementById('forgotRequestForm');
  var forgotEmail = document.getElementById('forgotEmail');
  var forgotRequestBtn = document.getElementById('forgotRequestBtn');
  var forgotResetForm = document.getElementById('forgotResetForm');
  var demoCodeBanner = document.getElementById('demoCodeBanner');
  var resetCodeInput = document.getElementById('resetCodeInput');
  var resetNewPassword = document.getElementById('resetNewPassword');
  var resetConfirmPassword = document.getElementById('resetConfirmPassword');
  var resetSubmitBtn = document.getElementById('resetSubmitBtn');

  var currentMode = 'login';
  var pendingResetEmail = '';

  function getPostAuthTarget() {
    var nextParam = '';
    try {
      nextParam = new URLSearchParams(window.location.search).get('next') || '';
    } catch (_) {
      nextParam = '';
    }
    if (sessionApi && typeof sessionApi.sanitizeNextUrl === 'function') {
      return sessionApi.sanitizeNextUrl(nextParam, DEFAULT_HOME_URL);
    }
    return DEFAULT_HOME_URL;
  }

  function showFeedback(message, isSuccess) {
    if (!formFeedback) return;
    formFeedback.textContent = message;
    formFeedback.classList.add('visible');
    formFeedback.classList.toggle('success', Boolean(isSuccess));
  }

  function clearFeedback() {
    if (!formFeedback) return;
    formFeedback.textContent = '';
    formFeedback.classList.remove('visible', 'success');
    document.querySelectorAll('.text-input.input-error').forEach(function (el) {
      el.classList.remove('input-error');
    });
  }

  function setButtonLoading(button, isLoading, loadingText, defaultText) {
    if (!button) return;
    button.disabled = Boolean(isLoading);
    button.classList.toggle('is-loading', Boolean(isLoading));
    var label = button.querySelector('.btn-label');
    if (label) {
      label.textContent = isLoading ? loadingText : defaultText;
    }
  }

  function setAllAuthButtonsDisabled(disabled) {
    [loginSubmitBtn, signupSubmitBtn, forgotRequestBtn, resetSubmitBtn].forEach(function (btn) {
      if (btn) btn.disabled = Boolean(disabled);
    });
    socialButtons.forEach(function (btn) {
      btn.disabled = Boolean(disabled);
    });
  }

  function switchMode(mode, preserveFeedback) {
    currentMode = mode;
    if (!preserveFeedback) {
      clearFeedback();
    }

    var views = [
      { key: 'login', el: loginView },
      { key: 'signup', el: signupView },
      { key: 'forgot', el: forgotView }
    ];
    views.forEach(function (v) {
      if (!v.el) return;
      var active = v.key === mode;
      v.el.hidden = !active;
      v.el.classList.toggle('is-active', active);
    });

    if (tabLogin && tabSignup) {
      var isLoginTab = mode === 'login' || mode === 'forgot';
      tabLogin.classList.toggle('is-active', isLoginTab);
      tabLogin.setAttribute('aria-selected', isLoginTab ? 'true' : 'false');
      tabSignup.classList.toggle('is-active', mode === 'signup');
      tabSignup.setAttribute('aria-selected', mode === 'signup' ? 'true' : 'false');
    }

    if (mode === 'signup') {
      authTitle.textContent = 'Create Account';
      authSubtitle.textContent = 'Join FunFusion to unlock movies, watchlists, and critic reviews';
      if (signupName) signupName.focus();
    } else if (mode === 'forgot') {
      authTitle.textContent = 'Reset Password';
      authSubtitle.textContent = 'Verify your email and choose a new secure password';
      if (forgotRequestForm) forgotRequestForm.hidden = false;
      if (forgotResetForm) forgotResetForm.hidden = true;
      if (demoCodeBanner) demoCodeBanner.hidden = true;
      if (forgotEmail) {
        if (loginEmail && loginEmail.value.trim()) {
          forgotEmail.value = loginEmail.value.trim();
        }
        forgotEmail.focus();
      }
    } else {
      authTitle.textContent = 'Welcome Back';
      authSubtitle.textContent = 'Sign in to access your movies, watchlist, and reviews';
      if (loginEmail) loginEmail.focus();
    }
  }

  function evaluatePasswordRules(pw) {
    var val = String(pw || '');
    return {
      length: val.length >= 8 && val.length <= 128,
      upper: /[A-Z]/.test(val),
      lower: /[a-z]/.test(val),
      number: /[0-9]/.test(val),
      special: /[^A-Za-z0-9\s]/.test(val)
    };
  }

  function isPasswordValid(pw) {
    var rules = evaluatePasswordRules(pw);
    return rules.length && rules.upper && rules.lower && rules.number && rules.special;
  }

  function updatePasswordChecklist() {
    if (!signupPwRules || !signupPassword) return;
    var rules = evaluatePasswordRules(signupPassword.value);
    Object.keys(rules).forEach(function (key) {
      var item = signupPwRules.querySelector('[data-rule="' + key + '"]');
      if (item) {
        item.classList.toggle('is-met', rules[key]);
      }
    });
  }

  function updatePasswordMatchHint() {
    if (!signupMatchHint || !signupPassword || !signupConfirmPassword) return;
    var pw = signupPassword.value;
    var confirm = signupConfirmPassword.value;
    if (!confirm) {
      signupMatchHint.textContent = '';
      signupMatchHint.classList.remove('is-match');
      return;
    }
    if (pw === confirm) {
      signupMatchHint.textContent = 'Passwords match';
      signupMatchHint.classList.add('is-match');
    } else {
      signupMatchHint.textContent = 'Passwords do not match';
      signupMatchHint.classList.remove('is-match');
    }
  }

  function apiPost(endpoint, payload) {
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') {
      return Promise.reject(new Error('Please start the FunFusion server (npm start) to sign in or register.'));
    }
    return fetch(endpoint, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {})
    }).then(function (res) {
      return res.json().catch(function () {
        return {};
      }).then(function (data) {
        if (!res.ok || data.ok === false) {
          var retryNote =
            res.status === 429 && data.retryAfterSeconds && (!data.error || data.error.indexOf(String(data.retryAfterSeconds)) === -1)
              ? ' (Wait ' + data.retryAfterSeconds + 's)'
              : '';
          throw new Error((data.error || 'Authentication request failed.') + retryNote);
        }
        return data;
      });
    });
  }

  function completeAuthentication(data, mode) {
    if (sessionApi && data && data.user) {
      sessionApi.setSession({
        id: data.user.id,
        email: data.user.email,
        name: data.user.fullName,
        provider: (data.session && data.session.provider) || data.user.provider || 'Email',
        mode: mode === 'signup' ? 'signup' : 'signin',
        rememberMe: Boolean(data.session && data.session.rememberMe),
        expiresAt: data.session && data.session.expiresAt
      });
    }
    var target = getPostAuthTarget();
    window.setTimeout(function () {
      window.location.replace(target);
    }, 250);
  }

  // Password show/hide toggles
  document.addEventListener('click', function (event) {
    var toggleBtn = event.target.closest('[data-toggle-password]');
    if (toggleBtn) {
      var inputId = toggleBtn.getAttribute('data-toggle-password');
      var input = document.getElementById(inputId);
      if (!input) return;
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      toggleBtn.textContent = show ? 'Hide' : 'Show';
      toggleBtn.setAttribute('aria-pressed', show ? 'true' : 'false');
      toggleBtn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      return;
    }

    var modeBtn = event.target.closest('[data-mode], [data-switch-mode]');
    if (modeBtn) {
      var nextMode = modeBtn.getAttribute('data-mode') || modeBtn.getAttribute('data-switch-mode');
      if (nextMode) switchMode(nextMode);
    }
  });

  if (forgotPasswordBtn) {
    forgotPasswordBtn.addEventListener('click', function () {
      switchMode('forgot');
    });
  }

  if (signupPassword) {
    signupPassword.addEventListener('input', function () {
      updatePasswordChecklist();
      updatePasswordMatchHint();
    });
  }

  if (signupConfirmPassword) {
    signupConfirmPassword.addEventListener('input', updatePasswordMatchHint);
  }

  // Login submit
  if (loginForm) {
    loginForm.addEventListener('submit', function (event) {
      event.preventDefault();
      clearFeedback();

      var email = loginEmail.value.trim();
      var password = loginPassword.value;
      var rememberMe = Boolean(loginRememberMe && loginRememberMe.checked);

      if (!EMAIL_PATTERN.test(email)) {
        loginEmail.classList.add('input-error');
        showFeedback('Please enter a valid email address.');
        loginEmail.focus();
        return;
      }

      if (!password) {
        loginPassword.classList.add('input-error');
        showFeedback('Please enter your password.');
        loginPassword.focus();
        return;
      }

      setAllAuthButtonsDisabled(true);
      setButtonLoading(loginSubmitBtn, true, 'Signing in...', 'Login');

      apiPost('/api/auth/login', {
        email: email,
        password: password,
        rememberMe: rememberMe
      })
        .then(function (data) {
          loginSubmitBtn.classList.add('connected');
          setButtonLoading(loginSubmitBtn, false, 'Signing in...', 'Signed In ✓');
          showFeedback('Welcome back! Redirecting to FunFusion Home...', true);
          completeAuthentication(data, 'signin');
        })
        .catch(function (err) {
          setAllAuthButtonsDisabled(false);
          setButtonLoading(loginSubmitBtn, false, 'Signing in...', 'Login');
          showFeedback(err.message || 'Invalid email or password.');
        });
    });
  }

  // Sign Up submit
  if (signupForm) {
    signupForm.addEventListener('submit', function (event) {
      event.preventDefault();
      clearFeedback();

      var fullName = signupName.value.trim();
      var email = signupEmail.value.trim();
      var password = signupPassword.value;
      var confirmPassword = signupConfirmPassword.value;

      if (fullName.length < 2) {
        signupName.classList.add('input-error');
        showFeedback('Please enter your full name (at least 2 characters).');
        signupName.focus();
        return;
      }

      if (!EMAIL_PATTERN.test(email)) {
        signupEmail.classList.add('input-error');
        showFeedback('Please enter a valid email address.');
        signupEmail.focus();
        return;
      }

      if (!isPasswordValid(password)) {
        signupPassword.classList.add('input-error');
        showFeedback('Password must be 8+ chars with uppercase, lowercase, number, and symbol.');
        signupPassword.focus();
        return;
      }

      if (password !== confirmPassword) {
        signupConfirmPassword.classList.add('input-error');
        showFeedback('Passwords do not match.');
        signupConfirmPassword.focus();
        return;
      }

      setAllAuthButtonsDisabled(true);
      setButtonLoading(signupSubmitBtn, true, 'Creating account...', 'Create Account');

      apiPost('/api/auth/register', {
        fullName: fullName,
        email: email,
        password: password,
        confirmPassword: confirmPassword,
        rememberMe: true
      })
        .then(function (data) {
          signupSubmitBtn.classList.add('connected');
          setButtonLoading(signupSubmitBtn, false, 'Creating account...', 'Account Created ✓');
          showFeedback('Account created! Redirecting to FunFusion Home...', true);
          completeAuthentication(data, 'signup');
        })
        .catch(function (err) {
          setAllAuthButtonsDisabled(false);
          setButtonLoading(signupSubmitBtn, false, 'Creating account...', 'Create Account');
          showFeedback(err.message || 'Could not create account.');
        });
    });
  }

  // Forgot Password Step 1: Request Code
  if (forgotRequestForm) {
    forgotRequestForm.addEventListener('submit', function (event) {
      event.preventDefault();
      clearFeedback();

      var email = forgotEmail.value.trim();
      if (!EMAIL_PATTERN.test(email)) {
        forgotEmail.classList.add('input-error');
        showFeedback('Please enter a valid registered email address.');
        forgotEmail.focus();
        return;
      }

      setAllAuthButtonsDisabled(true);
      setButtonLoading(forgotRequestBtn, true, 'Sending code...', 'Send Reset Code');

      apiPost('/api/auth/forgot-password', { email: email })
        .then(function (data) {
          pendingResetEmail = email;
          setAllAuthButtonsDisabled(false);
          setButtonLoading(forgotRequestBtn, false, 'Sending code...', 'Send Reset Code');
          forgotRequestForm.hidden = true;
          forgotResetForm.hidden = false;
          if (demoCodeBanner) {
            if (data.deliveryMode === 'smtp') {
              demoCodeBanner.textContent = 'Verification code sent to ' + email + '. Check your inbox and enter the 6-digit code below.';
            } else if (data.deliveryMode === 'console') {
              demoCodeBanner.textContent = 'Local development mode: check the FunFusion server terminal for your 6-digit verification code (valid 10 min).';
            } else {
              demoCodeBanner.textContent = 'Check your configured email/delivery channel for the 6-digit verification code.';
            }
            demoCodeBanner.hidden = false;
          }
          showFeedback(data.message || 'Verification code generated.', true);
          if (resetCodeInput) resetCodeInput.focus();
        })
        .catch(function (err) {
          setAllAuthButtonsDisabled(false);
          setButtonLoading(forgotRequestBtn, false, 'Sending code...', 'Send Reset Code');
          showFeedback(err.message || 'Could not generate reset code.');
        });
    });
  }

  // Forgot Password Step 2: Confirm Reset
  if (forgotResetForm) {
    forgotResetForm.addEventListener('submit', function (event) {
      event.preventDefault();
      clearFeedback();

      var code = resetCodeInput.value.trim();
      var newPassword = resetNewPassword.value;
      var confirmPassword = resetConfirmPassword.value;

      if (!/^\d{6}$/.test(code)) {
        resetCodeInput.classList.add('input-error');
        showFeedback('Please enter the 6-digit verification code.');
        resetCodeInput.focus();
        return;
      }

      if (!isPasswordValid(newPassword)) {
        resetNewPassword.classList.add('input-error');
        showFeedback('New password must be 8+ chars with uppercase, lowercase, number, and symbol.');
        resetNewPassword.focus();
        return;
      }

      if (newPassword !== confirmPassword) {
        resetConfirmPassword.classList.add('input-error');
        showFeedback('Passwords do not match.');
        resetConfirmPassword.focus();
        return;
      }

      setAllAuthButtonsDisabled(true);
      setButtonLoading(resetSubmitBtn, true, 'Updating...', 'Update Password');

      apiPost('/api/auth/reset-password', {
        email: pendingResetEmail || forgotEmail.value.trim(),
        code: code,
        newPassword: newPassword,
        confirmPassword: confirmPassword
      })
        .then(function (data) {
          setAllAuthButtonsDisabled(false);
          setButtonLoading(resetSubmitBtn, false, 'Updating...', 'Update Password');
          forgotResetForm.reset();
          if (loginEmail && pendingResetEmail) {
            loginEmail.value = pendingResetEmail;
          }
          switchMode('login', true);
          showFeedback(data.message || 'Password updated! Please sign in.', true);
          if (loginPassword) loginPassword.focus();
        })
        .catch(function (err) {
          setAllAuthButtonsDisabled(false);
          setButtonLoading(resetSubmitBtn, false, 'Updating...', 'Update Password');
          showFeedback(err.message || 'Could not reset password.');
        });
    });
  }

  var oauthProviders = { google: false, facebook: false, apple: false };

  function loadOAuthProviders() {
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
    fetch('/api/auth/providers', { method: 'GET', credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && data.ok && data.providers) {
          oauthProviders = data.providers;
        }
      })
      .catch(function () {});
  }

  loadOAuthProviders();

  // Social / OAuth sign-in
  socialButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      clearFeedback();
      var provider = btn.getAttribute('data-provider');
      var key = String(provider || '').toLowerCase();

      if (key === 'google' && oauthProviders.google) {
        setAllAuthButtonsDisabled(true);
        showFeedback('Redirecting to Google sign-in...', true);
        window.location.href = '/api/auth/oauth/google';
        return;
      }

      showFeedback(
        provider + ' OAuth sign-in requires external provider keys in .env. Please sign in or create an account using your personal email.'
      );
    });
  });

  // Check initial URL query params (?mode=signup, ?reason=expired, ?error=...)
  try {
    var params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'signup') {
      switchMode('signup');
    } else {
      switchMode('login');
    }
    if (params.get('reason') === 'expired') {
      showFeedback('Your session expired. Please sign in again.');
    } else if (params.get('error')) {
      showFeedback(params.get('error'));
    }
  } catch (_) {
    switchMode('login');
  }
})();
