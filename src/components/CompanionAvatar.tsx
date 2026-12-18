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
        aria-label={`${name} companion`}
        className={`flex items-center justify-center bg-[#EFE7DA] dark:bg-emerald-900/70 text-[#065F46] dark:text-amber-300 border border-amber-600/20 overflow-hidden select-none ${animate ? 'haya-float' : ''} ${className}`}
      >
        <svg viewBox="0 0 64 64" className="w-3/4 h-3/4" fill="none" aria-hidden="true">
          <circle cx="32" cy="30" r="18" fill="currentColor" opacity="0.14" />
          <path
            d="M20 42c2-11 6-20 12-20s10 9 12 20c-4 3-8 4-12 4s-8-1-12-4Z"
            fill="#8B5E34"
          />
          <circle cx="32" cy="24" r="9" fill="#A9744F" />
          <path d="M29 25l3 4 3-4h-6Z" fill="#D97706" />
          <circle cx="28.5" cy="22.5" r="1.4" fill="#1C1917" />
          <circle cx="35.5" cy="22.5" r="1.4" fill="#1C1917" />
          <path
            d="M22 33c3 2.5 17 2.5 20 0l1 5c-4 2.5-18 2.5-22 0l1-5Z"
            fill="#065F46"
          />
          <path d="M25 35.5h14" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${name} the falcon`}
      onError={() => setImgFailed(true)}
      className={`object-cover object-center select-none ${animate ? 'haya-float' : ''} ${className}`}
      loading={variant === 'portrait' ? 'eager' : 'lazy'}
    />
  );
};
