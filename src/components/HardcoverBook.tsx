import React from 'react';
import {
  BookCoverDesign,
  BookCoverFont,
  BookCoverPhotoFilter,
  WritingMood,
} from '../types';
import { getReadableContrastHex, sanitizeMediaUrl } from '../utils/notebookCustomizer';

interface HardcoverBookProps {
  title: string;
  author?: string;
  coverUrl: string;
  coverDesign?: BookCoverDesign;
  mood?: WritingMood | string;
  wordCount?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

function getFontClass(font?: BookCoverFont): string {
  switch (font) {
    case 'engraved':
      return 'font-engraved uppercase tracking-[0.06em]';
    case 'typewriter':
      return 'font-mono-nums uppercase tracking-[0.18em]';
    case 'sans-tracked':
      return 'font-ui uppercase tracking-[0.26em] font-semibold';
    default:
      return 'font-editorial';
  }
}

function getPhotoFilterStyle(filter?: BookCoverPhotoFilter): string | undefined {
  switch (filter) {
    case 'noir':
      return 'grayscale(100%) contrast(1.18)';
    case 'sepia':
      return 'sepia(68%) contrast(1.06)';
    case 'soft':
      return 'saturate(0.74) brightness(1.06)';
    default:
      return undefined;
  }
}

export const HardcoverBook: React.FC<HardcoverBookProps> = ({
  title,
  author,
  coverUrl,
  coverDesign,
  mood,
  wordCount,
  size = 'md',
  className = '',
}) => {
  const showTypography = size === 'md' || size === 'lg';
  const layout = coverDesign?.layout || 'classic-jacket';
  const safeArt =
    sanitizeMediaUrl(coverDesign?.drawingDataUrl) || sanitizeMediaUrl(coverUrl);
  const bgHex = coverDesign?.bgHex || '#161513';
  const textHex = coverDesign?.textHex || '#FAF7F0';
  const accentHex = coverDesign?.accentHex || '#D4A359';
  const stripHex = coverDesign?.stripHex || '#EAE5DA';
  const stripTextHex = getReadableContrastHex(stripHex);
  const fontClass = getFontClass(coverDesign?.titleFont);
  const alignClass = coverDesign?.titleAlign === 'left' ? 'text-left items-start' : 'text-center items-center';
  const authorLine =
    coverDesign?.authorLine?.trim() ||
    (author ? `BY ${author.toUpperCase()}` : '');
  const filterCss = getPhotoFilterStyle(coverDesign?.photoFilter);
  const splitPct = Math.max(26, Math.min(62, coverDesign?.tornSplitPercent ?? 44));

  const renderCoverBody = () => {
    // 1. Minimalist Print Jacket (inspired by "MY RECIPE BOOK / BY OLIVIA WILSON")
    if (layout === 'minimal-print') {
      const artPlacement = coverDesign?.artPlacement || 'top';
      return (
        <div
          style={{ backgroundColor: bgHex, color: textHex }}
          className="relative w-full h-full flex flex-col justify-between p-4 sm:p-5 overflow-hidden"
        >
          {artPlacement === 'top' && (
            <div className="w-full h-[46%] flex items-center justify-center overflow-hidden rounded-sm">
              {safeArt ? (
                <img
                  src={safeArt}
                  alt={title}
                  referrerPolicy="no-referrer"
                  style={{ filter: filterCss }}
                  className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                />
              ) : (
                <div
                  style={{ borderColor: accentHex }}
                  className="w-14 h-14 rounded-full border-2 opacity-60"
                />
              )}
            </div>
          )}

          {showTypography && (
            <div
              className={`flex-1 flex flex-col justify-center ${alignClass} px-2 py-2 gap-3`}
            >
              {artPlacement === 'center' && safeArt && (
                <div className="w-24 h-24 sm:w-28 sm:h-28 overflow-hidden rounded-sm">
                  <img
                    src={safeArt}
                    alt={title}
                    referrerPolicy="no-referrer"
                    style={{ filter: filterCss }}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {coverDesign?.showTitleOverlay !== false && (
                <h3
                  className={`${fontClass} ${
                    size === 'lg' ? 'text-xl leading-relaxed' : 'text-[15px] leading-snug'
                  } line-clamp-3`}
                >
                  {title}
                </h3>
              )}

              {artPlacement === 'bottom' && safeArt && (
                <div className="w-full h-24 overflow-hidden rounded-sm">
                  <img
                    src={safeArt}
                    alt={title}
                    referrerPolicy="no-referrer"
                    style={{ filter: filterCss }}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>
          )}

          {showTypography && authorLine && (
            <p
              style={{ color: textHex }}
              className={`text-[9px] font-mono-nums tracking-[0.22em] uppercase opacity-75 truncate ${
                coverDesign?.titleAlign === 'left' ? 'text-left' : 'text-center'
              }`}
            >
              {authorLine}
            </p>
          )}
        </div>
      );
    }

    // 2. Torn Paper Collage Jacket (inspired by "ECHOES OF MYSELF / NOVEL BY JULIANA SILVA")
    if (layout === 'torn-collage') {
      return (
        <div
          style={{ backgroundColor: bgHex, color: textHex }}
          className="relative w-full h-full overflow-hidden flex flex-col"
        >
          {/* Top Solid Typographic Half */}
          <div
            style={{ height: `${splitPct}%`, backgroundColor: bgHex, color: textHex }}
            className={`relative z-10 px-4 pt-5 pb-4 flex flex-col justify-center ${alignClass} shrink-0`}
          >
            {showTypography && coverDesign?.showTitleOverlay !== false && (
              <h3
                className={`${fontClass} ${
                  size === 'lg' ? 'text-[22px] leading-tight' : 'text-[16px] leading-tight'
                } line-clamp-3`}
              >
                {title}
              </h3>
            )}
          </div>

          {/* Bottom Filtered Photograph / Sketch Half */}
          <div className="relative flex-1 overflow-hidden bg-[#c8c5be]">
            {safeArt && (
              <img
                src={safeArt}
                alt={title}
                referrerPolicy="no-referrer"
                style={{ filter: filterCss }}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            )}
          </div>

          {/* Jagged Deckle-Edge SVG Torn Paper Strip across Split Seam */}
          <div
            style={{ top: `calc(${splitPct}% - 14%)` }}
            className="pointer-events-none absolute inset-x-0 h-[28%] z-20 flex items-center justify-center"
          >
            <svg
              viewBox="0 0 300 90"
              preserveAspectRatio="none"
              className="w-full h-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]"
            >
              <path
                d="M0,18 L18,12 L34,19 L52,11 L70,16 L88,8 L108,15 L126,10 L146,4 L165,12 L184,6 L204,14 L224,9 L244,17 L265,11 L284,18 L300,13 L300,72 L282,78 L262,71 L242,76 L220,70 L200,77 L180,71 L158,79 L138,72 L116,78 L95,70 L74,77 L54,71 L32,76 L14,70 L0,75 Z"
                fill={stripHex}
              />
            </svg>
            {showTypography && authorLine && (
              <span
                style={{ color: stripTextHex }}
                className="absolute px-4 text-[8.5px] sm:text-[9px] font-mono-nums tracking-[0.2em] uppercase font-medium truncate max-w-full"
              >
                {authorLine}
              </span>
            )}
          </div>
        </div>
      );
    }

    // 3. Full-Bleed Custom Art / Sketch Cover
    if (layout === 'full-bleed') {
      return (
        <div
          style={{ backgroundColor: bgHex }}
          className="relative w-full h-full overflow-hidden"
        >
          {safeArt && (
            <img
              src={safeArt}
              alt={title}
              referrerPolicy="no-referrer"
              style={{ filter: filterCss }}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          )}

          {showTypography && coverDesign?.showTitleOverlay !== false && (
            <>
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
              <div
                className={`absolute inset-x-5 bottom-4 flex flex-col gap-1 ${alignClass}`}
                style={{ color: textHex }}
              >
                <h3 className={`${fontClass} text-[17px] leading-snug font-medium line-clamp-2 drop-shadow`}>
                  {title}
                </h3>
                {authorLine && (
                  <p className="text-[10px] font-mono-nums tracking-[0.18em] uppercase opacity-85 truncate">
                    {authorLine}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      );
    }

    // 4. Classic Hardcover Foil Edition (default)
    return (
      <>
        {safeArt && (
          <img
            src={safeArt}
            alt={title}
            referrerPolicy="no-referrer"
            style={{ filter: filterCss }}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        )}

        {/* Embossed Foil Border Frame */}
        <div
          aria-hidden="true"
          style={{ borderColor: `${accentHex}45` }}
          className={`pointer-events-none absolute ${
            size === 'xs' || size === 'sm' ? 'inset-1.5' : 'inset-3 left-5'
          } rounded-[3px] border`}
        />

        {showTypography && (
          <>
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/25" />

            <div className="absolute top-4 left-6 right-4 flex items-center justify-between text-[9px] font-mono-nums uppercase tracking-[0.22em] text-[#f2e8cf]/75">
              <span>{mood || 'Edition'}</span>
              {typeof wordCount === 'number' && <span>{wordCount}w</span>}
            </div>

            <div className={`absolute bottom-4 left-6 right-4 space-y-1.5 flex flex-col ${alignClass}`}>
              <div className="w-6 h-px" style={{ backgroundColor: accentHex }} />
              <h3
                style={{ color: coverDesign?.textHex || '#FAF7F0' }}
                className={`${fontClass} text-[16px] leading-snug font-medium line-clamp-2 drop-shadow`}
              >
                {title}
              </h3>
              {(coverDesign?.authorLine || author) && (
                <p className="text-[11px] tracking-wide text-[#e2ddd3]/85 font-medium truncate">
                  {coverDesign?.authorLine || author}
                </p>
              )}
            </div>
          </>
        )}
      </>
    );
  };

  return (
    <div className={`relative select-none ${className}`}>
      {/* Stacked Cream Page Block visible behind the right & bottom board edge */}
      <div
        aria-hidden="true"
        className="absolute top-[3px] bottom-[2px] right-[-4px] left-[6px] rounded-r-[3px] border border-black/20"
        style={{
          background:
            'repeating-linear-gradient(90deg, #e7e1d4 0px, #d8d0c1 1px, #eee8dc 2px, #e2dbc9 3px)',
          boxShadow: '2px 4px 10px rgba(35,25,20,0.22)',
        }}
      />

      {/* Front Hardcover Board (True 2:3 Literary Book Proportion) */}
      <div className="relative aspect-[2/3] w-full rounded-l-[2px] rounded-r-[5px] overflow-hidden border border-black/15 dark:border-white/12 bg-[#161513] shadow-[0_14px_26px_-8px_rgba(35,25,20,0.42),0_4px_10px_-3px_rgba(35,25,20,0.2)]">
        {renderCoverBody()}

        {/* Hardcover Spine Wrap + Recessed Hinge Groove */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-[13px] z-30"
          style={{
            background:
              'linear-gradient(90deg, rgba(255,255,255,0.22) 0%, rgba(0,0,0,0.16) 34%, rgba(255,255,255,0.12) 56%, rgba(0,0,0,0.36) 80%, transparent 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-[9px] w-px bg-black/30 z-30"
        />

        {/* Subtle Cloth / Matte Specular Overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30"
          style={{
            background:
              'linear-gradient(135deg, rgba(255,255,255,0.09) 0%, transparent 40%, rgba(0,0,0,0.14) 100%)',
          }}
        />
      </div>
    </div>
  );
};
