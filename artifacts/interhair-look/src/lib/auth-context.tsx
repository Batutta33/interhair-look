import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { api, AuthUser, AUTH_EXPIRED_EVENT, clearToken, getStoredUser, getToken, setStoredUser, setToken } from './api';

type AuthUserPatch = Partial<AuthUser> & {
  id?: string;
  sub?: string;
};

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  refreshUser: () => Promise<AuthUser | null>;
  syncUser: (patch: AuthUserPatch) => void;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

function mergeAuthUser(patch: AuthUserPatch, current?: AuthUser | null): AuthUser {
  const role = patch.role ?? current?.role ?? '';

  return {
    token: patch.token ?? current?.token ?? getToken() ?? '',
    userId: patch.userId ?? patch.id ?? patch.sub ?? current?.userId ?? '',
    email: patch.email ?? current?.email ?? '',
    fullName: patch.fullName ?? current?.fullName ?? '',
    role,
    roleLabel: patch.roleLabel ?? current?.roleLabel ?? role,
    permissions: patch.permissions ?? current?.permissions ?? [],
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
  }, []);

  const syncUser = useCallback((patch: AuthUserPatch) => {
    const merged = mergeAuthUser(patch, user);
    setStoredUser(merged);
    setUser(merged);
  }, [user]);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    if (!getToken()) return null;

    const fresh = await api.auth.me();
    const merged = mergeAuthUser(fresh, getStoredUser());

    setStoredUser(merged);
    setUser(merged);
    return merged;
  }, []);

  // Restore session from localStorage, then replace it with fresh server data.
  useEffect(() => {
    let cancelled = false;
    const stored = getStoredUser();

    if (stored) {
      setUser(stored);
    }

    if (!getToken()) {
      setIsLoading(false);
      return () => { cancelled = true; };
    }

    api.auth.me()
      .then(fresh => {
        if (cancelled) return;
        const merged = mergeAuthUser(fresh, stored);
        setStoredUser(merged);
        setUser(merged);
      })
      .catch(() => {
        if (cancelled) return;
        clearToken();
        setUser(null);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => { cancelled = true; };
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
    const data = mergeAuthUser(await api.auth.login(email, password));
    setToken(data.token);
    setStoredUser(data);
    setUser(data);
    return data;
  };

  const hasPermission = (permission: string) => {
    return user?.permissions?.includes(permission) ?? false;
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, refreshUser, syncUser, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
