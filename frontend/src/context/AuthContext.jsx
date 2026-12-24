import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAuthToken } from '../services/api.js';

const AuthContext = createContext(null);
const TOKEN_KEY = 'kb_token';
const USER_KEY = 'kb_user';

function readUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    const t = localStorage.getItem(TOKEN_KEY);
    setAuthToken(t);
    return t;
  });
  const [user, setUser] = useState(readUser);
  const [checking, setChecking] = useState(Boolean(token));

  const persist = useCallback((t, u) => {
    setAuthToken(t);
    setToken(t);
    setUser(u);
    if (t) {
      localStorage.setItem(TOKEN_KEY, t);
      localStorage.setItem(USER_KEY, JSON.stringify(u));
    } else {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
  }, []);

  const logout = useCallback(() => persist(null, null), [persist]);

  useEffect(() => {
    if (!token) {
      setChecking(false);
      return;
    }
    // Server is the source of truth for the role.
    api.me()
      .then((r) => {
        setUser(r.user);
        localStorage.setItem(USER_KEY, JSON.stringify(r.user));
      })
      .catch((err) => {
        if (err.status === 401) logout();
      })
      .finally(() => setChecking(false));
  }, [token, logout]);

  const login = useCallback(async (email, password) => {
    const r = await api.login({ email, password });
    persist(r.token, r.user);
    return r.user;
  }, [persist]);

  const signup = useCallback(async (name, email, password) => {
    const r = await api.signup({ name, email, password });
    persist(r.token, r.user);
    return r.user;
  }, [persist]);

  const value = useMemo(() => ({ token, user, checking, isAdmin: user?.role === 'admin', login, signup, logout }), [token, user, checking, login, signup, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
