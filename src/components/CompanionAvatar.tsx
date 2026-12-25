import React, { useState } from 'react';
import { COMPANION_AVATAR_IMAGE, COMPANION_MOOD_IMAGES } from '../lib/companionAssets';
import type { CompanionMood } from '../lib/types';

interface CompanionAvatarProps {
  mood?: CompanionMood;
  variant?: 'portrait' | 'avatar';
  name: string;
  className?: string;
  animate?: boolean;
}

export const CompanionAvatar: React.FC<CompanionAvatarProps> = ({
  mood = 'thriving',
  variant = 'portrait',
  name,
  className = 'w-24 h-24 rounded-2xl',
  animate = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const src = variant === 'avatar' ? COMPANION_AVATAR_IMAGE : COMPANION_MOOD_IMAGES[mood];

  if (imgFailed) {
    return (
      <div
        role="img"
        aria-label={`${name}, your little Qalbi companion`}
        className={`flex items-center justify-center bg-[#FAF8F5] dark:bg-emerald-950/80 text-[#065F46] dark:text-amber-300 border border-amber-600/20 overflow-hidden select-none ${animate ? 'habibi-float' : ''} ${className}`}
      >
        {/* Pocket-sized chibi Habibi fallback (white thobe, ghutra, black agal, sunglasses) */}
        <svg viewBox="0 0 64 64" className="w-4/5 h-4/5" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="26" fill="#065F46" opacity="0.1" />
          {/* Ghutra drape */}
          <path
            d="M17 30c0-10 6.5-17 15-17s15 7 15 17v13c0 2-1.5 3-3 3H20c-1.5 0-3-1-3-3V30Z"
            fill="#FFFFFF"
            stroke="#57534E"
            strokeWidth="1.6"
          />
          {/* White thobe shoulders */}
          <path
            d="M20 44c2-4 7-5 12-5s10 1 12 5v9c-4 2-8 3-12 3s-8-1-12-3v-9Z"
            fill="#FFFFFF"
            stroke="#57534E"
            strokeWidth="1.6"
          />
          <path d="M32 40v11" stroke="#D6D3D1" strokeWidth="1.4" strokeLinecap="round" />
          {/* Face */}
          <circle cx="32" cy="29" r="10.5" fill="#E8B88A" stroke="#57534E" strokeWidth="1.5" />
          {/* Neatly trimmed little beard */}
          <path
            d="M22.5 31c1.2 6 5.2 9.2 9.5 9.2s8.3-3.2 9.5-9.2c-1 2.3-3.2 4.3-5.8 4.9h-7.4c-2.6-.6-4.8-2.6-5.8-4.9Z"
            fill="#3B2A20"
          />
          {/* Cool rounded sunglasses */}
          <rect x="23" y="25" width="7.8" height="5.8" rx="2.6" fill="#1C1917" stroke="#44403C" strokeWidth="1" />
          <rect x="33.2" y="25" width="7.8" height="5.8" rx="2.6" fill="#1C1917" stroke="#44403C" strokeWidth="1" />
          <path d="M30.8 27.6h2.4" stroke="#1C1917" strokeWidth="1.4" />
          <path d="M25 26.6l2.4 1.6" stroke="#FEF3C7" strokeWidth="0.9" strokeLinecap="round" opacity="0.6" />
          <path d="M35.2 26.6l2.4 1.6" stroke="#FEF3C7" strokeWidth="0.9" strokeLinecap="round" opacity="0.6" />
          {/* Gentle smile */}
          <path d="M29.2 33.4c1.6 1.2 4 1.2 5.6 0" stroke="#78350F" strokeWidth="1.3" strokeLinecap="round" />
          {/* Black agal */}
          <rect x="19.5" y="16.5" width="25" height="3.2" rx="1.6" fill="#1C1917" />
          <rect x="20.5" y="19.2" width="23" height="2.6" rx="1.3" fill="#292524" />
          <rect x="24" y="16.2" width="2" height="5.8" rx="0.8" fill="#D97706" />
          <rect x="38" y="16.2" width="2" height="5.8" rx="0.8" fill="#D97706" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${name}, your little Qalbi companion`}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`object-cover object-center select-none ${animate ? 'habibi-float' : ''} ${className}`}
      loading={variant === 'portrait' ? 'eager' : 'lazy'}
    />
  );
};
