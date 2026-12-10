'use client';
/**
 * Browser side of our own sign-in: the signed-in user's
 * profile for headers and menus. Tokens never reach the browser; /api/auth/me returns only the
 * profile kept in the encrypted session cookie.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export interface UserProfile {
  sub: string;
  email: string;
  name: string;
  picture?: string | null;
  email_verified?: boolean;
  nickname?: string;
  [key: string]: unknown;
}

interface UserState {
  user?: UserProfile;
  error?: Error;
  isLoading: boolean;
  checkSession: () => Promise<void>;
}

const UserContext = createContext<UserState>({ isLoading: true, checkSession: async () => undefined });

export function UserProvider({
  children,
  user: initialUser,
  profileUrl = '/api/auth/me',
}: {
  children: ReactNode;
  user?: UserProfile;
  profileUrl?: string;
}) {
  const [user, setUser] = useState<UserProfile | undefined>(initialUser);
  const [error, setError] = useState<Error | undefined>();
  const [isLoading, setLoading] = useState(!initialUser);

  const checkSession = useCallback(async () => {
    try {
      const response = await fetch(profileUrl, { credentials: 'same-origin', cache: 'no-store' });
      if (response.status === 204 || response.status === 401) setUser(undefined);
      else if (response.ok) setUser((await response.json()) as UserProfile);
      else throw new Error(`Profile request failed (${response.status})`);
      setError(undefined);
    } catch (reason) {
      setError(reason instanceof Error ? reason : new Error('Profile request failed'));
    } finally {
      setLoading(false);
    }
  }, [profileUrl]);

  useEffect(() => {
    if (!initialUser) void checkSession();
  }, [initialUser, checkSession]);

  const value = useMemo(() => ({ user, error, isLoading, checkSession }), [user, error, isLoading, checkSession]);
  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}

export function useUser(): UserState {
  return useContext(UserContext);
}
