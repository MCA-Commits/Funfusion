'use strict';

const https = require('https');
const crypto = require('crypto');
const { createDatabase } = require('./db.js');
const { createRateLimiter } = require('./rateLimiter.js');
const { createMailer } = require('./mailer.js');

const SHORT_SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const REMEMBER_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const RESET_CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_OTP_ATTEMPTS = 5;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

/**
 * Validate password complexity rules enforced across client and server.
 */
function validatePassword(password) {
  const value = String(password || '');
  const errors = [];

  if (value.length < 8) {
    errors.push('Password must be at least 8 characters long.');
  }
  if (value.length > 128) {
    errors.push('Password must be 128 characters or fewer.');
  }
  if (!/[A-Z]/.test(value)) {
    errors.push('Password must include at least one uppercase letter.');
  }
  if (!/[a-z]/.test(value)) {
    errors.push('Password must include at least one lowercase letter.');
  }
  if (!/[0-9]/.test(value)) {
    errors.push('Password must include at least one number.');
  }
  if (!/[^A-Za-z0-9\s]/.test(value)) {
    errors.push('Password must include at least one special character.');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;

  const salt = parts[1];
  const expectedHex = parts[2];
  if (!salt || !expectedHex) return false;

  try {
    const derivedBuf = crypto.scryptSync(String(password), salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name !== undefined ? row.full_name : row.fullName,
    email: row.email,
    provider: row.provider || 'Email',
    role: row.role || 'member',
    createdAt: Number(row.created_at !== undefined ? row.created_at : row.createdAt)
  };
}

function httpsFormPost(urlString, formParams) {
  const body = new URLSearchParams(formParams).toString();
  const url = new URL(urlString);
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: url.hostname,
        path: url.pathname + url.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(body)
        }
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          try {
            const parsed = JSON.parse(text);
            if (res.statusCode >= 200 && res.statusCode < 300) resolve(parsed);
            else reject(new Error(parsed.error_description || parsed.error || `HTTP ${res.statusCode}`));
          } catch {
            reject(new Error(`Invalid OAuth response (${res.statusCode})`));
          }
        });
      }
    );
    req.setTimeout(10000, () => req.destroy(new Error('OAuth request timeout')));
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function httpsJsonGet(urlString, bearerToken) {
  const url = new URL(urlString);
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: url.hostname,
        path: url.pathname + url.search,
        method: 'GET',
        headers: bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          try {
            const parsed = JSON.parse(text);
            if (res.statusCode >= 200 && res.statusCode < 300) resolve(parsed);
            else reject(new Error(parsed.error || `HTTP ${res.statusCode}`));
          } catch {
            reject(new Error(`Invalid JSON response (${res.statusCode})`));
          }
        });
      }
    );
    req.setTimeout(10000, () => req.destroy(new Error('OAuth userinfo timeout')));
    req.on('error', reject);
    req.end();
  });
}

/**
 * Create a SQLite-backed authentication & session service with rate limiting and hardened OTP reset.
 */
function createAuthService(options) {
  const opts = options || {};
  const dbWrapper = opts.dbWrapper || createDatabase({
    dbPath: opts.dbPath,
    legacyAuthPath: opts.storePath
  });
  const db = dbWrapper.db;
  const runTransaction = dbWrapper.runTransaction;

  const shortSessionTtlMs = Number(opts.shortSessionTtlMs) || SHORT_SESSION_TTL_MS;
  const rememberSessionTtlMs = Number(opts.rememberSessionTtlMs) || REMEMBER_SESSION_TTL_MS;
  const resetCodeTtlMs = Number(opts.resetCodeTtlMs) || RESET_CODE_TTL_MS;
  const sessionSecret = String(opts.sessionSecret || '').trim();
  const oauthStates = new Map();

  const rateLimiter = opts.rateLimiter || createRateLimiter(db, { rules: opts.rateLimitRules });
  const mailer = opts.mailer || createMailer({
    smtp: opts.smtp,
    isProduction: opts.isProduction,
    silentConsole: opts.silentConsole,
    onResetCode: opts.onResetCode
  });

  const googleConfig = {
    clientId: String(opts.googleClientId || '').trim(),
    clientSecret: String(opts.googleClientSecret || '').trim(),
    appBaseUrl: String(opts.appBaseUrl || 'http://127.0.0.1:4173').replace(/\/+$/, '')
  };

  function hashToken(token) {
    const value = String(token || '');
    if (sessionSecret) {
      return crypto.createHmac('sha256', sessionSecret).update(value).digest('hex');
    }
    return crypto.createHash('sha256').update(value).digest('hex');
  }

  function pruneExpired(now) {
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
    db.prepare('DELETE FROM password_reset_codes WHERE expires_at <= ?').run(now);
    for (const [k, exp] of oauthStates.entries()) {
      if (exp <= now) oauthStates.delete(k);
    }
  }

  function issueSessionInTx(userId, provider, rememberMe) {
    const now = Date.now();
    const remember = Boolean(rememberMe);
    const ttl = remember ? rememberSessionTtlMs : shortSessionTtlMs;
    const rawToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = now + ttl;

    pruneExpired(now);
    db.prepare(`
      INSERT INTO sessions (token_hash, user_id, provider, remember_me, created_at, expires_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(hashToken(rawToken), userId, provider || 'Email', remember ? 1 : 0, now, expiresAt);

    return {
      token: rawToken,
      expiresAt,
      rememberMe: remember,
      maxAgeSeconds: remember ? Math.floor(ttl / 1000) : null
    };
  }

  function register(payload, clientIp) {
    const input = payload || {};
    const ip = String(clientIp || 'local');
    const limit = rateLimiter.consume('register', ip);
    if (!limit.allowed) {
      return {
        ok: false,
        status: 429,
        retryAfterSeconds: limit.retryAfterSeconds,
        error: `Too many registration attempts. Please try again in ${limit.retryAfterSeconds} seconds.`
      };
    }

    const fullName = String(input.fullName || input.name || '').trim();
    const email = normalizeEmail(input.email);
    const password = String(input.password || '');
    const confirmPassword = input.confirmPassword !== undefined ? String(input.confirmPassword) : password;
    const rememberMe = Boolean(input.rememberMe);

    if (fullName.length < 2 || fullName.length > 80) {
      return { ok: false, status: 400, error: 'Please enter your full name (2–80 characters).' };
    }

    if (!EMAIL_PATTERN.test(email) || email.length > 160) {
      return { ok: false, status: 400, error: 'Please enter a valid email address.' };
    }

    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      return { ok: false, status: 400, error: pwCheck.errors[0], errors: pwCheck.errors };
    }

    if (password !== confirmPassword) {
      return { ok: false, status: 400, error: 'Passwords do not match.' };
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return {
        ok: false,
        status: 409,
        code: 'DUPLICATE_EMAIL',
        error: 'An account with this email already exists. Please log in instead.'
      };
    }

    const userRow = {
      id: 'usr_' + crypto.randomBytes(8).toString('hex'),
      full_name: fullName,
      email,
      password_hash: hashPassword(password),
      provider: 'Email',
      role: 'member',
      created_at: Date.now()
    };

    const session = runTransaction(db, () => {
      db.prepare(`
        INSERT INTO users (id, full_name, email, password_hash, provider, role, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        userRow.id,
        userRow.full_name,
        userRow.email,
        userRow.password_hash,
        userRow.provider,
        userRow.role,
        userRow.created_at
      );
      return issueSessionInTx(userRow.id, 'Email', rememberMe);
    });

    return {
      ok: true,
      status: 201,
      user: sanitizeUser(userRow),
      session
    };
  }

  function login(payload, clientIp) {
    const input = payload || {};
    const ip = String(clientIp || 'local');
    const email = normalizeEmail(input.email);
    const password = String(input.password || '');
    const rememberMe = Boolean(input.rememberMe);

    const ipStatus = rateLimiter.check('loginIp', `ip:${ip}`);
    if (!ipStatus.allowed) {
      return {
        ok: false,
        status: 429,
        retryAfterSeconds: ipStatus.retryAfterSeconds,
        error: `Too many failed login attempts. Please wait ${ipStatus.retryAfterSeconds} seconds.`
      };
    }

    if (!EMAIL_PATTERN.test(email)) {
      return { ok: false, status: 400, error: 'Please enter a valid email address.' };
    }

    if (!password) {
      return { ok: false, status: 400, error: 'Please enter your password.' };
    }

    const pairStatus = rateLimiter.check('login', `pair:${ip}:${email}`);
    const accountStatus = rateLimiter.check('loginAcct', `acct:${email}`);
    if (!pairStatus.allowed || !accountStatus.allowed) {
      const retryAfterSeconds = Math.max(pairStatus.retryAfterSeconds, accountStatus.retryAfterSeconds, 1);
      return {
        ok: false,
        status: 429,
        retryAfterSeconds,
        error: `Too many failed login attempts for this account. Try again in ${retryAfterSeconds} seconds.`
      };
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      const pairHit = rateLimiter.consume('login', `pair:${ip}:${email}`);
      const ipHit = rateLimiter.consume('loginIp', `ip:${ip}`);
      const acctHit = rateLimiter.consume('loginAcct', `acct:${email}`);
      if (!pairHit.allowed || !ipHit.allowed || !acctHit.allowed) {
        const retryAfterSeconds = Math.max(pairHit.retryAfterSeconds, ipHit.retryAfterSeconds, acctHit.retryAfterSeconds, 1);
        return {
          ok: false,
          status: 429,
          retryAfterSeconds,
          error: `Too many failed login attempts. Please wait ${retryAfterSeconds} seconds.`
        };
      }
      return { ok: false, status: 401, error: 'Invalid email or password.' };
    }

    rateLimiter.reset('login', `pair:${ip}:${email}`);
    rateLimiter.reset('loginIp', `ip:${ip}`);
    rateLimiter.reset('loginAcct', `acct:${email}`);

    const session = runTransaction(db, () => issueSessionInTx(user.id, 'Email', rememberMe));

    return {
      ok: true,
      status: 200,
      user: sanitizeUser(user),
      session
    };
  }

  /**
   * Disable legacy communal social bypass accounts. Real OAuth must go through /api/auth/oauth/*.
   */
  function socialLogin() {
    return {
      ok: false,
      status: 403,
      code: 'OAUTH_NOT_CONFIGURED',
      error:
        'Shared social demo accounts are disabled for security. Configure OAuth credentials in .env or sign in with your personal email account.'
    };
  }

  function getProviders() {
    return {
      google: Boolean(googleConfig.clientId && googleConfig.clientSecret),
      facebook: false,
      apple: false
    };
  }

  function startGoogleOAuth() {
    if (!googleConfig.clientId || !googleConfig.clientSecret) {
      return {
        ok: false,
        status: 501,
        error: 'Google OAuth is not configured on this server. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env.'
      };
    }
    const state = crypto.randomBytes(24).toString('hex');
    oauthStates.set(state, Date.now() + 10 * 60 * 1000);

    const redirectUri = `${googleConfig.appBaseUrl}/api/auth/oauth/google/callback`;
    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', googleConfig.clientId);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('prompt', 'select_account');

    return { ok: true, status: 302, location: authUrl.toString() };
  }

  async function completeGoogleOAuth({ code, state }) {
    if (!googleConfig.clientId || !googleConfig.clientSecret) {
      return { ok: false, status: 501, error: 'Google OAuth is not configured.' };
    }
    const expiresAt = oauthStates.get(String(state || ''));
    oauthStates.delete(String(state || ''));
    if (!expiresAt || expiresAt <= Date.now()) {
      return { ok: false, status: 400, error: 'Invalid or expired OAuth state parameter.' };
    }
    if (!code) {
      return { ok: false, status: 400, error: 'Missing OAuth authorization code.' };
    }

    const redirectUri = `${googleConfig.appBaseUrl}/api/auth/oauth/google/callback`;
    const tokens = await httpsFormPost('https://oauth2.googleapis.com/token', {
      code: String(code),
      client_id: googleConfig.clientId,
      client_secret: googleConfig.clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code'
    });

    const profile = await httpsJsonGet('https://openidconnect.googleapis.com/v1/userinfo', tokens.access_token);
    if (!profile || !profile.email || profile.email_verified === false || !profile.sub) {
      return { ok: false, status: 403, error: 'Verified email and subject claim required from Google.' };
    }

    const email = normalizeEmail(profile.email);
    const subject = String(profile.sub);
    const fullName = String(profile.name || email.split('@')[0]).trim().slice(0, 80) || 'Member';
    const now = Date.now();

    const result = runTransaction(db, () => {
      let user = db.prepare('SELECT * FROM users WHERE provider = ? AND provider_subject = ?').get('Google', subject);
      if (!user) {
        user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
      }
      if (!user) {
        const newId = 'usr_' + crypto.randomBytes(8).toString('hex');
        db.prepare(`
          INSERT INTO users (id, full_name, email, password_hash, provider, provider_subject, role, created_at)
          VALUES (?, ?, ?, NULL, 'Google', ?, 'member', ?)
        `).run(newId, fullName, email, subject, now);
        user = db.prepare('SELECT * FROM users WHERE id = ?').get(newId);
      }
      const session = issueSessionInTx(user.id, 'Google', true);
      return { user: sanitizeUser(user), session };
    });

    return { ok: true, status: 200, user: result.user, session: result.session };
  }

  function validateSession(rawToken) {
    const token = String(rawToken || '').trim();
    if (!token) return { valid: false };

    const tokenHash = hashToken(token);
    const now = Date.now();
    const match = db.prepare('SELECT * FROM sessions WHERE token_hash = ?').get(tokenHash);

    if (!match || Number(match.expires_at) <= now) {
      pruneExpired(now);
      return { valid: false, expired: Boolean(match && Number(match.expires_at) <= now) };
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(match.user_id);
    if (!user) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
      return { valid: false };
    }

    return {
      valid: true,
      user: sanitizeUser(user),
      session: {
        provider: match.provider || user.provider || 'Email',
        rememberMe: Boolean(match.remember_me),
        createdAt: Number(match.created_at),
        expiresAt: Number(match.expires_at)
      }
    };
  }

  function logout(rawToken) {
    const token = String(rawToken || '').trim();
    if (!token) return { ok: true };

    const tokenHash = hashToken(token);
    const now = Date.now();
    runTransaction(db, () => {
      pruneExpired(now);
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    });
    return { ok: true };
  }

  /**
   * Generate and dispatch a 6-digit password reset OTP. Never leaks the code in HTTP JSON responses.
   */
  async function requestPasswordReset(payload, clientIp) {
    const input = payload || {};
    const ip = String(clientIp || 'local');
    const email = normalizeEmail(input.email);

    if (!EMAIL_PATTERN.test(email)) {
      return { ok: false, status: 400, error: 'Please enter a valid email address.' };
    }

    const ipLimit = rateLimiter.consume('forgotPassword', `ip:${ip}`);
    const acctLimit = rateLimiter.consume('forgotPassword', `acct:${email}`);
    if (!ipLimit.allowed || !acctLimit.allowed) {
      const retryAfterSeconds = Math.max(ipLimit.retryAfterSeconds, acctLimit.retryAfterSeconds, 1);
      return {
        ok: false,
        status: 429,
        retryAfterSeconds,
        error: `Too many password reset requests. Please try again in ${retryAfterSeconds} seconds.`
      };
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    const now = Date.now();
    const expiresAt = now + resetCodeTtlMs;
    let deliveryMode = mailer.isSmtpConfigured() ? 'smtp' : (opts.isProduction ? 'unavailable' : 'server-console');

    if (user) {
      const code = String(crypto.randomInt(100000, 1000000));
      runTransaction(db, () => {
        pruneExpired(now);
        db.prepare('DELETE FROM password_reset_codes WHERE user_id = ?').run(user.id);
        db.prepare(`
          INSERT INTO password_reset_codes (user_id, email, code_hash, attempts, created_at, expires_at)
          VALUES (?, ?, ?, 0, ?, ?)
        `).run(user.id, email, hashToken(code), now, expiresAt);
      });

      try {
        const sendResult = await mailer.sendPasswordResetCode(
          email,
          code,
          Math.max(1, Math.round(resetCodeTtlMs / 60000))
        );
        if (sendResult && sendResult.mode) {
          deliveryMode = sendResult.mode;
        }
      } catch {
        // Keep response enumeration-safe even if mailer fails.
      }
    }

    return {
      ok: true,
      status: 200,
      deliveryMode,
      expiresAt,
      message:
        deliveryMode === 'smtp'
          ? 'If an account matches that email, a 6-digit verification code has been emailed.'
          : deliveryMode === 'console'
          ? 'If an account matches that email, a 6-digit verification code was issued to the server terminal (configure SMTP in .env for email delivery).'
          : 'If an account matches that email, password reset instructions have been sent.'
    };
  }

  function resetPassword(payload, clientIp) {
    const input = payload || {};
    const ip = String(clientIp || 'local');
    const email = normalizeEmail(input.email);
    const code = String(input.code || '').trim();
    const newPassword = String(input.newPassword || '');
    const confirmPassword = input.confirmPassword !== undefined ? String(input.confirmPassword) : newPassword;

    const ipLimit = rateLimiter.check('resetPassword', `ip:${ip}`);
    if (!ipLimit.allowed) {
      return {
        ok: false,
        status: 429,
        retryAfterSeconds: ipLimit.retryAfterSeconds,
        error: `Too many reset verification attempts. Try again in ${ipLimit.retryAfterSeconds} seconds.`
      };
    }

    if (!EMAIL_PATTERN.test(email)) {
      return { ok: false, status: 400, error: 'Please enter a valid email address.' };
    }
    if (!/^\d{6}$/.test(code)) {
      return { ok: false, status: 400, error: 'Please enter the 6-digit verification code.' };
    }

    const pwCheck = validatePassword(newPassword);
    if (!pwCheck.valid) {
      return { ok: false, status: 400, error: pwCheck.errors[0], errors: pwCheck.errors };
    }
    if (newPassword !== confirmPassword) {
      return { ok: false, status: 400, error: 'Passwords do not match.' };
    }

    const now = Date.now();
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    const codeHash = hashToken(code);
    const resetEntry = user
      ? db.prepare('SELECT * FROM password_reset_codes WHERE user_id = ? AND expires_at > ? ORDER BY id DESC LIMIT 1').get(user.id, now)
      : null;

    if (!user || !resetEntry || resetEntry.code_hash !== codeHash) {
      rateLimiter.consume('resetPassword', `ip:${ip}`);
      if (resetEntry) {
        const nextAttempts = (Number(resetEntry.attempts) || 0) + 1;
        if (nextAttempts >= MAX_OTP_ATTEMPTS) {
          db.prepare('DELETE FROM password_reset_codes WHERE id = ?').run(resetEntry.id);
          return {
            ok: false,
            status: 429,
            error: 'Too many invalid verification attempts. That reset code has been invalidated; please request a new one.'
          };
        }
        db.prepare('UPDATE password_reset_codes SET attempts = ? WHERE id = ?').run(nextAttempts, resetEntry.id);
      }
      return { ok: false, status: 400, error: 'Invalid or expired verification code.' };
    }

    rateLimiter.reset('resetPassword', `ip:${ip}`);
    rateLimiter.reset('login', `acct:${email}`);

    runTransaction(db, () => {
      db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
        hashPassword(newPassword),
        now,
        user.id
      );
      db.prepare('DELETE FROM password_reset_codes WHERE user_id = ?').run(user.id);
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
    });

    return {
      ok: true,
      status: 200,
      message: 'Password updated successfully. You can now sign in with your new password.'
    };
  }

  return {
    dbWrapper,
    db,
    validatePassword,
    hashPassword,
    verifyPassword,
    register,
    login,
    socialLogin,
    getProviders,
    startGoogleOAuth,
    completeGoogleOAuth,
    validateSession,
    logout,
    requestPasswordReset,
    resetPassword
  };
}

module.exports = {
  createAuthService,
  validatePassword,
  hashPassword,
  verifyPassword,
  SHORT_SESSION_TTL_MS,
  REMEMBER_SESSION_TTL_MS
};
