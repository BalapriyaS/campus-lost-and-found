import React, { useEffect, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { ItemCard, ItemCardSkeleton } from '../components/ItemCard';
import { EmptyState, ErrorAlert } from '../components/EmptyState';
import type { ItemStats, ItemSummary } from '../types';

const HERO_IMAGE = '/src/assets/images/hero_campus_desk_1798088950898.jpg';

export function HomePage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [recentItems, setRecentItems] = useState<ItemSummary[]>([]);
  const [stats, setStats] = useState<ItemStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [itemsRes, statsRes] = await Promise.all([
          apiRequest<{ items: ItemSummary[] }>('/api/items?limit=6&sort=newest'),
          apiRequest<ItemStats>('/api/items/stats'),
        ]);
        if (!active) return;
        setRecentItems(itemsRes.items);
        setStats(statsRes);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load recent campus items.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    onNavigate(trimmed ? `/browse?q=${encodeURIComponent(trimmed)}` : '/browse');
  };

  return (
    <div className="space-y-10 md:space-y-14">
      {/* Hero Split */}
      <section className="grid lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 lg:p-10">
          <p className="text-sm font-medium text-blue-700 dark:text-blue-400">
            Campus recovery portal
          </p>
          <h1 className="mt-3 font-display text-[clamp(2rem,4vw,3.1rem)] font-bold leading-[1.12] tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
            Lost something? Let&rsquo;s get it back to its owner.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
            Report lost and found items, verify ownership through a claim, and arrange a safe handover on campus.
          </p>

          {/* Search Bar */}
          <form onSubmit={handleSearch} className="mt-6 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search headphones, keys, bottle, library..."
                aria-label="Search lost and found items"
                className="w-full h-11 pl-10 pr-4 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-900 transition-colors"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-5 text-sm font-medium text-slate-800 dark:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Search
            </button>
          </form>

          {/* Primary Actions */}
          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/report/lost')}
              className="h-11 px-5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Report Lost
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/report/found')}
              className="h-11 px-5 text-sm font-semibold text-blue-700 dark:text-blue-300 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-blue-200 dark:border-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Report Found
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[240px] sm:min-h-[300px] lg:min-h-0 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-blue-100 to-slate-100 dark:from-slate-800 dark:to-blue-950">
          {!heroImgFailed ? (
            <img
              src={HERO_IMAGE}
              alt="Sunlit university library atrium with study desk"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-8 text-center">
              <p className="font-display text-lg font-semibold text-blue-900 dark:text-blue-200">
                Main Library &amp; Campus Desk
              </p>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/15 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
            <p className="text-sm font-medium">
              Contact details stay private until a claim is verified and approved.
            </p>
          </div>
        </div>
      </section>

      {/* Full-width Tabular Stats Strip */}
      <section aria-label="Live campus item counts" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Lost items', value: stats?.lost ?? '—', href: '/browse?type=lost' },
          { label: 'Found items', value: stats?.found ?? '—', href: '/browse?type=found' },
          { label: 'Returned items', value: stats?.returned ?? '—', href: '/browse?status=Returned' },
        ].map((stat) => (
          <button
            key={stat.label}
            type="button"
            onClick={() => onNavigate(stat.href)}
            className="text-left p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-blue-300 dark:hover:border-blue-700 transition-colors cursor-pointer"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {stat.label}
            </p>
            <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {stat.value}
            </p>
          </button>
        ))}
      </section>

      {/* Recent Posts */}
      <section>
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Recent posts
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Latest lost and found reports shared across campus.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/browse')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Browse all</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <ItemCardSkeleton key={i} />
            ))}
          </div>
        ) : recentItems.length === 0 ? (
          <EmptyState
            title="No posts yet"
            description="Be the first to report a lost or found item on campus."
            actionLabel="Report an item"
            onAction={() => onNavigate('/report')}
          />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {recentItems.map((item) => (
              <ItemCard
                key={item._id}
                item={item}
                onOpen={(id) => onNavigate(`/items/${id}`)}
              />
            ))}
          </div>
        )}
      </section>

      {/* How It Works */}
      <section className="pt-4 border-t border-slate-200 dark:border-slate-800">
        <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          How it works
        </h2>
        <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-white">
              Report
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Share the item type, location, date, and a clear description.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-white">
              Match
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Browse related reports and check for the item you recognize.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-white">
              Verify
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Submit a private identifying detail for the finder or an admin to review.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-white">
              Collect
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              After approval, contact each other and arrange pickup at the Security Office.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
