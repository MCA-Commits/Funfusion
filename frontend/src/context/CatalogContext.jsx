import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { SEED_ITEMS, fetchCatalogFromServer } from '../services/catalogService';
import { useAuth } from './AuthContext';

const CatalogContext = createContext(null);

export function CatalogProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [items, setItems] = useState(SEED_ITEMS);
  const [loading, setLoading] = useState(false);

  const syncCatalog = useCallback(async () => {
    if (!isAuthenticated) return SEED_ITEMS;
    setLoading(true);
    try {
      const serverItems = await fetchCatalogFromServer();
      setItems(serverItems);
      return serverItems;
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      syncCatalog();
    } else {
      setItems(SEED_ITEMS);
    }
  }, [isAuthenticated, syncCatalog]);

  const getById = useCallback(
    (id) => items.find((item) => item.id === id) || null,
    [items]
  );

  const genres = useMemo(() => {
    const seen = new Set();
    const list = [];
    items.forEach((item) => {
      if (item.genre && !seen.has(item.genre)) {
        seen.add(item.genre);
        list.push(item.genre);
      }
    });
    return list;
  }, [items]);

  const languages = useMemo(() => {
    const seedLangs = [
      'English',
      'Tamil',
      'Hindi',
      'Telugu',
      'Malayalam',
      'Kannada',
      'Korean',
      'Japanese',
      'Spanish',
      'French'
    ];
    const seen = new Set();
    const list = [];
    seedLangs.concat(items.map((i) => i.language)).forEach((lang) => {
      if (lang && !seen.has(lang)) {
        seen.add(lang);
        list.push(lang);
      }
    });
    return list;
  }, [items]);

  const value = useMemo(
    () => ({
      items,
      loading,
      genres,
      languages,
      getById,
      syncCatalog
    }),
    [items, loading, genres, languages, getById, syncCatalog]
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    throw new Error('useCatalog must be used inside CatalogProvider');
  }
  return ctx;
}
