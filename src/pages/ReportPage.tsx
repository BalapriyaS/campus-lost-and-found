import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Trash2, Upload } from 'lucide-react';
import { apiRequest, compressImageToLimit } from '../lib/api';
import { formatBytes, todayIsoDate } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorAlert, SuccessAlert } from '../components/EmptyState';
import {
  CAMPUS_LOCATIONS,
  ITEM_CATEGORIES,
  type ItemDetailResponse,
  type ItemSummary,
  type ItemType,
  type MatchSuggestion,
} from '../types';

export function ReportPage({
  defaultType = 'lost',
  editItemId,
  onNavigate,
}: {
  defaultType?: ItemType;
  editItemId?: string;
  onNavigate: (path: string) => void;
}) {
  const { user, loading: authLoading, refreshAuth } = useAuth();
  const isEdit = Boolean(editItemId);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [type, setType] = useState<ItemType>(defaultType);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(ITEM_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [locationPreset, setLocationPreset] = useState<string>(CAMPUS_LOCATIONS[0]);
  const [customLocation, setCustomLocation] = useState('');
  const [date, setDate] = useState(todayIsoDate());

  // Photo state
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [compressedDataUrl, setCompressedDataUrl] = useState<string | null>(null);
  const [compressionInfo, setCompressionInfo] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [compressing, setCompressing] = useState(false);

  const [loadingItem, setLoadingItem] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    item: ItemSummary;
    matches: MatchSuggestion[];
  } | null>(null);

  useEffect(() => {
    if (!isEdit) {
      setType(defaultType);
    }
  }, [defaultType, isEdit]);

  useEffect(() => {
    if (!editItemId) return;
    let active = true;
    setLoadingItem(true);
    apiRequest<ItemDetailResponse>(`/api/items/${encodeURIComponent(editItemId)}`)
      .then((res) => {
        if (!active) return;
        const item = res.item;
        setType(item.type);
        setTitle(item.title);
        setCategory(item.category);
        setDescription(item.description);
        if ((CAMPUS_LOCATIONS as readonly string[]).includes(item.location)) {
          setLocationPreset(item.location);
          setCustomLocation('');
        } else {
          setLocationPreset('Other');
          setCustomLocation(item.location);
        }
        setDate(item.date);
        setExistingImageUrl(item.imageUrl);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load post for editing.');
      })
      .finally(() => {
        if (active) setLoadingItem(false);
      });
    return () => {
      active = false;
    };
  }, [editItemId]);

  if (!authLoading && !user) {
    return (
      <div className="max-w-lg mx-auto py-8">
        <EmptyState
          title="Sign in to report an item"
          description="Create a student account or sign in so we can link your report and alert you when a match or claim arrives."
          actionLabel="Sign in"
          onAction={() => onNavigate(`/login?next=${encodeURIComponent(isEdit ? `/posts/${editItemId}/edit` : `/report/${defaultType}`)}`)}
        />
      </div>
    );
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setCompressing(true);
    try {
      const result = await compressImageToLimit(file);
      setCompressedDataUrl(result.dataUrl);
      setRemoveImage(false);
      setCompressionInfo(
        `${formatBytes(result.originalBytes)} → ${formatBytes(result.compressedBytes)} (ready to upload)`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setCompressing(false);
    }
  };

  const handleClearPhoto = () => {
    setCompressedDataUrl(null);
    setCompressionInfo(null);
    setExistingImageUrl(null);
    setRemoveImage(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const finalLocation =
      locationPreset === 'Other' ? customLocation.trim() : locationPreset;

    if (finalLocation.length < 2) {
      setError('Please enter the campus location.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEdit && editItemId) {
        await apiRequest(`/api/items/${encodeURIComponent(editItemId)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            type,
            title: title.trim(),
            category,
            description: description.trim(),
            location: finalLocation,
            date,
            imageDataUrl: compressedDataUrl || undefined,
            removeImage: removeImage && !compressedDataUrl,
          }),
        });
        onNavigate(`/items/${editItemId}`);
      } else {
        const res = await apiRequest<{
          item: ItemSummary;
          matches: MatchSuggestion[];
        }>('/api/items', {
          method: 'POST',
          body: JSON.stringify({
            type,
            title: title.trim(),
            category,
            description: description.trim(),
            location: finalLocation,
            date,
            imageDataUrl: compressedDataUrl,
          }),
        });
        await refreshAuth();
        if (res.matches.length > 0) {
          setCreatedResult(res);
        } else {
          onNavigate(`/items/${res.item._id}`);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your post.');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdResult) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <SuccessAlert
          message={`Your ${createdResult.item.type} report "${createdResult.item.title}" is live! We found ${createdResult.matches.length} possible ${createdResult.matches.length === 1 ? 'match' : 'matches'} right away.`}
        />

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Related campus reports
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {createdResult.matches.map((m) => (
              <div
                key={m.item._id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-medium text-blue-700 dark:text-blue-400 tabular-nums">
                    {m.item.type === 'found' ? 'Found report' : 'Lost report'}
                  </p>
                  <p className="mt-1 font-display font-semibold text-slate-900 dark:text-white">
                    {m.item.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {m.item.location} · {m.item.date}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(`/items/${m.item._id}`)}
                  className="h-9 px-4 text-sm font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  View item
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/my-posts')}
              className="h-10 px-4 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Go to My Posts
            </button>
            <button
              type="button"
              onClick={() => onNavigate(`/items/${createdResult.item._id}`)}
              className="h-10 px-5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
            >
              Open my post
            </button>
          </div>
        </div>
      </div>
    );
  }

  const previewUrl = compressedDataUrl || existingImageUrl;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <button
        type="button"
        onClick={() => onNavigate(isEdit && editItemId ? `/items/${editItemId}` : '/')}
        className="inline-flex items-center gap-2 min-h-[40px] text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back</span>
      </button>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {isEdit
              ? 'Edit post'
              : type === 'lost'
              ? 'Report a lost item'
              : 'Report a found item'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Keep one unique identifying detail private so you can verify claims accurately.
          </p>
        </div>

        {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

        {loadingItem ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-11 bg-slate-200 dark:bg-slate-800 rounded-lg" />
            <div className="h-11 bg-slate-200 dark:bg-slate-800 rounded-lg" />
            <div className="h-28 bg-slate-200 dark:bg-slate-800 rounded-lg" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Report Type Switch */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
              {(['lost', 'found'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={`h-10 text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                    type === t
                      ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t === 'lost' ? 'I lost an item' : 'I found an item'}
                </button>
              ))}
            </div>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Item name
              </span>
              <input
                type="text"
                required
                minLength={3}
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Matte black wireless headphones"
                className="w-full h-11 px-3.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              />
            </label>

            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Category
                </span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-11 px-3 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  {ITEM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Date {type === 'lost' ? 'lost' : 'found'}
                </span>
                <input
                  type="date"
                  required
                  max={todayIsoDate()}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full h-11 px-3 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Campus location
                </span>
                <select
                  value={locationPreset}
                  onChange={(e) => setLocationPreset(e.target.value)}
                  className="w-full h-11 px-3 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  {CAMPUS_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                  <option value="Other">Other campus location</option>
                </select>
              </label>

              {locationPreset === 'Other' && (
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    Specify location
                  </span>
                  <input
                    type="text"
                    required
                    value={customLocation}
                    onChange={(e) => setCustomLocation(e.target.value)}
                    placeholder="e.g. Chemistry Lab 204"
                    className="w-full h-11 px-3.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </label>
              )}
            </div>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Description
              </span>
              <textarea
                required
                rows={4}
                minLength={10}
                maxLength={1200}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include color, general condition, and where exactly it was seen. Do not reveal private codes or unique inner markings."
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              />
            </label>

            {/* Photo Upload with Client-Side Compression */}
            <div className="space-y-2">
              <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                Photo (optional, auto-compressed under 500 KB)
              </span>

              {previewUrl ? (
                <div className="space-y-2">
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 aspect-[16/10] bg-slate-100 dark:bg-slate-800">
                    <img
                      src={previewUrl}
                      alt="Item preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <span>{compressionInfo || 'Current photo attached'}</span>
                    <button
                      type="button"
                      onClick={handleClearPhoto}
                      className="inline-flex items-center gap-1 font-medium text-red-700 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={compressing}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex flex-col items-center justify-center py-8 px-4 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:border-blue-400 dark:hover:border-blue-600 transition-colors cursor-pointer"
                >
                  <Upload className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                  <span className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                    {compressing ? 'Compressing photo...' : 'Choose photo (JPEG, PNG, or WebP)'}
                  </span>
                  <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Automatically resized and compressed to 500 KB or less
                  </span>
                </button>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate(isEdit && editItemId ? `/items/${editItemId}` : '/browse')}
                className="h-11 px-4 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || compressing}
                className="h-11 px-6 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 rounded-lg disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? isEdit
                    ? 'Saving...'
                    : 'Publishing...'
                  : isEdit
                  ? 'Save changes'
                  : 'Publish report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
