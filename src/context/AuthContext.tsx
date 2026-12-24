import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getAuthToken, setAuthToken } from '../lib/api';
import type { UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  unreadCount: number;
  refreshAuth: () => Promise<void>;
  applySession: (token: string, user: UserProfile, unreadCount: number) => void;
  setUser: (user: UserProfile | null) => void;
  setUnreadCount: (count: number) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshAuth = useCallback(async () => {
    try {
      if (!getAuthToken()) {
        setUser(null);
        setUnreadCount(0);
        return;
      }
      const meRes = await apiRequest<{ user: UserProfile | null; unreadCount: number }>(
        '/api/auth/me'
      ).catch(() => ({ user: null, unreadCount: 0 }));

      if (!meRes.user) {
        setAuthToken(null);
      }
      setUser(meRes.user);
      setUnreadCount(meRes.unreadCount || 0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const applySession = useCallback(
    (token: string, nextUser: UserProfile, nextUnread: number) => {
      setAuthToken(token);
      setUser(nextUser);
      setUnreadCount(nextUnread || 0);
      setLoading(false);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      if (getAuthToken()) {
        await apiRequest('/api/auth/logout', { method: 'POST' });
      }
    } catch {
      // Clear local state regardless
    }
    setAuthToken(null);
    setUser(null);
    setUnreadCount(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        unreadCount,
        refreshAuth,
        applySession,
        setUser,
        setUnreadCount,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
