import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useToast } from '../components/ui';
import {
  authService,
  clearStoredToken,
  getStoredToken,
  setSessionExpiredHandler,
  setStoredToken,
} from '../services';
import type { LoginPayload, UserDto } from '../types/api';

interface AuthContextValue {
  user: UserDto | null;
  initializing: boolean;
  login: (payload: LoginPayload) => Promise<UserDto>;
  logout: () => void;
  refreshUser: () => Promise<UserDto | null>;
  setUser: (user: UserDto | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function getHomeRoute(user: UserDto | null): string {
  if (!user) return '/login';
  if (user.status !== 'approved') return '/status';
  if (user.role === 'registry') return '/registry';
  if (user.role === 'judge') return '/judge';
  return '/lawyer';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { showToast } = useToast();
  const [user, setUser] = useState<UserDto | null>(null);
  const [initializing, setInitializing] = useState<boolean>(() => Boolean(getStoredToken()));

  const logout = useCallback(() => {
    clearStoredToken();
    setUser(null);
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      clearStoredToken();
      setUser(null);
      showToast('Your session has expired. Please sign in again.', 'warning', 'Session Expired');
    });
    return () => setSessionExpiredHandler(null);
  }, [showToast]);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;

    let cancelled = false;
    authService
      .me()
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch(() => {
        if (!cancelled) {
          clearStoredToken();
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setInitializing(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload): Promise<UserDto> => {
    const res = await authService.login({
      email: payload.email.trim(),
      password: payload.password,
    });
    setStoredToken(res.access_token);
    setUser(res.user);
    return res.user;
  }, []);

  const refreshUser = useCallback(async (): Promise<UserDto | null> => {
    if (!getStoredToken()) return null;
    const me = await authService.me();
    setUser(me);
    return me;
  }, []);

  const value = useMemo(
    () => ({
      user,
      initializing,
      login,
      logout,
      refreshUser,
      setUser,
    }),
    [user, initializing, login, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
