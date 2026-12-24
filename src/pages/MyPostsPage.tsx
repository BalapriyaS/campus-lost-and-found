import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Mail, Pencil, Phone, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatDate, formatRelativeTime, statusTextClass } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorAlert, SuccessAlert } from '../components/EmptyState';
import { ItemMedia } from '../components/CategoryVisual';
import type { ClaimRecord, ItemSummary } from '../types';

interface MyPostItem extends ItemSummary {
  claims: ClaimRecord[];
}

export function MyPostsPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const { user, loading: authLoading, refreshAuth } = useAuth();
  const [tab, setTab] = useState<'posts' | 'claims'>('posts');
  const [posts, setPosts] = useState<MyPostItem[]>([]);
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [postsRes, claimsRes] = await Promise.all([
        apiRequest<{ posts: MyPostItem[] }>('/api/my/posts'),
        apiRequest<{ claims: ClaimRecord[] }>('/api/my/claims'),
      ]);
      setPosts(postsRes.posts);
      setClaims(claimsRes.claims);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your activity.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void loadData();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading, loadData]);

  const handleDelete = async (itemId: string) => {
    setBusyId(itemId);
    setError(null);
    try {
      await apiRequest(`/api/items/${encodeURIComponent(itemId)}`, { method: 'DELETE' });
      setNotice('Post deleted.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete post.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReview = async (claimId: string, decision: 'Approved' | 'Rejected') => {
    setBusyId(claimId);
    setError(null);
    try {
      await apiRequest(`/api/claims/${encodeURIComponent(claimId)}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ decision, reviewNote: (reviewNotes[claimId] || '').trim() }),
      });
      setNotice(
        decision === 'Approved'
          ? 'Claim approved. Contact details unlocked. Arrange pickup at the Campus Security Office.'
          : 'Claim rejected and claimant notified.'
      );
      await loadData();
      await refreshAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not review claim.');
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
      await loadData();
      await refreshAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not mark item as returned.');
    } finally {
      setBusyId(null);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-lg mx-auto py-8">
        <EmptyState
          title="Sign in to view your posts"
          description="Track lost and found items you reported, review incoming claims, and follow up on claims you submitted."
          actionLabel="Sign in"
          onAction={() => onNavigate('/login?next=/my-posts')}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            My posts &amp; claims
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Edit your reports, review ownership proofs, and see unlocked contact info.
          </p>
        </div>

        <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setTab('posts')}
            className={`px-4 py-1.5 min-h-[36px] text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'posts'
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            My posts ({posts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('claims')}
            className={`px-4 py-1.5 min-h-[36px] text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'claims'
                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            My claims ({claims.length})
          </button>
        </div>
      </div>

      {notice && <SuccessAlert message={notice} />}
      {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <div className="space-y-4 animate-pulse">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl" />
          ))}
        </div>
      ) : tab === 'posts' ? (
        posts.length === 0 ? (
          <EmptyState
            title="You have not posted any items yet"
            description="Report a lost or found item on campus so other students can help you match and recover it."
            actionLabel="Report an item"
            onAction={() => onNavigate('/report')}
          />
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <div
                key={post._id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row gap-4">
                  <button
                    type="button"
                    onClick={() => onNavigate(`/items/${post._id}`)}
                    className="w-full sm:w-32 aspect-[4/3] rounded-lg overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800 cursor-pointer"
                  >
                    <ItemMedia
                      src={post.imageUrl}
                      alt={post.title}
                      category={post.category}
                      type={post.type}
                      className="w-full h-full"
                    />
                  </button>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        <span className={post.type === 'lost' ? 'font-semibold text-blue-700 dark:text-blue-400' : 'font-semibold text-slate-700 dark:text-slate-200'}>
                          {post.type === 'lost' ? 'Lost' : 'Found'}
                        </span>
                        <span className="mx-1.5">·</span>
                        <span>{post.category}</span>
                        <span className="mx-1.5">·</span>
                        <span>{post.location}</span>
                        <span className="mx-1.5">·</span>
                        <span className="tabular-nums">{formatDate(post.date)}</span>
                      </span>
                      <span className={`font-semibold ${statusTextClass(post.status)}`}>
                        {post.status}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigate(`/items/${post._id}`)}
                      className="font-display text-lg font-semibold text-slate-900 dark:text-white hover:text-blue-700 dark:hover:text-blue-400 text-left cursor-pointer"
                    >
                      {post.title}
                    </button>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/items/${post._id}`)}
                        className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/posts/${post._id}/edit`)}
                        className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === post._id}
                        onClick={() => handleDelete(post._id)}
                        className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                        {post.status !== 'Returned' && post.claims.some((claim) => claim.status === 'Approved') && (
                          <button
                            type="button"
                            disabled={busyId === post._id}
                            onClick={() => handleMarkReturned(post._id)}
                            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                          >
                            Mark as Returned
                          </button>
                        )}
                    </div>
                  </div>
                </div>

                {/* Incoming Claims on this Post */}
                {post.claims.length > 0 && (
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Claims received ({post.claims.length})
                    </p>
                    {post.claims.map((claim) => (
                      <div
                        key={claim._id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2 border-b last:border-b-0 border-slate-100 dark:border-slate-800/70"
                      >
                        <div className="space-y-1 text-sm min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-slate-900 dark:text-white">
                              {claim.claimant?.name || 'Student'}
                            </span>
                            <span className="text-xs text-slate-400">·</span>
                            <span
                              className={`text-xs font-semibold ${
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
                          <p className="text-xs text-slate-600 dark:text-slate-400">
                            Verification detail: &ldquo;{claim.hiddenDetail}&rdquo;
                          </p>
                          {claim.message && (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Message: {claim.message}
                            </p>
                          )}
                          {claim.status === 'Approved' && claim.claimant?.email && (
                            <p className="text-xs text-emerald-700 dark:text-emerald-400">
                              Contact unlocked: {claim.claimant.email}
                              {claim.claimant.phone ? ` · ${claim.claimant.phone}` : ''}
                              {claim.claimant.registerNumber ? ` · ${claim.claimant.registerNumber}` : ''}
                            </p>
                          )}
                          {claim.status === 'Approved' && (
                            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                              Pickup: Please arrange pickup at the Campus Security Office. Bring a valid student ID.
                            </p>
                          )}
                        </div>

                        {claim.status === 'Pending' && (
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
                            <input
                              type="text"
                              value={reviewNotes[claim._id] || ''}
                              onChange={(e) =>
                                setReviewNotes((prev) => ({
                                  ...prev,
                                  [claim._id]: e.target.value,
                                }))
                              }
                              placeholder="Optional note..."
                              className="h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 w-full sm:w-44"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busyId === claim._id}
                                onClick={() => handleReview(claim._id, 'Approved')}
                                className="h-9 px-3.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50 cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={busyId === claim._id}
                                onClick={() => handleReview(claim._id, 'Rejected')}
                                className="h-9 px-3.5 text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg disabled:opacity-50 cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : claims.length === 0 ? (
        <EmptyState
          title="No claims submitted yet"
          description="Browse open lost and found items and submit a verification detail when you recognize one."
          actionLabel="Browse items"
          onAction={() => onNavigate('/browse')}
        />
      ) : (
        <div className="space-y-4">
          {claims.map((claim) => (
            <div
              key={claim._id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => claim.item && onNavigate(`/items/${claim.item._id}`)}
                  className="font-display text-base font-semibold text-slate-900 dark:text-white hover:text-blue-700 dark:hover:text-blue-400 text-left cursor-pointer"
                >
                  {claim.item?.title || 'Item'}
                </button>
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

              <p className="text-xs text-slate-500 dark:text-slate-400">
                Submitted {formatRelativeTime(claim.createdAt)} · Detail: &ldquo;{claim.hiddenDetail}&rdquo;
              </p>

              {claim.reviewNote && (
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  Review note: {claim.reviewNote}
                </p>
              )}

              {claim.ownerContact && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-sm space-y-1.5">
                  <p className="font-medium text-emerald-700 dark:text-emerald-400">
                    Contact unlocked for handover
                  </p>
                  <p className="text-slate-800 dark:text-slate-200">
                    {claim.ownerContact.name} ({claim.ownerContact.registerNumber})
                  </p>
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5" />
                      {claim.ownerContact.email}
                    </span>
                    {claim.ownerContact.phone && (
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Phone className="w-3.5 h-3.5" />
                        {claim.ownerContact.phone}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    Pickup: Please arrange pickup at the Campus Security Office. Bring a valid student ID.
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
