import React from 'react';
import { ItemMedia } from './CategoryVisual';
import { formatDate, statusTextClass } from '../lib/format';
import type { ItemSummary } from '../types';

export function ItemCard({
  item,
  onOpen,
}: {
  item: ItemSummary;
  onOpen: (id: string) => void;
}) {
  return (
    <article
      onClick={() => onOpen(item._id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(item._id);
        }
      }}
      tabIndex={0}
      role="button"
      className="group flex flex-col h-full text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-all duration-200 hover:border-blue-300 dark:hover:border-blue-700 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
    >
      <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
        <ItemMedia
          src={item.imageUrl}
          alt={item.title}
          category={item.category}
          type={item.type}
          className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>

      <div className="flex flex-col flex-1 p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="truncate">
            <span
              className={
                item.type === 'lost'
                  ? 'font-semibold text-blue-700 dark:text-blue-400'
                  : 'font-semibold text-slate-700 dark:text-slate-200'
              }
            >
              {item.type === 'lost' ? 'Lost' : 'Found'}
            </span>
            <span className="mx-1.5" aria-hidden="true">
              ·
            </span>
            <span>{item.category}</span>
          </span>
          <span className={`font-medium shrink-0 whitespace-nowrap ${statusTextClass(item.status)}`}>
            {item.status}
          </span>
        </div>

        <h3 className="mt-2 font-display text-[16px] font-semibold leading-snug text-slate-900 dark:text-slate-100 line-clamp-2 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
          {item.title}
        </h3>

        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
          {item.description}
        </p>

        <div className="mt-auto pt-4 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">
          <span className="truncate">{item.location}</span>
          <span className="shrink-0 whitespace-nowrap tabular-nums">
            {formatDate(item.date)}
          </span>
        </div>
      </div>
    </article>
  );
}

export function ItemCardSkeleton() {
  return (
    <div className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden animate-pulse">
      <div className="aspect-[4/3] w-full bg-slate-200 dark:bg-slate-800" />
      <div className="p-4 space-y-3">
        <div className="flex justify-between">
          <div className="h-3 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
          <div className="h-3 w-14 bg-slate-200 dark:bg-slate-800 rounded" />
        </div>
        <div className="h-4 w-4/5 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-3 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
        <div className="pt-3 flex justify-between border-t border-slate-100 dark:border-slate-800">
          <div className="h-3 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
          <div className="h-3 w-16 bg-slate-200 dark:bg-slate-800 rounded" />
        </div>
      </div>
    </div>
  );
}
