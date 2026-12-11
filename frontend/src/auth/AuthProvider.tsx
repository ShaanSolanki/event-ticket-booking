import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler } from '../api/client';
import { clearSession, loadSession, saveSession } from '../api/session';
import type { Session, User } from '../api/types';

interface AuthValue {
  user: User | null;
  login(email: string, password: string): Promise<void>;
  register(name: string, email: string, password: string): Promise<void>;
  logout(): void;
}

const AuthContext = createContext<AuthValue | null>(null);

/**
 * Holds who is logged in. The session survives a reload (localStorage) and
 * ends on log out or as soon as the API answers 401, e.g. an expired token.
 * Cached data is dropped on log out, so the next user never sees it.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession);
  const queryClient = useQueryClient();

  const start = useCallback((next: Session) => {
    saveSession(next);
    setSession(next);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setSession(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => setUnauthorizedHandler(logout), [logout]);

  const value = useMemo<AuthValue>(
    () => ({
      user: session?.user ?? null,
      async login(email, password) {
        start(await api<Session>('/api/auth/login', { method: 'POST', body: { email, password } }));
      },
      async register(name, email, password) {
        start(await api<Session>('/api/auth/register', { method: 'POST', body: { name, email, password } }));
      },
      logout,
    }),
    [session, start, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
