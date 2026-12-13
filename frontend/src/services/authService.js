import { apiRequest } from './apiClient';

export const SESSION_STORAGE_KEY = 'FunFusionSession';
const DEFAULT_SHORT_TTL_MS = 2 * 60 * 60 * 1000;
const DEFAULT_REMEMBER_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function deriveName(emailOrLabel, provider) {
  const raw = String(emailOrLabel || '').trim();
  if (!raw) return provider ? `${provider} User` : 'Viewer';
  const atIndex = raw.indexOf('@');
  return atIndex > 0 ? raw.slice(0, atIndex) : raw;
}

export function getLocalSession() {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.email) return null;

    const now = Date.now();
    if (parsed.expiresAt && Number(parsed.expiresAt) <= now) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }

    return {
      id: parsed.id ? String(parsed.id) : null,
      email: String(parsed.email),
      name: String(parsed.name || deriveName(parsed.email, parsed.provider)),
      provider: String(parsed.provider || 'Email'),
      mode: parsed.mode === 'signup' ? 'signup' : 'signin',
      rememberMe: Boolean(parsed.rememberMe),
      connectedAt: Number(parsed.connectedAt) || now,
      expiresAt: parsed.expiresAt ? Number(parsed.expiresAt) : null
    };
  } catch {
    return null;
  }
}

export function setLocalSession(payload) {
  const data = payload || {};
  const email = String(data.email || '').trim();
  if (!email) return null;

  const now = Number(data.connectedAt) || Date.now();
  const rememberMe = Boolean(data.rememberMe);
  const ttl = rememberMe ? DEFAULT_REMEMBER_TTL_MS : DEFAULT_SHORT_TTL_MS;
  const expiresAt = Number(data.expiresAt) || now + ttl;

  const normalized = {
    id: data.id ? String(data.id) : null,
    email,
    name: String(data.name || deriveName(email, data.provider)).trim() || 'Viewer',
    provider: String(data.provider || 'Email').trim() || 'Email',
    mode: data.mode === 'signup' ? 'signup' : 'signin',
    rememberMe,
    connectedAt: now,
    expiresAt
  };

  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota errors.
  }
  return normalized;
}

export function clearLocalSession() {
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function getUserStorageId(session) {
  const active = session || getLocalSession();
  if (!active) return '';
  const raw = active.id || active.email || '';
  return String(raw).trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
}

export function getScopedStorageKey(baseKey, session) {
  const base = String(baseKey || '').trim();
  const uid = getUserStorageId(session);
  return uid ? `${base}_${uid}` : base;
}

export function sanitizeNextUrl(rawNext, fallbackUrl = '/home') {
  if (!rawNext) return fallbackUrl;
  const trimmed = String(rawNext).trim();
  if (!trimmed) return fallbackUrl;
  if (
    /^https?:/i.test(trimmed) ||
    /^javascript:/i.test(trimmed) ||
    /^data:/i.test(trimmed) ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\')
  ) {
    return fallbackUrl;
  }
  if (trimmed.startsWith('/login') || trimmed.startsWith('/signup')) {
    return fallbackUrl;
  }
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export async function verifyServerSession() {
  try {
    const res = await fetch('/api/auth/session', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store'
    });
    if (!res.ok) {
      clearLocalSession();
      return { authenticated: false, expired: res.status === 401, user: null };
    }
    const data = await res.json();
    if (!data || !data.authenticated || !data.user) {
      clearLocalSession();
      return { authenticated: false, expired: false, user: null };
    }
    const synced = setLocalSession({
      id: data.user.id,
      email: data.user.email,
      name: data.user.fullName,
      provider: (data.session && data.session.provider) || data.user.provider || 'Email',
      rememberMe: Boolean(data.session && data.session.rememberMe),
      connectedAt: (data.session && data.session.createdAt) || Date.now(),
      expiresAt: (data.session && data.session.expiresAt) || undefined
    });
    return { authenticated: true, expired: false, user: synced };
  } catch {
    const local = getLocalSession();
    return { authenticated: Boolean(local), expired: false, user: local };
  }
}

export async function fetchProviders() {
  try {
    const res = await fetch('/api/auth/providers', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store'
    });
    if (!res.ok) return { google: false, facebook: false, apple: false };
    const data = await res.json();
    return (data && data.ok && data.providers) || { google: false, facebook: false, apple: false };
  } catch {
    return { google: false, facebook: false, apple: false };
  }
}

export async function loginRequest({ email, password, rememberMe }) {
  const data = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email, password, rememberMe }
  });
  return setLocalSession({
    id: data.user.id,
    email: data.user.email,
    name: data.user.fullName,
    provider: (data.session && data.session.provider) || data.user.provider || 'Email',
    mode: 'signin',
    rememberMe: Boolean(data.session && data.session.rememberMe),
    expiresAt: data.session && data.session.expiresAt
  });
}

export async function registerRequest({ fullName, email, password, confirmPassword, rememberMe = true }) {
  const data = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: { fullName, email, password, confirmPassword, rememberMe }
  });
  return setLocalSession({
    id: data.user.id,
    email: data.user.email,
    name: data.user.fullName,
    provider: (data.session && data.session.provider) || data.user.provider || 'Email',
    mode: 'signup',
    rememberMe: Boolean(data.session && data.session.rememberMe),
    expiresAt: data.session && data.session.expiresAt
  });
}

export async function logoutRequest() {
  clearLocalSession();
  try {
    await apiRequest('/api/auth/logout', { method: 'POST', body: {} });
  } catch {
    // Session already cleared locally.
  }
}

export async function requestPasswordReset(email) {
  return apiRequest('/api/auth/forgot-password', {
    method: 'POST',
    body: { email }
  });
}

export async function resetPassword({ email, code, newPassword, confirmPassword }) {
  return apiRequest('/api/auth/reset-password', {
    method: 'POST',
    body: { email, code, newPassword, confirmPassword }
  });
}
