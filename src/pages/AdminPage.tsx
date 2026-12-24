import React, { useCallback, useEffect, useState } from 'react';
import { Shield, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatDate, formatRelativeTime, statusTextClass } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorAlert, SuccessAlert } from '../components/EmptyState';
import type {
  AdminOverviewCounts,
  ClaimRecord,
  ItemSummary,
  UserProfile,
} from '../types';

export function AdminPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const { user, loading: authLoading, refreshAuth } = useAuth();
  const [section, setSection] = useState<'claims' | 'posts' | 'users'>('claims');
  const [claimFilter, setClaimFilter] = useState<'Pending' | 'Approved' | 'Rejected' | 'all'>('Pending');

  const [counts, setCounts] = useState<AdminOverviewCounts | null>(null);
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [posts, setPosts] = useState<ItemSummary[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const loadAll = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    setError(null);
    try {
      const [overviewRes, claimsRes, postsRes, usersRes] = await Promise.all([
        apiRequest<{ counts: AdminOverviewCounts }>('/api/admin/overview'),
        apiRequest<{ claims: ClaimRecord[] }>(
          `/api/admin/claims?status=${claimFilter}`
        ),
        apiRequest<{ posts: ItemSummary[] }>('/api/admin/posts'),
        apiRequest<{ users: UserProfile[] }>('/api/admin/users'),
      ]);
      setCounts(overviewRes.counts);
      setClaims(claimsRes.claims);
      setPosts(postsRes.posts);
      setUsers(usersRes.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, [user, claimFilter]);

  useEffect(() => {
    if (user?.role === 'admin') {
      void loadAll();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading, loadAll]);

  const handleReviewClaim = async (claimId: string, decision: 'Approved' | 'Rejected') => {
    setBusyId(claimId);
    setError(null);
    try {
      await apiRequest(`/api/claims/${encodeURIComponent(claimId)}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ decision, reviewNote: (notes[claimId] || '').trim() }),
      });
      setNotice(
        decision === 'Approved'
          ? 'Claim approved. Contacts unlocked; arrange pickup at the Campus Security Office.'
          : 'Claim rejected.'
      );
      await loadAll();
      await refreshAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update claim.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePost = async (itemId: string) => {
    setBusyId(itemId);
    setError(null);
    try {
      await apiRequest(`/api/items/${encodeURIComponent(itemId)}`, { method: 'DELETE' });
      setNotice('Post removed.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove post.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkReturned = async (itemId: string) => {
    setBusyId(itemId);
    setError(null);
    try {
      await apiRequest(`/api/items/${encodeURIComponent(itemId)}/mark-returned`, {
        method: 'PATCH',
      });
      setNotice('Item marked as Returned.');
      await loadAll();
      await refreshAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not mark item as returned.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleUser = async (
    target: UserProfile,
    patch: { isActive?: boolean; role?: 'student' | 'admin' }
  ) => {
    setBusyId(target._id);
    setError(null);
    try {
      await apiRequest(`/api/admin/users/${encodeURIComponent(target._id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setNotice(`Updated account for ${target.name}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update user.');
    } finally {
      setBusyId(null);
    }
  };

  if (!authLoading && (!user || user.role !== 'admin')) {
    return (
      <div className="max-w-lg mx-auto py-8">
        <EmptyState
          title="Administrator access required"
          description={
            user
              ? 'Your current account does not have administrator permissions.'
              : 'Sign in with an administrator account to manage claims, posts, and users.'
          }
          actionLabel={user ? 'Back to Home' : 'Sign in'}
          onAction={() => onNavigate(user ? '/' : '/login?next=/admin')}
          icon={<Shield className="w-5 h-5" />}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Admin dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Review pending claims, manage campus listings, and oversee student accounts.
        </p>
      </div>

      {/* Overview Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          { label: 'Lost items', value: counts?.lost ?? '—' },
          { label: 'Found items', value: counts?.found ?? '—' },
          { label: 'Returned items', value: counts?.returned ?? '—' },
          { label: 'Pending claims', value: counts?.pendingClaims ?? '—' },
          { label: 'Registered users', value: counts?.totalUsers ?? '—' },
        ].map((metric) => (
          <div
            key={metric.label}
            className="p-4 sm:p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {metric.label}
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      {/* Section Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg self-start">
          {(
            [
              {
                key: 'claims',
                label:
                  counts && counts.pendingClaims > 0
                    ? `Pending claims (${counts.pendingClaims})`
                    : 'Claims',
              },
              { key: 'posts', label: 'All posts' },
              { key: 'users', label: 'Users' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSection(tab.key)}
              className={`px-4 py-1.5 min-h-[36px] text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                section === tab.key
                  ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {section === 'claims' && (
          <select
            value={claimFilter}
            onChange={(e) => setClaimFilter(e.target.value as typeof claimFilter)}
            aria-label="Filter claims by status"
            className="h-10 px-3 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 self-start"
          >
            <option value="Pending">Pending claims</option>
            <option value="Approved">Approved claims</option>
            <option value="Rejected">Rejected claims</option>
            <option value="all">All claims</option>
          </select>
        )}
      </div>

      {notice && <SuccessAlert message={notice} />}
      {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <div className="space-y-3 animate-pulse">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl" />
          ))}
        </div>
      ) : section === 'claims' ? (
        claims.length === 0 ? (
          <EmptyState
            title="No claims in this queue"
            description="Switch the filter or wait for new verification submissions from students."
          />
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
            {claims.map((claim) => (
              <div key={claim._id} className="p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <button
                      type="button"
                      onClick={() => claim.item && onNavigate(`/items/${claim.item._id}`)}
                      className="font-display font-semibold text-slate-900 dark:text-white hover:text-blue-700 dark:hover:text-blue-400 text-left cursor-pointer"
                    >
                      {claim.item?.title || 'Item'}
                    </button>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {claim.item?.type === 'lost' ? 'Lost' : 'Found'} · {claim.item?.category} · {claim.item?.location} · Item status: <span className={`font-medium ${statusTextClass(claim.item?.status || 'Open')}`}>{claim.item?.status}</span>
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      Claimant: <span className="font-medium">{claim.claimant?.name}</span> ({claim.claimant?.registerNumber}) · Owner: <span className="font-medium">{claim.owner?.name}</span> · {formatRelativeTime(claim.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-semibold whitespace-nowrap ${
                      claim.status === 'Approved'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : claim.status === 'Rejected'
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {claim.status}
                  </span>
                </div>

                <div className="text-sm text-slate-700 dark:text-slate-300 space-y-1">
                  <p>
                    <span className="font-medium text-slate-900 dark:text-white">Verification detail:</span>{' '}
                    {claim.hiddenDetail}
                  </p>
                  {claim.message && (
                    <p>
                      <span className="font-medium text-slate-900 dark:text-white">Message:</span>{' '}
                      {claim.message}
                    </p>
                  )}
                  {claim.reviewNote && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Review note: {claim.reviewNote}
                    </p>
                  )}
                </div>

                {claim.status === 'Approved' && (
                  <div className="text-xs text-emerald-700 dark:text-emerald-400 space-y-0.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <p className="font-medium">Contact details unlocked:</p>
                    <p>
                      Claimant: {claim.claimant?.email}
                      {claim.claimant?.phone ? ` · ${claim.claimant.phone}` : ''}
                    </p>
                    {claim.owner?.email && (
                      <p>
                        Owner: {claim.owner.email}
                        {claim.owner.phone ? ` · ${claim.owner.phone}` : ''}
                      </p>
                    )}
                    <p className="font-medium pt-1">
                      Pickup: Please arrange pickup at the Campus Security Office. Bring a valid student ID.
                    </p>
                  </div>
                )}
                {claim.status === 'Approved' && claim.item?.status !== 'Returned' && (
                  <button
                    type="button"
                    disabled={busyId === claim.item?._id}
                    onClick={() => claim.item && handleMarkReturned(claim.item._id)}
                    className="h-9 px-4 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50 cursor-pointer"
                  >
                    Mark as Returned
                  </button>
                )}

                {claim.status === 'Pending' && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={notes[claim._id] || ''}
                      onChange={(e) =>
                        setNotes((prev) => ({ ...prev, [claim._id]: e.target.value }))
                      }
                      placeholder="Optional admin note..."
                      className="flex-1 h-10 px-3 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyId === claim._id}
                        onClick={() => handleReviewClaim(claim._id, 'Approved')}
                        className="h-10 px-4 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50 cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === claim._id}
                        onClick={() => handleReviewClaim(claim._id, 'Rejected')}
                        className="h-10 px-4 text-sm font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg disabled:opacity-50 cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : section === 'posts' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[720px]">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Posted by</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Claims</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {posts.map((post) => (
                <tr key={post._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-white max-w-[240px] truncate">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/items/${post._id}`)}
                      className="hover:text-blue-700 dark:hover:text-blue-400 text-left cursor-pointer"
                    >
                      {post.title}
                    </button>
                  </td>
                  <td className="py-3 px-4 capitalize text-slate-600 dark:text-slate-300">
                    {post.type}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                    {post.location}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                    {post.ownerName}
                  </td>
                  <td className="py-3 px-4 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                    {formatDate(post.date)}
                  </td>
                  <td className={`py-3 px-4 font-medium whitespace-nowrap ${statusTextClass(post.status)}`}>
                    {post.status}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {post.claimCount ?? 0}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      disabled={busyId === post._id}
                      onClick={() => handleDeletePost(post._id)}
                      aria-label={`Delete ${post.title}`}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[700px]">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Register number</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4 text-right">Posts</th>
                <th className="py-3 px-4 text-right">Claims</th>
                <th className="py-3 px-4">Account</th>
                <th className="py-3 px-4 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => {
                const isSelf = user?._id === u._id;
                return (
                  <tr key={u._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                      {u.name}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {u.registerNumber}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {u.email}
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-700 dark:text-slate-300">
                      {u.role}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {u.postCount ?? 0}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {u.claimCount ?? 0}
                    </td>
                    <td className={`py-3 px-4 font-medium ${u.isActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                      {u.isActive ? 'Active' : 'Disabled'}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      {isSelf ? (
                        <span className="text-xs text-slate-400">You</span>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={busyId === u._id}
                            onClick={() =>
                              handleToggleUser(u, {
                                role: u.role === 'admin' ? 'student' : 'admin',
                              })
                            }
                            className="h-8 px-2.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            {u.role === 'admin' ? 'Make student' : 'Make admin'}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === u._id}
                            onClick={() => handleToggleUser(u, { isActive: !u.isActive })}
                            className={`h-8 px-2.5 text-xs font-medium rounded-md border cursor-pointer ${
                              u.isActive
                                ? 'border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40'
                                : 'border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                            }`}
                          >
                            {u.isActive ? 'Disable' : 'Activate'}
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
