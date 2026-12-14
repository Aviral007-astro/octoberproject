import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Columns,
  Eraser,
  ExternalLink,
  FileText,
  GitBranch,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  Loader2,
  Maximize2,
  Palette,
  PenTool,
  Plus,
  Quote,
  RotateCcw,
  Share2,
  Sticker,
  StickyNote,
  Trash2,
  Undo2,
  UserRound,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { loadLocalOutlineColumns, saveLocalOutlineColumns } from '../services/storageService';
import {
  CustomSticker,
  MoodboardConnection,
  MoodboardItem,
  OutlineColumn,
  StoryCard,
  WritingDocument,
} from '../types';
import { ensureManuscriptSections } from '../utils/manuscriptUtils';
import { sanitizeSvgMarkup } from '../utils/htmlSanitizer';
import { CardSketchCanvas } from './CardSketchCanvas';
import { StoryOutlineBoard } from './StoryOutlineBoard';

interface MoodboardViewProps {
  items: MoodboardItem[];
  connections: MoodboardConnection[];
  palette: string[];
  stickers: CustomSticker[];
  ownerId: string;
  currentUserName?: string;
  documents?: WritingDocument[];
  cards?: StoryCard[];
  onAddItem: (item: MoodboardItem) => void;
  onUpdateItem: (item: MoodboardItem) => void;
  onDeleteItem: (id: string) => void;
  onAddConnection: (conn: MoodboardConnection) => void;
  onDeleteConnection: (id: string) => void;
  onUpdatePalette: (palette: string[]) => void;
  onOpenManuscriptSection?: (docId: string, sectionId?: string) => void;
  onOpenWikiCard?: (cardId: string) => void;
  initialBoardMode?: 'outline' | 'canvas';
  hideInternalModeToggle?: boolean;
}

interface DragState {
  id: string;
  startX: number;
  startY: number;
  origX: number;
  origY: number;
  dx: number;
  dy: number;
}

interface ResizeState {
  id: string;
  startX: number;
  origWidth: number;
  dw: number;
}

interface BoardSketchPoint {
  x: number;
  y: number;
}

interface BoardSketchStroke {
  id: string;
  color: string;
  width: number;
  points: BoardSketchPoint[];
}

const BOARD_STROKES_KEY = 'october_moodboard_strokes_v1';
const BOARD_INK_SWATCHES = ['#D9723F', '#E5A93B', '#8FB996', '#60A5FA', '#F4F1EA', '#1A1A1A'];

function loadBoardStrokes(): BoardSketchStroke[] {
  try {
    const raw = window.localStorage.getItem(BOARD_STROKES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveBoardStrokes(strokes: BoardSketchStroke[]): void {
  try {
    window.localStorage.setItem(BOARD_STROKES_KEY, JSON.stringify(strokes.slice(-300)));
  } catch {
    // Ignore storage quota errors
  }
}

function buildSmoothStrokePath(points: BoardSketchPoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 0.2).toFixed(1)} ${(p.y + 0.2).toFixed(1)}`;
  }
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export const MoodboardView: React.FC<MoodboardViewProps> = ({
  items,
  connections,
  palette,
  stickers,
  ownerId,
  currentUserName = 'You',
  documents = [],
  cards = [],
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onAddConnection,
  onDeleteConnection,
  onUpdatePalette,
  onOpenManuscriptSection,
  onOpenWikiCard,
  initialBoardMode = 'canvas',
  hideInternalModeToggle = false,
}) => {
  const [boardViewMode, setBoardViewMode] = useState<'outline' | 'canvas'>(initialBoardMode);

  useEffect(() => {
    setBoardViewMode(initialBoardMode);
  }, [initialBoardMode]);

  const [outlineColumns, setOutlineColumns] = useState<OutlineColumn[]>(() =>
    loadLocalOutlineColumns()
  );

  const handleUpdateOutlineColumns = (next: OutlineColumn[]) => {
    setOutlineColumns(next);
    saveLocalOutlineColumns(next);
  };

  const [showColors, setShowColors] = useState(false);
  const [showStickers, setShowStickers] = useState(false);
  const [newSwatch, setNewSwatch] = useState('#D4A359');
  const [showAddModal, setShowAddModal] = useState<MoodboardItem['itemType'] | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [pinterestUrl, setPinterestUrl] = useState('');
  const [resolvingPin, setResolvingPin] = useState(false);
  const [pinError, setPinError] = useState('');
  const [copiedShare, setCopiedShare] = useState(false);

  // Story Canvas: Handwritten Sketch & Direct Manuscript / Wiki Linking
  const [showSketchModal, setShowSketchModal] = useState(false);
  const [sketchTitle, setSketchTitle] = useState('');
  const [sketchDataUrl, setSketchDataUrl] = useState('');
  const [sketchLinkDocId, setSketchLinkDocId] = useState('');
  const [sketchLinkSectionId, setSketchLinkSectionId] = useState('');
  const [showStoryLinkModal, setShowStoryLinkModal] = useState(false);
  const [storyLinkTab, setStoryLinkTab] = useState<'manuscript' | 'wiki'>('manuscript');
  const [linkingItemId, setLinkingItemId] = useState<string | null>(null);
  const [connectLabelDraft, setConnectLabelDraft] = useState('');

  // Freeform spatial canvas state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const [dragState, setDragState] = useState<DragState | null>(null);
  const [resizeState, setResizeState] = useState<ResizeState | null>(null);
  const [activeZId, setActiveZId] = useState<string | null>(null);

  // Connect pins mode (Thought Trees)
  const [connectMode, setConnectMode] = useState(false);
  const [connectFromId, setConnectFromId] = useState<string | null>(null);

  // Direct on-canvas sketching mode
  const [sketchMode, setSketchMode] = useState(false);
  const [sketchTool, setSketchTool] = useState<'pen' | 'eraser'>('pen');
  const [sketchColor, setSketchColor] = useState('#D9723F');
  const [sketchSize, setSketchSize] = useState<number>(3);
  const [boardStrokes, setBoardStrokes] = useState<BoardSketchStroke[]>(() => loadBoardStrokes());
  const [liveStroke, setLiveStroke] = useState<BoardSketchStroke | null>(null);
  const isErasingRef = useRef(false);

  useEffect(() => {
    saveBoardStrokes(boardStrokes);
  }, [boardStrokes]);

  // Bottom quick "Text box" dock
  const [quickNote, setQuickNote] = useState('');
  const [quickType, setQuickType] = useState<'note' | 'quote'>('note');

  const manuscriptIndex = useMemo(() => {
    return documents.map((doc) => ({
      doc,
      sections: ensureManuscriptSections(doc),
    }));
  }, [documents]);

  const linkingItem = useMemo(
    () => (linkingItemId ? items.find((it) => it.id === linkingItemId) || null : null),
    [items, linkingItemId]
  );

  const resolveLinkedLabels = (item: MoodboardItem) => {
    let docLabel = '';
    if (item.linkedDocId) {
      const entry = manuscriptIndex.find((m) => m.doc.id === item.linkedDocId);
      if (entry) {
        const sec = item.linkedSectionId
          ? entry.sections.find((s) => s.id === item.linkedSectionId)
          : undefined;
        docLabel = sec ? `${entry.doc.title} · ${sec.title}` : entry.doc.title;
      }
    }
    let cardLabel = '';
    if (item.linkedCardId) {
      const card = cards.find((c) => c.id === item.linkedCardId);
      if (card) cardLabel = card.title;
    }
    return { docLabel, cardLabel };
  };

  const getViewportSpawn = (offset = 0) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const cx = rect ? (rect.width / 2 - pan.x) / zoom - 125 : 220;
    const cy = rect ? (rect.height / 2 - pan.y) / zoom - 90 : 180;
    return {
      x: Math.round(cx + (Math.random() - 0.5) * 60 + offset),
      y: Math.round(cy + (Math.random() - 0.5) * 60 + offset),
    };
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const pos = getViewportSpawn();
        onAddItem({
          id: `mb-${Date.now()}`,
          ownerId,
          itemType: 'image',
          title: file.name.replace(/\.[^.]+$/, ''),
          content: '',
          imageUrl: reader.result,
          x: pos.x,
          y: pos.y,
          width: 260,
          rotation: Number(((Math.random() - 0.5) * 4).toFixed(1)),
          createdAt: Date.now(),
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const isPinterestUrl = (val: string) =>
    /^https?:\/\/([a-z0-9-]+\.)?(pinterest\.com|pin\.it|pinimg\.com)\//i.test(val.trim());

  const resolvePinterestLink = async (rawUrl: string) => {
    const clean = rawUrl.trim();
    if (!clean) return null;
    setResolvingPin(true);
    setPinError('');
    try {
      const res = await fetch(`/api/pinterest/resolve?url=${encodeURIComponent(clean)}`);
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        title?: string;
        description?: string;
        imageUrl?: string;
        sourceUrl?: string;
      };
      if (!res.ok || !data.ok) {
        setPinError(data.error || 'Could not resolve Pinterest URL.');
        return null;
      }
      return data;
    } catch {
      setPinError('Network error resolving Pinterest link.');
      return null;
    } finally {
      setResolvingPin(false);
    }
  };

  const handleFetchPinPreview = async () => {
    const data = await resolvePinterestLink(pinterestUrl);
    if (!data) return;
    if (data.title) setTitle(data.title);
    if (data.description) setContent(data.description);
    if (data.imageUrl) setImageUrl(data.imageUrl);
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const txt = quickNote.trim();
    if (!txt) return;
    const pos = getViewportSpawn();

    if (isPinterestUrl(txt)) {
      setQuickNote('');
      const resolved = await resolvePinterestLink(txt);
      onAddItem({
        id: `mb-${Date.now()}`,
        ownerId,
        itemType: 'pinterest',
        title: resolved?.title || 'Pinterest Pin',
        content: resolved?.description || 'Direct Pinterest link',
        imageUrl: resolved?.imageUrl || undefined,
        sourceUrl: resolved?.sourceUrl || txt,
        x: pos.x,
        y: pos.y,
        width: 240,
        rotation: Number(((Math.random() - 0.5) * 3).toFixed(1)),
        createdAt: Date.now(),
      });
      return;
    }

    onAddItem({
      id: `mb-${Date.now()}`,
      ownerId,
      itemType: quickType,
      title: quickType === 'quote' ? 'Fragment' : 'Scene Note',
      content: txt,
      x: pos.x,
      y: pos.y,
      width: 250,
      rotation: Number(((Math.random() - 0.5) * 3).toFixed(1)),
      createdAt: Date.now(),
    });
    setQuickNote('');
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showAddModal) return;

    let finalTitle = title.trim();
    let finalContent = content.trim();
    let finalImage = imageUrl.trim();
    let finalSource = pinterestUrl.trim();

    if (showAddModal === 'pinterest' && finalSource && !finalImage && isPinterestUrl(finalSource)) {
      const resolved = await resolvePinterestLink(finalSource);
      if (resolved) {
        if (!finalTitle && resolved.title) finalTitle = resolved.title;
        if (!finalContent && resolved.description) finalContent = resolved.description;
        if (resolved.imageUrl) finalImage = resolved.imageUrl;
        if (resolved.sourceUrl) finalSource = resolved.sourceUrl;
      }
    }

    const pos = getViewportSpawn();
    onAddItem({
      id: `mb-${Date.now()}`,
      ownerId,
      itemType: showAddModal,
      title:
        finalTitle ||
        (showAddModal === 'pinterest'
          ? 'Pinterest Pin'
          : showAddModal === 'quote'
          ? 'Quote'
          : 'Mood Note'),
      content: finalContent || (showAddModal === 'pinterest' ? 'Direct Pinterest visual reference' : ''),
      imageUrl: finalImage || undefined,
      sourceUrl: finalSource || undefined,
      x: pos.x,
      y: pos.y,
      width: showAddModal === 'pinterest' ? 235 : 260,
      rotation: Number(((Math.random() - 0.5) * 3.5).toFixed(1)),
      createdAt: Date.now(),
    });
    setTitle('');
    setContent('');
    setImageUrl('');
    setPinterestUrl('');
    setPinError('');
    setShowAddModal(null);
  };

  const handlePinSticker = (stk: CustomSticker) => {
    const pos = getViewportSpawn();
    onAddItem({
      id: `mb-stk-${Date.now()}`,
      ownerId,
      itemType: 'sticker',
      title: stk.name,
      content: '',
      svgMarkup: stk.svgMarkup,
      x: pos.x,
      y: pos.y,
      width: 112,
      rotation: Number(((Math.random() - 0.5) * 14).toFixed(1)),
      createdAt: Date.now(),
    });
    setShowStickers(false);
  };

  const handlePinSwatch = (hex: string) => {
    const pos = getViewportSpawn();
    onAddItem({
      id: `mb-clr-${Date.now()}`,
      ownerId,
      itemType: 'color',
      title: hex,
      content: 'Palette swatch',
      x: pos.x,
      y: pos.y,
      width: 148,
      rotation: Number(((Math.random() - 0.5) * 4).toFixed(1)),
      createdAt: Date.now(),
    });
  };

  const getBoardCoords = (clientX: number, clientY: number): BoardSketchPoint => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const eraseStrokeNear = (pt: BoardSketchPoint) => {
    const hitRadius = 18 / zoom;
    const hitRadiusSq = hitRadius * hitRadius;
    setBoardStrokes((prev) => {
      const next = prev.filter(
        (stroke) =>
          !stroke.points.some((p) => {
            const dx = p.x - pt.x;
            const dy = p.y - pt.y;
            return dx * dx + dy * dy <= hitRadiusSq;
          })
      );
      return next.length === prev.length ? prev : next;
    });
  };

  // Canvas Panning & Direct Freehand Sketching
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (sketchMode) {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      const pt = getBoardCoords(e.clientX, e.clientY);
      if (sketchTool === 'eraser') {
        isErasingRef.current = true;
        eraseStrokeNear(pt);
        return;
      }
      setLiveStroke({
        id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        color: sketchColor,
        width: sketchSize,
        points: [pt],
      });
      return;
    }
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.canvasSurface) return;
    setIsPanning(true);
    panStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (sketchMode) {
      const pt = getBoardCoords(e.clientX, e.clientY);
      if (isErasingRef.current && sketchTool === 'eraser') {
        eraseStrokeNear(pt);
        return;
      }
      if (liveStroke) {
        setLiveStroke((prev) => {
          if (!prev) return null;
          const last = prev.points[prev.points.length - 1];
          if (last) {
            const dx = pt.x - last.x;
            const dy = pt.y - last.y;
            if (dx * dx + dy * dy < 3) return prev;
          }
          return { ...prev, points: [...prev.points, pt] };
        });
      }
      return;
    }
    if (dragState) {
      setDragState((prev) =>
        prev
          ? {
              ...prev,
              dx: (e.clientX - prev.startX) / zoom,
              dy: (e.clientY - prev.startY) / zoom,
            }
          : null
      );
      return;
    }
    if (resizeState) {
      setResizeState((prev) =>
        prev
          ? {
              ...prev,
              dw: (e.clientX - prev.startX) / zoom,
            }
          : null
      );
      return;
    }
    if (isPanning && panStartRef.current) {
      setPan({
        x: panStartRef.current.panX + (e.clientX - panStartRef.current.x),
        y: panStartRef.current.panY + (e.clientY - panStartRef.current.y),
      });
    }
  };

  const handleCanvasPointerUp = () => {
    if (sketchMode) {
      isErasingRef.current = false;
      if (liveStroke && liveStroke.points.length > 0) {
        setBoardStrokes((prev) => [...prev, liveStroke]);
      }
      setLiveStroke(null);
      return;
    }
    if (dragState) {
      const target = items.find((it) => it.id === dragState.id);
      if (target && (Math.abs(dragState.dx) > 1 || Math.abs(dragState.dy) > 1)) {
        onUpdateItem({
          ...target,
          x: Math.round(dragState.origX + dragState.dx),
          y: Math.round(dragState.origY + dragState.dy),
        });
      }
      setDragState(null);
    }
    if (resizeState) {
      const target = items.find((it) => it.id === resizeState.id);
      if (target) {
        const nextWidth = Math.max(150, Math.min(460, Math.round(resizeState.origWidth + resizeState.dw)));
        onUpdateItem({ ...target, width: nextWidth });
      }
      setResizeState(null);
    }
    setIsPanning(false);
    panStartRef.current = null;
  };

  const handleItemPointerDown = (e: React.PointerEvent, item: MoodboardItem) => {
    if (sketchMode) return;
    e.stopPropagation();
    setActiveZId(item.id);
    if (connectMode) {
      if (!connectFromId) {
        setConnectFromId(item.id);
      } else if (connectFromId !== item.id) {
        const exists = connections.some(
          (c) =>
            (c.fromId === connectFromId && c.toId === item.id) ||
            (c.fromId === item.id && c.toId === connectFromId)
        );
        if (!exists) {
          onAddConnection({
            id: `conn-${Date.now()}`,
            fromId: connectFromId,
            toId: item.id,
            label: connectLabelDraft.trim() || undefined,
          });
          setConnectLabelDraft('');
        }
        setConnectFromId(null);
      } else {
        setConnectFromId(null);
      }
      return;
    }

    setDragState({
      id: item.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: item.x,
      origY: item.y,
      dx: 0,
      dy: 0,
    });
  };

  const getLivePos = (item: MoodboardItem) => {
    const x = dragState?.id === item.id ? item.x + dragState.dx : item.x;
    const y = dragState?.id === item.id ? item.y + dragState.dy : item.y;
    const width =
      resizeState?.id === item.id
        ? Math.max(150, Math.min(460, item.width + resizeState.dw))
        : item.width;
    return { x, y, width };
  };

  return (
    <div className="flex-1 h-full flex flex-col overflow-hidden bg-[var(--bg-canvas)] relative select-none">
      {/* Lite, Roundy Moodboard Header */}
      <header className="px-5 py-3 bg-[var(--bg-canvas)]/95 backdrop-blur-md flex flex-wrap items-center justify-between gap-3 z-30 shrink-0">
        <div className="flex items-center gap-4 flex-wrap">
          <div>
            <h1 className="font-editorial text-xl font-medium tracking-tight text-[var(--text-primary)]">
              {boardViewMode === 'canvas' ? 'Moodboard' : 'Outline Board'}
            </h1>
          </div>

          {!hideInternalModeToggle && (
            <div className="flex items-center gap-1 p-1 rounded-full bg-[var(--bg-surface)]">
              <button
                type="button"
                onClick={() => setBoardViewMode('canvas')}
                className={`px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  boardViewMode === 'canvas'
                    ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Moodboard
              </button>
              <button
                type="button"
                onClick={() => setBoardViewMode('outline')}
                className={`px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  boardViewMode === 'outline'
                    ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Columns className="w-3.5 h-3.5" />
                Outline Board
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {boardViewMode === 'canvas' && (
            <>
              <button
                onClick={() => {
                  setShowStoryLinkModal(true);
                  setShowColors(false);
                  setShowStickers(false);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span>Pin Story Node</span>
              </button>

              <button
                type="button"
                data-moodboard-sketch-toggle="true"
                aria-pressed={sketchMode}
                onClick={() => {
                  setSketchMode((v) => !v);
                  setConnectMode(false);
                  setConnectFromId(null);
                  setShowColors(false);
                  setShowStickers(false);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  sketchMode
                    ? 'bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70'
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>{sketchMode ? 'Sketching' : 'Sketch'}</span>
              </button>

              <button
                onClick={() => {
                  setShowColors((v) => !v);
                  setShowStickers(false);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  showColors
                    ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70'
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Palette</span>
              </button>

              <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 cursor-pointer transition-colors whitespace-nowrap shrink-0">
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Image</span>
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>

              <button
                onClick={() => {
                  setPinError('');
                  setShowAddModal('pinterest');
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors whitespace-nowrap shrink-0"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Pinterest</span>
              </button>

              <div className="relative">
                <button
                  onClick={() => {
                    setShowStickers((v) => !v);
                    setShowColors(false);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    showStickers
                      ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70'
                  }`}
                >
                  <Sticker className="w-3.5 h-3.5" />
                  <span>Sticker</span>
                </button>

                <AnimatePresence>
                  {showStickers && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      className="absolute right-0 top-10 z-50 w-64 rounded-2xl bg-[var(--bg-surface)] p-3.5 shadow-xl ring-1 ring-[var(--border-hairline)]"
                    >
                      <p className="text-[11px] font-medium text-[var(--text-muted)] mb-2">
                        Drop a sticker onto the board
                      </p>
                      <div className="grid grid-cols-4 gap-2 max-h-56 overflow-y-auto">
                        {stickers.map((s) => (
                          <button
                            key={s.id}
                            onClick={() => handlePinSticker(s)}
                            title={s.name}
                            className="p-1.5 rounded-xl bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] transition-colors flex items-center justify-center"
                          >
                            <div
                              className="w-9 h-9"
                              dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(s.svgMarkup) }}
                            />
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <button
                onClick={() => {
                  setSketchMode(false);
                  setConnectMode((v) => !v);
                  setConnectFromId(null);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  connectMode
                    ? 'bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70'
                }`}
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>{connectMode ? (connectFromId ? 'Pick Target...' : 'Pick First Pin...') : 'Connect'}</span>
              </button>
            </>
          )}

          {boardViewMode === 'outline' && (
            <button
              type="button"
              onClick={() => {
                setShowColors((v) => !v);
                setShowStickers(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showColors
                  ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Story Palette</span>
            </button>
          )}

          <button
            onClick={() => {
              void navigator.clipboard?.writeText(window.location.href);
              setCopiedShare(true);
              setTimeout(() => setCopiedShare(false), 1800);
            }}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/22 transition-colors whitespace-nowrap shrink-0"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{copiedShare ? 'Copied' : 'Share'}</span>
          </button>
        </div>
      </header>

      {/* Collapsible Color Swatch Bar */}
      <AnimatePresence>
        {showColors && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden bg-[var(--bg-surface)]/85 backdrop-blur-md z-20 shrink-0"
          >
            <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Story Palette (click swatch to pin on board)
                </span>
                {palette.map((hex, i) => (
                  <div key={`${hex}-${i}`} className="group flex items-center gap-1.5">
                    <button
                      onClick={() => handlePinSwatch(hex)}
                      title={`Pin ${hex} swatch onto board`}
                      className="w-6 h-6 rounded-full ring-1 ring-[var(--border-hairline)] hover:scale-105 transition-transform"
                      style={{ backgroundColor: hex }}
                    />
                    <span className="font-mono-nums text-[11px] text-[var(--text-secondary)]">{hex}</span>
                    <button
                      onClick={() => onUpdatePalette(palette.filter((_, idx) => idx !== i))}
                      className="opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-red-400"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={newSwatch}
                  onChange={(e) => setNewSwatch(e.target.value)}
                  className="w-6 h-6 rounded-full cursor-pointer bg-transparent border-0"
                />
                <button
                  onClick={() => {
                    const upper = newSwatch.toUpperCase();
                    if (!palette.includes(upper)) onUpdatePalette([...palette, upper]);
                  }}
                  className="px-3 py-1 rounded-full bg-[var(--bg-elevated)]/80 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  + Swatch
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {boardViewMode === 'outline' ? (
        <StoryOutlineBoard
          columns={outlineColumns}
          documents={documents}
          currentUserName={currentUserName}
          onChangeColumns={handleUpdateOutlineColumns}
          onOpenManuscriptSection={onOpenManuscriptSection}
          onOpenSketch={() => {
            setSketchTitle('');
            setSketchDataUrl('');
            setSketchLinkDocId(documents[0]?.id || '');
            setSketchLinkSectionId('');
            setShowSketchModal(true);
          }}
        />
      ) : (
      /* Freeform Dot Grid Canvas */
      <div
        ref={canvasRef}
        data-canvas-surface="true"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        style={{
          backgroundPosition: `${pan.x}px ${pan.y}px`,
          backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
        }}
        className={`flex-1 relative overflow-hidden october-dot-grid ${
          sketchMode
            ? 'cursor-crosshair touch-none'
            : isPanning
            ? 'cursor-grabbing'
            : connectMode
            ? 'cursor-crosshair'
            : 'cursor-grab'
        }`}
      >
        {/* Floating Direct Sketch Toolbar */}
        {sketchMode && (
          <div
            data-moodboard-sketch-toolbar="true"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-4 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center gap-2 px-3.5 py-2 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md shadow-xl ring-1 ring-[var(--border-hairline)] text-xs"
          >
            <div className="flex items-center gap-1.5">
              {BOARD_INK_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    setSketchTool('pen');
                    setSketchColor(hex);
                  }}
                  aria-label={`Ink ${hex}`}
                  className={`w-5 h-5 rounded-full transition-transform ${
                    sketchTool === 'pen' && sketchColor === hex
                      ? 'scale-115 ring-2 ring-[var(--accent-primary)] ring-offset-2 ring-offset-[var(--bg-surface)]'
                      : 'opacity-85 hover:opacity-100 ring-1 ring-[var(--border-hairline)]'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>

            <div className="w-px h-4 bg-[var(--border-hairline)] mx-0.5" />

            <div className="flex items-center gap-1">
              {(
                [
                  { size: 2, label: 'Fine' },
                  { size: 3.5, label: 'Med' },
                  { size: 6.5, label: 'Bold' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => {
                    setSketchTool('pen');
                    setSketchSize(opt.size);
                  }}
                  className={`px-2 py-1 rounded-full text-[11px] transition-colors ${
                    sketchTool === 'pen' && sketchSize === opt.size
                      ? 'bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] font-medium'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSketchTool((t) => (t === 'eraser' ? 'pen' : 'eraser'))}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
                sketchTool === 'eraser'
                  ? 'bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Eraser</span>
            </button>

            <button
              type="button"
              disabled={boardStrokes.length === 0}
              onClick={() => setBoardStrokes((prev) => prev.slice(0, -1))}
              title="Undo stroke"
              className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 disabled:opacity-35 transition-colors"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>

            {boardStrokes.length > 0 && (
              <button
                type="button"
                onClick={() => setBoardStrokes([])}
                className="px-2 py-1 rounded-full text-[11px] text-[var(--text-muted)] hover:text-rose-500 transition-colors"
              >
                Clear
              </button>
            )}

            <button
              type="button"
              onClick={() => setSketchMode(false)}
              className="px-3 py-1 rounded-full bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/22 font-medium transition-colors"
            >
              Done
            </button>
          </div>
        )}

        {/* Thought Tree Connection Label Bar */}
        {connectMode && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-4 left-4 z-20 flex items-center gap-2 px-3.5 py-2 rounded-full bg-[var(--bg-surface)] shadow-lg ring-1 ring-[var(--border-hairline)] text-xs"
          >
            <GitBranch className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
            <span className="text-[var(--text-secondary)] whitespace-nowrap">
              {connectFromId ? 'Now click destination card' : 'Click first card to link'}
            </span>
            <input
              type="text"
              value={connectLabelDraft}
              onChange={(e) => setConnectLabelDraft(e.target.value)}
              placeholder="Optional thread label (e.g., foreshadows)"
              className="w-52 px-2.5 py-1 rounded-full bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none"
            />
          </div>
        )}

        {/* Empty State */}
        {items.length === 0 && boardStrokes.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-6">
            <p className="font-editorial text-xl text-[var(--text-primary)]">No items yet</p>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-sm">
              Pin chapters, cards, images, notes — or click Sketch to draw right on the board.
            </p>
          </div>
        )}

        {/* Zoom & Pan Reset Controls (Top Right) */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-4 right-4 z-20 flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-surface)]/95 shadow-md ring-1 ring-[var(--border-hairline)] text-xs text-[var(--text-secondary)]"
        >
          <button
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
            title="Zoom out"
            className="p-1 rounded-full hover:text-[var(--text-primary)]"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono-nums w-11 text-center">{Math.round(zoom * 100)}%</span>
          <button
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
            title="Zoom in"
            className="p-1 rounded-full hover:text-[var(--text-primary)]"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-3.5 bg-[var(--border-hairline)] mx-0.5" />
          <button
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            title="Reset canvas view"
            className="p-1 rounded-full hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Transformed Spatial Plane */}
        <div
          data-canvas-surface="true"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
          }}
          className="absolute inset-0 pointer-events-none"
        >
          {/* SVG Ink Threads connecting nodes */}
          <svg
            className="overflow-visible absolute top-0 left-0 w-1 h-1 pointer-events-none"
            style={{ zIndex: 5 }}
          >
            {connections.map((conn) => {
              const from = items.find((i) => i.id === conn.fromId);
              const to = items.find((i) => i.id === conn.toId);
              if (!from || !to) return null;
              const p1 = getLivePos(from);
              const p2 = getLivePos(to);
              const x1 = p1.x + p1.width / 2;
              const y1 = p1.y + 42;
              const x2 = p2.x + p2.width / 2;
              const y2 = p2.y + 42;
              const cx1 = x1 + (x2 - x1) * 0.35;
              const cy1 = y1 - 32;
              const cx2 = x2 - (x2 - x1) * 0.35;
              const cy2 = y2 + 32;
              const midX = (x1 + x2) / 2;
              const midY = (y1 + y2) / 2;
              return (
                <g key={conn.id} className="pointer-events-auto group">
                  <path
                    d={`M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`}
                    fill="none"
                    stroke="var(--ink-warm)"
                    strokeWidth="1.6"
                    strokeDasharray="5 5"
                    opacity="0.65"
                  />
                  <circle cx={x1} cy={y1} r="3.5" fill="var(--ink-warm)" opacity="0.85" />
                  <circle cx={x2} cy={y2} r="3.5" fill="var(--ink-warm)" opacity="0.85" />
                  {conn.label && (
                    <g transform={`translate(${midX}, ${midY - 16})`}>
                      <rect
                        x={-Math.max(36, conn.label.length * 3.5 + 10)}
                        y={-10}
                        width={Math.max(72, conn.label.length * 7 + 20)}
                        height={20}
                        rx={6}
                        fill="var(--bg-surface)"
                        stroke="var(--border-hairline)"
                      />
                      <text
                        x={0}
                        y={3.5}
                        textAnchor="middle"
                        fontSize="10"
                        fill="var(--text-secondary)"
                      >
                        {conn.label}
                      </text>
                    </g>
                  )}
                  <g
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteConnection(conn.id);
                    }}
                    className="cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <circle
                      cx={midX}
                      cy={midY}
                      r="9"
                      fill="var(--bg-surface)"
                      stroke="var(--border-hairline)"
                    />
                    <text
                      x={midX}
                      y={midY + 3.5}
                      textAnchor="middle"
                      fontSize="10"
                      fill="var(--text-primary)"
                    >
                      ×
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>

          {/* Direct Freehand Sketch SVG Layer (pans & zooms with the board) */}
          <svg
            data-moodboard-sketch-layer="true"
            className="overflow-visible absolute top-0 left-0 w-1 h-1 pointer-events-none"
            style={{ zIndex: 25 }}
          >
            {boardStrokes.map((stroke) => (
              <path
                key={stroke.id}
                d={buildSmoothStrokePath(stroke.points)}
                fill="none"
                stroke={stroke.color}
                strokeWidth={stroke.width}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {liveStroke && (
              <path
                d={buildSmoothStrokePath(liveStroke.points)}
                fill="none"
                stroke={liveStroke.color}
                strokeWidth={liveStroke.width}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>

          {/* Draggable Spatial Cards */}
          {items.map((item) => {
            const { x, y, width } = getLivePos(item);
            const isDragging = dragState?.id === item.id;
            const isConnectingSource = connectFromId === item.id;

            if (item.itemType === 'sticker' && item.svgMarkup) {
              return (
                <div
                  key={item.id}
                  onPointerDown={(e) => handleItemPointerDown(e, item)}
                  style={{
                    left: x,
                    top: y,
                    width,
                    transform: `rotate(${item.rotation || 0}deg)`,
                    zIndex: isDragging || activeZId === item.id ? 40 : 12,
                  }}
                  className={`pointer-events-auto group absolute cursor-move ${
                    isConnectingSource ? 'ring-2 ring-[var(--accent-primary)] rounded-[4px]' : ''
                  }`}
                >
                  <div
                    className="w-full aspect-square"
                    dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(item.svgMarkup) }}
                  />
                  <button
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => onDeleteItem(item.id)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] flex items-center justify-center"
                    aria-label="Remove sticker"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            }

            if (item.itemType === 'color') {
              return (
                <div
                  key={item.id}
                  onPointerDown={(e) => handleItemPointerDown(e, item)}
                  style={{
                    left: x,
                    top: y,
                    width,
                    zIndex: isDragging || activeZId === item.id ? 40 : 10,
                  }}
                  className={`${sketchMode ? 'pointer-events-none' : 'pointer-events-auto'} group absolute rounded-2xl bg-[var(--bg-surface)] p-2.5 cursor-move shadow-[0_3px_18px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_22px_rgba(0,0,0,0.32)] ring-1 ${
                    isDragging ? 'shadow-xl' : ''
                  } ${
                    isConnectingSource
                      ? 'ring-2 ring-[var(--accent-primary)]/50'
                      : 'ring-[var(--border-hairline)]'
                  }`}
                >
                  <div
                    className="w-full h-20 rounded-xl"
                    style={{ backgroundColor: item.title }}
                  />
                  <div className="pt-2 px-0.5 flex items-center justify-between">
                    <span className="font-mono-nums text-xs text-[var(--text-primary)]">
                      {item.title}
                    </span>
                    <button
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => onDeleteItem(item.id)}
                      className="opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[#B9382C]"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            }

            const { docLabel, cardLabel } = resolveLinkedLabels(item);

            return (
              <div
                key={item.id}
                onPointerDown={(e) => handleItemPointerDown(e, item)}
                style={{
                  left: x,
                  top: y,
                  width,
                  zIndex: isDragging || activeZId === item.id ? 40 : 10,
                }}
                className={`${sketchMode ? 'pointer-events-none' : 'pointer-events-auto'} group absolute rounded-2xl bg-[var(--bg-surface)] overflow-hidden transition-shadow shadow-[0_3px_20px_rgba(0,0,0,0.06)] dark:shadow-[0_6px_26px_rgba(0,0,0,0.32)] ring-1 ${
                  isDragging ? 'shadow-2xl cursor-grabbing' : 'cursor-grab'
                } ${
                  isConnectingSource
                    ? 'ring-2 ring-[var(--accent-primary)]/50'
                    : connectMode
                    ? 'ring-[var(--border-hairline)] hover:ring-[var(--accent-primary)]/50'
                    : 'ring-[var(--border-hairline)]'
                }`}
              >
                {(item.drawingDataUrl || item.imageUrl) && (
                  <div>
                    <img
                      src={item.drawingDataUrl || item.imageUrl}
                      alt={item.title}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-full object-cover max-h-56 pointer-events-none"
                    />
                  </div>
                )}

                <div className="p-3.5 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] font-mono-nums uppercase tracking-wider text-[var(--text-muted)]">
                      {item.itemType === 'pinterest'
                        ? 'Pin'
                        : item.itemType === 'sketch'
                        ? 'Handwritten Sketch'
                        : item.itemType}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => setLinkingItemId(item.id)}
                        className="opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--ink-warm)] transition-opacity"
                        title="Link to manuscript chapter or wiki card"
                        aria-label="Link to manuscript or wiki"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => onDeleteItem(item.id)}
                        className="opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-red-400 transition-opacity"
                        aria-label="Delete item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {item.title && (
                    <h3 className="font-editorial text-sm font-medium text-[var(--text-primary)] leading-snug">
                      {item.title}
                    </h3>
                  )}

                  {item.content && (
                    <p
                      className={`text-xs leading-relaxed ${
                        item.itemType === 'quote'
                          ? 'font-editorial italic text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {item.content}
                    </p>
                  )}

                  {(docLabel || cardLabel) && (
                    <div className="pt-2 mt-1 border-t border-[var(--border-hairline)]/60 flex flex-col gap-1">
                      {docLabel && item.linkedDocId && (
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() =>
                            onOpenManuscriptSection?.(item.linkedDocId!, item.linkedSectionId)
                          }
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-warm)] hover:underline text-left truncate"
                        >
                          <FileText className="w-3 h-3 shrink-0" />
                          <span className="truncate">Open {docLabel}</span>
                        </button>
                      )}
                      {cardLabel && item.linkedCardId && (
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() => onOpenWikiCard?.(item.linkedCardId!)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline text-left truncate"
                        >
                          <UserRound className="w-3 h-3 shrink-0" />
                          <span className="truncate">Wiki · {cardLabel}</span>
                        </button>
                      )}
                    </div>
                  )}

                  {item.sourceUrl && (
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onPointerDown={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ink-warm)] hover:underline pt-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Open on Pinterest</span>
                    </a>
                  )}
                </div>

                {/* Bottom-Right Resize Grip */}
                <div
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setResizeState({
                      id: item.id,
                      startX: e.clientX,
                      origWidth: item.width,
                      dw: 0,
                    });
                  }}
                  title="Drag to resize"
                  className="opacity-0 group-hover:opacity-100 absolute bottom-1 right-1 p-1 cursor-ew-resize text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <Maximize2 className="w-3 h-3 rotate-90" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Floating Quick-Add Dock */}
        <form
          onSubmit={handleQuickAdd}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 w-[min(640px,92%)] flex items-center gap-2 p-2 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.12)] dark:shadow-[0_10px_36px_rgba(0,0,0,0.45)] ring-1 ring-[var(--border-hairline)]"
        >
          <div className="flex items-center gap-0.5 p-0.5 rounded-full bg-[var(--bg-canvas)] shrink-0">
            <button
              type="button"
              onClick={() => setQuickType('note')}
              title="Note"
              className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1 transition-colors ${
                quickType === 'note'
                  ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <StickyNote className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Note</span>
            </button>
            <button
              type="button"
              onClick={() => setQuickType('quote')}
              title="Quote"
              className={`px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1 transition-colors ${
                quickType === 'quote'
                  ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Quote className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Quote</span>
            </button>
          </div>

          <input
            type="text"
            value={quickNote}
            onChange={(e) => setQuickNote(e.target.value)}
            placeholder={
              quickType === 'quote'
                ? 'Drop a quote or paste a Pinterest URL...'
                : 'Add a note or paste a Pinterest URL...'
            }
            className="flex-1 bg-transparent px-2 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none min-w-0"
          />

          <button
            type="submit"
            disabled={!quickNote.trim() || resolvingPin}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/22 disabled:opacity-40 transition-colors shrink-0"
          >
            {resolvingPin ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{resolvingPin ? 'Pinning...' : 'Drop'}</span>
          </button>
        </form>
      </div>
      )}

      {/* Add Pin / Detailed Modal */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          >
            <motion.form
              initial={{ scale: 0.98, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.98, opacity: 0 }}
              onSubmit={handleCreateItem}
              className="w-full max-w-md rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)] capitalize">
                  {showAddModal === 'pinterest' ? 'Add Pinterest Pin or Board' : `Add ${showAddModal}`}
                </h2>
                <button type="button" onClick={() => setShowAddModal(null)}>
                  <X className="w-4 h-4 text-[var(--text-muted)]" />
                </button>
              </div>

              {showAddModal === 'pinterest' && (
                <div className="space-y-2.5 p-3 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                  <label className="text-[11px] font-medium text-[var(--text-secondary)] block">
                    Pinterest Link (pin, pin.it shortlink, board, or image URL)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={pinterestUrl}
                      onChange={(e) => setPinterestUrl(e.target.value)}
                      placeholder="https://www.pinterest.com/pin/..."
                      className="flex-1 px-3 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleFetchPinPreview()}
                      disabled={!pinterestUrl.trim() || resolvingPin}
                      className="px-3 py-2 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium disabled:opacity-40 whitespace-nowrap flex items-center gap-1.5"
                    >
                      {resolvingPin && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{resolvingPin ? 'Fetching...' : 'Fetch'}</span>
                    </button>
                  </div>
                  {pinError && <p className="text-[11px] text-amber-500">{pinError}</p>}
                  {imageUrl && (
                    <div className="flex items-center gap-3 pt-1">
                      <img
                        src={imageUrl}
                        alt="Pin preview"
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-[2px] object-cover border border-[var(--border-hairline)]"
                      />
                      <span className="text-[11px] text-[var(--text-secondary)] truncate">
                        Preview loaded
                      </span>
                    </div>
                  )}
                </div>
              )}

              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Title or label"
                className="w-full px-3 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />

              {showAddModal === 'pinterest' && (
                <div className="space-y-2">
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="Direct image preview URL"
                    className="w-full px-3 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none"
                  />
                </div>
              )}

              <textarea
                rows={2}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Notes (optional)..."
                className="w-full px-3 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none"
              />

              <button
                type="submit"
                disabled={resolvingPin}
                className="w-full py-2 rounded-[4px] text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-40"
              >
                Pin to Board
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Handwritten Sketch Card Modal */}
      <AnimatePresence>
        {showSketchModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          >
            <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                    Sketch Note
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Draw diagrams or layouts and link them to any chapter.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSketchModal(false)}
                  className="p-1.5 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={sketchTitle}
                  onChange={(e) => setSketchTitle(e.target.value)}
                  placeholder="Sketch title"
                  className="px-3 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none"
                />
                <select
                  value={`${sketchLinkDocId}::${sketchLinkSectionId}`}
                  onChange={(e) => {
                    const [dId, sId] = e.target.value.split('::');
                    setSketchLinkDocId(dId || '');
                    setSketchLinkSectionId(sId || '');
                  }}
                  className="px-3 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none"
                >
                  <option value="::">Link to chapter (optional)</option>
                  {manuscriptIndex.map(({ doc, sections }) => (
                    <optgroup key={doc.id} label={doc.title}>
                      <option value={`${doc.id}::`}>{doc.title} (Whole Book)</option>
                      {sections.map((sec) => (
                        <option key={sec.id} value={`${doc.id}::${sec.id}`}>
                          {sec.title}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <CardSketchCanvas
                value={sketchDataUrl}
                accentHex="#C25224"
                onChange={(url) => setSketchDataUrl(url)}
              />

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSketchModal(false)}
                  className="px-3.5 py-2 rounded-[4px] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!sketchDataUrl}
                  onClick={() => {
                    const pos = getViewportSpawn();
                    onAddItem({
                      id: `mb-sk-${Date.now()}`,
                      ownerId,
                      itemType: 'sketch',
                      title: sketchTitle.trim() || 'Sketch',
                      content: '',
                      drawingDataUrl: sketchDataUrl,
                      linkedDocId: sketchLinkDocId || undefined,
                      linkedSectionId: sketchLinkSectionId || undefined,
                      x: pos.x,
                      y: pos.y,
                      width: 270,
                      rotation: 0,
                      createdAt: Date.now(),
                    });
                    setShowSketchModal(false);
                  }}
                  className="px-4 py-2 rounded-[4px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] disabled:opacity-40"
                >
                  Pin Sketch
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pin Manuscript Chapter / Wiki Card Modal */}
      <AnimatePresence>
        {showStoryLinkModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          >
            <div className="w-full max-w-lg max-h-[84vh] flex flex-col rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden shadow-2xl">
              <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
                <div>
                  <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                    Pin Story Node
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Link a chapter or wiki entry directly onto the board.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowStoryLinkModal(false)}
                  className="p-1.5 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-5 pt-3 flex items-center gap-4 border-b border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => setStoryLinkTab('manuscript')}
                  className={`pb-2.5 text-xs font-medium border-b-2 -mb-px transition-colors ${
                    storyLinkTab === 'manuscript'
                      ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Chapters &amp; Scenes
                </button>
                <button
                  type="button"
                  onClick={() => setStoryLinkTab('wiki')}
                  className={`pb-2.5 text-xs font-medium border-b-2 -mb-px transition-colors ${
                    storyLinkTab === 'wiki'
                      ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  World Wiki
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {storyLinkTab === 'manuscript' ? (
                  manuscriptIndex.map(({ doc, sections }) => (
                    <div key={doc.id} className="space-y-1.5">
                      <p className="font-editorial text-sm font-medium text-[var(--text-primary)]">
                        {doc.title}
                      </p>
                      <div className="divide-y divide-[var(--border-hairline)]/60 border-y border-[var(--border-hairline)]">
                        {sections.map((sec) => (
                          <button
                            key={sec.id}
                            type="button"
                            onClick={() => {
                              const pos = getViewportSpawn();
                              onAddItem({
                                id: `mb-sec-${Date.now()}`,
                                ownerId,
                                itemType: 'note',
                                title: sec.title,
                                content:
                                  sec.summary ||
                                  sec.contentHtml.replace(/<[^>]+>/g, ' ').trim().slice(0, 140),
                                linkedDocId: doc.id,
                                linkedSectionId: sec.id,
                                x: pos.x,
                                y: pos.y,
                                width: 255,
                                rotation: 0,
                                createdAt: Date.now(),
                              });
                              setShowStoryLinkModal(false);
                            }}
                            className="w-full text-left py-2 px-1 hover:bg-[var(--bg-elevated)]/60 transition-colors flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                                {sec.title}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)] capitalize">
                                {sec.kind} · {sec.wordCount} words
                              </p>
                            </div>
                            <Plus className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="divide-y divide-[var(--border-hairline)]/60 border-y border-[var(--border-hairline)]">
                    {cards.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => {
                          const pos = getViewportSpawn();
                          onAddItem({
                            id: `mb-card-${Date.now()}`,
                            ownerId,
                            itemType: card.imageUrl ? 'image' : 'note',
                            title: card.title,
                            content: card.notes?.slice(0, 140) || card.subtitle,
                            imageUrl: card.imageUrl,
                            linkedCardId: card.id,
                            x: pos.x,
                            y: pos.y,
                            width: 245,
                            rotation: 0,
                            createdAt: Date.now(),
                          });
                          setShowStoryLinkModal(false);
                        }}
                        className="w-full text-left py-2.5 px-1 hover:bg-[var(--bg-elevated)]/60 transition-colors flex items-center gap-2.5"
                      >
                        {card.imageUrl && (
                          <img
                            src={card.imageUrl}
                            alt={card.title}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-[2px] object-cover shrink-0 border border-[var(--border-hairline)]"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                            {card.title}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] truncate">
                            {card.subtitle}
                          </p>
                        </div>
                        <Plus className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Link Existing Card to Manuscript / Wiki Modal */}
      <AnimatePresence>
        {linkingItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          >
            <div className="w-full max-w-md rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                  Link "{linkingItem.title}"
                </h3>
                <button
                  type="button"
                  onClick={() => setLinkingItemId(null)}
                  className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                    Linked Chapter
                  </label>
                  <select
                    value={`${linkingItem.linkedDocId || ''}::${linkingItem.linkedSectionId || ''}`}
                    onChange={(e) => {
                      const [dId, sId] = e.target.value.split('::');
                      onUpdateItem({
                        ...linkingItem,
                        linkedDocId: dId || undefined,
                        linkedSectionId: sId || undefined,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                  >
                    <option value="::">None</option>
                    {manuscriptIndex.map(({ doc, sections }) => (
                      <optgroup key={doc.id} label={doc.title}>
                        <option value={`${doc.id}::`}>{doc.title} (Whole Book)</option>
                        {sections.map((sec) => (
                          <option key={sec.id} value={`${doc.id}::${sec.id}`}>
                            {sec.title}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                    Linked Wiki Entry
                  </label>
                  <select
                    value={linkingItem.linkedCardId || ''}
                    onChange={(e) =>
                      onUpdateItem({
                        ...linkingItem,
                        linkedCardId: e.target.value || undefined,
                      })
                    }
                    className="w-full px-3 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                  >
                    <option value="">None</option>
                    {cards.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} · {c.subtitle}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setLinkingItemId(null)}
                className="w-full py-2 rounded-[4px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
              >
                Done
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
