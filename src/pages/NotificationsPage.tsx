import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatRelativeTime } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorAlert } from '../components/EmptyState';
import type { AppNotification } from '../types';

export function NotificationsPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const { user, loading: authLoading, setUnreadCount } = useAuth();
  const [filter, setFilter] = useState<'all' | 'unread' | 'match' | 'claim'>('all');
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{
        notifications: AppNotification[];
        unreadCount: number;
      }>(`/api/notifications?filter=${filter}`);
      setItems(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [user, filter, setUnreadCount]);

  useEffect(() => {
    if (user) {
      void loadNotifications();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading, loadNotifications]);

  const handleMarkAllRead = async () => {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update notifications.');
    }
  };

  const handleOpenNotification = async (notif: AppNotification) => {
    if (!notif.read) {
      try {
        const res = await apiRequest<{ unreadCount: number }>(
          `/api/notifications/${encodeURIComponent(notif._id)}/read`,
          { method: 'PATCH' }
        );
        setItems((prev) =>
          prev.map((n) => (n._id === notif._id ? { ...n, read: true } : n))
        );
        setUnreadCount(res.unreadCount);
      } catch {
        // non-blocking
      }
    }
    if (notif.itemId) {
      onNavigate(`/items/${notif.itemId}`);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-lg mx-auto py-8">
        <EmptyState
          title="Sign in to view notifications"
          description="Receive instant in-app alerts when matching items are posted or your claims are updated."
          actionLabel="Sign in"
          onAction={() => onNavigate('/login?next=/notifications')}
          icon={<Bell className="w-5 h-5" />}
        />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Match suggestions and claim updates for your campus reports.
          </p>
        </div>

        <button
          type="button"
          onClick={handleMarkAllRead}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 self-start sm:self-auto whitespace-nowrap cursor-pointer"
        >
          <CheckCheck className="w-4 h-4" />
          <span>Mark all read</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="inline-flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'unread', label: 'Unread' },
            { key: 'match', label: 'Matches' },
            { key: 'claim', label: 'Claims' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3.5 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              filter === tab.key
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <div className="space-y-3 animate-pulse">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="You are all caught up"
          description={
            filter === 'all'
              ? 'Alerts will appear here whenever a matching item is posted or someone responds to your claim.'
              : 'No notifications match this filter right now.'
          }
          actionLabel={filter !== 'all' ? 'Show all' : 'Browse items'}
          onAction={() => (filter !== 'all' ? setFilter('all') : onNavigate('/browse'))}
          icon={<Bell className="w-5 h-5" />}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {items.map((notif) => (
            <button
              key={notif._id}
              type="button"
              onClick={() => handleOpenNotification(notif)}
              className={`w-full text-left p-5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer ${
                !notif.read ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                    {notif.type === 'match'
                      ? 'Match alert'
                      : notif.type === 'claim_approved'
                      ? 'Claim approved'
                      : notif.type === 'claim_rejected'
                      ? 'Claim update'
                      : 'Claim alert'}
                    {!notif.read && (
                      <span className="ml-2 text-slate-700 dark:text-slate-200 font-semibold">
                        Unread
                      </span>
                    )}
                  </p>
                  <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {notif.title}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {notif.message}
                  </p>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0 whitespace-nowrap tabular-nums">
                  {formatRelativeTime(notif.createdAt)}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
