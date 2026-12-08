import React from 'react';

/**
 * Hand-drawn pen-and-ink SVG illustrations crafted for October.
 * Uses currentColor so sketches adapt cleanly across Obsidian, Warm Paper, Matcha, and Twilight themes.
 */

export const SketchQuillStamp: React.FC<{ className?: string }> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
    {/* Stamp perforated border */}
    <path
      d="M16 14 L104 16 L106 104 L14 106 Z"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeDasharray="3 4"
      opacity="0.55"
    />
    <rect x="22" y="21" width="76" height="78" rx="2" stroke="currentColor" strokeWidth="1" opacity="0.28" />
    {/* Feather Quill */}
    <path
      d="M36 90 C44 74, 60 54, 86 30 C82 46, 74 62, 56 76 C49 81, 42 86, 36 90 Z"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M32 94 L84 32"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    {/* Ink feather barbs */}
    <path
      d="M58 55 L49 52 M65 48 L56 44 M72 41 L64 36 M60 63 L69 65 M52 70 L61 72"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="round"
      opacity="0.7"
    />
    {/* Tiny ink drop */}
    <path d="M31 97 C30 99, 33 101, 34 99 C35 97, 32 95, 31 97 Z" fill="currentColor" opacity="0.65" />
  </svg>
);

export const SketchOpenNotebook: React.FC<{ className?: string }> = ({ className = 'w-28 h-24' }) => (
  <svg viewBox="0 0 160 120" fill="none" className={className} aria-hidden="true">
    {/* Open spread */}
    <path
      d="M20 30 C44 24, 68 27, 80 35 C92 27, 116 24, 140 30 L142 94 C118 87, 94 90, 80 98 C66 90, 42 87, 18 94 Z"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    {/* Center binding */}
    <path d="M80 35 L80 98" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    {/* Handwritten lines on left page */}
    <path
      d="M30 44 Q48 41 66 45 M30 54 Q52 52 68 55 M30 64 Q45 62 62 65 M30 74 Q50 72 67 75"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
      opacity="0.55"
    />
    {/* Sketched waves & pen on right page */}
    <path
      d="M92 46 C100 43, 108 49, 118 45 C124 43, 128 45, 132 47 M92 58 Q110 55 128 59"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
      opacity="0.55"
    />
    {/* Fountain pen resting diagonally */}
    <path
      d="M104 82 L138 36 L143 40 L109 86 L101 89 Z"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
      fill="var(--bg-canvas)"
    />
    <path d="M131 45 L136 49" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

export const SketchTeacupPages: React.FC<{ className?: string }> = ({ className = 'w-24 h-20' }) => (
  <svg viewBox="0 0 140 110" fill="none" className={className} aria-hidden="true">
    {/* Floating manuscript sheets behind */}
    <path
      d="M34 22 L84 16 L90 66 L40 72 Z"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinejoin="round"
      opacity="0.65"
    />
    <path
      d="M46 34 L76 30 M47 43 L78 39 M48 52 L72 49"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="round"
      opacity="0.45"
    />
    {/* Hand-drawn teacup */}
    <path
      d="M52 56 L96 56 C96 76, 86 86, 74 86 C62 86, 52 76, 52 56 Z"
      stroke="currentColor"
      strokeWidth="1.4"
      fill="var(--bg-surface)"
    />
    <path d="M96 62 C105 62, 106 74, 94 75" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M44 88 Q74 92 104 88" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
    {/* Steam wisps */}
    <path
      d="M66 47 C63 41, 69 36, 66 30 M78 46 C75 40, 81 35, 78 29"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
      opacity="0.6"
    />
  </svg>
);

export const SketchFlutteringNotes: React.FC<{ className?: string }> = ({ className = 'w-24 h-20' }) => (
  <svg viewBox="0 0 140 110" fill="none" className={className} aria-hidden="true">
    <path d="M24 38 L58 28 L66 56 L32 66 Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" opacity="0.7" />
    <path d="M32 45 L52 39 M34 52 L54 46" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.5" />
    <path d="M76 22 L108 30 L100 60 L68 52 Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" opacity="0.8" />
    <path d="M78 33 L98 38 M76 41 L95 46" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.5" />
    <path d="M50 64 L84 62 L88 92 L54 94 Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" opacity="0.65" />
    <path d="M58 74 L78 73 M59 82 L75 81" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.45" />
  </svg>
);

export const SketchCurlyArrow: React.FC<{ className?: string }> = ({ className = 'w-24 h-16' }) => (
  <svg viewBox="0 0 140 80" fill="none" className={className} aria-hidden="true">
    <path
      d="M20 56 C44 58, 72 44, 66 28 C61 17, 44 24, 52 36 C60 49, 92 44, 118 24"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <path d="M107 22 L120 22 L116 34" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const SketchOctopusEmblem: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
    <path
      d="M20 7 C13 7, 9 12, 9 18 C9 22, 11 25, 13 27 C10 29, 8 32, 10 34 M16 28 C15 31, 14 34, 16 35 M20 28 L20 35 M24 28 C25 31, 26 34, 24 35 M27 27 C30 29, 32 32, 30 34 M27 27 C29 25, 31 22, 31 18 C31 12, 27 7, 20 7 Z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="16.5" cy="18" r="1.2" fill="currentColor" />
    <circle cx="23.5" cy="18" r="1.2" fill="currentColor" />
  </svg>
);

export const SketchWaxLetter: React.FC<{ className?: string }> = ({ className = 'w-14 h-10' }) => (
  <svg viewBox="0 0 80 56" fill="none" className={className} aria-hidden="true">
    <rect x="6" y="8" width="68" height="40" rx="3" stroke="currentColor" strokeWidth="1.3" />
    <path d="M7 10 L40 31 L73 10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="40" cy="31" r="6" stroke="currentColor" strokeWidth="1.2" fill="var(--bg-surface)" />
    <circle cx="40" cy="31" r="2.2" fill="currentColor" opacity="0.7" />
  </svg>
);

export const SketchDivider: React.FC<{ className?: string }> = ({ className = 'w-32 h-5' }) => (
  <svg viewBox="0 0 160 20" fill="none" className={className} aria-hidden="true">
    <path d="M10 10 Q42 7 66 10 M94 10 Q118 13 150 10" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.35" />
    <path d="M80 4 L80 16 M74 10 L86 10 M76 6 L84 14 M84 6 L76 14" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" opacity="0.65" />
  </svg>
);
