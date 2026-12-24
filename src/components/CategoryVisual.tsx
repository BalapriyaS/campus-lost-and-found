import React, { useState } from 'react';
import {
  Backpack,
  BookOpen,
  CreditCard,
  CupSoda,
  Dumbbell,
  Headphones,
  KeyRound,
  Package,
  Shirt,
} from 'lucide-react';

function pickIcon(category: string) {
  switch (category) {
    case 'Electronics':
      return Headphones;
    case 'Keys & Lanyards':
      return KeyRound;
    case 'Bags & Backpacks':
      return Backpack;
    case 'Bottles & Lunchboxes':
      return CupSoda;
    case 'Books & Stationery':
      return BookOpen;
    case 'ID Cards & Wallets':
      return CreditCard;
    case 'Clothing & Accessories':
      return Shirt;
    case 'Sports Gear':
      return Dumbbell;
    default:
      return Package;
  }
}

export function ItemMedia({
  src,
  alt,
  category,
  type,
  className = '',
}: {
  src: string | null | undefined;
  alt: string;
  category: string;
  type: 'lost' | 'found';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const Icon = pickIcon(category);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 via-slate-50 to-sky-100/80 dark:from-slate-800 dark:via-slate-900 dark:to-blue-950/60 text-blue-700/80 dark:text-blue-300/80 select-none ${className}`}
        aria-label={alt}
      >
        <Icon className="w-10 h-10 stroke-[1.5]" aria-hidden="true" />
        <span className="mt-2.5 text-xs font-medium tracking-tight text-slate-500 dark:text-slate-400">
          {category} · {type === 'lost' ? 'Lost' : 'Found'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
      loading="lazy"
    />
  );
}
