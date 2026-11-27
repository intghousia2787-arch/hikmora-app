import React from 'react';

/**
 * Subtle 8% opacity Hikmora Qalam-and-Star emblem watermark for the right side of header banners.
 */
export const QalamStarWatermark: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 0 180 120"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    <g
      stroke="currentColor"
      strokeWidth="1.5"
      className="text-amber-300 opacity-[0.08] dark:opacity-[0.11]"
    >
      {/* 8-pointed geometric star */}
      <polygon points="122,14 132,42 160,52 132,62 122,90 112,62 84,52 112,42" />
      <rect
        x="95"
        y="25"
        width="54"
        height="54"
        transform="rotate(45 122 52)"
      />
      <circle cx="122" cy="52" r="14" />
      {/* Reed Qalam (Calligraphy Pen) */}
      <path
        d="M52 104 L110 46 L118 54 L60 112 L44 114 Z"
        fill="currentColor"
        fillOpacity="0.28"
      />
      <path d="M52 104 L44 114 L56 108" />
      <path d="M110 46 L130 26 L138 34 L118 54" />
    </g>
  </svg>
);

/**
 * Faint 6% opacity architectural arch & arabesque watermark for Maktabat al-Hikmah header.
 */
export const MaktabatArchWatermark: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 0 280 160"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    <g
      stroke="currentColor"
      strokeWidth="1.5"
      className="text-amber-200 opacity-[0.06] dark:text-[#F59E0B] dark:opacity-[0.09]"
    >
      {/* Pointed Islamic Horseshoe / Moorish Arch */}
      <path d="M40 156 V88 C40 44, 96 18, 140 8 C184 18, 240 44, 240 88 V156" />
      <path d="M56 156 V92 C56 54, 102 32, 140 22 C178 32, 224 54, 224 92 V156" />
      {/* Central 8-point rosette inside arch */}
      <polygon points="140,42 148,66 172,74 148,82 140,106 132,82 108,74 132,66" />
      <circle cx="140" cy="74" r="24" />
      {/* Delicate arabesque side loops */}
      <path d="M16 140 C28 110, 28 60, 16 32" />
      <path d="M264 140 C252 110, 252 60, 264 32" />
    </g>
  </svg>
);

/**
 * Delicate corner arabesque lattice SVG accents framing the Warm Parchment Sandstone Library container.
 */
export const ArabesqueCornerAccents: React.FC = () => {
  const CornerSvg = ({ rotateClass }: { rotateClass: string }) => (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`w-10 h-10 sm:w-12 sm:h-12 text-[#B48A3E] dark:text-[#F59E0B] opacity-55 dark:opacity-45 pointer-events-none select-none ${rotateClass}`}
    >
      <path
        d="M2 58 V14 C2 7.5 7.5 2 14 2 H58"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M8 44 V16 C8 11.6 11.6 8 16 8 H44"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="2 2"
      />
      <polygon
        points="16,6 19,13 26,16 19,19 16,26 13,19 6,16 13,13"
        stroke="currentColor"
        strokeWidth="1"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <circle cx="16" cy="16" r="2.2" fill="currentColor" />
    </svg>
  );

  return (
    <>
      <div className="absolute top-1.5 left-1.5 pointer-events-none z-10">
        <CornerSvg rotateClass="" />
      </div>
      <div className="absolute top-1.5 right-1.5 pointer-events-none z-10">
        <CornerSvg rotateClass="rotate-90" />
      </div>
      <div className="absolute bottom-1.5 left-1.5 pointer-events-none z-10">
        <CornerSvg rotateClass="-rotate-90" />
      </div>
      <div className="absolute bottom-1.5 right-1.5 pointer-events-none z-10">
        <CornerSvg rotateClass="rotate-180" />
      </div>
    </>
  );
};
