import React, { useEffect, useState } from 'react';
import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { ItemCard, ItemCardSkeleton } from '../components/ItemCard';
import { EmptyState, ErrorAlert } from '../components/EmptyState';
import {
  CAMPUS_LOCATIONS,
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  type ItemSummary,
} from '../types';

export function BrowsePage({
  initialSearch,
  onNavigate,
}: {
  initialSearch: string;
  onNavigate: (path: string) => void;
}) {
  const params = new URLSearchParams(initialSearch);
  const [q, setQ] = useState(params.get('q') || '');
  const [type, setType] = useState(params.get('type') || 'all');
  const [category, setCategory] = useState(params.get('category') || 'all');
  const [location, setLocation] = useState(params.get('location') || 'all');
  const [status, setStatus] = useState(params.get('status') || 'all');
  const [dateFrom, setDateFrom] = useState(params.get('dateFrom') || '');
  const [dateTo, setDateTo] = useState(params.get('dateTo') || '');
  const [sort, setSort] = useState(params.get('sort') || 'newest');
  const [page, setPage] = useState(Number(params.get('page')) || 1);

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [items, setItems] = useState<ItemSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sync when navigating from Home search/stat links
  useEffect(() => {
    const sp = new URLSearchParams(initialSearch);
    setQ(sp.get('q') || '');
    setType(sp.get('type') || 'all');
    setCategory(sp.get('category') || 'all');
    setLocation(sp.get('location') || 'all');
    setStatus(sp.get('status') || 'all');
    setDateFrom(sp.get('dateFrom') || '');
    setDateTo(sp.get('dateTo') || '');
    setSort(sp.get('sort') || 'newest');
    setPage(Number(sp.get('page')) || 1);
  }, [initialSearch]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      const query = new URLSearchParams();
      if (q.trim()) query.set('q', q.trim());
      if (type !== 'all') query.set('type', type);
      if (category !== 'all') query.set('category', category);
      if (location !== 'all') query.set('location', location);
      if (status !== 'all') query.set('status', status);
      if (dateFrom) query.set('dateFrom', dateFrom);
      if (dateTo) query.set('dateTo', dateTo);
      if (sort !== 'newest') query.set('sort', sort);
      query.set('page', String(page));
      query.set('limit', '12');

      // Keep URL query synced without pushing extra history entries
      const qs = query.toString();
      window.history.replaceState(null, '', `/browse${qs ? `?${qs}` : ''}`);

      try {
        const res = await apiRequest<{
          items: ItemSummary[];
          total: number;
          page: number;
          totalPages: number;
        }>(`/api/items?${qs}`);
        setItems(res.items);
        setTotal(res.total);
        setTotalPages(res.totalPages);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load items.');
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [q, type, category, location, status, dateFrom, dateTo, sort, page]);

  const hasActiveFilters =
    q.trim() !== '' ||
    type !== 'all' ||
    category !== 'all' ||
    location !== 'all' ||
    status !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '';

  const resetFilters = () => {
    setQ('');
    setType('all');
    setCategory('all');
    setLocation('all');
    setStatus('all');
    setDateFrom('');
    setDateTo('');
    setSort('newest');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Browse items
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            <span className="tabular-nums font-medium text-slate-900 dark:text-slate-200">
              {loading ? '...' : total}
            </span>{' '}
            {total === 1 ? 'report' : 'reports'} matching your filters
          </p>
        </div>

        {/* Type segmented control */}
        <div
          role="group"
          aria-label="Filter by report type"
          className="inline-flex p-1 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg self-start"
        >
          {[
            { label: 'All', value: 'all' },
            { label: 'Lost', value: 'lost' },
            { label: 'Found', value: 'found' },
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setType(tab.value);
                setPage(1);
              }}
              className={`px-4 py-1.5 min-h-[36px] text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                type === tab.value
                  ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search by item name, description, or keyword..."
              aria-label="Keyword search"
              className="w-full h-11 pl-10 pr-4 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort order"
              className="h-11 px-3 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="lg:hidden h-11 px-3.5 inline-flex items-center gap-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              {mobileFiltersOpen ? <X className="w-4 h-4" /> : <SlidersHorizontal className="w-4 h-4" />}
              <span>Filters</span>
            </button>
          </div>
        </div>

        {/* Filter fields */}
        <div
          className={`${
            mobileFiltersOpen ? 'grid' : 'hidden lg:grid'
          } grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800`}
        >
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            Category
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="h-10 px-3 text-sm font-normal rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            >
              <option value="all">All categories</option>
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            Location
            <select
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setPage(1);
              }}
              className="h-10 px-3 text-sm font-normal rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            >
              <option value="all">All locations</option>
              {CAMPUS_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            Status
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="h-10 px-3 text-sm font-normal rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            >
              <option value="all">All statuses</option>
              {ITEM_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            From date
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="h-10 px-3 text-sm font-normal rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            To date
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="h-10 px-3 text-sm font-normal rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            />
          </label>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear all filters</span>
            </button>
          </div>
        )}
      </div>

      {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

      {/* Grid */}
      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <ItemCardSkeleton key={i} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No matching items found"
          description="Try widening your date range, clearing a filter, or searching with fewer keywords."
          actionLabel={hasActiveFilters ? 'Clear filters' : 'Report an item'}
          onAction={hasActiveFilters ? resetFilters : () => onNavigate('/report')}
        />
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {items.map((item) => (
              <ItemCard
                key={item._id}
                item={item}
                onOpen={(id) => onNavigate(`/items/${id}`)}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-10 px-4 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <span className="text-sm text-slate-600 dark:text-slate-400 tabular-nums">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-10 px-4 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
