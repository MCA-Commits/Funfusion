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

  function readState() {
    var storage = getStorage();
    var defaults = {
      watchlistIds: [],
      favouriteIds: [],
      watchedIds: []
    };
    if (!storage) return defaults;
    try {
      var raw = storage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return defaults;
      return {
        watchlistIds: uniqueStrings(parsed.watchlistIds),
        favouriteIds: uniqueStrings(parsed.favouriteIds),
        watchedIds: uniqueStrings(parsed.watchedIds)
      };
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

  function writeState(nextState) {
    var normalized = {
      watchlistIds: uniqueStrings(nextState.watchlistIds),
      favouriteIds: uniqueStrings(nextState.favouriteIds),
      watchedIds: uniqueStrings(nextState.watchedIds)
    };
    var storage = getStorage();
    if (storage) {
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      } catch (_) {
        // Ignore storage errors gracefully.
      }
    }
    emitChange(normalized);
    return normalized;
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

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    getState: readState,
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
    clearAll: function () {
      return writeState({ watchlistIds: [], favouriteIds: [], watchedIds: [] });
    }
  };

  global.FunFusionWatchlist = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
