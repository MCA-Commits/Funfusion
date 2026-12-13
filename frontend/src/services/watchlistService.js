import { apiRequest } from './apiClient';
import { getScopedStorageKey } from './authService';

const BASE_WATCHLIST_KEY = 'FunFusionWatchlist_v1';

export function uniqueStrings(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  list.forEach((item) => {
    const val = String(item || '').trim();
    if (val && !seen.has(val)) {
      seen.add(val);
      out.push(val);
    }
  });
  return out;
}

export function normalizeWatchlistState(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return { watchlistIds: [], favouriteIds: [], watchedIds: [] };
  }
  return {
    watchlistIds: uniqueStrings(parsed.watchlistIds),
    favouriteIds: uniqueStrings(parsed.favouriteIds),
    watchedIds: uniqueStrings(parsed.watchedIds)
  };
}

export function readLocalWatchlist(session) {
  try {
    const raw = window.localStorage.getItem(getScopedStorageKey(BASE_WATCHLIST_KEY, session));
    return raw ? normalizeWatchlistState(JSON.parse(raw)) : normalizeWatchlistState(null);
  } catch {
    return normalizeWatchlistState(null);
  }
}

export function writeLocalWatchlist(state, session) {
  const normalized = normalizeWatchlistState(state);
  try {
    window.localStorage.setItem(getScopedStorageKey(BASE_WATCHLIST_KEY, session), JSON.stringify(normalized));
  } catch {
    // Ignore storage errors.
  }
  return normalized;
}

export async function fetchWatchlistFromServer(session) {
  try {
    const res = await apiRequest('/api/watchlist', { method: 'GET' });
    if (res && res.ok && res.watchlist) {
      return writeLocalWatchlist(res.watchlist, session);
    }
    return readLocalWatchlist(session);
  } catch {
    return readLocalWatchlist(session);
  }
}

export async function saveWatchlistToServer(nextState, session) {
  const normalized = writeLocalWatchlist(nextState, session);
  try {
    const res = await apiRequest('/api/watchlist', {
      method: 'PUT',
      body: normalized
    });
    if (res && res.ok && res.watchlist) {
      return writeLocalWatchlist(res.watchlist, session);
    }
    return normalized;
  } catch {
    return normalized;
  }
}
