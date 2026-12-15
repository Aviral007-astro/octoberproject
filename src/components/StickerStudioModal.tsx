import React, { useRef, useState } from 'react';
import { Circle, Eraser, PenTool, Sparkles, Square, Star, Trash2, Type, Undo2, X } from 'lucide-react';
import { PhotoStickerPress } from './PhotoStickerPress';
import { CustomSticker } from '../types';

interface StickerStudioModalProps {
  onClose: () => void;
  onSaveSticker: (sticker: CustomSticker) => void;
  ownerId: string;
}

interface StrokePath {
  points: { x: number; y: number }[];
  color: string;
  width: number;
}

interface ShapeItem {
  kind: 'circle' | 'star' | 'rect' | 'text';
  x: number;
  y: number;
  color: string;
  label?: string;
}

const PALETTE = ['#E5A93B', '#C85A32', '#8FB996', '#60A5FA', '#F4F1EA', '#18181B', '#9E2A2B'];

export const StickerStudioModal: React.FC<StickerStudioModalProps> = ({
  onClose,
  onSaveSticker,
  ownerId,
}) => {
  const [photoMode, setPhotoMode] = useState(false);
  const [name, setName] = useState('My Custom Sticker');
  const [color, setColor] = useState('#E5A93B');
  const [strokeWidth, setStrokeWidth] = useState(5);
  const [tool, setTool] = useState<'draw' | 'circle' | 'star' | 'rect' | 'text'>('draw');
  const [stampText, setStampText] = useState('NOTE');
  const [strokes, setStrokes] = useState<StrokePath[]>([]);
  const [shapes, setShapes] = useState<ShapeItem[]>([]);
  const [activeStroke, setActiveStroke] = useState<StrokePath | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const getCoords = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 140, y: 140 };
    return {
      x: Math.round(((e.clientX - rect.left) / rect.width) * 280),
      y: Math.round(((e.clientY - rect.top) / rect.height) * 280),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = getCoords(e);
    if (tool === 'draw') {
      setActiveStroke({ points: [pt], color, width: strokeWidth });
    } else {
      setShapes((prev) => [
        ...prev,
        {
          kind: tool,
          x: pt.x,
          y: pt.y,
          color,
          label: tool === 'text' ? stampText.slice(0, 14) : undefined,
        },
      ]);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!activeStroke || tool !== 'draw') return;
    const pt = getCoords(e);
    setActiveStroke((prev) => (prev ? { ...prev, points: [...prev.points, pt] } : null));
  };

  const handlePointerUp = () => {
    if (activeStroke && activeStroke.points.length > 0) {
      setStrokes((prev) => [...prev, activeStroke]);
    }
    setActiveStroke(null);
  };

  const toPathD = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y} L ${pts[0].x + 0.1} ${pts[0].y + 0.1}`;
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  };

  const buildSvgMarkup = () => {
    const strokeTags = strokes
      .map(
        (s) =>
          `<path d="${toPathD(s.points)}" fill="none" stroke="${s.color}" stroke-width="${s.width}" stroke-linecap="round" stroke-linejoin="round"/>`
      )
      .join('');
    const shapeTags = shapes
      .map((sh) => {
        if (sh.kind === 'circle') {
          return `<circle cx="${sh.x}" cy="${sh.y}" r="26" fill="${sh.color}" stroke="#141416" stroke-width="2"/>`;
        }
        if (sh.kind === 'rect') {
          return `<rect x="${sh.x - 24}" y="${sh.y - 24}" width="48" height="48" rx="8" fill="${sh.color}" stroke="#141416" stroke-width="2"/>`;
        }
        if (sh.kind === 'star') {
          return `<polygon points="${sh.x},${sh.y - 28} ${sh.x + 8},${sh.y - 8} ${sh.x + 28},${sh.y - 8} ${sh.x + 12},${sh.y + 6} ${sh.x + 18},${sh.y + 26} ${sh.x},${sh.y + 14} ${sh.x - 18},${sh.y + 26} ${sh.x - 12},${sh.y + 6} ${sh.x - 28},${sh.y - 8} ${sh.x - 8},${sh.y - 8}" fill="${sh.color}" stroke="#141416" stroke-width="2"/>`;
        }
        const safeText = (sh.label || 'NOTE').replace(/[<>&"']/g, '');
        return `<text x="${sh.x}" y="${sh.y}" font-size="22" font-family="Fraunces, Georgia, serif" font-weight="bold" text-anchor="middle" fill="${sh.color}">${safeText}</text>`;
      })
      .join('');
    return `<svg viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg">${shapeTags}${strokeTags}</svg>`;
  };

  const handleSave = () => {
    if (strokes.length === 0 && shapes.length === 0) return;
    const sticker: CustomSticker = {
      id: `custom-stk-${Date.now()}`,
      ownerId,
      name: name.trim() || 'Custom Sticker',
      category: 'custom',
      svgMarkup: buildSvgMarkup(),
      createdAt: Date.now(),
    };
    onSaveSticker(sticker);
    onClose();
  };

  const handleUndo = () => {
    if (strokes.length > 0) {
      setStrokes((prev) => prev.slice(0, -1));
    } else if (shapes.length > 0) {
      setShapes((prev) => prev.slice(0, -1));
    }
  };

  if (photoMode) return <PhotoStickerPress ownerId={ownerId} onSaveSticker={onSaveSticker} onClose={() => setPhotoMode(false)} />;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-xl rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[var(--text-primary)]">
              Sticker Studio
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Draw or stamp your own reusable sticker to paste onto any document.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button type="button" onClick={() => setPhotoMode(true)} className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-left hover:bg-[var(--bg-elevated)]">
          <span className="block font-editorial text-lg text-[var(--text-primary)]">Photo Sticker Press</span>
          <span className="block text-xs text-[var(--text-secondary)] mt-1">Turn a photo into a cutout, a sticker pack, or a printable sheet. Free on your device.</span>
        </button>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* Canvas */}
          <div className="md:col-span-7 flex flex-col items-center gap-3">
            <svg
              ref={svgRef}
              viewBox="0 0 280 280"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="w-full max-w-[280px] aspect-square rounded-[6px] border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] touch-none cursor-crosshair"
            >
              {shapes.map((sh, i) => {
                if (sh.kind === 'circle') {
                  return <circle key={i} cx={sh.x} cy={sh.y} r={26} fill={sh.color} stroke="#141416" strokeWidth={2} />;
                }
                if (sh.kind === 'rect') {
                  return <rect key={i} x={sh.x - 24} y={sh.y - 24} width={48} height={48} rx={8} fill={sh.color} stroke="#141416" strokeWidth={2} />;
                }
                if (sh.kind === 'star') {
                  return (
                    <polygon
                      key={i}
                      points={`${sh.x},${sh.y - 28} ${sh.x + 8},${sh.y - 8} ${sh.x + 28},${sh.y - 8} ${sh.x + 12},${sh.y + 6} ${sh.x + 18},${sh.y + 26} ${sh.x},${sh.y + 14} ${sh.x - 18},${sh.y + 26} ${sh.x - 12},${sh.y + 6} ${sh.x - 28},${sh.y - 8} ${sh.x - 8},${sh.y - 8}`}
                      fill={sh.color}
                      stroke="#141416"
                      strokeWidth={2}
                    />
                  );
                }
                return (
                  <text
                    key={i}
                    x={sh.x}
                    y={sh.y}
                    fontSize="22"
                    fontFamily="Fraunces, Georgia, serif"
                    fontWeight="bold"
                    textAnchor="middle"
                    fill={sh.color}
                  >
                    {sh.label}
                  </text>
                );
              })}
              {strokes.map((s, i) => (
                <path
                  key={i}
                  d={toPathD(s.points)}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={s.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
              {activeStroke && (
                <path
                  d={toPathD(activeStroke.points)}
                  fill="none"
                  stroke={activeStroke.color}
                  strokeWidth={activeStroke.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </svg>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleUndo}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Undo2 className="w-3.5 h-3.5" /> Undo
              </button>
              <button
                type="button"
                onClick={() => {
                  setStrokes([]);
                  setShapes([]);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-red-400"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </button>
            </div>
          </div>

          {/* Controls */}
          <div className="md:col-span-5 space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)]">Sticker Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)]">Tool</label>
              <div className="grid grid-cols-5 gap-1">
                {[
                  { id: 'draw', icon: PenTool, label: 'Draw' },
                  { id: 'circle', icon: Circle, label: 'Circle' },
                  { id: 'star', icon: Star, label: 'Star' },
                  { id: 'rect', icon: Square, label: 'Box' },
                  { id: 'text', icon: Type, label: 'Text' },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTool(t.id as typeof tool)}
                      title={t.label}
                      className={`p-2 rounded-lg border flex items-center justify-center ${
                        tool === t.id
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--text-primary)]'
                          : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            {tool === 'text' && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Tap canvas to stamp word
                </label>
                <input
                  type="text"
                  value={stampText}
                  onChange={(e) => setStampText(e.target.value)}
                  maxLength={14}
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)]">Ink Color</label>
              <div className="flex flex-wrap gap-2">
                {PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    className={`w-6 h-6 rounded-full border-2 ${
                      color === hex ? 'border-white scale-110' : 'border-[var(--border-hairline)]'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            {tool === 'draw' && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-[var(--text-secondary)]">
                  <span>Brush Size</span>
                  <span className="font-mono-nums">{strokeWidth}px</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={14}
                  value={strokeWidth}
                  onChange={(e) => setStrokeWidth(Number(e.target.value))}
                  className="w-full accent-[var(--accent-primary)]"
                />
              </div>
            )}

            <button
              type="button"
              onClick={handleSave}
              disabled={strokes.length === 0 && shapes.length === 0}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] disabled:opacity-40"
            >
              <Sparkles className="w-4 h-4" />
              Save to Sticker Pack
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
