'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULT_STORE_PATH = path.resolve(__dirname, '..', 'data', 'auth-store.json');
const SHORT_SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const REMEMBER_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const RESET_CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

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

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    provider: user.provider || 'Email',
    createdAt: user.createdAt
  };
}

function createAuthService(options) {
  const opts = options || {};
  const storePath = opts.storePath || DEFAULT_STORE_PATH;
  const shortSessionTtlMs = Number(opts.shortSessionTtlMs) || SHORT_SESSION_TTL_MS;
  const rememberSessionTtlMs = Number(opts.rememberSessionTtlMs) || REMEMBER_SESSION_TTL_MS;
  const resetCodeTtlMs = Number(opts.resetCodeTtlMs) || RESET_CODE_TTL_MS;

  function readStore() {
    const empty = { users: [], sessions: [], resetCodes: [] };
    try {
      if (!fs.existsSync(storePath)) return empty;
      const raw = fs.readFileSync(storePath, 'utf8');
      if (!raw.trim()) return empty;
      const parsed = JSON.parse(raw);
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        resetCodes: Array.isArray(parsed.resetCodes) ? parsed.resetCodes : []
      };
    } catch {
      return empty;
    }
  }

  function writeStore(data) {
    const dir = path.dirname(storePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const clean = {
      users: Array.isArray(data.users) ? data.users : [],
      sessions: Array.isArray(data.sessions) ? data.sessions : [],
      resetCodes: Array.isArray(data.resetCodes) ? data.resetCodes : []
    };
    fs.writeFileSync(storePath, JSON.stringify(clean, null, 2), 'utf8');
  }

  function pruneExpired(data, now) {
    data.sessions = data.sessions.filter((s) => s && Number(s.expiresAt) > now);
    data.resetCodes = data.resetCodes.filter((r) => r && Number(r.expiresAt) > now);
  }

  function issueSession(data, user, rememberMe, providerOverride) {
    const now = Date.now();
    const remember = Boolean(rememberMe);
    const ttl = remember ? rememberSessionTtlMs : shortSessionTtlMs;
    const rawToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = now + ttl;

    pruneExpired(data, now);
    data.sessions.push({
      tokenHash: hashToken(rawToken),
      userId: user.id,
      provider: providerOverride || user.provider || 'Email',
      rememberMe: remember,
      createdAt: now,
      expiresAt
    });

    return {
      token: rawToken,
      expiresAt,
      rememberMe: remember,
      maxAgeSeconds: remember ? Math.floor(ttl / 1000) : null
    };
  }

  function register(payload) {
    const input = payload || {};
    const fullName = String(input.fullName || input.name || '').trim();
    const email = normalizeEmail(input.email);
    const password = String(input.password || '');
    const confirmPassword = input.confirmPassword !== undefined ? String(input.confirmPassword) : password;
    const rememberMe = Boolean(input.rememberMe);

    if (fullName.length < 2 || fullName.length > 80) {
      return { ok: false, status: 400, error: 'Please enter your full name (2–80 characters).' };
    }

    if (!EMAIL_PATTERN.test(email)) {
      return { ok: false, status: 400, error: 'Please enter a valid email address.' };
    }

    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      return { ok: false, status: 400, error: pwCheck.errors[0], errors: pwCheck.errors };
    }

    if (password !== confirmPassword) {
      return { ok: false, status: 400, error: 'Passwords do not match.' };
    }

    const data = readStore();
    const existing = data.users.find((u) => normalizeEmail(u.email) === email);
    if (existing) {
      return {
        ok: false,
        status: 409,
        code: 'DUPLICATE_EMAIL',
        error: 'An account with this email already exists. Please log in instead.'
      };
    }

    const user = {
      id: 'usr_' + crypto.randomBytes(8).toString('hex'),
      fullName,
      email,
      passwordHash: hashPassword(password),
      provider: 'Email',
      createdAt: Date.now()
    };

    data.users.push(user);
    const session = issueSession(data, user, rememberMe, 'Email');
    writeStore(data);

    return {
      ok: true,
      status: 201,
      user: sanitizeUser(user),
      session
    };
  }

  function login(payload) {
    const input = payload || {};
    const email = normalizeEmail(input.email);
    const password = String(input.password || '');
    const rememberMe = Boolean(input.rememberMe);

    if (!EMAIL_PATTERN.test(email)) {
      return { ok: false, status: 400, error: 'Please enter a valid email address.' };
    }

    if (!password) {
      return { ok: false, status: 400, error: 'Please enter your password.' };
    }

    const data = readStore();
    const user = data.users.find((u) => normalizeEmail(u.email) === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return { ok: false, status: 401, error: 'Invalid email or password.' };
    }

    const session = issueSession(data, user, rememberMe, 'Email');
    writeStore(data);

    return {
      ok: true,
      status: 200,
      user: sanitizeUser(user),
      session
    };
  }

  function socialLogin(payload) {
    const input = payload || {};
    const allowedProviders = { Google: true, Facebook: true, Apple: true };
    const provider = allowedProviders[input.provider] ? input.provider : null;
    if (!provider) {
      return { ok: false, status: 400, error: 'Unsupported sign-in provider.' };
    }

    const rememberMe = Boolean(input.rememberMe);
    const email = `${provider.toLowerCase()}.member@funfusion.tv`;
    const fullName = `${provider} Member`;

    const data = readStore();
    let user = data.users.find((u) => normalizeEmail(u.email) === email);
    if (!user) {
      user = {
        id: 'usr_' + crypto.randomBytes(8).toString('hex'),
        fullName,
        email,
        passwordHash: null,
        provider,
        createdAt: Date.now()
      };
      data.users.push(user);
    }

    const session = issueSession(data, user, rememberMe, provider);
    writeStore(data);

    return {
      ok: true,
      status: 200,
      user: sanitizeUser(user),
      session
    };
  }

  function validateSession(rawToken) {
    const token = String(rawToken || '').trim();
    if (!token) return { valid: false };

    const tokenHash = hashToken(token);
    const data = readStore();
    const now = Date.now();
    const beforeCount = data.sessions.length;
    const match = data.sessions.find((s) => s.tokenHash === tokenHash);

    if (!match || Number(match.expiresAt) <= now) {
      pruneExpired(data, now);
      if (data.sessions.length !== beforeCount) {
        writeStore(data);
      }
      return { valid: false, expired: Boolean(match && Number(match.expiresAt) <= now) };
    }

    const user = data.users.find((u) => u.id === match.userId);
    if (!user) {
      return { valid: false };
    }

    return {
      valid: true,
      user: sanitizeUser(user),
      session: {
        provider: match.provider || user.provider || 'Email',
        rememberMe: Boolean(match.rememberMe),
        createdAt: match.createdAt,
        expiresAt: match.expiresAt
      }
    };
  }

  function logout(rawToken) {
    const token = String(rawToken || '').trim();
    if (!token) return { ok: true };

    const tokenHash = hashToken(token);
    const data = readStore();
    const now = Date.now();
    pruneExpired(data, now);
    data.sessions = data.sessions.filter((s) => s.tokenHash !== tokenHash);
    writeStore(data);
    return { ok: true };
  }

  function requestPasswordReset(payload) {
    const input = payload || {};
    const email = normalizeEmail(input.email);
    if (!EMAIL_PATTERN.test(email)) {
      return { ok: false, status: 400, error: 'Please enter a valid email address.' };
    }

    const data = readStore();
    const user = data.users.find((u) => normalizeEmail(u.email) === email);
    if (!user) {
      return { ok: false, status: 404, error: 'No account found with that email address.' };
    }

    const now = Date.now();
    pruneExpired(data, now);
    data.resetCodes = data.resetCodes.filter((r) => r.userId !== user.id);

    const code = String(crypto.randomInt(100000, 999999));
    data.resetCodes.push({
      userId: user.id,
      email,
      codeHash: hashToken(code),
      expiresAt: now + resetCodeTtlMs
    });
    writeStore(data);

    return {
      ok: true,
      status: 200,
      message: 'Verification code generated. Enter the code below to set a new password.',
      demoResetCode: code,
      expiresAt: now + resetCodeTtlMs
    };
  }

  function resetPassword(payload) {
    const input = payload || {};
    const email = normalizeEmail(input.email);
    const code = String(input.code || '').trim();
    const newPassword = String(input.newPassword || '');
    const confirmPassword = input.confirmPassword !== undefined ? String(input.confirmPassword) : newPassword;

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

    const data = readStore();
    const now = Date.now();
    const user = data.users.find((u) => normalizeEmail(u.email) === email);
    const codeHash = hashToken(code);
    const resetEntry = data.resetCodes.find(
      (r) => user && r.userId === user.id && r.codeHash === codeHash && Number(r.expiresAt) > now
    );

    if (!user || !resetEntry) {
      return { ok: false, status: 400, error: 'Invalid or expired verification code.' };
    }

    user.passwordHash = hashPassword(newPassword);
    user.updatedAt = now;
    data.resetCodes = data.resetCodes.filter((r) => r.userId !== user.id);
    data.sessions = data.sessions.filter((s) => s.userId !== user.id);
    writeStore(data);

    return {
      ok: true,
      status: 200,
      message: 'Password updated successfully. You can now sign in with your new password.'
    };
  }

  return {
    storePath,
    validatePassword,
    hashPassword,
    verifyPassword,
    register,
    login,
    socialLogin,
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
