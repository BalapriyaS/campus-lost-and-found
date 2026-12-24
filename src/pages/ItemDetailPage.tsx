import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatDate, formatRelativeTime, statusTextClass } from '../lib/format';
import { ItemMedia } from '../components/CategoryVisual';
import { ErrorAlert, SuccessAlert } from '../components/EmptyState';
import { useAuth } from '../context/AuthContext';
import type { ClaimRecord, ContactDetails, ItemDetailResponse } from '../types';

export function ItemDetailPage({
  itemId,
  onNavigate,
}: {
  itemId: string;
  onNavigate: (path: string) => void;
}) {
  const { user, refreshAuth } = useAuth();
  const [data, setData] = useState<ItemDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Claim modal state
  const [claimOpen, setClaimOpen] = useState(false);
  const [hiddenDetail, setHiddenDetail] = useState('');
  const [claimMessage, setClaimMessage] = useState('');
  const [submittingClaim, setSubmittingClaim] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  // Owner / Admin review & action states
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<ItemDetailResponse>(`/api/items/${encodeURIComponent(itemId)}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load item details.');
    } finally {
      setLoading(false);
    }
  }, [itemId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleOpenClaim = () => {
    if (!user) {
      onNavigate(`/login?next=${encodeURIComponent(`/items/${itemId}`)}`);
      return;
    }
    setClaimError(null);
    setClaimOpen(true);
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimError(null);
    if (hiddenDetail.trim().length < 5) {
      setClaimError('Please describe at least one specific detail to verify ownership.');
      return;
    }
    setSubmittingClaim(true);
    try {
      await apiRequest(`/api/items/${encodeURIComponent(itemId)}/claims`, {
        method: 'POST',
        body: JSON.stringify({
          hiddenDetail: hiddenDetail.trim(),
          message: claimMessage.trim(),
        }),
      });
      setClaimOpen(false);
      setHiddenDetail('');
      setClaimMessage('');
      setNotice('Your claim was submitted. You will be notified once it is reviewed.');
      await loadDetail();
      await refreshAuth();
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Could not submit your claim.');
    } finally {
      setSubmittingClaim(false);
    }
  };

  const handleReviewClaim = async (claimId: string, decision: 'Approved' | 'Rejected') => {
    setBusyAction(claimId);
    setError(null);
    try {
      await apiRequest(`/api/claims/${encodeURIComponent(claimId)}/review`, {
        method: 'PATCH',
        body: JSON.stringify({
          decision,
          reviewNote: (reviewNotes[claimId] || '').trim(),
        }),
      });
      setNotice(
        decision === 'Approved'
          ? 'Claim approved. Contact details are now unlocked. Arrange pickup at the Campus Security Office.'
          : 'Claim rejected.'
      );
      await loadDetail();
      await refreshAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process review.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleMarkReturned = async () => {
    setBusyAction('returned');
    setError(null);
    try {
      await apiRequest(`/api/items/${encodeURIComponent(itemId)}/mark-returned`, {
        method: 'PATCH',
      });
      setNotice('Item marked as Returned.');
      await loadDetail();
      await refreshAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark item as returned.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteItem = async () => {
    setBusyAction('delete');
    setError(null);
    try {
      await apiRequest(`/api/items/${encodeURIComponent(itemId)}`, {
        method: 'DELETE',
      });
      onNavigate('/my-posts');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete post.');
      setBusyAction(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-5 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="grid lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 aspect-[4/3] bg-slate-200 dark:bg-slate-800 rounded-2xl" />
          <div className="lg:col-span-5 space-y-4">
            <div className="h-4 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="h-8 w-4/5 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="h-24 w-full bg-slate-200 dark:bg-slate-800 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => onNavigate('/browse')}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Browse</span>
        </button>
        <ErrorAlert message={error} />
      </div>
    );
  }

  if (!data) return null;

  const {
    item,
    isOwner,
    contactDetails,
    approvedClaimantContact,
    pickupMessage,
    myClaim,
    incomingClaims,
    matches,
  } = data;
  const isAdmin = user?.role === 'admin';
  const canManage = isOwner || isAdmin;
  const contactEntries: Array<{ label: string; details: ContactDetails }> = isAdmin
    ? [
        ...(contactDetails
          ? [{ label: item.type === 'found' ? 'Finder' : 'Report owner', details: contactDetails }]
          : []),
        ...(approvedClaimantContact
          ? [{ label: 'Approved claimant', details: approvedClaimantContact }]
          : []),
      ]
    : isOwner
    ? approvedClaimantContact
      ? [{ label: 'Approved claimant', details: approvedClaimantContact }]
      : []
    : contactDetails
    ? [{ label: item.type === 'found' ? 'Finder' : 'Report owner', details: contactDetails }]
    : [];
  const ctaLabel = item.type === 'found' ? 'Claim this item' : 'I found this';

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate('/browse')}
          className="inline-flex items-center gap-2 min-h-[40px] text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Browse</span>
        </button>

        {canManage && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate(`/posts/${item._id}/edit`)}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-sm font-medium rounded-lg border border-red-200 dark:border-red-900/70 bg-white dark:bg-slate-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        )}
      </div>

      {notice && <SuccessAlert message={notice} />}
      {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

      {/* Main Detail Split */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 aspect-[4/3]">
          <ItemMedia
            src={item.imageUrl}
            alt={item.title}
            category={item.category}
            type={item.type}
            className="w-full h-full"
          />
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="text-slate-500 dark:text-slate-400">
                <span className={item.type === 'lost' ? 'font-semibold text-blue-700 dark:text-blue-400' : 'font-semibold text-slate-800 dark:text-slate-200'}>
                  {item.type === 'lost' ? 'Lost item' : 'Found item'}
                </span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{item.category}</span>
              </span>
              <span className={`font-semibold whitespace-nowrap ${statusTextClass(item.status)}`}>
                {item.status}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-[28px] font-bold leading-tight text-slate-900 dark:text-white [text-wrap:balance]">
              {item.title}
            </h1>

            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
              {item.description}
            </p>

            <dl className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>Campus location</span>
                </dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100 text-right">
                  {item.location}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>Date {item.type === 'lost' ? 'lost' : 'found'}</span>
                </dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatDate(item.date)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <UserIcon className="w-4 h-4 shrink-0" />
                  <span>Posted by</span>
                </dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {item.ownerName}
                </dd>
              </div>
            </dl>

            {/* Primary Claim / Status Action */}
            {!canManage && item.status !== 'Returned' && !myClaim && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleOpenClaim}
                  className="w-full h-11 px-5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 rounded-lg transition-colors cursor-pointer"
                >
                  {ctaLabel}
                </button>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 text-center">
                  You will be asked to describe a hidden detail to verify ownership.
                </p>
              </div>
            )}

            {myClaim && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    Your claim status
                  </span>
                  <span
                    className={`font-semibold ${
                      myClaim.status === 'Approved'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : myClaim.status === 'Rejected'
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {myClaim.status}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Submitted {formatRelativeTime(myClaim.createdAt)} · Verification detail: &ldquo;{myClaim.hiddenDetail}&rdquo;
                </p>
                {myClaim.reviewNote && (
                  <p className="text-xs text-slate-700 dark:text-slate-300">
                    Review note: {myClaim.reviewNote}
                  </p>
                )}
              </div>
            )}

            {canManage &&
              item.status !== 'Returned' &&
              incomingClaims.some((claim) => claim.status === 'Approved') && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={busyAction === 'returned'}
                    onClick={handleMarkReturned}
                    className="w-full h-10 px-4 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50 cursor-pointer"
                  >
                    {busyAction === 'returned' ? 'Marking...' : 'Mark as Returned'}
                  </button>
                </div>
              )}
          </div>

          {/* Contact Privacy Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              {contactEntries.length > 0 ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Lock className="w-4 h-4 text-slate-400" />
              )}
              <span>Contact details</span>
            </h2>

            {contactEntries.length > 0 ? (
              <div className="mt-4 space-y-2.5 text-sm">
                {contactEntries.map(({ label, details }) => (
                  <div key={label} className="space-y-2.5">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{label}</p>
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      {details.name}
                      <span className="ml-2 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {details.registerNumber}
                      </span>
                    </p>
                    <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                      <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                      <a href={`mailto:${details.email}`} className="text-blue-700 dark:text-blue-400 hover:underline break-all">
                        {details.email}
                      </a>
                    </div>
                    {details.phone && (
                      <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                        <span className="tabular-nums">{details.phone}</span>
                      </div>
                    )}
                    {(details.department || details.year) && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {[details.department, details.year].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                ))}
                {pickupMessage && (
                  <p className="pt-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {pickupMessage}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-400">
                Email and phone number remain hidden for privacy until a claim on this item is approved by the finder or an administrator.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Incoming Claims Review Queue (Owner / Admin) */}
      {canManage && incomingClaims.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Incoming claims ({incomingClaims.length})
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            {incomingClaims.map((claim: ClaimRecord) => (
              <div key={claim._id} className="p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-sm">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {claim.claimant?.name || 'Student'}
                    </span>
                    <span className="mx-1.5 text-slate-400">·</span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {formatRelativeTime(claim.createdAt)}
                    </span>
                  </div>
                  <span
                    className={`text-sm font-semibold ${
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
                    <span className="font-medium text-slate-900 dark:text-white">Hidden detail:</span>{' '}
                    {claim.hiddenDetail}
                  </p>
                  {claim.message && (
                    <p>
                      <span className="font-medium text-slate-900 dark:text-white">Message:</span>{' '}
                      {claim.message}
                    </p>
                  )}
                </div>

                {claim.status === 'Pending' && (
                  <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                    <input
                      type="text"
                      value={reviewNotes[claim._id] || ''}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({ ...prev, [claim._id]: e.target.value }))
                      }
                      placeholder="Optional note (e.g. pickup desk or reason)..."
                      className="flex-1 h-10 px-3 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyAction === claim._id}
                        onClick={() => handleReviewClaim(claim._id, 'Approved')}
                        className="h-10 px-4 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50 whitespace-nowrap cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === claim._id}
                        onClick={() => handleReviewClaim(claim._id, 'Rejected')}
                        className="h-10 px-4 text-sm font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 hover:bg-red-100 dark:hover:bg-red-950/70 rounded-lg disabled:opacity-50 whitespace-nowrap cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Suggested Matches */}
      {matches.length > 0 && (
        <section className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Related campus reports
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {matches.map((m) => (
              <button
                key={m.item._id}
                type="button"
                onClick={() => onNavigate(`/items/${m.item._id}`)}
                className="flex flex-col text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden hover:border-blue-300 dark:hover:border-blue-700 transition-colors cursor-pointer"
              >
                <div className="aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <ItemMedia
                    src={m.item.imageUrl}
                    alt={m.item.title}
                    category={m.item.category}
                    type={m.item.type}
                    className="w-full h-full"
                  />
                </div>
                <div className="p-3.5 space-y-1.5">
                  <p className="text-xs text-blue-700 dark:text-blue-400 font-medium tabular-nums">
                    {m.item.type === 'found' ? 'Found report' : 'Lost report'}
                  </p>
                  <p className="font-display text-sm font-semibold text-slate-900 dark:text-white line-clamp-2">
                    {m.item.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {m.item.location} · {formatDate(m.item.date)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Claim Modal */}
      {claimOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="claim-modal-title"
        >
          <div className="w-full sm:max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="claim-modal-title" className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {ctaLabel}
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  {item.title}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setClaimOpen(false)}
                className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {claimError && <ErrorAlert message={claimError} />}

            <form onSubmit={handleSubmitClaim} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Describe a hidden or verifying detail
                </span>
                <textarea
                  required
                  rows={3}
                  value={hiddenDetail}
                  onChange={(e) => setHiddenDetail(e.target.value)}
                  placeholder="Example: A small scratch near the left hinge, sticker on the back, or lock-screen photo."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Additional message (optional)
                </span>
                <textarea
                  rows={2}
                  value={claimMessage}
                  onChange={(e) => setClaimMessage(e.target.value)}
                  placeholder="When and where you are available on campus to meet."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </label>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setClaimOpen(false)}
                  className="h-10 px-4 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingClaim}
                  className="h-10 px-5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  {submittingClaim ? 'Submitting...' : 'Submit claim'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Delete this post?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              This will permanently remove the item, its photo, and any associated claims.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="h-10 px-4 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyAction === 'delete'}
                onClick={handleDeleteItem}
                className="h-10 px-4 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg disabled:opacity-50 cursor-pointer"
              >
                {busyAction === 'delete' ? 'Deleting...' : 'Delete post'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
