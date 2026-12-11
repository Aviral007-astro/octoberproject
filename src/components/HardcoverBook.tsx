import React from 'react';
import {
  BookCoverDesign,
  BookCoverFont,
  BookCoverPhotoFilter,
  WritingMood,
} from '../types';
import { isLegacyAiAssetUrl, pickBookclothForBook } from '../utils/bookclothPalette';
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
      return 'font-mono-nums uppercase tracking-[0.15em]';
    case 'sans-tracked':
      return 'font-ui uppercase tracking-[0.22em] font-semibold';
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

function formatCleanAuthor(raw?: string): string {
  if (!raw) return '';
  return raw.replace(/^BY\s+/i, '').trim();
}

export const HardcoverBook: React.FC<HardcoverBookProps> = ({
  title,
  author,
  coverUrl,
  coverDesign,
  size = 'md',
  className = '',
}) => {
  const showTypography = size === 'md' || size === 'lg';
  const swatch = pickBookclothForBook(title);
  const layout = coverDesign?.layout || 'classic-jacket';

  const rawDrawing = isLegacyAiAssetUrl(coverDesign?.drawingDataUrl)
    ? ''
    : sanitizeMediaUrl(coverDesign?.drawingDataUrl);
  const rawPhoto = isLegacyAiAssetUrl(coverUrl) ? '' : sanitizeMediaUrl(coverUrl);
  const safeArt = rawDrawing || rawPhoto;

  const bgHex = coverDesign?.bgHex || swatch.bgHex;
  const textHex = coverDesign?.textHex || swatch.textHex;
  const accentHex = coverDesign?.accentHex || swatch.accentHex;
  const stripHex = coverDesign?.stripHex || swatch.stripHex;
  const stripTextHex = getReadableContrastHex(stripHex);
  const fontClass = getFontClass(coverDesign?.titleFont);
  const isCentered = coverDesign?.titleAlign === 'center';
  const alignClass = isCentered ? 'text-center items-center' : 'text-left items-start';
  const cleanAuthor = formatCleanAuthor(coverDesign?.authorLine || author);
  const filterCss = getPhotoFilterStyle(coverDesign?.photoFilter);
  const splitPct = Math.max(26, Math.min(62, coverDesign?.tornSplitPercent ?? 44));

  const renderClothTypography = () => (
    <div
      style={{ backgroundColor: bgHex, color: textHex }}
      className="relative w-full h-full flex flex-col justify-between overflow-hidden"
    >
      {/* Subtle woven linen bookcloth texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.28) 2px, rgba(0,0,0,0.28) 3px), repeating-linear-gradient(90deg, transparent, transparent 2px, rgba(255,255,255,0.22) 2px, rgba(255,255,255,0.22) 3px)',
        }}
      />

      {/* Quiet hairline publisher frame */}
      <div
        aria-hidden="true"
        style={{ borderColor: `${textHex}24` }}
        className={`pointer-events-none absolute ${
          size === 'xs' || size === 'sm' ? 'inset-1.5 left-2.5' : 'inset-3.5 left-5'
        } rounded-[2px] border`}
      />

      {showTypography ? (
        <div
          className={`relative z-10 h-full flex flex-col justify-between ${
            size === 'lg' ? 'p-7 pl-9' : 'p-5 pl-7'
          } ${alignClass}`}
        >
          {/* Top Title Block */}
          <div className={`w-full pt-1.5 flex flex-col gap-3 ${alignClass}`}>
            <div
              className="w-7 h-[1.5px] opacity-60"
              style={{ backgroundColor: accentHex }}
            />
            {coverDesign?.showTitleOverlay !== false && (
              <h3
                style={{ color: textHex }}
                className={`${fontClass} ${
                  size === 'lg'
                    ? 'text-[23px] leading-[1.18]'
                    : 'text-[17px] leading-[1.22]'
                } font-medium tracking-[-0.015em] line-clamp-4`}
              >
                {title}
              </h3>
            )}
          </div>

          {/* Quiet Author Colophon at Bottom */}
          {cleanAuthor && (
            <p
              style={{ color: textHex }}
              className={`w-full text-[10.5px] tracking-[0.08em] opacity-75 font-medium truncate ${
                isCentered ? 'text-center' : 'text-left'
              }`}
            >
              {cleanAuthor}
            </p>
          )}
        </div>
      ) : (
        <div className="relative z-10 h-full flex items-end p-2 pl-3">
          <div
            className="w-4 h-[1.5px] opacity-65"
            style={{ backgroundColor: accentHex }}
          />
        </div>
      )}
    </div>
  );

  const renderCoverBody = () => {
    // Default pure typographic clothbound jacket whenever no custom user photo/drawing is provided
    if (!safeArt && (layout === 'classic-jacket' || layout === 'full-bleed' || layout === 'minimal-print')) {
      return renderClothTypography();
    }

    // 1. Minimalist Print Jacket (with custom uploaded image)
    if (layout === 'minimal-print') {
      const artPlacement = coverDesign?.artPlacement || 'top';
      return (
        <div
          style={{ backgroundColor: bgHex, color: textHex }}
          className="relative w-full h-full flex flex-col justify-between p-4 pl-6 sm:p-5 sm:pl-7 overflow-hidden"
        >
          {artPlacement === 'top' && safeArt && (
            <div className="w-full h-[46%] flex items-center justify-center overflow-hidden rounded-[2px]">
              <img
                src={safeArt}
                alt={title}
                referrerPolicy="no-referrer"
                style={{ filter: filterCss }}
                className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
          )}

          {showTypography && (
            <div className={`flex-1 flex flex-col justify-center ${alignClass} px-1 py-2 gap-3`}>
              {artPlacement === 'center' && safeArt && (
                <div className="w-24 h-24 sm:w-28 sm:h-28 overflow-hidden rounded-[2px]">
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
                    size === 'lg' ? 'text-xl leading-snug' : 'text-[16px] leading-snug'
                  } line-clamp-3`}
                >
                  {title}
                </h3>
              )}

              {artPlacement === 'bottom' && safeArt && (
                <div className="w-full h-24 overflow-hidden rounded-[2px]">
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

          {showTypography && cleanAuthor && (
            <p
              style={{ color: textHex }}
              className={`text-[10px] tracking-[0.1em] opacity-75 truncate ${
                isCentered ? 'text-center' : 'text-left'
              }`}
            >
              {cleanAuthor}
            </p>
          )}
        </div>
      );
    }

    // 2. Torn Paper Collage Jacket (works cleanly both with cloth band or user photo)
    if (layout === 'torn-collage') {
      return (
        <div
          style={{ backgroundColor: bgHex, color: textHex }}
          className="relative w-full h-full overflow-hidden flex flex-col"
        >
          <div
            style={{ height: `${splitPct}%`, backgroundColor: bgHex, color: textHex }}
            className={`relative z-10 px-5 pl-7 pt-5 pb-4 flex flex-col justify-center ${alignClass} shrink-0`}
          >
            {showTypography && coverDesign?.showTitleOverlay !== false && (
              <h3
                className={`${fontClass} ${
                  size === 'lg' ? 'text-[21px] leading-tight' : 'text-[16px] leading-tight'
                } line-clamp-3`}
              >
                {title}
              </h3>
            )}
          </div>

          <div
            className="relative flex-1 overflow-hidden"
            style={{ backgroundColor: safeArt ? '#c8c5be' : `${accentHex}38` }}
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
          </div>

          <div
            style={{ top: `calc(${splitPct}% - 14%)` }}
            className="pointer-events-none absolute inset-x-0 h-[28%] z-20 flex items-center justify-center"
          >
            <svg
              viewBox="0 0 300 90"
              preserveAspectRatio="none"
              className="w-full h-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.35)]"
            >
              <path
                d="M0,18 L18,12 L34,19 L52,11 L70,16 L88,8 L108,15 L126,10 L146,4 L165,12 L184,6 L204,14 L224,9 L244,17 L265,11 L284,18 L300,13 L300,72 L282,78 L262,71 L242,76 L220,70 L200,77 L180,71 L158,79 L138,72 L116,78 L95,70 L74,77 L54,71 L32,76 L14,70 L0,75 Z"
                fill={stripHex}
              />
            </svg>
            {showTypography && cleanAuthor && (
              <span
                style={{ color: stripTextHex }}
                className="absolute px-5 text-[9px] tracking-[0.14em] uppercase font-medium truncate max-w-full"
              >
                {cleanAuthor}
              </span>
            )}
          </div>
        </div>
      );
    }

    // 3. Full-Bleed User Photo Cover
    if (layout === 'full-bleed') {
      return (
        <div
          style={{ backgroundColor: bgHex }}
          className="relative w-full h-full overflow-hidden"
        >
          <img
            src={safeArt}
            alt={title}
            referrerPolicy="no-referrer"
            style={{ filter: filterCss }}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />

          {showTypography && coverDesign?.showTitleOverlay !== false && (
            <>
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/15" />
              <div
                className={`absolute inset-x-5 pl-2 bottom-4 flex flex-col gap-1 ${alignClass}`}
                style={{ color: '#FAF5EC' }}
              >
                <h3 className={`${fontClass} text-[17px] leading-snug font-medium line-clamp-2 drop-shadow`}>
                  {title}
                </h3>
                {cleanAuthor && (
                  <p className="text-[10.5px] tracking-[0.08em] opacity-85 truncate">
                    {cleanAuthor}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      );
    }

    // 4. Classic Jacket with User-Uploaded Photo (zero mood/wordCount badges)
    return (
      <>
        <img
          src={safeArt}
          alt={title}
          referrerPolicy="no-referrer"
          style={{ filter: filterCss }}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />

        <div
          aria-hidden="true"
          style={{ borderColor: `${accentHex}55` }}
          className={`pointer-events-none absolute ${
            size === 'xs' || size === 'sm' ? 'inset-1.5' : 'inset-3 left-5'
          } rounded-[2px] border`}
        />

        {showTypography && coverDesign?.showTitleOverlay !== false && (
          <>
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/10" />
            <div className={`absolute bottom-4 left-6 right-4 space-y-1.5 flex flex-col ${alignClass}`}>
              <div className="w-6 h-px" style={{ backgroundColor: accentHex }} />
              <h3
                style={{ color: '#FAF5EC' }}
                className={`${fontClass} text-[16px] leading-snug font-medium line-clamp-2 drop-shadow`}
              >
                {title}
              </h3>
              {cleanAuthor && (
                <p className="text-[10.5px] tracking-[0.06em] text-[#ede6d8]/85 font-medium truncate">
                  {cleanAuthor}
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
        className="absolute top-[3px] bottom-[2px] right-[-4px] left-[6px] rounded-r-[3px] border border-black/18"
        style={{
          background:
            'repeating-linear-gradient(90deg, #e7e1d4 0px, #d8d0c1 1px, #eee8dc 2px, #e2dbc9 3px)',
          boxShadow: '2px 4px 10px rgba(35,25,20,0.18)',
        }}
      />

      {/* Front Hardcover Board (True 2:3 Literary Book Proportion) */}
      <div
        style={{ backgroundColor: bgHex }}
        className="relative aspect-[2/3] w-full rounded-l-[2px] rounded-r-[4px] overflow-hidden border border-black/15 shadow-[0_12px_24px_-8px_rgba(35,25,20,0.34),0_4px_10px_-3px_rgba(35,25,20,0.16)]"
      >
        {renderCoverBody()}

        {/* Hardcover Spine Wrap + Recessed Hinge Groove */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-[13px] z-30"
          style={{
            background:
              'linear-gradient(90deg, rgba(255,255,255,0.22) 0%, rgba(0,0,0,0.14) 34%, rgba(255,255,255,0.12) 56%, rgba(0,0,0,0.32) 80%, transparent 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-[9px] w-px bg-black/28 z-30"
        />

        {/* Subtle Matte Cloth Specular Overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30"
          style={{
            background:
              'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, transparent 44%, rgba(0,0,0,0.12) 100%)',
          }}
        />
      </div>
    </div>
  );
};
