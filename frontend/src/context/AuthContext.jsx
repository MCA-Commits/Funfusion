import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, setUnauthorizedHandler } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [providers, setProviders] = useState({ google: false, facebook: false, apple: false });

  const refreshSession = useCallback(async () => {
    try {
      const data = await authApi.getSession();
      if (data && data.authenticated && data.user) {
        setUser(data.user);
        setSession(data.session || null);
        setSessionExpired(false);
        return { authenticated: true, user: data.user, session: data.session };
      }
      setUser(null);
      setSession(null);
      return { authenticated: false };
    } catch (err) {
      setUser(null);
      setSession(null);
      if (err && err.data && err.data.expired) {
        setSessionExpired(true);
      }
      return { authenticated: false, expired: Boolean(err?.data?.expired) };
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
    authApi
      .getProviders()
      .then((res) => {
        if (res && res.ok && res.providers) {
          setProviders(res.providers);
        }
      })
      .catch(() => {});
  }, [refreshSession]);

  useEffect(() => {
    setUnauthorizedHandler(({ expired }) => {
      setUser(null);
      setSession(null);
      if (expired) setSessionExpired(true);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(async (payload) => {
    const data = await authApi.login(payload);
    setUser(data.user);
    setSession(data.session || null);
    setSessionExpired(false);
    return data;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await authApi.register(payload);
    setUser(data.user);
    setSession(data.session || null);
    setSessionExpired(false);
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local auth state even if network logout fails.
    } finally {
      setUser(null);
      setSession(null);
      setSessionExpired(false);
    }
  }, []);

  const displayName = useMemo(() => {
    if (!user) return 'Guest';
    if (user.fullName && String(user.fullName).trim()) return String(user.fullName).trim();
    const email = String(user.email || '');
    const at = email.indexOf('@');
    return at > 0 ? email.slice(0, at) : 'Viewer';
  }, [user]);

  const value = useMemo(
    () => ({
      user,
      session,
      loading,
      sessionExpired,
      isAuthenticated: Boolean(user),
      displayName,
      providers,
      login,
      register,
      logout,
      refreshSession
    }),
    [user, session, loading, sessionExpired, displayName, providers, login, register, logout, refreshSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
