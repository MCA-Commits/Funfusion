import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  fetchWatchlistFromServer,
  normalizeWatchlistState,
  readLocalWatchlist,
  saveWatchlistToServer,
  uniqueStrings
} from '../services/watchlistService';
import { useAuth } from './AuthContext';

const WatchlistContext = createContext(null);

export function WatchlistProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const [state, setState] = useState(() => readLocalWatchlist(user));

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setState({ watchlistIds: [], favouriteIds: [], watchedIds: [] });
      return;
    }
    setState(readLocalWatchlist(user));
    fetchWatchlistFromServer(user).then((synced) => {
      setState(synced);
    });
  }, [isAuthenticated, user]);

  const commitState = useCallback(
    (nextState) => {
      const normalized = normalizeWatchlistState(nextState);
      setState(normalized);
      saveWatchlistToServer(normalized, user);
      return normalized;
    },
    [user]
  );

  const toggleKey = useCallback(
    (key, id) => {
      const target = String(id || '').trim();
      if (!target) return false;
      let added = false;
      setState((prev) => {
        const list = prev[key] ? prev[key].slice() : [];
        const idx = list.indexOf(target);
        if (idx === -1) {
          list.push(target);
          added = true;
        } else {
          list.splice(idx, 1);
          added = false;
        }
        const next = { ...prev, [key]: list };
        saveWatchlistToServer(next, user);
        return next;
      });
      return added;
    },
    [user]
  );

  const toggleWatchlist = useCallback((id) => toggleKey('watchlistIds', id), [toggleKey]);
  const toggleFavourite = useCallback((id) => toggleKey('favouriteIds', id), [toggleKey]);
  const toggleWatched = useCallback((id) => toggleKey('watchedIds', id), [toggleKey]);

  const removeFromAll = useCallback(
    (id) => {
      const target = String(id || '').trim();
      commitState({
        watchlistIds: state.watchlistIds.filter((x) => x !== target),
        favouriteIds: state.favouriteIds.filter((x) => x !== target),
        watchedIds: state.watchedIds.filter((x) => x !== target)
      });
    },
    [state, commitState]
  );

  const replaceState = useCallback((nextState) => commitState(nextState), [commitState]);
  const clearAll = useCallback(
    () => commitState({ watchlistIds: [], favouriteIds: [], watchedIds: [] }),
    [commitState]
  );

  const counts = useMemo(() => {
    const combined = uniqueStrings(
      state.watchlistIds.concat(state.favouriteIds).concat(state.watchedIds)
    );
    return {
      watchlist: state.watchlistIds.length,
      favourites: state.favouriteIds.length,
      watched: state.watchedIds.length,
      totalUnique: combined.length
    };
  }, [state]);

  const isInWatchlist = useCallback((id) => state.watchlistIds.includes(id), [state.watchlistIds]);
  const isFavourite = useCallback((id) => state.favouriteIds.includes(id), [state.favouriteIds]);
  const isWatched = useCallback((id) => state.watchedIds.includes(id), [state.watchedIds]);

  const value = useMemo(
    () => ({
      state,
      counts,
      isInWatchlist,
      isFavourite,
      isWatched,
      toggleWatchlist,
      toggleFavourite,
      toggleWatched,
      removeFromAll,
      replaceState,
      clearAll
    }),
    [
      state,
      counts,
      isInWatchlist,
      isFavourite,
      isWatched,
      toggleWatchlist,
      toggleFavourite,
      toggleWatched,
      removeFromAll,
      replaceState,
      clearAll
    ]
  );

  return <WatchlistContext.Provider value={value}>{children}</WatchlistContext.Provider>;
}

export function useWatchlist() {
  const ctx = useContext(WatchlistContext);
  if (!ctx) {
    throw new Error('useWatchlist must be used inside WatchlistProvider');
  }
  return ctx;
}
