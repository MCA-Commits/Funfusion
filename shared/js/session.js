(function (global) {
  'use strict';

  var STORAGE_KEY = 'FunFusionSession';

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

  function deriveName(emailOrLabel, provider) {
    var raw = String(emailOrLabel || '').trim();
    if (!raw) return provider ? String(provider) + ' User' : 'Viewer';
    var atIndex = raw.indexOf('@');
    if (atIndex > 0) {
      return raw.slice(0, atIndex);
    }
    return raw;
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
      return {
        email: String(parsed.email),
        name: String(parsed.name || deriveName(parsed.email, parsed.provider)),
        provider: String(parsed.provider || 'Email'),
        mode: parsed.mode === 'signup' ? 'signup' : 'signin',
        connectedAt: Number(parsed.connectedAt) || Date.now()
      };
    } catch (_) {
      return null;
    }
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

  function setSession(payload) {
    var data = payload || {};
    var email = String(data.email || '').trim();
    if (!email) return null;

    var normalized = {
      email: email,
      name: String(data.name || deriveName(email, data.provider)).trim() || 'Viewer',
      provider: String(data.provider || 'Email').trim() || 'Email',
      mode: data.mode === 'signup' ? 'signup' : 'signin',
      connectedAt: Number(data.connectedAt) || Date.now()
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

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    getSession: getSession,
    setSession: setSession,
    clearSession: clearSession,
    isAuthenticated: isAuthenticated,
    getDisplayName: getDisplayName
  };

  global.FunFusionSession = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
