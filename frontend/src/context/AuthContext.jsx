import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { logoutSession, refreshAuthToken } from '../services/platformApi';

const AuthContext = createContext(null);

const STORAGE_KEY = 'gymflowAuthSession';

export function AuthProvider({ children }) {
  const [session, setSessionState] = useState(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  });

  const setSession = (nextSession) => {
    setSessionState(nextSession);
    if (nextSession) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSession));
      localStorage.setItem('superAdminToken', nextSession.access_token);
      localStorage.setItem('superAdminName', nextSession.name);
    } else {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('superAdminToken');
      localStorage.removeItem('superAdminName');
    }
  };

  const logout = async () => {
    const refreshToken = session?.refresh_token;
    setSession(null);
    if (refreshToken) {
      try {
        await logoutSession(refreshToken);
      } catch {
        // Local logout should still succeed if the server is unreachable.
      }
    }
  };

  useEffect(() => {
    if (!session?.refresh_token) return;
    const timer = window.setInterval(async () => {
      try {
        const refreshed = await refreshAuthToken(session.refresh_token);
        setSession(refreshed);
      } catch {
        setSession(null);
      }
    }, Math.max((session.expires_in - 60) * 1000, 60000));
    return () => window.clearInterval(timer);
  }, [session?.refresh_token, session?.expires_in]);

  const value = useMemo(() => ({
    session,
    role: session?.role,
    isAuthenticated: Boolean(session?.access_token),
    setSession,
    logout,
  }), [session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
