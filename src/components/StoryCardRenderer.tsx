import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Compass,
  Copy,
  Ear,
  Eye,
  Flame,
  Hand,
  ImagePlus,
  MapPin,
  Package,
  Pencil,
  RotateCw,
  Sparkles,
  Square,
  Star,
  Trash2,
  User,
  Wind,
} from 'lucide-react';
import {
  CardArtHeight,
  CardArtLayout,
  CardArtShape,
  CardCornerRadius,
  CardFontStyle,
  CardFrameStyle,
  CardFreeformBlock,
  CardPaperTone,
  CardTemplateStyle,
  CardTexture,
  StoryCard,
} from '../types';
import { sanitizeMediaUrl } from '../utils/notebookCustomizer';
import { SketchDivider } from './HandIllustrations';

export interface StoryCardRendererProps {
  card: Pick<
    StoryCard,
    | 'id'
    | 'cardType'
    | 'customTypeLabel'
    | 'templateStyle'
    | 'frameStyle'
    | 'paperTone'
    | 'paperHex'
    | 'inkHex'
    | 'bgMode'
    | 'gradientEndHex'
    | 'gradientAngle'
    | 'cardTexture'
    | 'cornerRadius'
    | 'borderStyle'
    | 'textAlign'
    | 'outerRimEnabled'
    | 'cardFont'
    | 'artLayout'
    | 'artShape'
    | 'artHeight'
    | 'cardCode'
    | 'showTraitsRow'
    | 'showHeaderBadge'
    | 'showSummaryNotes'
    | 'artMode'
    | 'title'
    | 'subtitle'
    | 'notes'
    | 'imageUrl'
    | 'drawingDataUrl'
    | 'accentHex'
    | 'traits'
    | 'stats'
    | 'customFields'
    | 'customBlocks'
    | 'sensoryPrompts'
    | 'showRadarChart'
    | 'backTitle'
    | 'backNotes'
    | 'backFields'
  >;
  cardNo: string;
  totalNo: string;
  flipped?: boolean;
  onToggleFlip?: () => void;
  interactive?: boolean;
  onClickCard?: () => void;
  onEditClick?: () => void;
  onDuplicateClick?: () => void;
  onDeleteClick?: () => void;
  onFocusSection?: (section: 'identity' | 'image' | 'stats' | 'traits' | 'back') => void;
}

const CARD_ICONS = {
  character: User,
  scene: MapPin,
  item: Package,
  lore: Compass,
};

const TYPE_LABELS: Record<StoryCard['cardType'], string> = {
  character: 'CHARACTER',
  scene: 'LOCATION',
  item: 'RELIC',
  lore: 'LORE',
};

interface CardPalette {
  surface: string;
  inset: string;
  ink: string;
  secondaryInk: string;
  hairline: string;
  isLight: boolean;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [28, 28, 30];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function isLightHex(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  return (r * 299 + g * 587 + b * 114) / 1000 > 142;
}

function resolveCardPalette(
  tone: CardPaperTone | undefined,
  paperHex?: string,
  inkHex?: string
): CardPalette {
  switch (tone) {
    case 'aged-cream':
      return {
        surface: '#F4EDE0',
        inset: '#EAE0CC',
        ink: '#1E1A16',
        secondaryInk: '#5B5146',
        hairline: 'rgba(30, 26, 22, 0.2)',
        isLight: true,
      };
    case 'midnight-ink':
      return {
        surface: '#162238',
        inset: '#0F1829',
        ink: '#F4EAD3',
        secondaryInk: '#B8C6DC',
        hairline: 'rgba(229, 211, 163, 0.28)',
        isLight: false,
      };
    case 'sage-folio':
      return {
        surface: '#68867E',
        inset: '#56736B',
        ink: '#FBF8EF',
        secondaryInk: '#E3ECE8',
        hairline: 'rgba(251, 248, 239, 0.3)',
        isLight: false,
      };
    case 'charcoal-press':
      return {
        surface: '#18171A',
        inset: '#111013',
        ink: '#F2EFE8',
        secondaryInk: '#B8B2A8',
        hairline: 'rgba(242, 239, 232, 0.2)',
        isLight: false,
      };
    case 'custom': {
      const bg = paperHex || '#F4EDE0';
      const light = isLightHex(bg);
      const fg = inkHex || (light ? '#1D1B18' : '#F4F1EA');
      const [r, g, b] = hexToRgb(fg);
      return {
        surface: bg,
        inset: light ? 'rgba(0,0,0,0.055)' : 'rgba(255,255,255,0.065)',
        ink: fg,
        secondaryInk: `rgba(${r},${g},${b},0.78)`,
        hairline: `rgba(${r},${g},${b},0.22)`,
        isLight: light,
      };
    }
    default:
      return {
        surface: 'var(--bg-surface)',
        inset: 'var(--bg-canvas)',
        ink: 'var(--text-primary)',
        secondaryInk: 'var(--text-secondary)',
        hairline: 'var(--border-hairline)',
        isLight: false,
      };
  }
}

function resolveFontClass(font: CardFontStyle | undefined): string {
  if (font === 'engraved') return 'font-engraved tracking-[0.04em]';
  if (font === 'typewriter') return 'font-mono-nums';
  if (font === 'sans') return 'font-ui';
  return 'font-editorial';
}

function resolveCornerRadiusPx(radius: CardCornerRadius | undefined): number {
  if (radius === 'sharp') return 4;
  if (radius === 'rounded') return 24;
  if (radius === 'pill') return 32;
  return 14;
}

function resolveArtworkHeightClass(
  artHeight: CardArtHeight | undefined,
  defaultClass: string
): string {
  if (artHeight === 'compact') return 'h-28';
  if (artHeight === 'tall') return 'h-64';
  return defaultClass;
}

function resolveArtShapeClass(shape: CardArtShape | undefined): string {
  if (shape === 'circle') return 'rounded-full aspect-square mx-auto max-w-[210px]';
  if (shape === 'arch') return 'rounded-t-full rounded-b-lg';
  if (shape === 'polaroid') return 'rounded-sm';
  return 'rounded-lg';
}

function resolveSensoryIcon(sense: string) {
  const low = sense.toLowerCase();
  if (low.includes('see') || low.includes('sight') || low.includes('look')) return Eye;
  if (low.includes('hear') || low.includes('sound') || low.includes('listen')) return Ear;
  if (low.includes('feel') || low.includes('touch') || low.includes('texture')) return Hand;
  if (low.includes('smell') || low.includes('scent') || low.includes('air')) return Wind;
  if (low.includes('taste') || low.includes('flavor')) return Flame;
  return Sparkles;
}

const CardTextureOverlay: React.FC<{
  texture: CardTexture | undefined;
  isLight: boolean;
}> = ({ texture, isLight }) => {
  if (!texture || texture === 'none') return null;
  const ink = isLight ? 'rgba(24,20,16,0.08)' : 'rgba(255,255,255,0.07)';
  const subtle = isLight ? 'rgba(24,20,16,0.05)' : 'rgba(255,255,255,0.045)';

  if (texture === 'dots') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[5]"
        style={{
          backgroundImage: `radial-gradient(${ink} 1px, transparent 1px)`,
          backgroundSize: '12px 12px',
        }}
      />
    );
  }
  if (texture === 'ruled') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[5]"
        style={{
          backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent 23px, ${subtle} 23px, ${subtle} 24px)`,
        }}
      />
    );
  }
  if (texture === 'grid') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[5]"
        style={{
          backgroundImage: `linear-gradient(to right, ${subtle} 1px, transparent 1px), linear-gradient(to bottom, ${subtle} 1px, transparent 1px)`,
          backgroundSize: '18px 18px',
        }}
      />
    );
  }
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[5] opacity-35"
      style={{
        backgroundImage: `radial-gradient(${ink} 0.7px, transparent 0.7px), radial-gradient(${subtle} 0.7px, transparent 0.7px)`,
        backgroundSize: '7px 7px',
        backgroundPosition: '0 0, 3px 3px',
      }}
    />
  );
};

const CardFrameOverlay: React.FC<{
  frameStyle: CardFrameStyle;
  accentHex: string;
}> = ({ frameStyle, accentHex }) => {
  if (frameStyle === 'minimal') {
    return null;
  }

  if (frameStyle === 'woodcut') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 320 520"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 w-full h-full z-10"
      >
        {/* Outer woodcut carved double border */}
        <rect
          x="7"
          y="7"
          width="306"
          height="506"
          rx="10"
          fill="none"
          stroke={accentHex}
          strokeWidth="1.8"
          strokeOpacity="0.68"
        />
        <rect
          x="13"
          y="13"
          width="294"
          height="494"
          rx="6"
          fill="none"
          stroke={accentHex}
          strokeWidth="0.9"
          strokeOpacity="0.45"
        />
        {/* Corner carved scrolls */}
        <path
          d="M13 38 C24 38, 36 26, 36 13 M284 13 C284 26, 296 38, 307 38 M13 482 C24 482, 36 494, 36 507 M284 507 C284 494, 296 482, 307 482"
          fill="none"
          stroke={accentHex}
          strokeWidth="1.6"
          strokeOpacity="0.72"
        />
        {/* Top crest arch */}
        <path
          d="M126 13 Q160 28 194 13"
          fill="none"
          stroke={accentHex}
          strokeWidth="1.2"
          strokeOpacity="0.65"
        />
        <circle cx="160" cy="19" r="2.4" fill={accentHex} fillOpacity="0.75" />
        {/* Bottom engraved flourish */}
        <path
          d="M108 507 Q160 492 212 507"
          fill="none"
          stroke={accentHex}
          strokeWidth="1.2"
          strokeOpacity="0.65"
        />
        <circle cx="160" cy="500" r="2.2" fill={accentHex} fillOpacity="0.75" />
      </svg>
    );
  }

  if (frameStyle === 'celestial') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 320 520"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 w-full h-full z-10"
      >
        <rect
          x="10"
          y="10"
          width="300"
          height="500"
          rx="8"
          fill="none"
          stroke={accentHex}
          strokeWidth="1.2"
          strokeOpacity="0.65"
        />
        {/* Top-left radiant sun */}
        <circle cx="28" cy="28" r="7" fill="none" stroke={accentHex} strokeWidth="1.1" strokeOpacity="0.78" />
        <path
          d="M28 16v4M28 36v4M16 28h4M36 28h4M19.5 19.5l3 3M33.5 33.5l3 3M19.5 36.5l3-3M33.5 22.5l3-3"
          stroke={accentHex}
          strokeWidth="1"
          strokeOpacity="0.7"
        />
        {/* Top-right star diamond */}
        <path
          d="M292 20 L295 27 L302 30 L295 33 L292 40 L289 33 L282 30 L289 27 Z"
          fill="none"
          stroke={accentHex}
          strokeWidth="1.1"
          strokeOpacity="0.75"
        />
        {/* Bottom corner brackets & constellation dots */}
        <path
          d="M10 486 L34 510 M310 486 L286 510"
          stroke={accentHex}
          strokeWidth="1"
          strokeOpacity="0.55"
        />
        <circle cx="16" cy="255" r="1.4" fill={accentHex} fillOpacity="0.65" />
        <circle cx="304" cy="255" r="1.4" fill={accentHex} fillOpacity="0.65" />
      </svg>
    );
  }

  if (frameStyle === 'archival') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 320 520"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 w-full h-full z-10"
      >
        <rect
          x="9"
          y="9"
          width="302"
          height="502"
          rx="4"
          fill="none"
          stroke={accentHex}
          strokeWidth="1.2"
          strokeOpacity="0.55"
        />
        <rect
          x="14"
          y="14"
          width="292"
          height="492"
          rx="2"
          fill="none"
          stroke={accentHex}
          strokeWidth="0.65"
          strokeOpacity="0.35"
          strokeDasharray="4 3"
        />
        {[
          [16, 16],
          [304, 16],
          [16, 504],
          [304, 504],
        ].map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r="2.2" fill={accentHex} fillOpacity="0.65" />
        ))}
      </svg>
    );
  }

  // Parchment beveled corners
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 320 520"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 w-full h-full z-10"
    >
      <path
        d="M22 10 H298 L310 22 V498 L298 510 H22 L10 498 V22 Z"
        fill="none"
        stroke={accentHex}
        strokeWidth="1.2"
        strokeOpacity="0.6"
      />
      <path
        d="M26 15 H294 L305 26 V494 L294 505 H26 L15 494 V26 Z"
        fill="none"
        stroke={accentHex}
        strokeWidth="0.7"
        strokeOpacity="0.35"
      />
    </svg>
  );
};

const RadarStatChart: React.FC<{
  stats: { label: string; value: number }[];
  accentHex: string;
  labelColor: string;
  compact?: boolean;
}> = ({ stats, accentHex, labelColor, compact = false }) => {
  const items = useMemo(() => {
    const base = stats.slice(0, 6);
    if (base.length >= 3) return base;
    return [
      ...base,
      ...[
        { label: 'Focus', value: 70 },
        { label: 'Will', value: 65 },
        { label: 'Craft', value: 75 },
      ].slice(0, 3 - base.length),
    ];
  }, [stats]);

  const cx = 64;
  const cy = 62;
  const r = 40;
  const count = items.length;

  const polyPoints = (ratioFn: (idx: number) => number) =>
    items
      .map((_, i) => {
        const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
        const rad = r * ratioFn(i);
        return `${(cx + Math.cos(angle) * rad).toFixed(1)},${(cy + Math.sin(angle) * rad).toFixed(1)}`;
      })
      .join(' ');

  return (
    <svg
      viewBox="0 0 128 124"
      className={`${compact ? 'w-24 h-24' : 'w-28 h-28'} shrink-0 overflow-visible`}
    >
      {[0.33, 0.66, 1].map((ring) => (
        <polygon
          key={ring}
          points={polyPoints(() => ring)}
          fill="none"
          stroke={labelColor}
          strokeOpacity={0.28}
          strokeWidth={0.85}
        />
      ))}
      {items.map((_, i) => {
        const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={cx + Math.cos(angle) * r}
            y2={cy + Math.sin(angle) * r}
            stroke={labelColor}
            strokeOpacity={0.24}
            strokeWidth={0.85}
          />
        );
      })}
      <polygon
        points={polyPoints((i) => Math.max(0.12, Math.min(1, (items[i].value || 0) / 100)))}
        fill={accentHex}
        fillOpacity={0.36}
        stroke={accentHex}
        strokeWidth={1.6}
      />
      {items.map((st, i) => {
        const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
        const lx = cx + Math.cos(angle) * (r + 13);
        const ly = cy + Math.sin(angle) * (r + 11);
        return (
          <text
            key={`${st.label}-${i}`}
            x={lx}
            y={ly}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="6.8"
            fill={labelColor}
            className="font-mono-nums uppercase"
          >
            {st.label.slice(0, 6)}
          </text>
        );
      })}
    </svg>
  );
};

export const StoryCardRenderer: React.FC<StoryCardRendererProps> = ({
  card,
  cardNo,
  totalNo,
  flipped: controlledFlipped,
  onToggleFlip,
  interactive = true,
  onClickCard,
  onEditClick,
  onDuplicateClick,
  onDeleteClick,
  onFocusSection,
}) => {
  const [localFlipped, setLocalFlipped] = useState(false);
  const isFlipped = controlledFlipped ?? localFlipped;
  const [imgFailed, setImgFailed] = useState(false);

  const template: CardTemplateStyle = card.templateStyle || 'trading';
  const frameStyle: CardFrameStyle = card.frameStyle || 'woodcut';
  const artLayout: CardArtLayout = card.artLayout || 'framed';
  const fontClass = resolveFontClass(card.cardFont);
  const palette = useMemo(
    () => resolveCardPalette(card.paperTone, card.paperHex, card.inkHex),
    [card.inkHex, card.paperHex, card.paperTone]
  );

  const Icon = CARD_ICONS[card.cardType];

  const activeArtUrl = useMemo(() => {
    const drawing = sanitizeMediaUrl(card.drawingDataUrl);
    const img = sanitizeMediaUrl(card.imageUrl);
    if (card.artMode === 'drawing') {
      return drawing || img;
    }
    return img || drawing;
  }, [card.artMode, card.drawingDataUrl, card.imageUrl]);

  useEffect(() => {
    setImgFailed(false);
  }, [activeArtUrl]);

  const showArtwork = artLayout !== 'none' && Boolean(activeArtUrl) && !imgFailed;
  const accentHex = card.accentHex || '#D4A359';
  const hpStat = card.stats?.[0]?.value ?? 85;
  const displayCode = (card.cardCode || `NO. ${cardNo}`).trim();
  const displayTypeBadge = (card.customTypeLabel?.trim() || TYPE_LABELS[card.cardType]).toUpperCase();
  const showHeaderBadge = card.showHeaderBadge !== false;
  const showTraitsRow = card.showTraitsRow !== false;
  const showSummaryNotes = card.showSummaryNotes !== false;
  const innerRadiusPx = resolveCornerRadiusPx(card.cornerRadius);
  const outerRimEnabled = card.outerRimEnabled !== false;
  const outerRadiusPx = innerRadiusPx + (outerRimEnabled ? 6 : 0);
  const borderStyleCss = card.borderStyle || 'solid';
  const borderWidthCss = borderStyleCss === 'none' ? '0px' : borderStyleCss === 'double' ? '3px' : '1px';
  const alignClass =
    card.textAlign === 'center'
      ? 'text-center'
      : card.textAlign === 'right'
      ? 'text-right'
      : 'text-left';

  const cardBgCss = useMemo(() => {
    if (card.bgMode === 'gradient') {
      const endHex = card.gradientEndHex || accentHex;
      const angle = Number.isFinite(card.gradientAngle) ? card.gradientAngle : 145;
      return `linear-gradient(${angle}deg, ${palette.surface}, ${endHex})`;
    }
    return palette.surface;
  }, [accentHex, card.bgMode, card.gradientAngle, card.gradientEndHex, palette.surface]);

  const handleFlipAction = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onToggleFlip) {
      onToggleFlip();
    } else {
      setLocalFlipped((v) => !v);
    }
  };

  const ArtworkBox: React.FC<{ className?: string }> = ({ className = 'h-48' }) => {
    if (artLayout === 'none') return null;
    const heightClass = resolveArtworkHeightClass(card.artHeight, className);
    const shapeClass = resolveArtShapeClass(card.artShape);
    const isPolaroid = card.artShape === 'polaroid';
    return (
      <div
        onClick={(e) => {
          if (onFocusSection) {
            e.stopPropagation();
            onFocusSection('image');
          }
        }}
        style={{
          borderColor: `${accentHex}85`,
          backgroundColor: isPolaroid ? '#FAF6ED' : palette.inset,
        }}
        className={`relative border flex flex-col items-center justify-center overflow-hidden ${heightClass} ${shapeClass} ${
          isPolaroid ? 'p-2 pb-4 shadow-md' : ''
        } ${onFocusSection ? 'cursor-pointer group/art' : ''}`}
      >
        <div className="relative w-full h-full flex items-center justify-center overflow-hidden rounded-sm">
          {showArtwork ? (
            <>
              <img
                src={activeArtUrl}
                alt={card.title || 'Card artwork'}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/10"
              />
            </>
          ) : (
            <div className="flex flex-col items-center justify-center">
              <Icon style={{ color: accentHex }} className="w-12 h-12 opacity-80" />
              <SketchDivider className="w-24 h-4 opacity-40 mt-1" />
            </div>
          )}
        </div>

        {onFocusSection && (
          <span className="opacity-0 group-hover/art:opacity-100 transition-opacity absolute bottom-2 right-2 px-2 py-1 rounded bg-black/80 text-white text-[10px] font-medium flex items-center gap-1">
            <ImagePlus className="w-3 h-3" />
            Draw / Art
          </span>
        )}
      </div>
    );
  };

  const renderModularBlocks = (blocks: CardFreeformBlock[], maxItems = 6) => {
    const visible = blocks.filter((b) => b.kind === 'divider' || b.label.trim() || b.value.trim());
    if (visible.length === 0) return null;
    const insetStyle: React.CSSProperties = {
      backgroundColor: palette.inset,
      borderColor: palette.hairline,
    };
    return (
      <div className="space-y-2">
        {visible.slice(0, maxItems).map((blk) => {
          if (blk.kind === 'divider') {
            return (
              <div key={blk.id} className="flex items-center gap-2 py-0.5">
                <span style={{ backgroundColor: palette.hairline }} className="h-px flex-1" />
                {blk.label && (
                  <span
                    style={{ color: palette.secondaryInk }}
                    className="text-[9px] font-mono-nums uppercase tracking-widest"
                  >
                    {blk.label}
                  </span>
                )}
                <span style={{ backgroundColor: palette.hairline }} className="h-px flex-1" />
              </div>
            );
          }
          if (blk.kind === 'rating') {
            const score = Math.max(0, Math.min(5, Math.round(blk.numValue ?? 4)));
            return (
              <div
                key={blk.id}
                style={insetStyle}
                className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs"
              >
                <span
                  style={{ color: palette.secondaryInk }}
                  className="text-[10px] font-mono-nums uppercase truncate"
                >
                  {blk.label || 'Rating'}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className="w-3 h-3"
                      style={{ color: accentHex }}
                      fill={n <= score ? accentHex : 'none'}
                    />
                  ))}
                </div>
              </div>
            );
          }
          if (blk.kind === 'checklist') {
            const items = (blk.value || '')
              .split(/\n|,/)
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 4);
            return (
              <div key={blk.id} style={insetStyle} className="rounded-lg border px-2.5 py-2 space-y-1">
                {blk.label && (
                  <p
                    style={{ color: palette.secondaryInk }}
                    className="text-[9.5px] font-mono-nums uppercase tracking-wider"
                  >
                    {blk.label}
                  </p>
                )}
                <div className="space-y-0.5">
                  {items.length === 0 ? (
                    <p className="text-[11px] opacity-60">Add checklist lines...</p>
                  ) : (
                    items.map((item, i) => {
                      const checked = item.startsWith('[x]') || item.startsWith('✓');
                      const text = item.replace(/^(\[x\]|\[ \]|✓)\s*/i, '');
                      return (
                        <div key={i} className="flex items-center gap-1.5 text-[11px]">
                          {checked ? (
                            <CheckSquare className="w-3 h-3 shrink-0" style={{ color: accentHex }} />
                          ) : (
                            <Square className="w-3 h-3 shrink-0 opacity-60" />
                          )}
                          <span className={checked ? 'line-through opacity-70 truncate' : 'truncate'}>
                            {text}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          }
          if (blk.kind === 'tags') {
            const tagList = (blk.value || '')
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean);
            return (
              <div key={blk.id} style={insetStyle} className="rounded-lg border px-2.5 py-1.5 space-y-0.5">
                {blk.label && (
                  <p
                    style={{ color: palette.secondaryInk }}
                    className="text-[9.5px] font-mono-nums uppercase tracking-wider"
                  >
                    {blk.label}
                  </p>
                )}
                <p className="text-[11px] font-mono-nums truncate" style={{ color: accentHex }}>
                  {tagList.length > 0 ? tagList.join(' · ') : 'Add comma-separated tags'}
                </p>
              </div>
            );
          }
          if (blk.kind === 'quote') {
            return (
              <blockquote
                key={blk.id}
                style={{ borderColor: accentHex, backgroundColor: palette.inset }}
                className="rounded-lg border-l-2 px-3 py-2 text-xs italic leading-relaxed"
              >
                “{blk.value || 'Add quote...'}”
                {blk.label && (
                  <footer
                    style={{ color: palette.secondaryInk }}
                    className="not-italic text-[9.5px] font-mono-nums uppercase mt-1"
                  >
                    — {blk.label}
                  </footer>
                )}
              </blockquote>
            );
          }
          if (blk.kind === 'stat') {
            const val = Math.max(0, Math.min(100, blk.numValue ?? 70));
            return (
              <div key={blk.id} className="space-y-1">
                <div className="flex items-center justify-between text-[10.5px] font-mono-nums">
                  <span style={{ color: palette.secondaryInk }}>{blk.label || 'Stat'}</span>
                  <span className="font-semibold">{val}</span>
                </div>
                <div
                  style={{ backgroundColor: palette.inset }}
                  className="h-1.5 rounded-full overflow-hidden"
                >
                  <div
                    style={{ width: `${val}%`, backgroundColor: accentHex }}
                    className="h-full rounded-full"
                  />
                </div>
              </div>
            );
          }
          if (blk.kind === 'key-value') {
            return (
              <div
                key={blk.id}
                style={insetStyle}
                className="flex items-baseline justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs"
              >
                <span
                  style={{ color: palette.secondaryInk }}
                  className="text-[10px] font-mono-nums uppercase shrink-0"
                >
                  {blk.label}
                </span>
                <span className="font-medium text-right truncate">{blk.value || '—'}</span>
              </div>
            );
          }
          return (
            <div key={blk.id} style={insetStyle} className="rounded-lg border px-3 py-2 space-y-0.5">
              {blk.label && (
                <p
                  style={{ color: palette.secondaryInk }}
                  className="text-[9.5px] font-mono-nums uppercase tracking-wider"
                >
                  {blk.label}
                </p>
              )}
              <p className="text-xs leading-relaxed line-clamp-3">{blk.value || '—'}</p>
            </div>
          );
        })}
      </div>
    );
  };

  const FloatingActions = (
    <div className="absolute top-3 left-3 z-30 flex items-center gap-1">
      <button
        type="button"
        onClick={handleFlipAction}
        title={isFlipped ? 'Flip to front' : 'Flip to back'}
        aria-label={isFlipped ? 'Flip card to front' : 'Flip card to back'}
        className="px-2 py-1 rounded-md bg-black/70 text-white/90 hover:text-white text-[10px] font-medium flex items-center gap-1 backdrop-blur-sm transition-colors"
      >
        <RotateCw className="w-3 h-3" />
        {isFlipped ? 'Front' : 'Back'}
      </button>

      {onEditClick && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEditClick();
          }}
          aria-label="Edit card"
          className="opacity-0 group-hover:opacity-100 p-1.5 rounded-md bg-black/70 text-white/90 hover:text-[var(--ink-warm)] transition-all"
        >
          <Pencil className="w-3 h-3" />
        </button>
      )}
      {onDuplicateClick && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDuplicateClick();
          }}
          title="Duplicate card"
          aria-label="Duplicate card"
          className="opacity-0 group-hover:opacity-100 p-1.5 rounded-md bg-black/70 text-white/90 hover:text-[var(--ink-warm)] transition-all"
        >
          <Copy className="w-3 h-3" />
        </button>
      )}
      {onDeleteClick && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDeleteClick();
          }}
          aria-label="Delete card"
          className="opacity-0 group-hover:opacity-100 p-1.5 rounded-md bg-black/70 text-white/90 hover:text-red-300 transition-all"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      )}
    </div>
  );

  // Full-Bleed Atmospheric Poster Layout (honors TEO illuminated full-card character card style)
  const renderFullBleedFront = () => {
    const quickFields =
      card.customFields && card.customFields.length > 0
        ? card.customFields
        : [
            { id: 'fb-1', label: 'Role', value: card.subtitle || 'Unwritten' },
            { id: 'fb-2', label: 'Traits', value: card.traits.slice(0, 3).join(', ') || 'None' },
          ];

    return (
      <div
        style={{
          background: cardBgCss,
          color: '#FAF8F2',
          borderRadius: `${innerRadiusPx}px`,
          borderColor: palette.hairline,
          borderStyle: borderStyleCss,
          borderWidth: borderWidthCss,
        }}
        className={`relative h-full min-h-[526px] overflow-hidden flex flex-col justify-between ${alignClass}`}
      >
        {showArtwork ? (
          <img
            src={activeArtUrl}
            alt={card.title || 'Card artwork'}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            style={{
              background: `radial-gradient(circle at 50% 35%, ${accentHex}40, ${palette.surface} 80%)`,
            }}
            className="absolute inset-0 flex items-center justify-center"
          >
            <Icon style={{ color: accentHex }} className="w-24 h-24 opacity-40" />
          </div>
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(to top, rgba(11,13,16,0.95) 0%, rgba(11,13,16,0.68) 38%, rgba(11,13,16,0.08) 72%, rgba(11,13,16,0.28) 100%)',
          }}
        />

        <CardFrameOverlay frameStyle={frameStyle} accentHex={accentHex} />

        {/* Top code readout */}
        <div
          onClick={(e) => {
            if (onFocusSection) {
              e.stopPropagation();
              onFocusSection('image');
            }
          }}
          className="relative z-20 pt-3.5 px-5 flex items-center justify-end text-[10px] font-mono-nums tracking-[0.2em] text-white/80 cursor-pointer"
        >
          {showHeaderBadge && <span>{displayCode}</span>}
        </div>

        {/* Bottom-left Identity & Specs + Bottom-right Radar Chart */}
        <div className="relative z-20 p-5 pt-2 flex items-end justify-between gap-2.5">
          <div
            onClick={(e) => {
              if (onFocusSection) {
                e.stopPropagation();
                onFocusSection('identity');
              }
            }}
            className="min-w-0 flex-1 space-y-1.5"
          >
            <div>
              {showHeaderBadge && (
                <p
                  style={{ color: accentHex }}
                  className="text-[9px] font-mono-nums uppercase tracking-[0.22em]"
                >
                  {displayTypeBadge}
                </p>
              )}
              <h3 className={`${fontClass} text-2xl font-semibold text-white leading-tight truncate`}>
                {card.title || 'Untitled Card'}
              </h3>
              <p className="text-[11px] text-white/80 truncate">{card.subtitle}</p>
            </div>

            <div className="space-y-0.5 text-[10.5px] font-mono-nums text-white/90">
              {quickFields.slice(0, 4).map((f) => (
                <p key={f.id} className="truncate">
                  <span style={{ color: accentHex }} className="uppercase">
                    {f.label}:
                  </span>{' '}
                  <span>{f.value || '—'}</span>
                </p>
              ))}
              {showSummaryNotes && card.notes && (
                <p className="text-[11px] font-ui text-white/75 line-clamp-2 pt-0.5 leading-snug">
                  {card.notes}
                </p>
              )}
            </div>
          </div>

          {card.showRadarChart !== false && (card.stats?.length || 0) >= 3 && (
            <div
              onClick={(e) => {
                if (onFocusSection) {
                  e.stopPropagation();
                  onFocusSection('stats');
                }
              }}
              className="shrink-0"
            >
              <RadarStatChart
                stats={card.stats}
                accentHex={accentHex}
                labelColor="rgba(255,255,255,0.86)"
                compact
              />
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderFrontFace = () => {
    if (artLayout === 'full-bleed') {
      return renderFullBleedFront();
    }

    const baseCardStyle: React.CSSProperties = {
      background: cardBgCss,
      color: palette.ink,
      borderColor: palette.hairline,
      borderRadius: `${innerRadiusPx}px`,
      borderStyle: borderStyleCss,
      borderWidth: borderWidthCss,
    };

    const insetStyle: React.CSSProperties = {
      backgroundColor: palette.inset,
      borderColor: palette.hairline,
    };

    const extraBlocks = (card.customBlocks || []).filter(
      (b) => b.kind === 'divider' || b.label.trim() || b.value.trim()
    );

    // Unbound Freeform Template — renders dynamic customBlocks in any order
    if (template === 'freeform') {
      const blocks =
        extraBlocks.length > 0
          ? extraBlocks
          : [
              {
                id: 'ff-default-1',
                kind: 'paragraph' as const,
                label: 'Field Notes',
                value:
                  card.notes ||
                  'Add paragraphs, quotes, stat bars, ratings, checklists, tags, or key/value rows freely.',
              },
            ];

      return (
        <div
          style={baseCardStyle}
          className={`relative h-full min-h-[526px] flex flex-col justify-between gap-3 p-5 overflow-hidden ${alignClass}`}
        >
          <CardTextureOverlay texture={card.cardTexture} isLight={palette.isLight} />
          <CardFrameOverlay frameStyle={frameStyle} accentHex={accentHex} />

          <div className="relative z-20 pt-7 space-y-3 flex-1 flex flex-col min-h-0">
            <div
              onClick={(e) => {
                if (onFocusSection) {
                  e.stopPropagation();
                  onFocusSection('identity');
                }
              }}
              style={{ borderColor: palette.hairline }}
              className="border-b pb-2.5 flex items-start justify-between gap-2"
            >
              <div className="min-w-0 flex-1">
                {showHeaderBadge && (
                  <p
                    style={{ color: palette.secondaryInk }}
                    className="text-[9.5px] font-mono-nums uppercase tracking-[0.2em]"
                  >
                    {displayTypeBadge} · {displayCode}
                  </p>
                )}
                <h3 className={`${fontClass} text-xl font-semibold leading-tight truncate mt-0.5`}>
                  {card.title || 'Untitled Freeform Card'}
                </h3>
                {card.subtitle && (
                  <p style={{ color: palette.secondaryInk }} className="text-xs truncate mt-0.5">
                    {card.subtitle}
                  </p>
                )}
              </div>
              <span
                style={{ borderColor: `${accentHex}88`, color: accentHex }}
                className="w-8 h-8 rounded-full border flex items-center justify-center shrink-0"
              >
                <Icon className="w-4 h-4" />
              </span>
            </div>

            {artLayout !== 'none' && (
              <ArtworkBox className={artLayout === 'top-banner' ? 'h-36' : 'h-48'} />
            )}

            {/* Dynamic Freeform Blocks */}
            <div className="flex-1 overflow-y-auto pr-0.5">
              {renderModularBlocks(blocks, 8)}
            </div>

            {card.showRadarChart && (card.stats?.length || 0) >= 3 && (
              <div className="flex justify-center pt-1">
                <RadarStatChart
                  stats={card.stats}
                  accentHex={accentHex}
                  labelColor={palette.secondaryInk}
                  compact
                />
              </div>
            )}
          </div>

          {showTraitsRow && (
            <div
              onClick={(e) => {
                if (onFocusSection) {
                  e.stopPropagation();
                  onFocusSection('traits');
                }
              }}
              style={{ color: palette.secondaryInk, borderColor: palette.hairline }}
              className="relative z-20 pt-2 border-t flex items-center justify-between text-[10px] font-mono-nums"
            >
              <span className="truncate">{card.traits.join(' · ') || 'Unbound Card'}</span>
              <span>
                {cardNo}/{totalNo}
              </span>
            </div>
          )}
        </div>
      );
    }

    // RPG Character Sheet Style (longer, illuminated folio)
    if (template === 'rpg') {
      const fields =
        card.customFields && card.customFields.length > 0
          ? card.customFields
          : [
              { id: 'd-1', label: 'Origin', value: card.subtitle || 'Unknown' },
              { id: 'd-2', label: 'Traits', value: card.traits.join(', ') || 'Unwritten' },
            ];
      return (
        <div
          style={baseCardStyle}
          className={`relative h-full min-h-[526px] flex flex-col justify-between gap-3 p-5 overflow-hidden ${alignClass}`}
        >
          <CardTextureOverlay texture={card.cardTexture} isLight={palette.isLight} />
          <CardFrameOverlay frameStyle={frameStyle} accentHex={accentHex} />

          <div
            onClick={(e) => {
              if (onFocusSection) {
                e.stopPropagation();
                onFocusSection('identity');
              }
            }}
            style={{ borderColor: palette.hairline }}
            className="relative z-20 pt-7 border-b pb-2.5 flex items-start justify-between gap-2"
          >
            <div className="min-w-0 flex-1">
              {showHeaderBadge && (
                <p
                  style={{ color: palette.secondaryInk }}
                  className="text-[9.5px] font-mono-nums tracking-[0.2em] uppercase"
                >
                  {displayTypeBadge} · {displayCode}
                </p>
              )}
              <h3 className={`${fontClass} text-xl font-semibold truncate mt-0.5`}>
                {card.title || 'Untitled Character'}
              </h3>
              <p style={{ color: palette.secondaryInk }} className="text-xs truncate">
                {card.subtitle || 'Add class, alignment, or setting'}
              </p>
            </div>
            <div
              style={{ borderColor: accentHex, color: accentHex }}
              className="w-10 h-10 rounded-lg border flex flex-col items-center justify-center shrink-0 font-mono-nums"
            >
              <span className="text-[8px] uppercase leading-none opacity-80">LVL</span>
              <span className="text-xs font-bold leading-tight">{hpStat}</span>
            </div>
          </div>

          {artLayout === 'top-banner' ? (
            <div className="relative z-20 space-y-2.5">
              <ArtworkBox className="h-36" />
              <div className="grid grid-cols-2 gap-1.5">
                {fields.slice(0, 4).map((f) => (
                  <div key={f.id} style={insetStyle} className="px-2.5 py-1.5 rounded border">
                    <div
                      style={{ color: palette.secondaryInk }}
                      className="text-[9px] font-mono-nums uppercase truncate"
                    >
                      {f.label}
                    </div>
                    <div className="text-[11px] font-medium truncate">{f.value || '—'}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="relative z-20 grid grid-cols-12 gap-3 items-stretch">
              {artLayout !== 'none' && (
                <div className="col-span-5">
                  <ArtworkBox className="h-44" />
                </div>
              )}
              <div
                className={`${
                  artLayout === 'none' ? 'col-span-12 grid grid-cols-2 gap-2' : 'col-span-7 flex flex-col justify-between gap-1.5'
                }`}
              >
                {fields.slice(0, 4).map((f) => (
                  <div key={f.id} style={insetStyle} className="px-2.5 py-1.5 rounded border">
                    <div
                      style={{ color: palette.secondaryInk }}
                      className="text-[9px] font-mono-nums uppercase truncate"
                    >
                      {f.label}
                    </div>
                    <div className="text-[11px] font-medium truncate">{f.value || '—'}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stats: Radar Chart + Stat Bars */}
          <div
            onClick={(e) => {
              if (onFocusSection) {
                e.stopPropagation();
                onFocusSection('stats');
              }
            }}
            style={{ borderColor: palette.hairline }}
            className="relative z-20 flex items-center gap-3 pt-2 border-t"
          >
            {card.showRadarChart !== false && (card.stats?.length || 0) >= 3 && (
              <RadarStatChart
                stats={card.stats}
                accentHex={accentHex}
                labelColor={palette.secondaryInk}
              />
            )}
            <div className="flex-1 min-w-0 space-y-2">
              {(card.stats || []).slice(0, 5).map((st, idx) => (
                <div key={`${st.label}-${idx}`} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10.5px] font-mono-nums">
                    <span style={{ color: palette.secondaryInk }} className="truncate">
                      {st.label}
                    </span>
                    <span className="font-semibold">{st.value}</span>
                  </div>
                  <div
                    style={{ backgroundColor: palette.inset }}
                    className="h-1.5 rounded-full overflow-hidden"
                  >
                    <div
                      style={{
                        width: `${Math.max(4, Math.min(100, st.value))}%`,
                        backgroundColor: accentHex,
                      }}
                      className="h-full rounded-full"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {showSummaryNotes && (
            <p
              style={{ color: palette.secondaryInk }}
              className="relative z-20 text-xs line-clamp-3 leading-relaxed"
            >
              {card.notes || 'Flip card for inventory, equipment, and deeper lore notes.'}
            </p>
          )}

          {extraBlocks.length > 0 && (
            <div className="relative z-20">{renderModularBlocks(extraBlocks, 3)}</div>
          )}

          {showTraitsRow && (
            <div
              onClick={(e) => {
                if (onFocusSection) {
                  e.stopPropagation();
                  onFocusSection('traits');
                }
              }}
              style={{ color: palette.secondaryInk, borderColor: palette.hairline }}
              className="relative z-20 pt-2 border-t flex items-center justify-between text-[10px] font-mono-nums"
            >
              <span className="truncate">{card.traits.join(' · ') || 'RPG Character Sheet'}</span>
              <span>
                {cardNo}/{totalNo}
              </span>
            </div>
          )}
        </div>
      );
    }

    // Old-School Illustrated Profile Sheet
    if (template === 'profile') {
      const profileFields =
        card.customFields && card.customFields.length > 0
          ? card.customFields
          : [
              { id: 'p-1', label: 'Name', value: card.title || 'Untitled' },
              { id: 'p-2', label: 'Role', value: card.subtitle || 'Unspecified' },
              { id: 'p-3', label: 'Traits', value: card.traits.join(', ') || 'Add traits' },
              { id: 'p-4', label: 'Notes', value: card.notes || 'Character & lore summary' },
            ];
      return (
        <div
          style={baseCardStyle}
          className={`relative h-full min-h-[526px] flex flex-col justify-between gap-3 p-5 overflow-hidden ${alignClass}`}
        >
          <CardTextureOverlay texture={card.cardTexture} isLight={palette.isLight} />
          <CardFrameOverlay frameStyle={frameStyle} accentHex={accentHex} />

          <div className="relative z-20 pt-7 grid grid-cols-12 gap-3.5 flex-1 items-stretch">
            {artLayout !== 'none' && (
              <div className="col-span-5 flex flex-col justify-between gap-2">
                <div
                  style={{ borderColor: `${accentHex}75`, backgroundColor: palette.inset }}
                  className="flex-1 rounded-xl border p-1.5 flex flex-col"
                >
                  <ArtworkBox className="flex-1 min-h-[250px]" />
                </div>
                {showHeaderBadge && (
                  <p
                    style={{ color: palette.secondaryInk }}
                    className="text-center text-[10px] font-mono-nums uppercase tracking-wider"
                  >
                    {displayTypeBadge} · {displayCode}
                  </p>
                )}
              </div>
            )}

            <div
              onClick={(e) => {
                if (onFocusSection) {
                  e.stopPropagation();
                  onFocusSection('identity');
                }
              }}
              className={`${
                artLayout === 'none' ? 'col-span-12' : 'col-span-7'
              } flex flex-col gap-2.5 min-w-0`}
            >
              <div style={{ borderColor: palette.hairline }} className="border-b pb-2">
                <h3 className={`${fontClass} text-xl font-medium truncate`}>
                  {card.title || 'Untitled Sheet'}
                </h3>
                <p style={{ color: palette.secondaryInk }} className="text-xs truncate">
                  {card.subtitle || 'Profile / Bio Sheet'}
                </p>
              </div>

              <div className="space-y-2 flex-1">
                {profileFields.slice(0, 6).map((f) => (
                  <div key={f.id} style={insetStyle} className="rounded-lg border px-2.5 py-2">
                    <div
                      style={{ color: palette.secondaryInk }}
                      className="text-[9px] font-mono-nums uppercase tracking-wider"
                    >
                      {f.label}
                    </div>
                    <div className="text-xs line-clamp-2 leading-snug mt-0.5">
                      {f.value || '—'}
                    </div>
                  </div>
                ))}
                {extraBlocks.length > 0 && renderModularBlocks(extraBlocks, 2)}
              </div>
            </div>
          </div>

          {showTraitsRow && (
            <div
              onClick={(e) => {
                if (onFocusSection) {
                  e.stopPropagation();
                  onFocusSection('traits');
                }
              }}
              style={{ color: palette.secondaryInk, borderColor: palette.hairline }}
              className="relative z-20 pt-2 border-t flex items-center justify-between text-[10px] font-mono-nums"
            >
              <span className="truncate">{card.traits.join(' · ') || 'Custom Bio Sheet'}</span>
              <span>FLIP FOR MORE</span>
            </div>
          )}
        </div>
      );
    }

    // Tall Sensory Scene Card
    if (template === 'scene') {
      const senses =
        card.sensoryPrompts && card.sensoryPrompts.length > 0
          ? card.sensoryPrompts
          : [
              { sense: 'See', detail: 'Light, architecture, silhouettes' },
              { sense: 'Hear', detail: 'Ambient sound, distant voices' },
              { sense: 'Feel', detail: 'Air temperature, surfaces' },
              { sense: 'Smell', detail: 'Rain, ink, salt, cedar' },
              { sense: 'Taste', detail: 'Atmosphere or tension' },
            ];
      return (
        <div
          style={baseCardStyle}
          className={`relative h-full min-h-[526px] flex flex-col justify-between gap-3 p-5 overflow-hidden ${alignClass}`}
        >
          <CardTextureOverlay texture={card.cardTexture} isLight={palette.isLight} />
          <CardFrameOverlay frameStyle={frameStyle} accentHex={accentHex} />

          <div className="relative z-20 pt-6 space-y-2.5">
            {artLayout !== 'none' && <ArtworkBox className="h-44" />}
            <div
              onClick={(e) => {
                if (onFocusSection) {
                  e.stopPropagation();
                  onFocusSection('identity');
                }
              }}
              className="flex items-baseline justify-between gap-2"
            >
              <h3 className={`${fontClass} text-xl font-semibold truncate`}>
                {card.title || 'Describe the Scene'}
              </h3>
              {showHeaderBadge && (
                <span
                  style={{ color: palette.secondaryInk }}
                  className="text-[10px] font-mono-nums shrink-0"
                >
                  {displayCode}
                </span>
              )}
            </div>
            {card.subtitle && (
              <p style={{ color: palette.secondaryInk }} className="text-xs truncate -mt-1">
                {card.subtitle}
              </p>
            )}
          </div>

          <div className="relative z-20 space-y-2 flex-1">
            {senses.slice(0, 5).map((s, idx) => {
              const SenseIcon = resolveSensoryIcon(s.sense);
              return (
                <div
                  key={`${s.sense}-${idx}`}
                  style={insetStyle}
                  className="flex items-start gap-2 rounded-lg border px-2.5 py-2"
                >
                  <span
                    style={{ color: accentHex }}
                    className="mt-0.5 shrink-0 flex items-center gap-1 text-[10px] font-mono-nums uppercase min-w-[56px]"
                  >
                    <SenseIcon className="w-3 h-3" />
                    {s.sense}
                  </span>
                  <span className="text-xs leading-snug line-clamp-2">{s.detail || '—'}</span>
                </div>
              );
            })}
            {extraBlocks.length > 0 && renderModularBlocks(extraBlocks, 2)}
          </div>

          {showTraitsRow && (
            <div
              style={{ color: palette.secondaryInk, borderColor: palette.hairline }}
              className="relative z-20 pt-2 border-t flex items-center justify-between text-[10px] font-mono-nums"
            >
              <span className="truncate">{card.traits.join(' · ') || 'Sensory Card'}</span>
              <span>
                {cardNo}/{totalNo}
              </span>
            </div>
          )}
        </div>
      );
    }

    // Default: Tall Old-School Tarot / Collectible Card (EGAD inspired proportions)
    return (
      <div
        style={{
          ...baseCardStyle,
          background:
            card.bgMode === 'gradient'
              ? cardBgCss
              : card.paperTone && card.paperTone !== 'theme'
              ? palette.surface
              : `radial-gradient(circle at 20% 0%, ${accentHex}1f, transparent 55%), var(--bg-surface)`,
        }}
        className={`relative p-5 flex flex-col justify-between gap-3 h-full min-h-[526px] overflow-hidden ${alignClass}`}
      >
        <CardTextureOverlay texture={card.cardTexture} isLight={palette.isLight} />
        <CardFrameOverlay frameStyle={frameStyle} accentHex={accentHex} />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
          style={{
            background:
              'linear-gradient(115deg, transparent 20%, rgba(255,255,255,0.06) 42%, rgba(255,255,255,0.02) 56%, transparent 72%)',
          }}
        />

        <div className="space-y-2.5 relative z-20 pt-7">
          <div
            onClick={(e) => {
              if (onFocusSection) {
                e.stopPropagation();
                onFocusSection('identity');
              }
            }}
            className="flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              {showHeaderBadge && (
                <span
                  style={{ backgroundColor: `${accentHex}2a`, color: accentHex }}
                  className="px-1.5 py-0.5 rounded text-[9px] font-mono-nums font-bold tracking-wider uppercase shrink-0"
                >
                  {displayTypeBadge}
                </span>
              )}
              <h3 className={`${fontClass} text-xl font-semibold truncate`}>
                {card.title || 'Untitled Card'}
              </h3>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span
                style={{ color: palette.secondaryInk }}
                className="font-mono-nums text-[10px] font-bold"
              >
                HP <span style={{ color: palette.ink }} className="text-sm">{hpStat}</span>
              </span>
              <span
                style={{ backgroundColor: accentHex }}
                className="w-6 h-6 rounded-full flex items-center justify-center text-[#141416] shadow-inner"
              >
                <Icon className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>

          {artLayout !== 'none' && (
            <ArtworkBox className={artLayout === 'top-banner' ? 'h-40' : 'h-56'} />
          )}

          <div
            style={{ backgroundColor: `${accentHex}1e`, borderColor: palette.hairline, color: palette.secondaryInk }}
            className="px-3 py-1.5 rounded text-[10.5px] font-mono-nums flex items-center justify-between border"
          >
            <span className="truncate">
              {displayCode} · {card.subtitle || 'Role / Caption'}
            </span>
          </div>
        </div>

        <div
          onClick={(e) => {
            if (onFocusSection) {
              e.stopPropagation();
              onFocusSection('stats');
            }
          }}
          className="space-y-2.5 relative z-20 flex-1"
        >
          {(card.stats || []).slice(0, 3).map((st, sIdx) => (
            <div
              key={`${sIdx}-${st.label}`}
              style={{ borderColor: palette.hairline }}
              className="pb-2 border-b space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="flex items-center gap-0.5">
                    {Array.from({ length: Math.min(3, sIdx + 1) }).map((_, dotIdx) => (
                      <span
                        key={dotIdx}
                        style={{ backgroundColor: accentHex }}
                        className="w-2.5 h-2.5 rounded-full border border-black/30"
                      />
                    ))}
                  </span>
                  <span className="text-xs font-semibold">{st.label || `Ability ${sIdx + 1}`}</span>
                </div>
                <span className="font-mono-nums text-sm font-bold">{st.value}</span>
              </div>
              {sIdx === 0 && showSummaryNotes && (
                <p
                  style={{ color: palette.secondaryInk }}
                  className="text-xs leading-relaxed line-clamp-3"
                >
                  {card.notes || 'Add sensory lore, character motive, or flip for back notes...'}
                </p>
              )}
            </div>
          ))}
          {extraBlocks.length > 0 && renderModularBlocks(extraBlocks, 3)}
        </div>

        {showTraitsRow && (
          <div
            onClick={(e) => {
              if (onFocusSection) {
                e.stopPropagation();
                onFocusSection('traits');
              }
            }}
            style={{ color: palette.secondaryInk }}
            className="pt-1 flex items-center justify-between text-[10px] font-mono-nums relative z-20"
          >
            <span className="truncate pr-2">
              {card.traits.length > 0 ? card.traits.slice(0, 3).join(' · ') : 'Signature Trait'}
            </span>
            <span style={{ color: palette.ink }} className="shrink-0 font-semibold">
              {displayCode} ★
            </span>
          </div>
        )}
      </div>
    );
  };

  const renderBackFace = () => {
    const backRows = card.backFields || [];
    return (
      <div
        onClick={(e) => {
          if (onFocusSection) {
            e.stopPropagation();
            onFocusSection('back');
          }
        }}
        style={{
          background: cardBgCss,
          color: palette.ink,
          borderColor: palette.hairline,
          borderRadius: `${innerRadiusPx}px`,
          borderStyle: borderStyleCss,
          borderWidth: borderWidthCss,
        }}
        className={`relative h-full min-h-[526px] p-5 flex flex-col justify-between gap-3 overflow-hidden ${alignClass}`}
      >
        <CardTextureOverlay texture={card.cardTexture} isLight={palette.isLight} />
        <CardFrameOverlay frameStyle={frameStyle} accentHex={accentHex} />

        <div className="relative z-20 pt-7 space-y-3 flex-1 overflow-hidden flex flex-col">
          <div style={{ borderColor: palette.hairline }} className="border-b pb-2.5">
            <p
              style={{ color: palette.secondaryInk }}
              className="text-[10px] font-mono-nums uppercase tracking-wider"
            >
              Reverse Side · {card.title || 'Untitled'}
            </p>
            <h4 className={`${fontClass} text-xl font-medium truncate mt-0.5`}>
              {card.backTitle || 'Backstory, Gear & Hidden Notes'}
            </h4>
          </div>

          {backRows.length > 0 && (
            <div className="grid grid-cols-1 gap-2">
              {backRows.slice(0, 5).map((row) => (
                <div
                  key={row.id}
                  style={{ backgroundColor: palette.inset, borderColor: palette.hairline }}
                  className="rounded-lg border px-3 py-2"
                >
                  <div
                    style={{ color: palette.secondaryInk }}
                    className="text-[9.5px] font-mono-nums uppercase"
                  >
                    {row.label}
                  </div>
                  <div className="text-xs line-clamp-2 mt-0.5">{row.value || '—'}</div>
                </div>
              ))}
            </div>
          )}

          <div
            style={{ backgroundColor: palette.inset, borderColor: palette.hairline }}
            className="flex-1 rounded-lg border p-3.5 overflow-y-auto"
          >
            <p
              style={{ color: palette.secondaryInk }}
              className="text-[10px] font-mono-nums uppercase mb-1.5"
            >
              Archive & Secret Notes
            </p>
            <p
              style={{ color: palette.secondaryInk }}
              className="text-xs leading-relaxed whitespace-pre-wrap"
            >
              {card.backNotes ||
                card.notes ||
                'Add hidden plot motives, inventory, sensory cues, or scene beats on the back of this card.'}
            </p>
          </div>
        </div>

        <div
          style={{ color: palette.secondaryInk }}
          className="relative z-20 pt-1 flex items-center justify-between text-[10px] font-mono-nums"
        >
          <span>{template.toUpperCase()} EDITION</span>
          <span>
            {displayCode} · {cardNo}/{totalNo}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      onClick={onClickCard}
      style={{ perspective: '1400px' }}
      className={`group relative select-none ${onClickCard ? 'cursor-pointer' : ''} ${
        interactive ? 'transition-transform duration-200 hover:-translate-y-1.5' : ''
      }`}
    >
      <div
        style={{
          transformStyle: 'preserve-3d',
          transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
          transition: 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="relative w-full min-h-[540px]"
      >
        {/* Front Face */}
        <div
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            borderRadius: `${outerRadiusPx}px`,
            padding: outerRimEnabled ? '7px' : '0px',
            background: outerRimEnabled
              ? `linear-gradient(145deg, ${accentHex}cc, ${accentHex}44 48%, ${accentHex}aa)`
              : 'transparent',
          }}
          className="relative w-full min-h-[540px] shadow-[0_20px_44px_rgba(0,0,0,0.42)] flex flex-col"
        >
          {FloatingActions}
          <div className="flex-1 flex flex-col">{renderFrontFace()}</div>
        </div>

        {/* Back Face */}
        <div
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
            borderRadius: `${outerRadiusPx}px`,
            padding: outerRimEnabled ? '7px' : '0px',
            background: outerRimEnabled
              ? `linear-gradient(145deg, ${accentHex}99, ${accentHex}33 50%, ${accentHex}88)`
              : 'transparent',
          }}
          className="absolute inset-0 w-full min-h-[540px] shadow-[0_20px_44px_rgba(0,0,0,0.42)] flex flex-col"
        >
          {FloatingActions}
          <div className="flex-1 flex flex-col">{renderBackFace()}</div>
        </div>
      </div>
    </div>
  );
};
