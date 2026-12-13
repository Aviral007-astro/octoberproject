import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Eraser,
  Highlighter,
  Image as ImageIcon,
  PenTool,
  Redo2,
  Trash2,
  Undo2,
} from 'lucide-react';
import { sanitizeMediaUrl } from '../utils/notebookCustomizer';

interface CardSketchCanvasProps {
  value?: string;
  backdropImageUrl?: string;
  accentHex: string;
  aspect?: 'card' | 'portrait';
  onChange: (dataUrl: string) => void;
}

type BrushTool = 'pen' | 'highlighter' | 'eraser';
type PaperTone = 'cream' | 'sage' | 'slate' | 'dots' | 'clear';

const INK_COLORS = [
  '#191816',
  '#F4EFE6',
  '#1B2A4A',
  '#5C3A21',
  '#D4A359',
  '#9E2A2B',
  '#4A6E63',
  '#8FB996',
];

export const CardSketchCanvas: React.FC<CardSketchCanvasProps> = ({
  value,
  backdropImageUrl,
  accentHex,
  aspect = 'card',
  onChange,
}) => {
  const canvasW = 520;
  const canvasH = aspect === 'portrait' ? 660 : 380;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<string[]>([]);
  const historyIndexRef = useRef<number>(-1);
  const initializedRef = useRef(false);

  const [tool, setTool] = useState<BrushTool>('pen');
  const [inkColor, setInkColor] = useState('#191816');
  const [brushSize, setBrushSize] = useState(4);
  const [paperTone, setPaperTone] = useState<PaperTone>('cream');
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(historyIndexRef.current < historyRef.current.length - 1);
  }, []);

  const exportCompressed = useCallback((canvas: HTMLCanvasElement): string => {
    const webp = canvas.toDataURL('image/webp', 0.84);
    if (webp.startsWith('data:image/webp') && webp.length < 185_000) {
      return webp;
    }
    const jpeg = canvas.toDataURL('image/jpeg', 0.8);
    if (jpeg.length < 185_000) return jpeg;
    return canvas.toDataURL('image/jpeg', 0.65);
  }, []);

  const pushSnapshot = useCallback(
    (emit: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const snap = exportCompressed(canvas);
      const nextHist = historyRef.current.slice(0, historyIndexRef.current + 1);
      nextHist.push(snap);
      if (nextHist.length > 24) nextHist.shift();
      historyRef.current = nextHist;
      historyIndexRef.current = nextHist.length - 1;
      syncHistoryFlags();
      if (emit) onChange(snap);
    },
    [exportCompressed, onChange, syncHistoryFlags]
  );

  const paintPaperBackground = useCallback(
    (ctx: CanvasRenderingContext2D, tone: PaperTone) => {
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      if (tone === 'clear') {
        ctx.clearRect(0, 0, canvasW, canvasH);
        ctx.restore();
        return;
      }
      if (tone === 'slate') {
        ctx.fillStyle = '#182438';
        ctx.fillRect(0, 0, canvasW, canvasH);
        ctx.fillStyle = 'rgba(242, 231, 207, 0.14)';
        for (let x = 20; x < canvasW; x += 24) {
          for (let y = 20; y < canvasH; y += 24) {
            ctx.beginPath();
            ctx.arc(x, y, 0.85, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (tone === 'sage') {
        ctx.fillStyle = '#6B8B82';
        ctx.fillRect(0, 0, canvasW, canvasH);
        ctx.fillStyle = 'rgba(251, 249, 242, 0.16)';
        for (let x = 24; x < canvasW; x += 28) {
          for (let y = 24; y < canvasH; y += 28) {
            ctx.beginPath();
            ctx.arc(x, y, 0.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else {
        ctx.fillStyle = '#F4EFE4';
        ctx.fillRect(0, 0, canvasW, canvasH);
        if (tone === 'dots') {
          ctx.fillStyle = 'rgba(25, 24, 22, 0.18)';
          for (let x = 20; x < canvasW; x += 22) {
            for (let y = 20; y < canvasH; y += 22) {
              ctx.beginPath();
              ctx.arc(x, y, 1.05, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
      ctx.restore();
    },
    [canvasH, canvasW]
  );

  // Initialize canvas once with existing drawing or clean paper tone
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || initializedRef.current) return;
    initializedRef.current = true;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const safeInitial = sanitizeMediaUrl(value);
    if (safeInitial) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.clearRect(0, 0, canvasW, canvasH);
        ctx.drawImage(img, 0, 0, canvasW, canvasH);
        pushSnapshot(false);
      };
      img.onerror = () => {
        paintPaperBackground(ctx, 'cream');
        pushSnapshot(false);
      };
      img.src = safeInitial;
    } else {
      paintPaperBackground(ctx, 'cream');
      pushSnapshot(false);
    }
  }, [canvasH, canvasW, paintPaperBackground, pushSnapshot, value]);

  const restoreSnapshot = (snapUrl: string) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvasW, canvasH);
      ctx.drawImage(img, 0, 0, canvasW, canvasH);
      onChange(snapUrl);
    };
    img.src = snapUrl;
  };

  const handleUndo = () => {
    if (historyIndexRef.current <= 0) return;
    historyIndexRef.current -= 1;
    syncHistoryFlags();
    restoreSnapshot(historyRef.current[historyIndexRef.current]);
  };

  const handleRedo = () => {
    if (historyIndexRef.current >= historyRef.current.length - 1) return;
    historyIndexRef.current += 1;
    syncHistoryFlags();
    restoreSnapshot(historyRef.current[historyIndexRef.current]);
  };

  const handleClear = (tone: PaperTone = paperTone) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    paintPaperBackground(ctx, tone);
    pushSnapshot(true);
  };

  const handleTraceImage = () => {
    const safeBg = sanitizeMediaUrl(backdropImageUrl);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!safeBg || !canvas || !ctx) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const scale = Math.max(canvasW / img.width, canvasH / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = (canvasW - dw) / 2;
      const dy = (canvasH - dh) / 2;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
      pushSnapshot(true);
    };
    img.src = safeBg;
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvasW,
      y: ((e.clientY - rect.top) / rect.height) * canvasH,
    };
  };

  const drawSegment = (
    ctx: CanvasRenderingContext2D,
    from: { x: number; y: number },
    to: { x: number; y: number }
  ) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (tool === 'eraser') {
      if (paperTone === 'clear') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle =
          paperTone === 'slate' ? '#182438' : paperTone === 'sage' ? '#6B8B82' : '#F4EFE4';
      }
      ctx.globalAlpha = 1;
      ctx.lineWidth = brushSize * 2.4;
    } else if (tool === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = inkColor;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = brushSize * 2.8;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = inkColor;
      ctx.globalAlpha = 1;
      ctx.lineWidth = brushSize;
    }

    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    isDrawingRef.current = true;
    lastPointRef.current = pt;
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      drawSegment(ctx, pt, { x: pt.x + 0.1, y: pt.y + 0.1 });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const pt = getCanvasPoint(e);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      drawSegment(ctx, lastPointRef.current, pt);
    }
    lastPointRef.current = pt;
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    pushSnapshot(true);
  };

  return (
    <div className="space-y-3">
      {/* Compact Drawing Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTool('pen')}
            className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              tool === 'pen'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            Pen
          </button>
          <button
            type="button"
            onClick={() => setTool('highlighter')}
            className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              tool === 'highlighter'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Highlighter className="w-3.5 h-3.5" />
            Marker
          </button>
          <button
            type="button"
            onClick={() => setTool('eraser')}
            className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              tool === 'eraser'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Eraser className="w-3.5 h-3.5" />
            Eraser
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            aria-label="Undo stroke"
            className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] disabled:opacity-35 transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!canRedo}
            aria-label="Redo stroke"
            className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] disabled:opacity-35 transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleClear(paperTone)}
            aria-label="Clear canvas"
            className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-red-400 hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Swatches, Brush Size, and Paper Tone */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          {[accentHex, ...INK_COLORS.filter((c) => c.toLowerCase() !== accentHex.toLowerCase())].map(
            (swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => {
                  setInkColor(swatch);
                  if (tool === 'eraser') setTool('pen');
                }}
                aria-label={`Ink color ${swatch}`}
                style={{ backgroundColor: swatch }}
                className={`w-5 h-5 rounded-full border transition-transform ${
                  inkColor === swatch && tool !== 'eraser'
                    ? 'scale-115 border-[var(--text-primary)] ring-2 ring-[var(--ink-warm)]'
                    : 'border-white/25 hover:scale-105'
                }`}
              />
            )
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 border border-[var(--border-hairline)] rounded-md px-1.5 py-0.5 bg-[var(--bg-surface)]">
            {[2, 4, 8, 14].map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setBrushSize(sz)}
                aria-label={`Brush size ${sz}`}
                className={`w-5 h-5 rounded flex items-center justify-center transition-colors ${
                  brushSize === sz
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span
                  style={{
                    width: Math.max(3, Math.min(12, sz)),
                    height: Math.max(3, Math.min(12, sz)),
                  }}
                  className="rounded-full bg-current block"
                />
              </button>
            ))}
          </div>

          <select
            value={paperTone}
            onChange={(e) => {
              const nextTone = e.target.value as PaperTone;
              setPaperTone(nextTone);
              if ((nextTone === 'slate' || nextTone === 'sage') && inkColor === '#191816') {
                setInkColor('#F4EFE6');
              } else if (nextTone !== 'slate' && nextTone !== 'sage' && inkColor === '#F4EFE6') {
                setInkColor('#191816');
              }
              handleClear(nextTone);
            }}
            aria-label="Paper tone"
            className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-primary)] focus:outline-none"
          >
            <option value="cream">Aged Cream</option>
            <option value="dots">Dot Grid</option>
            <option value="sage">Celestial Sage</option>
            <option value="slate">Midnight Indigo</option>
            <option value="clear">Transparent</option>
          </select>
        </div>
      </div>

      {/* Interactive Drawing Canvas */}
      <div
        className={`relative rounded-[6px] border border-[var(--border-hairline)] overflow-hidden bg-[repeating-conic-gradient(rgba(128,128,128,0.08)_0%_25%,transparent_0%_50%)] bg-[length:16px_16px] ${
          aspect === 'portrait' ? 'max-w-[340px] mx-auto' : ''
        }`}
      >
        <canvas
          ref={canvasRef}
          width={canvasW}
          height={canvasH}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ touchAction: 'none', aspectRatio: `${canvasW} / ${canvasH}` }}
          className="w-full block cursor-crosshair"
        />
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
        <span>Draw directly on the surface; strokes update the live preview immediately.</span>
        {sanitizeMediaUrl(backdropImageUrl) && (
          <button
            type="button"
            onClick={handleTraceImage}
            className="inline-flex items-center gap-1 text-[var(--ink-warm)] hover:underline shrink-0"
          >
            <ImageIcon className="w-3 h-3" />
            Import image to draw over
          </button>
        )}
      </div>
    </div>
  );
};
