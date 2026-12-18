import React, { useState } from 'react';
import {
  CarTaxiFront,
  MoonStar,
  Scissors,
  Shirt,
  ShoppingBasket,
  Stethoscope,
  UtensilsCrossed,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { BAZAAR_PHOTO_MAP } from '../data/bazaarTrustSeed';
import type { BazaarCategoryId, BazaarListing } from '../lib/bazaarTrustTypes';

export const BAZAAR_CATEGORY_ICONS: Record<BazaarCategoryId, LucideIcon> = {
  barbers: Scissors,
  auto: CarTaxiFront,
  halal_food: UtensilsCrossed,
  grocery: ShoppingBasket,
  electrician: Zap,
  mechanics: Wrench,
  tailors: Shirt,
  medical: Stethoscope,
  masjids: MoonStar,
};

const COVER_THEMES: Record<
  BazaarCategoryId,
  {
    bg: string;
    stroke: string;
    iconBg: string;
    iconColor: string;
    labelColor: string;
    motif: 'arch' | 'grid' | 'diamond' | 'stitch' | 'lanes';
  }
> = {
  masjids: {
    bg: 'bg-gradient-to-br from-[#064E3B] via-[#065F46] to-[#042F2E]',
    stroke: 'rgba(245, 158, 11, 0.24)',
    iconBg: 'bg-amber-400/15 border border-amber-300/35',
    iconColor: 'text-amber-300',
    labelColor: 'text-emerald-100/90',
    motif: 'arch',
  },
  halal_food: {
    bg: 'bg-gradient-to-br from-[#065F46] via-[#0F5132] to-[#1B4332]',
    stroke: 'rgba(251, 191, 36, 0.2)',
    iconBg: 'bg-amber-400/15 border border-amber-300/35',
    iconColor: 'text-amber-200',
    labelColor: 'text-emerald-50/90',
    motif: 'diamond',
  },
  electrician: {
    bg: 'bg-gradient-to-br from-[#1C3B36] via-[#134E4A] to-[#0F2F2B]',
    stroke: 'rgba(245, 158, 11, 0.22)',
    iconBg: 'bg-amber-400/15 border border-amber-300/30',
    iconColor: 'text-amber-300',
    labelColor: 'text-teal-100/90',
    motif: 'grid',
  },
  mechanics: {
    bg: 'bg-gradient-to-br from-[#292524] via-[#1C1917] to-[#0F2922]',
    stroke: 'rgba(217, 119, 6, 0.24)',
    iconBg: 'bg-amber-500/15 border border-amber-400/30',
    iconColor: 'text-amber-300',
    labelColor: 'text-stone-200/90',
    motif: 'grid',
  },
  tailors: {
    bg: 'bg-gradient-to-br from-[#F3EFE6] via-[#FAF8F5] to-[#E7EFEA] dark:from-[#0A3A33] dark:via-[#064E3B] dark:to-[#042F2E]',
    stroke: 'rgba(6, 95, 70, 0.16)',
    iconBg: 'bg-[#065F46]/10 dark:bg-amber-400/15 border border-[#065F46]/20 dark:border-amber-300/30',
    iconColor: 'text-[#065F46] dark:text-amber-300',
    labelColor: 'text-stone-700 dark:text-emerald-100/90',
    motif: 'stitch',
  },
  auto: {
    bg: 'bg-gradient-to-br from-[#14532D] via-[#065F46] to-[#1E3A2F]',
    stroke: 'rgba(251, 191, 36, 0.22)',
    iconBg: 'bg-amber-400/20 border border-amber-300/40',
    iconColor: 'text-amber-200',
    labelColor: 'text-emerald-50/90',
    motif: 'lanes',
  },
  barbers: {
    bg: 'bg-gradient-to-br from-[#EFEBE2] via-[#FAF8F5] to-[#E6ECE8] dark:from-[#08332E] dark:via-[#064E3B] dark:to-[#042F2E]',
    stroke: 'rgba(6, 95, 70, 0.15)',
    iconBg: 'bg-[#065F46]/10 dark:bg-amber-400/15 border border-[#065F46]/20 dark:border-amber-300/30',
    iconColor: 'text-[#065F46] dark:text-amber-300',
    labelColor: 'text-stone-700 dark:text-emerald-100/90',
    motif: 'diamond',
  },
  grocery: {
    bg: 'bg-gradient-to-br from-[#F4EFE4] via-[#FAF8F5] to-[#E9EFE6] dark:from-[#0A3A33] dark:via-[#064E3B] dark:to-[#042F2E]',
    stroke: 'rgba(180, 83, 9, 0.16)',
    iconBg: 'bg-amber-600/10 dark:bg-amber-400/15 border border-amber-700/20 dark:border-amber-300/30',
    iconColor: 'text-amber-800 dark:text-amber-300',
    labelColor: 'text-stone-700 dark:text-emerald-100/90',
    motif: 'diamond',
  },
  medical: {
    bg: 'bg-gradient-to-br from-[#EDF5F1] via-[#FAF8F5] to-[#E2EEE8] dark:from-[#08332E] dark:via-[#064E3B] dark:to-[#042F2E]',
    stroke: 'rgba(6, 95, 70, 0.15)',
    iconBg: 'bg-[#065F46]/10 dark:bg-amber-400/15 border border-[#065F46]/20 dark:border-amber-300/30',
    iconColor: 'text-[#065F46] dark:text-amber-300',
    labelColor: 'text-stone-700 dark:text-emerald-100/90',
    motif: 'grid',
  },
};

export function resolveListingPhotoSrc(listing: BazaarListing): string | null {
  if (listing.photoDataUrl && listing.photoDataUrl.startsWith('data:image/')) {
    return listing.photoDataUrl;
  }
  if (listing.photoKey && BAZAAR_PHOTO_MAP[listing.photoKey]) {
    return BAZAAR_PHOTO_MAP[listing.photoKey];
  }
  return null;
}

interface BazaarListingMediaProps {
  listing: BazaarListing;
  categoryLabel: string;
  className?: string;
}

export const BazaarListingMedia: React.FC<BazaarListingMediaProps> = ({
  listing,
  categoryLabel,
  className = 'aspect-[4/3]',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const src = resolveListingPhotoSrc(listing);
  const theme = COVER_THEMES[listing.category] || COVER_THEMES.grocery;
  const Icon = BAZAAR_CATEGORY_ICONS[listing.category] || ShoppingBasket;

  if (src && !imgFailed) {
    return (
      <div className={`relative w-full overflow-hidden bg-stone-100 dark:bg-[#042F2E] ${className}`}>
        <img
          src={src}
          alt={`${listing.name} — ${categoryLabel} in ${listing.area}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden flex flex-col items-center justify-center p-5 text-center select-none ${theme.bg} ${className}`}
      aria-label={`${listing.name} — ${categoryLabel}`}
    >
      <svg
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none"
        viewBox="0 0 320 240"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        {theme.motif === 'arch' && (
          <>
            <path
              d="M70 240 V120 C70 72 115 36 160 22 C205 36 250 72 250 120 V240"
              stroke={theme.stroke}
              strokeWidth="1.5"
            />
            <path
              d="M92 240 V124 C92 86 126 56 160 44 C194 56 228 86 228 124 V240"
              stroke={theme.stroke}
              strokeWidth="1"
            />
            <line x1="20" y1="206" x2="300" y2="206" stroke={theme.stroke} strokeWidth="1" />
          </>
        )}
        {theme.motif === 'diamond' && (
          <>
            <rect
              x="98"
              y="58"
              width="124"
              height="124"
              transform="rotate(45 160 120)"
              stroke={theme.stroke}
              strokeWidth="1.25"
            />
            <rect
              x="116"
              y="76"
              width="88"
              height="88"
              transform="rotate(45 160 120)"
              stroke={theme.stroke}
              strokeWidth="1"
            />
            <circle cx="160" cy="120" r="92" stroke={theme.stroke} strokeWidth="0.9" />
          </>
        )}
        {theme.motif === 'grid' && (
          <>
            <path
              d="M40 0 V240 M100 0 V240 M160 0 V240 M220 0 V240 M280 0 V240 M0 60 H320 M0 120 H320 M0 180 H320"
              stroke={theme.stroke}
              strokeWidth="0.9"
            />
            <rect x="76" y="42" width="168" height="156" rx="18" stroke={theme.stroke} strokeWidth="1.4" />
          </>
        )}
        {theme.motif === 'stitch' && (
          <>
            <rect
              x="28"
              y="26"
              width="264"
              height="188"
              rx="16"
              stroke={theme.stroke}
              strokeWidth="1.5"
              strokeDasharray="6 6"
            />
            <rect
              x="44"
              y="42"
              width="232"
              height="156"
              rx="10"
              stroke={theme.stroke}
              strokeWidth="1"
            />
          </>
        )}
        {theme.motif === 'lanes' && (
          <>
            <path d="M-10 190 Q160 120 330 190" stroke={theme.stroke} strokeWidth="1.5" />
            <path d="M-10 212 Q160 142 330 212" stroke={theme.stroke} strokeWidth="1" strokeDasharray="10 8" />
            <circle cx="160" cy="108" r="78" stroke={theme.stroke} strokeWidth="1" />
          </>
        )}
      </svg>

      <div
        className={`relative z-10 w-14 h-14 rounded-2xl flex items-center justify-center mb-3 ${theme.iconBg}`}
      >
        <Icon className={`w-7 h-7 ${theme.iconColor}`} strokeWidth={1.75} />
      </div>
      <p className={`relative z-10 font-display text-base font-semibold leading-snug max-w-[220px] line-clamp-2 ${theme.labelColor}`}>
        {categoryLabel}
      </p>
      <p className={`relative z-10 text-xs mt-1 opacity-80 tabular-nums ${theme.labelColor}`}>
        {listing.area} · {listing.pincode}
      </p>
    </div>
  );
};
