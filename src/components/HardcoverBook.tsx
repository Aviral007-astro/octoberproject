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
      return 'font-editorial uppercase tracking-[0.06em]';
    case 'typewriter':
      return 'font-mono-nums uppercase tracking-[0.12em]';
    case 'sans-tracked':
      return 'font-ui uppercase tracking-[0.16em] font-semibold';
    default:
      return 'font-editorial';
  }
}

function getPhotoFilterStyle(filter?: BookCoverPhotoFilter): string | undefined {
  switch (filter) {
    case 'noir':
      return 'grayscale(100%) contrast(1.16)';
    case 'sepia':
      return 'sepia(60%) contrast(1.04)';
    case 'soft':
      return 'saturate(0.78) brightness(1.04)';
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
  const stripHex = coverDesign?.stripHex || '#FFFFFF';
  const stripTextHex = getReadableContrastHex(stripHex);
  const fontClass = getFontClass(coverDesign?.titleFont);
  const isCentered = coverDesign?.titleAlign === 'center';
  const alignClass = isCentered ? 'text-center items-center' : 'text-left items-start';
  const cleanAuthor = formatCleanAuthor(coverDesign?.authorLine || author);
  const filterCss = getPhotoFilterStyle(coverDesign?.photoFilter);
  const splitPct = Math.max(26, Math.min(62, coverDesign?.tornSplitPercent ?? 44));

  // Style 1: Classic horizontal band jacket (Penguin-inspired flat bands, zero fake linen weave)
  const renderClassicBandCover = () => (
    <div
      style={{ backgroundColor: bgHex }}
      className="relative w-full h-full flex flex-col justify-between overflow-hidden"
    >
      <div className="h-[24%] w-full shrink-0" style={{ backgroundColor: bgHex }} />

      <div
        className="flex-1 w-full bg-[#FAF9F7] text-[#171717] flex flex-col justify-center items-center text-center px-4 pl-6 py-3 gap-2 border-y border-black/8"
      >
        {showTypography && coverDesign?.showTitleOverlay !== false && (
          <h3
            className={`${fontClass} ${
              size === 'lg' ? 'text-[22px] leading-[1.16]' : 'text-[17px] leading-[1.2]'
            } font-medium tracking-[-0.015em] text-[#171717] line-clamp-3`}
          >
            {title}
          </h3>
        )}
        {showTypography && cleanAuthor && (
          <p className="text-[10.5px] font-ui text-[#525252] truncate max-w-full">
            {cleanAuthor}
          </p>
        )}
      </div>

      <div className="h-[24%] w-full shrink-0" style={{ backgroundColor: bgHex }} />
    </div>
  );

  // Style 2: Full-bleed flat color field (bold typographic cover, zero borders or bars)
  const renderFullBleedColorCover = () => (
    <div
      style={{ backgroundColor: bgHex, color: textHex }}
      className="relative w-full h-full flex flex-col justify-between overflow-hidden"
    >
      {showTypography ? (
        <div
          className={`relative z-10 h-full flex flex-col justify-between ${
            size === 'lg' ? 'p-7 pl-9' : 'p-5 pl-7'
          } ${alignClass}`}
        >
          {coverDesign?.showTitleOverlay !== false && (
            <h3
              style={{ color: textHex }}
              className={`${fontClass} ${
                size === 'lg'
                  ? 'text-[25px] leading-[1.12]'
                  : 'text-[19px] leading-[1.16]'
              } font-medium tracking-[-0.02em] line-clamp-4`}
            >
              {title}
            </h3>
          )}
          {cleanAuthor && (
            <p
              style={{ color: textHex }}
              className={`w-full text-[11px] font-ui opacity-75 truncate ${
                isCentered ? 'text-center' : 'text-left'
              }`}
            >
              {cleanAuthor}
            </p>
          )}
        </div>
      ) : (
        <div className="w-full h-full" />
      )}
    </div>
  );

  // Style 3: Minimalist archival paper title card (flat off-white with single clean rule)
  const renderMinimalPrintCover = () => (
    <div
      style={{ backgroundColor: bgHex, color: textHex }}
      className="relative w-full h-full flex flex-col justify-center overflow-hidden"
    >
      {showTypography ? (
        <div
          className={`relative z-10 h-full flex flex-col justify-between ${
            size === 'lg' ? 'p-7 pl-9' : 'p-5 pl-7'
          } items-center text-center`}
        >
          <div className="w-full pt-1 flex justify-center">
            <span
              className="block w-8 h-px opacity-30"
              style={{ backgroundColor: textHex }}
            />
          </div>

          <div className="space-y-2.5 px-1">
            {coverDesign?.showTitleOverlay !== false && (
              <h3
                style={{ color: textHex }}
                className={`${fontClass} ${
                  size === 'lg' ? 'text-[22px] leading-[1.18]' : 'text-[17px] leading-[1.22]'
                } font-medium tracking-[-0.015em] line-clamp-4`}
              >
                {title}
              </h3>
            )}
            {cleanAuthor && (
              <p
                style={{ color: textHex }}
                className="text-[11px] font-ui opacity-65 truncate max-w-full"
              >
                {cleanAuthor}
              </p>
            )}
          </div>

          <div className="w-full pb-1 flex justify-center">
            <span
              className="block w-8 h-px opacity-30"
              style={{ backgroundColor: textHex }}
            />
          </div>
        </div>
      ) : (
        <div className="w-full h-full" />
      )}
    </div>
  );

  const renderCoverBody = () => {
    // Pure typographic covers when no custom user photo/drawing is uploaded
    if (!safeArt) {
      if (layout === 'full-bleed') return renderFullBleedColorCover();
      if (layout === 'minimal-print') return renderMinimalPrintCover();
      if (layout === 'classic-jacket') return renderClassicBandCover();
    }

    // Minimalist Print Jacket with custom uploaded image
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
                className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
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
              className={`text-[10.5px] opacity-75 truncate ${
                isCentered ? 'text-center' : 'text-left'
              }`}
            >
              {cleanAuthor}
            </p>
          )}
        </div>
      );
    }

    // Torn Paper Collage Jacket (for custom covers)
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
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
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
              className="w-full h-full"
            >
              <path
                d="M0,18 L18,12 L34,19 L52,11 L70,16 L88,8 L108,15 L126,10 L146,4 L165,12 L184,6 L204,14 L224,9 L244,17 L265,11 L284,18 L300,13 L300,72 L282,78 L262,71 L242,76 L220,70 L200,77 L180,71 L158,79 L138,72 L116,78 L95,70 L74,77 L54,71 L32,76 L14,70 L0,75 Z"
                fill={stripHex}
              />
            </svg>
            {showTypography && cleanAuthor && (
              <span
                style={{ color: stripTextHex }}
                className="absolute px-5 text-[9.5px] font-medium truncate max-w-full"
              >
                {cleanAuthor}
              </span>
            )}
          </div>
        </div>
      );
    }

    // Full-Bleed or Classic User-Uploaded Photo Cover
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
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />

        {showTypography && coverDesign?.showTitleOverlay !== false && (
          <>
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
            <div
              className={`absolute inset-x-5 pl-2 bottom-4 flex flex-col gap-1 ${alignClass}`}
              style={{ color: '#FFFFFF' }}
            >
              <h3 className={`${fontClass} text-[17px] leading-snug font-medium line-clamp-2`}>
                {title}
              </h3>
              {cleanAuthor && (
                <p className="text-[10.5px] opacity-85 truncate">
                  {cleanAuthor}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className={`relative select-none ${className}`}>
      {/* Clean Flat 2:3 Hardcover Book */}
      <div
        style={{ backgroundColor: bgHex }}
        className="relative aspect-[2/3] w-full rounded-[3px] overflow-hidden border border-black/14 shadow-[0_6px_16px_-6px_rgba(0,0,0,0.18)]"
      >
        {renderCoverBody()}

        {/* Subtle Spine Fold */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-[10px] z-30"
          style={{
            background:
              'linear-gradient(90deg, rgba(0,0,0,0.12) 0%, rgba(255,255,255,0.08) 55%, rgba(0,0,0,0.14) 85%, transparent 100%)',
          }}
        />
      </div>
    </div>
  );
};
