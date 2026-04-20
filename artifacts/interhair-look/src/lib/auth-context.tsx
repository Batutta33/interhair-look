import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { api, AuthUser, AUTH_EXPIRED_EVENT, clearToken, getStoredUser, setStoredUser, setToken } from './api';

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
  }, []);

  // Restore session from localStorage on mount
  useEffect(() => {
    const stored = getStoredUser();
    if (stored) {
      setUser(stored);
    }
    setIsLoading(false);
  }, []);

  // Auto-logout when any API call receives a 401 (token expired / revoked)
  useEffect(() => {
    function handleExpired() {
      logout();
      // Redirect to login if currently on an admin page
      if (window.location.pathname.startsWith('/admin')) {
        window.location.href = '/login';
      }
    }

    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
  }, [logout]);

  const login = async (email: string, password: string): Promise<AuthUser> => {
    const data = await api.auth.login(email, password);
    setToken(data.token);
    setStoredUser(data);
    setUser(data);
    return data;
  };

  const hasPermission = (permission: string) => {
    return user?.permissions?.includes(permission) ?? false;
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
