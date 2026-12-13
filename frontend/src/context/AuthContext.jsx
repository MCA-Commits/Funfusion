import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  SESSION_STORAGE_KEY,
  getLocalSession,
  loginRequest,
  logoutRequest,
  registerRequest,
  verifyServerSession
} from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getLocalSession());
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  const refreshSession = useCallback(async () => {
    const result = await verifyServerSession();
    setUser(result.user || null);
    setSessionExpired(Boolean(result.expired));
    setLoading(false);
    return result;
  }, []);

  useEffect(() => {
    refreshSession();

    function handlePageShow(event) {
      if (event && event.persisted) {
        refreshSession();
      }
    }

    function handleStorage(event) {
      if (event && event.key === SESSION_STORAGE_KEY) {
        const local = getLocalSession();
        setUser(local);
        if (!local) {
          refreshSession();
        }
      }
    }

    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('storage', handleStorage);
    };
  }, [refreshSession]);

  const login = useCallback(async (credentials) => {
    const sessionUser = await loginRequest(credentials);
    setUser(sessionUser);
    setSessionExpired(false);
    return sessionUser;
  }, []);

  const signup = useCallback(async (payload) => {
    const sessionUser = await registerRequest(payload);
    setUser(sessionUser);
    setSessionExpired(false);
    return sessionUser;
  }, []);

  const logout = useCallback(async () => {
    await logoutRequest();
    setUser(null);
    setSessionExpired(false);
  }, []);

  const displayName = user ? user.name || user.email || 'Viewer' : 'Guest';

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      loading,
      sessionExpired,
      displayName,
      login,
      signup,
      logout,
      refreshSession
    }),
    [user, loading, sessionExpired, displayName, login, signup, logout, refreshSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
