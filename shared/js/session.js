(function (global) {
  'use strict';

  var STORAGE_KEY = 'FunFusionSession';
  var DEFAULT_SHORT_TTL_MS = 2 * 60 * 60 * 1000;
  var DEFAULT_REMEMBER_TTL_MS = 30 * 24 * 60 * 60 * 1000;

  function getStorage() {
    try {
      if (global && global.localStorage) return global.localStorage;
      if (global && global.window && global.window.localStorage) {
        return global.window.localStorage;
      }
      if (typeof globalThis !== 'undefined' && globalThis.window && globalThis.window.localStorage) {
        return globalThis.window.localStorage;
      }
    } catch (_) {
      return null;
    }
    return null;
  }

  function isHttpOrigin() {
    try {
      var loc = global.location || (global.window && global.window.location);
      return Boolean(loc && (loc.protocol === 'http:' || loc.protocol === 'https:'));
    } catch (_) {
      return false;
    }
  }

  function deriveName(emailOrLabel, provider) {
    var raw = String(emailOrLabel || '').trim();
    if (!raw) return provider ? String(provider) + ' User' : 'Viewer';
    var atIndex = raw.indexOf('@');
    if (atIndex > 0) {
      return raw.slice(0, atIndex);
    }
    return raw;
  }

  function emitChange(session) {
    try {
      if (typeof global.window !== 'undefined' && typeof global.CustomEvent === 'function') {
        global.window.dispatchEvent(
          new global.CustomEvent('funfusion:session-change', { detail: { session: session } })
        );
      }
    } catch (_) {
      // Ignore event dispatch failures in non-DOM test environments.
    }
  }

  function getSession() {
    var storage = getStorage();
    if (!storage) return null;
    try {
      var raw = storage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.email) {
        return null;
      }

      var now = Date.now();
      if (parsed.expiresAt && Number(parsed.expiresAt) <= now) {
        storage.removeItem(STORAGE_KEY);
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
    } catch (_) {
      return null;
    }
  }

  function setSession(payload) {
    var data = payload || {};
    var email = String(data.email || '').trim();
    if (!email) return null;

    var now = Number(data.connectedAt) || Date.now();
    var rememberMe = Boolean(data.rememberMe);
    var defaultTtl = rememberMe ? DEFAULT_REMEMBER_TTL_MS : DEFAULT_SHORT_TTL_MS;
    var expiresAt = Number(data.expiresAt) || now + defaultTtl;

    var normalized = {
      id: data.id ? String(data.id) : null,
      email: email,
      name: String(data.name || deriveName(email, data.provider)).trim() || 'Viewer',
      provider: String(data.provider || 'Email').trim() || 'Email',
      mode: data.mode === 'signup' ? 'signup' : 'signin',
      rememberMe: rememberMe,
      connectedAt: now,
      expiresAt: expiresAt
    };

    var storage = getStorage();
    if (storage) {
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      } catch (_) {
        // Ignore storage quota or private mode failures.
      }
    }

    emitChange(normalized);
    return normalized;
  }

  function clearSession() {
    var storage = getStorage();
    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch (_) {
        // Ignore storage errors.
      }
    }
    emitChange(null);
  }

  function isAuthenticated() {
    return Boolean(getSession());
  }

  function getDisplayName(session) {
    var active = session || getSession();
    if (!active) return 'Guest';
    return active.name || deriveName(active.email, active.provider);
  }

  function getUserStorageId(session) {
    var active = session || getSession();
    if (!active) return '';
    var raw = active.id || active.email || '';
    return String(raw).trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  }

  function getScopedStorageKey(baseKey, session) {
    var base = String(baseKey || '').trim();
    var userId = getUserStorageId(session);
    return userId ? base + '_' + userId : base;
  }

  function sanitizeNextUrl(rawNext, fallbackUrl) {
    var fallback = fallbackUrl || '../home/index.html';
    if (!rawNext) return fallback;
    var trimmed = String(rawNext).trim();
    if (!trimmed) return fallback;
    // Allow only safe relative or same-origin root-relative paths, never protocol-relative or external URLs.
    if (
      /^https?:/i.test(trimmed) ||
      /^javascript:/i.test(trimmed) ||
      /^data:/i.test(trimmed) ||
      trimmed.indexOf('//') === 0 ||
      trimmed.indexOf('\\') !== -1
    ) {
      return fallback;
    }
    if (trimmed.indexOf('/login/') !== -1 || trimmed === '/login') {
      return fallback;
    }
    return trimmed;
  }

  function verifyServerSession() {
    if (!isHttpOrigin() || typeof global.fetch !== 'function') {
      return Promise.resolve({ authenticated: isAuthenticated(), session: getSession() });
    }
    return global
      .fetch('/api/auth/session', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store'
      })
      .then(function (res) {
        if (!res.ok) {
          clearSession();
          return { authenticated: false, expired: res.status === 401 };
        }
        return res.json().then(function (data) {
          if (!data || !data.authenticated || !data.user) {
            clearSession();
            return { authenticated: false };
          }
          var synced = setSession({
            id: data.user.id,
            email: data.user.email,
            name: data.user.fullName,
            provider: (data.session && data.session.provider) || data.user.provider || 'Email',
            rememberMe: Boolean(data.session && data.session.rememberMe),
            connectedAt: (data.session && data.session.createdAt) || Date.now(),
            expiresAt: (data.session && data.session.expiresAt) || undefined
          });
          return { authenticated: true, user: data.user, session: synced };
        });
      })
      .catch(function () {
        // If server is unreachable momentarily, fall back to local expiration check.
        return { authenticated: isAuthenticated(), session: getSession() };
      });
  }

  function logoutAndRedirect(loginUrl) {
    var targetLogin = loginUrl || '../login/index.html';
    clearSession();
    var finish = function () {
      if (global.location) {
        global.location.replace(targetLogin);
      }
    };
    if (isHttpOrigin() && typeof global.fetch === 'function') {
      return global
        .fetch('/api/auth/logout', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: '{}'
        })
        .catch(function () {})
        .then(finish);
    }
    finish();
    return Promise.resolve();
  }

  function revealDocument() {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.classList.remove('ff-auth-pending');
    }
  }

  function guardProtectedPage(options) {
    var opts = options || {};
    var loginUrl = opts.loginUrl || '../login/index.html';

    function redirectToLogin(reason) {
      clearSession();
      if (!global.location) return;
      var currentPath = (global.location.pathname || '') + (global.location.search || '') + (global.location.hash || '');
      var sep = loginUrl.indexOf('?') === -1 ? '?' : '&';
      var dest = loginUrl + sep + 'next=' + encodeURIComponent(currentPath);
      if (reason === 'expired') {
        dest += '&reason=expired';
      }
      global.location.replace(dest);
    }

    if (!isAuthenticated()) {
      redirectToLogin();
      return;
    }

    verifyServerSession().then(function (result) {
      if (!result || !result.authenticated) {
        redirectToLogin(result && result.expired ? 'expired' : undefined);
        return;
      }
      revealDocument();
    });

    if (typeof global.addEventListener === 'function') {
      global.addEventListener('pageshow', function (event) {
        if (event && event.persisted) {
          if (!isAuthenticated()) {
            redirectToLogin();
          } else {
            verifyServerSession().then(function (result) {
              if (!result || !result.authenticated) {
                redirectToLogin(result && result.expired ? 'expired' : undefined);
              }
            });
          }
        }
      });

      global.addEventListener('storage', function (event) {
        if (event && event.key === STORAGE_KEY && !isAuthenticated()) {
          redirectToLogin();
        }
      });
    }
  }

  function guardAuthPage(options) {
    var opts = options || {};
    var defaultHomeUrl = opts.homeUrl || '../home/index.html';
    var nextParam = '';
    try {
      if (global.location && global.location.search) {
        nextParam = new URLSearchParams(global.location.search).get('next') || '';
      }
    } catch (_) {
      nextParam = '';
    }
    var targetUrl = sanitizeNextUrl(nextParam, defaultHomeUrl);

    if (isAuthenticated()) {
      verifyServerSession().then(function (result) {
        if (result && result.authenticated && global.location) {
          global.location.replace(targetUrl);
        } else {
          revealDocument();
        }
      });
      return;
    }

    verifyServerSession().then(function (result) {
      if (result && result.authenticated && global.location) {
        global.location.replace(targetUrl);
      } else {
        revealDocument();
      }
    });
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    getSession: getSession,
    setSession: setSession,
    clearSession: clearSession,
    isAuthenticated: isAuthenticated,
    getDisplayName: getDisplayName,
    getUserStorageId: getUserStorageId,
    getScopedStorageKey: getScopedStorageKey,
    sanitizeNextUrl: sanitizeNextUrl,
    verifyServerSession: verifyServerSession,
    logoutAndRedirect: logoutAndRedirect,
    guardProtectedPage: guardProtectedPage,
    guardAuthPage: guardAuthPage
  };

  global.FunFusionSession = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
