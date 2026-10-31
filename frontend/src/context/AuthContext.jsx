import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, get, post, put, setUnauthorizedHandler } from '../lib/api';
import { useTheme } from './ThemeContext';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [preferences, setPreferences] = useState(null);
  const [loading, setLoading] = useState(true);
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const themeRef = useRef(theme);
  themeRef.current = theme;

  const adopt = useCallback(
    (payload) => {
      setUser(payload.user);
      setPreferences(payload.preferences);
      // The account's saved theme wins so it follows the user across devices.
      if (payload.preferences?.theme && payload.preferences.theme !== themeRef.current) setTheme(payload.preferences.theme);
    },
    [setTheme]
  );

  // Restore the session on first load.
  useEffect(() => {
    let alive = true;
    api
      .get('/auth/me')
      .then((r) => alive && adopt(r.data))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [adopt]);

  // Expired / revoked session anywhere in the app -> back to the login screen with a message.
  useEffect(() => {
    setUnauthorizedHandler((code) => {
      setUser(null);
      setPreferences(null);
      toast.info(code === 'TOKEN_EXPIRED' ? 'Your session expired. Please log in again.' : 'Please log in again to continue.');
    });
    return () => setUnauthorizedHandler(null);
  }, [toast]);

  const login = useCallback(async (email, password) => {
    const data = await post('/auth/login', { email, password });
    adopt(data);
    return data;
  }, [adopt]);

  const register = useCallback(async (name, email, password) => {
    const data = await post('/auth/register', { name, email, password });
    adopt(data);
    return data;
  }, [adopt]);

  const logout = useCallback(async () => {
    try {
      await post('/auth/logout');
    } finally {
      setUser(null);
      setPreferences(null);
    }
  }, []);

  const refresh = useCallback(async () => {
    const data = await get('/auth/me');
    adopt(data);
    return data;
  }, [adopt]);

  const updatePreferences = useCallback(
    async (patch) => {
      const data = await put('/settings/preferences', patch);
      setPreferences(data.preferences);
      return data.preferences;
    },
    []
  );

  // Mirror theme changes to the account (only once logged in, and only when it actually differs).
  useEffect(() => {
    if (user && preferences && preferences.theme !== theme) {
      put('/settings/preferences', { theme })
        .then((d) => setPreferences(d.preferences))
        .catch(() => {});
    }
  }, [theme, user, preferences]);

  const value = useMemo(
    () => ({ user, preferences, loading, isAuthenticated: Boolean(user), login, register, logout, refresh, updatePreferences, setUser }),
    [user, preferences, loading, login, register, logout, refresh, updatePreferences]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};
