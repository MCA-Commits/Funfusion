(function (global) {
  'use strict';

  var STORAGE_KEY = 'FunFusionWatchlist_v1';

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

  function getSessionApi() {
    if (global && global.FunFusionSession) return global.FunFusionSession;
    if (typeof globalThis !== 'undefined' && globalThis.FunFusionSession) return globalThis.FunFusionSession;
    return null;
  }

  function getUiApi() {
    if (global && global.FunFusionUI) return global.FunFusionUI;
    if (typeof globalThis !== 'undefined' && globalThis.FunFusionUI) return globalThis.FunFusionUI;
    return null;
  }

  function showSyncError(message) {
    var ui = getUiApi();
    if (ui && typeof ui.showToast === 'function') {
      ui.showToast({ message: message, variant: 'error' });
    }
  }

  function getActiveStorageKey() {
    var sessionApi = getSessionApi();
    if (sessionApi && typeof sessionApi.getScopedStorageKey === 'function') {
      return sessionApi.getScopedStorageKey(STORAGE_KEY);
    }
    return STORAGE_KEY;
  }

  function uniqueStrings(list) {
    if (!Array.isArray(list)) return [];
    var seen = {};
    var result = [];
    list.forEach(function (item) {
      var val = String(item || '').trim();
      if (val && !seen[val]) {
        seen[val] = true;
        result.push(val);
      }
    });
    return result;
  }

  function normalizeState(parsed) {
    if (!parsed || typeof parsed !== 'object') {
      return { watchlistIds: [], favouriteIds: [], watchedIds: [] };
    }
    return {
      watchlistIds: uniqueStrings(parsed.watchlistIds),
      favouriteIds: uniqueStrings(parsed.favouriteIds),
      watchedIds: uniqueStrings(parsed.watchedIds)
    };
  }

  function readState() {
    var storage = getStorage();
    var defaults = normalizeState(null);
    if (!storage) return defaults;
    try {
      var raw = storage.getItem(getActiveStorageKey());
      if (!raw) return defaults;
      return normalizeState(JSON.parse(raw));
    } catch (_) {
      return defaults;
    }
  }

  function emitChange(state) {
    try {
      if (typeof global.window !== 'undefined' && typeof global.CustomEvent === 'function') {
        global.window.dispatchEvent(
          new global.CustomEvent('funfusion:watchlist-change', { detail: { state: state } })
        );
      }
    } catch (_) {
      // Ignore event errors in non-DOM environments.
    }
  }

  function saveLocalOnly(nextState) {
    var normalized = normalizeState(nextState);
    var storage = getStorage();
    if (storage) {
      try {
        storage.setItem(getActiveStorageKey(), JSON.stringify(normalized));
      } catch (_) {
        // Ignore storage errors gracefully.
      }
    }
    emitChange(normalized);
    return normalized;
  }

  function pushToServer(normalized, previousState) {
    var sessionApi = getSessionApi();
    if (!isHttpOrigin() || typeof global.fetch !== 'function') return Promise.resolve(null);
    if (sessionApi && !sessionApi.isAuthenticated()) return Promise.resolve(null);

    return global
      .fetch('/api/watchlist', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(normalized)
      })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok || !data || data.ok === false) {
            if (previousState) {
              saveLocalOnly(previousState);
            }
            showSyncError((data && data.error) || 'Could not sync watchlist changes with the server.');
            return null;
          }
          if (data.watchlist) {
            saveLocalOnly(data.watchlist);
          }
          return data;
        });
      })
      .catch(function () {
        if (previousState) {
          saveLocalOnly(previousState);
        }
        showSyncError('Network error while saving watchlist changes.');
        return null;
      });
  }

  function writeState(nextState) {
    var previousState = readState();
    var normalized = saveLocalOnly(nextState);
    pushToServer(normalized, previousState);
    return normalized;
  }

  function syncFromServer() {
    var sessionApi = getSessionApi();
    if (!isHttpOrigin() || typeof global.fetch !== 'function') {
      return Promise.resolve(readState());
    }
    if (sessionApi && !sessionApi.isAuthenticated()) {
      return Promise.resolve(readState());
    }
    return global
      .fetch('/api/watchlist', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store'
      })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok || !data || !data.ok || !data.watchlist) {
            if (res.status >= 500) {
              showSyncError((data && data.error) || 'Could not load watchlist from server.');
            }
            return readState();
          }
          return saveLocalOnly(data.watchlist);
        });
      })
      .catch(function () {
        return readState();
      });
  }

  function toggleInList(key, itemId) {
    var id = String(itemId || '').trim();
    if (!id) return false;
    var state = readState();
    var list = state[key] || [];
    var idx = list.indexOf(id);
    var active = false;
    if (idx === -1) {
      list.push(id);
      active = true;
    } else {
      list.splice(idx, 1);
      active = false;
    }
    state[key] = list;
    writeState(state);
    return active;
  }

  function getCounts() {
    var state = readState();
    var combined = uniqueStrings(
      state.watchlistIds.concat(state.favouriteIds).concat(state.watchedIds)
    );
    return {
      watchlist: state.watchlistIds.length,
      favourites: state.favouriteIds.length,
      watched: state.watchedIds.length,
      totalUnique: combined.length
    };
  }

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('funfusion:session-change', function (event) {
      var session = event && event.detail ? event.detail.session : null;
      if (session) {
        syncFromServer();
      } else {
        emitChange(readState());
      }
    });
  }

  if (isHttpOrigin()) {
    syncFromServer();
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    getActiveStorageKey: getActiveStorageKey,
    getState: readState,
    syncFromServer: syncFromServer,
    isInWatchlist: function (id) {
      return readState().watchlistIds.indexOf(id) !== -1;
    },
    isFavourite: function (id) {
      return readState().favouriteIds.indexOf(id) !== -1;
    },
    isWatched: function (id) {
      return readState().watchedIds.indexOf(id) !== -1;
    },
    toggleWatchlist: function (id) {
      return toggleInList('watchlistIds', id);
    },
    toggleFavourite: function (id) {
      return toggleInList('favouriteIds', id);
    },
    toggleWatched: function (id) {
      return toggleInList('watchedIds', id);
    },
    removeFromAll: function (id) {
      var target = String(id || '').trim();
      var state = readState();
      state.watchlistIds = state.watchlistIds.filter(function (x) { return x !== target; });
      state.favouriteIds = state.favouriteIds.filter(function (x) { return x !== target; });
      state.watchedIds = state.watchedIds.filter(function (x) { return x !== target; });
      writeState(state);
    },
    getCounts: getCounts,
    replaceState: function (nextState) {
      return writeState(nextState);
    },
    clearAll: function () {
      return writeState({ watchlistIds: [], favouriteIds: [], watchedIds: [] });
    }
  };

  global.FunFusionWatchlist = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
