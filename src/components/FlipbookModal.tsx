import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Copy,
  Download,
  FileText,
  GitBranch,
  Globe,
  Heart,
  ImagePlus,
  Layers,
  LayoutGrid,
  ListTree,
  Lock,
  Maximize2,
  MessageSquare,
  MessageSquarePlus,
  Minimize2,
  Palette,
  Printer,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Users,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { isLegacyAiAssetUrl } from '../utils/bookclothPalette';
import { sanitizeRichHtml } from '../utils/htmlSanitizer';
import {
  exportDocumentAsDocx,
  exportDocumentAsEpub,
  exportDocumentAsPrintPdf,
} from '../utils/importExportEngine';
import { generateSecureInviteCode } from '../utils/manuscriptSyncEngine';
import {
  BookInspirationNode,
  CustomFontAsset,
  DocumentComment,
  LibraryShelfCategory,
  MoodboardItem,
  PublicationFormat,
  PublicationPageLayout,
  PublicationPaperTexture,
  PublicationSettings,
  PublicationVisibility,
  WritingDocument,
} from '../types';
import { pageFlipAudio } from '../utils/pageFlipAudio';
import { SketchDivider, SketchOctopusEmblem, SketchTeacupPages } from './HandIllustrations';
import { HardcoverBook } from './HardcoverBook';
import { ThoughtTreePanel } from './ThoughtTreePanel';

interface FlipbookModalProps {
  document: WritingDocument;
  comments: DocumentComment[];
  currentUserName: string;
  customFonts?: CustomFontAsset[];
  canEditPublication?: boolean;
  moodboardItems?: MoodboardItem[];
  onUpdateDocument?: (doc: WritingDocument) => void;
  onPublishNewEdition?: (docId: string, overrideDoc?: WritingDocument) => void | Promise<void>;
  onUnpublishBook?: (docId: string, overrideDoc?: WritingDocument) => void | Promise<void>;
  onSaveInspirationToMoodboard?: (node: BookInspirationNode) => void;
  onBookLinkShared?: (docId: string) => void;
  onSyncRestrictedInvite?: (doc: WritingDocument, code: string) => void;
  onRevokeRestrictedInvite?: (code: string) => void;
  onAddAnnotation: (payload: { quoteText: string; body: string; pageIndex: number }) => void;
  onToggleResolve: (commentId: string) => void;
  onToggleReadingCircle: () => void;
  onClose: () => void;
}

interface BookPage {
  kind: 'cover' | 'frontispiece' | 'content' | 'end';
  contentPageIdx: number;
  html: string;
  label: string;
}

type FlipEffectMode = 'book' | 'single' | 'slider';
type BackdropId = 'theme' | 'parchment' | 'hearth' | 'pine';

const BACKDROPS: {
  id: BackdropId;
  label: string;
  swatch: string;
  bgStyle: string;
}[] = [
  {
    id: 'theme',
    label: 'Match Studio Theme',
    swatch: 'var(--bg-canvas)',
    bgStyle: 'radial-gradient(circle at 50% 38%, var(--bg-surface) 0%, var(--bg-canvas) 62%, var(--bg-sidebar) 100%)',
  },
  {
    id: 'parchment',
    label: 'Autumn Folio Desk',
    swatch: '#F7F1E6',
    bgStyle: 'radial-gradient(circle at 50% 40%, #FFFDF9 0%, #F7F1E6 58%, #E7DCCB 100%)',
  },
  {
    id: 'hearth',
    label: 'Hearth Dusk Study',
    swatch: '#201A17',
    bgStyle: 'radial-gradient(circle at 50% 40%, #2C221D 0%, #181310 58%, #0E0B0A 100%)',
  },
  {
    id: 'pine',
    label: 'Deep Pine Library',
    swatch: '#26382B',
    bgStyle: 'radial-gradient(circle at 50% 40%, #2A3D30 0%, #18231B 60%, #0F1611 100%)',
  },
];

const PAPER_TEXTURE_STYLES: Record<
  PublicationPaperTexture,
  { label: string; bg: string; fg: string; muted: string; bgImage?: string }
> = {
  cream: {
    label: 'Studio Folio',
    bg: 'var(--bg-surface)',
    fg: 'var(--text-primary)',
    muted: 'var(--text-muted)',
  },
  linen: {
    label: 'Woven Linen',
    bg: '#F3ECE0',
    fg: '#231914',
    muted: '#6A574B',
    bgImage:
      'repeating-linear-gradient(0deg, rgba(35,25,20,0.025) 0px, rgba(35,25,20,0.025) 1px, transparent 1px, transparent 4px), repeating-linear-gradient(90deg, rgba(35,25,20,0.025) 0px, rgba(35,25,20,0.025) 1px, transparent 1px, transparent 4px)',
  },
  newsprint: {
    label: 'Zine Newsprint',
    bg: '#ECE5D6',
    fg: '#231914',
    muted: '#6A574B',
    bgImage: 'radial-gradient(rgba(35,25,20,0.05) 0.75px, transparent 0.75px)',
  },
  parchment: {
    label: 'Aged Parchment',
    bg: '#F2E7D3',
    fg: '#231914',
    muted: '#6A574B',
    bgImage: 'radial-gradient(circle at 20% 20%, rgba(194,82,36,0.07), transparent 65%)',
  },
  charcoal: {
    label: 'Hearth Candlelit',
    bg: '#201A17',
    fg: '#F4ECE2',
    muted: '#B4A294',
  },
};

const FORMAT_PRESETS: {
  id: PublicationFormat;
  label: string;
  desc: string;
  defaultLayout: PublicationPageLayout;
  defaultPaper: PublicationPaperTexture;
}[] = [
  {
    id: 'novel',
    label: 'Novel',
    desc: 'Complete book with chapters & classic margins',
    defaultLayout: 'classic-book',
    defaultPaper: 'cream',
  },
  {
    id: 'chapbook',
    label: 'Poetry Chapbook',
    desc: 'Centered stanzas with generous white space',
    defaultLayout: 'poetry-centered',
    defaultPaper: 'linen',
  },
  {
    id: 'zine',
    label: 'Indie Zine',
    desc: 'Writing, photography & hand illustrations',
    defaultLayout: 'zine-collage',
    defaultPaper: 'newsprint',
  },
  {
    id: 'letter',
    label: 'Personal Letter',
    desc: 'Stationery framing for intimate correspondence',
    defaultLayout: 'epistolary-letter',
    defaultPaper: 'parchment',
  },
];

function getDefaultPublication(doc: WritingDocument): PublicationSettings {
  if (doc.publication) return doc.publication;
  const format: PublicationFormat =
    doc.mood === 'zine' ? 'zine' : doc.mood === 'letter' ? 'letter' : 'novel';
  return {
    format,
    paperTexture: format === 'zine' ? 'newsprint' : format === 'letter' ? 'parchment' : 'cream',
    pageLayout:
      format === 'zine'
        ? 'zine-collage'
        : format === 'letter'
          ? 'epistolary-letter'
          : 'classic-book',
    showIllustrations: format === 'zine',
    illustrationUrls: [],
    readingModeDefault: 'flipbook',
    visibility: doc.isPublic ? 'public-library' : 'private',
    shelfCategory: 'newly-published',
  };
}

function splitHtmlIntoPages(html: string): string[] {
  const safeHtml = sanitizeRichHtml(html || '<p>Start writing to fill this publication.</p>');
  const temp = typeof window !== 'undefined' ? window.document.createElement('div') : null;
  if (!temp) return [safeHtml];
  temp.innerHTML = safeHtml || '<p>Start writing to fill this publication.</p>';
  const children = Array.from(temp.children);
  if (children.length === 0) {
    return [safeHtml || '<p>Start writing to fill this publication.</p>'];
  }
  const pages: string[] = [];
  let current = '';
  let charCount = 0;

  for (const el of children) {
    const textLen = (el.textContent || '').length;
    if (charCount > 430 && current.length > 0) {
      pages.push(current);
      current = '';
      charCount = 0;
    }
    current += el.outerHTML;
    charCount += textLen;
  }
  if (current) pages.push(current);
  if (pages.length === 0) pages.push('<p>Start writing to fill this flipbook.</p>');
  return pages;
}

function extractTocItems(pages: string[]): { title: string; pageIndex: number }[] {
  if (typeof window === 'undefined') return [];
  const items: { title: string; pageIndex: number }[] = [];
  const parser = new DOMParser();

  pages.forEach((html, idx) => {
    const doc = parser.parseFromString(html, 'text/html');
    const headings = doc.querySelectorAll('h1, h2, h3');
    headings.forEach((h) => {
      const text = h.textContent?.trim();
      if (text) {
        items.push({ title: text.slice(0, 64), pageIndex: idx });
      }
    });
  });

  return items;
}

export const FlipbookModal: React.FC<FlipbookModalProps> = ({
  document: docItem,
  comments,
  currentUserName,
  customFonts = [],
  canEditPublication = false,
  moodboardItems = [],
  onUpdateDocument,
  onPublishNewEdition,
  onUnpublishBook,
  onSaveInspirationToMoodboard,
  onBookLinkShared,
  onSyncRestrictedInvite,
  onRevokeRestrictedInvite,
  onAddAnnotation,
  onToggleResolve,
  onToggleReadingCircle,
  onClose,
}) => {
  const modalRootRef = useRef<HTMLDivElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);

  const pubSettings = useMemo(() => getDefaultPublication(docItem), [docItem]);

  // Compile full manuscript if sections exist, otherwise use contentHtml
  const fullCompiledHtml = useMemo(() => {
    const storySections = (docItem.sections || []).filter(
      (s) => s.kind === 'chapter' || s.kind === 'scene'
    );
    if (storySections.length > 1) {
      return storySections
        .map((s) => `<h1>${s.title}</h1>${s.contentHtml || ''}`)
        .join('\n');
    }
    return docItem.contentHtml;
  }, [docItem.contentHtml, docItem.sections]);

  const contentPages = useMemo(() => splitHtmlIntoPages(fullCompiledHtml), [fullCompiledHtml]);
  const tocItems = useMemo(() => extractTocItems(contentPages), [contentPages]);

  // All sequential pages for Single / Thumbnails
  const sequentialPages: BookPage[] = useMemo(() => {
    return [
      { kind: 'cover', contentPageIdx: -1, html: '', label: 'Cover' },
      { kind: 'frontispiece', contentPageIdx: -1, html: '', label: 'Title' },
      ...contentPages.map((html, idx) => ({
        kind: 'content' as const,
        contentPageIdx: idx,
        html,
        label: `p. ${idx + 1}`,
      })),
      { kind: 'end', contentPageIdx: -1, html: '', label: 'Back' },
    ];
  }, [contentPages]);

  // Book spreads:
  // Spread 0 = Closed Front Cover (centered)
  // Spread 1..K = Pairs from [frontispiece, ...contentPages, end] (padded if odd)
  const openBookPairs: [BookPage, BookPage][] = useMemo(() => {
    const interior: BookPage[] = [
      { kind: 'frontispiece', contentPageIdx: -1, html: '', label: 'Title' },
      ...contentPages.map((html, idx) => ({
        kind: 'content' as const,
        contentPageIdx: idx,
        html,
        label: `p. ${idx + 1}`,
      })),
      { kind: 'end', contentPageIdx: -1, html: '', label: 'Back' },
    ];
    if (interior.length % 2 !== 0) {
      interior.splice(interior.length - 1, 0, {
        kind: 'end',
        contentPageIdx: -1,
        html: '',
        label: 'Colophon',
      });
    }
    const pairs: [BookPage, BookPage][] = [];
    for (let i = 0; i < interior.length; i += 2) {
      pairs.push([interior[i], interior[i + 1]]);
    }
    return pairs;
  }, [contentPages]);

  const [readerMode, setReaderMode] = useState<'flipbook' | 'accessible'>(
    pubSettings.readingModeDefault || 'flipbook'
  );
  const [accessibleFontSize, setAccessibleFontSize] = useState(18);
  const [effectMode, setEffectMode] = useState<FlipEffectMode>('book');
  const [backdropId, setBackdropId] = useState<BackdropId>('theme');
  const [highlightBar, setHighlightBar] = useState<{
    quote: string;
    pageIdx: number;
    top: number;
    left: number;
  } | null>(null);
  const [highlightToast, setHighlightToast] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [zoomScale, setZoomScale] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Drawers & Popovers
  const [showThumbnails, setShowThumbnails] = useState(false);
  const [showTocMenu, setShowTocMenu] = useState(false);
  const [showBackdropMenu, setShowBackdropMenu] = useState(false);
  const [showEffectMenu, setShowEffectMenu] = useState(false);
  const [showNotesPanel, setShowNotesPanel] = useState(false);
  const [showStudioDrawer, setShowStudioDrawer] = useState(false);
  const [showThoughtTree, setShowThoughtTree] = useState(false);

  // Spread index for book/slider (0 = Closed Cover, 1..openBookPairs.length = open spreads)
  // For single mode, tracks index in sequentialPages (0..sequentialPages.length-1)
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [singleIndex, setSingleIndex] = useState(0);

  // 3D Turning state (both click-turn and pointer drag-to-turn)
  const [turning, setTurning] = useState<{
    direction: 'next' | 'prev';
    fromSpread: number;
    toSpread: number;
    angle: number; // 0 to -180
    isDragging: boolean;
  } | null>(null);

  const turnTimerRef = useRef<number | null>(null);
  const dragSessionRef = useRef<{
    direction: 'next' | 'prev';
    fromSpread: number;
    toSpread: number;
    startX: number;
    stageWidth: number;
    currentAngle: number;
  } | null>(null);

  // Reading Circle Annotation composer state
  const [targetPage, setTargetPage] = useState(0);
  const [selectedQuote, setSelectedQuote] = useState('');
  const [annotationBody, setAnnotationBody] = useState('');
  const [copiedCircle, setCopiedCircle] = useState(false);
  const [copiedSocial, setCopiedSocial] = useState(false);

  const coverImage =
    docItem.coverUrl && !isLegacyAiAssetUrl(docItem.coverUrl) ? docItem.coverUrl : '';
  const activeBackdrop = BACKDROPS.find((b) => b.id === backdropId) || BACKDROPS[0];
  const activePaper = PAPER_TEXTURE_STYLES[pubSettings.paperTexture] || PAPER_TEXTURE_STYLES.cream;
  const activeCustomFont = customFonts.find((f) => f.id === pubSettings.customFontId) || null;

  const hasUnpublishedEdits = Boolean(
    docItem.isPublic &&
      ((docItem.publishedContentHash &&
        docItem.contentHash &&
        docItem.contentHash !== docItem.publishedContentHash) ||
        (typeof docItem.revision === 'number' &&
          typeof docItem.publishedRevision === 'number' &&
          docItem.revision > docItem.publishedRevision))
  );

  const updatePublication = (patch: Partial<PublicationSettings>) => {
    if (!onUpdateDocument) return;
    const prevVisibility = pubSettings.visibility;
    const prevCode = pubSettings.restrictedCode;
    const nextPub: PublicationSettings = { ...pubSettings, ...patch };
    const nextIsPublic = nextPub.visibility === 'public-library';
    if (
      nextPub.visibility === 'restricted-link' &&
      (!nextPub.restrictedCode || nextPub.restrictedCode.length < 16)
    ) {
      nextPub.restrictedCode = generateSecureInviteCode();
    }
    if (prevVisibility === 'restricted-link' && nextPub.visibility !== 'restricted-link' && prevCode) {
      onRevokeRestrictedInvite?.(prevCode);
      nextPub.restrictedCode = undefined;
    }

    // Switching TO Public Library goes through explicit verified atomic publication
    if (!docItem.isPublic && nextIsPublic && onPublishNewEdition) {
      const candidateDoc: WritingDocument = {
        ...docItem,
        publication: nextPub,
        updatedAt: Date.now(),
      };
      void onPublishNewEdition(docItem.id, candidateDoc);
      return;
    }

    // Switching AWAY from Public Library goes through verified unpublish first
    if (docItem.isPublic && !nextIsPublic && onUnpublishBook) {
      const candidateDoc: WritingDocument = {
        ...docItem,
        publication: nextPub,
        updatedAt: Date.now(),
      };
      void onUnpublishBook(docItem.id, candidateDoc);
      if (nextPub.visibility === 'restricted-link' && nextPub.restrictedCode) {
        onSyncRestrictedInvite?.(candidateDoc, nextPub.restrictedCode);
      }
      return;
    }

    const updatedDoc: WritingDocument = {
      ...docItem,
      isPublic: docItem.isPublic,
      publication: nextPub,
      updatedAt: Date.now(),
    };
    onUpdateDocument(updatedDoc);
    if (nextPub.visibility === 'restricted-link' && nextPub.restrictedCode) {
      onSyncRestrictedInvite?.(updatedDoc, nextPub.restrictedCode);
    }
  };

  const handleRegenerateRestrictedCode = () => {
    if (!onUpdateDocument) return;
    if (pubSettings.restrictedCode) {
      onRevokeRestrictedInvite?.(pubSettings.restrictedCode);
    }
    const freshCode = generateSecureInviteCode();
    const nextPub: PublicationSettings = {
      ...pubSettings,
      visibility: 'restricted-link',
      restrictedCode: freshCode,
    };
    const updatedDoc: WritingDocument = {
      ...docItem,
      isPublic: false,
      publication: nextPub,
      updatedAt: Date.now(),
    };
    if (docItem.isPublic && onUnpublishBook) {
      void onUnpublishBook(docItem.id, updatedDoc);
    } else {
      onUpdateDocument(updatedDoc);
    }
    onSyncRestrictedInvite?.(updatedDoc, freshCode);
  };

  const handleIllustrationUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      const existing = pubSettings.illustrationUrls || [];
      updatePublication({
        showIllustrations: true,
        illustrationUrls: [...existing.slice(0, 5), dataUrl],
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handlePrintEdition = () => {
    exportDocumentAsPrintPdf(docItem, {
      trimSize: 'trade-6x9',
      customFontFamily: activeCustomFont?.familyName,
      poetryCentered: pubSettings.pageLayout === 'poetry-centered',
      illustrationUrls: pubSettings.showIllustrations ? pubSettings.illustrationUrls : [],
    });
  };

  const copySocialCaption = () => {
    const base = `${window.location.origin}/book/${encodeURIComponent(docItem.slug || docItem.id)}`;
    const shareUrl =
      pubSettings.visibility === 'restricted-link' && pubSettings.restrictedCode
        ? `${base}?code=${encodeURIComponent(pubSettings.restrictedCode)}`
        : base;
    const formatName =
      FORMAT_PRESETS.find((f) => f.id === pubSettings.format)?.label || 'Booklet';
    const caption = `I just made a ${formatName.toLowerCase()} in October: "${docItem.title}". Flip through or read it in accessible mode here: ${shareUrl}`;
    void navigator.clipboard?.writeText(caption);
    onBookLinkShared?.(docItem.id);
    setCopiedSocial(true);
    setTimeout(() => setCopiedSocial(false), 1900);
  };

  const totalBookPositions = 1 + openBookPairs.length; // Cover (0) + open spreads (1..openBookPairs.length)
  const currentStep = effectMode === 'single' ? singleIndex : spreadIndex;
  const maxStep = effectMode === 'single' ? sequentialPages.length - 1 : totalBookPositions - 1;

  const playTurnAudio = useCallback(() => {
    if (soundEnabled) {
      pageFlipAudio.playTurn();
    }
  }, [soundEnabled]);

  const navigateToStep = useCallback(
    (nextIdx: number) => {
      if (turning) return;

      if (effectMode === 'single') {
        const clamped = Math.max(0, Math.min(sequentialPages.length - 1, nextIdx));
        if (clamped === singleIndex) return;
        playTurnAudio();
        setSingleIndex(clamped);
        return;
      }

      const clamped = Math.max(0, Math.min(totalBookPositions - 1, nextIdx));
      if (clamped === spreadIndex) return;

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      playTurnAudio();

      // Slider mode or Cover open/close transition uses Motion animation directly
      if (effectMode === 'slider' || prefersReduced || spreadIndex === 0 || clamped === 0) {
        setSpreadIndex(clamped);
        return;
      }

      const direction = clamped > spreadIndex ? 'next' : 'prev';
      setTurning({
        direction,
        fromSpread: spreadIndex,
        toSpread: clamped,
        angle: direction === 'next' ? 0 : -180,
        isDragging: false,
      });

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setTurning((prev) =>
            prev ? { ...prev, angle: direction === 'next' ? -180 : 0 } : null
          );
        });
      });

      if (turnTimerRef.current) window.clearTimeout(turnTimerRef.current);
      turnTimerRef.current = window.setTimeout(() => {
        setSpreadIndex(clamped);
        setTurning(null);
      }, 650);
    },
    [
      effectMode,
      playTurnAudio,
      sequentialPages.length,
      singleIndex,
      spreadIndex,
      totalBookPositions,
      turning,
    ]
  );

  // Jump cleanly to any specific contentPageIdx (from TOC or Thumbnails)
  const jumpToContentPage = useCallback(
    (contentPageIdx: number) => {
      if (effectMode === 'single') {
        const seqIdx = sequentialPages.findIndex((p) => p.contentPageIdx === contentPageIdx);
        if (seqIdx >= 0) navigateToStep(seqIdx);
        return;
      }
      const pairIdx = openBookPairs.findIndex(
        ([l, r]) => l.contentPageIdx === contentPageIdx || r.contentPageIdx === contentPageIdx
      );
      if (pairIdx >= 0) {
        navigateToStep(pairIdx + 1);
      }
    },
    [effectMode, navigateToStep, openBookPairs, sequentialPages]
  );

  // Pointer drag-to-flip handlers for Book mode on open spreads
  const beginEdgeDrag = (direction: 'next' | 'prev', e: React.PointerEvent) => {
    if (effectMode !== 'book' || turning || spreadIndex === 0) return;
    const toSpread = direction === 'next' ? spreadIndex + 1 : spreadIndex - 1;
    if (toSpread < 1 || toSpread >= totalBookPositions) return;

    const stageWidth = stageContainerRef.current?.getBoundingClientRect().width || 900;
    const initAngle = direction === 'next' ? -4 : -176;

    dragSessionRef.current = {
      direction,
      fromSpread: spreadIndex,
      toSpread,
      startX: e.clientX,
      stageWidth,
      currentAngle: initAngle,
    };

    setTurning({
      direction,
      fromSpread: spreadIndex,
      toSpread,
      angle: initAngle,
      isDragging: true,
    });

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const moveEdgeDrag = (e: React.PointerEvent) => {
    const sess = dragSessionRef.current;
    if (!sess) return;
    const halfWidth = Math.max(220, sess.stageWidth / 2);
    const dx = e.clientX - sess.startX;

    let nextAngle: number;
    if (sess.direction === 'next') {
      const progress = Math.max(0, Math.min(1, -dx / halfWidth));
      nextAngle = -progress * 180;
    } else {
      const progress = Math.max(0, Math.min(1, dx / halfWidth));
      nextAngle = -180 + progress * 180;
    }

    sess.currentAngle = nextAngle;
    setTurning((prev) => (prev ? { ...prev, angle: nextAngle } : null));
  };

  const endEdgeDrag = () => {
    const sess = dragSessionRef.current;
    if (!sess) return;
    dragSessionRef.current = null;

    const completed =
      sess.direction === 'next' ? sess.currentAngle < -55 : sess.currentAngle > -125;
    const targetAngle =
      sess.direction === 'next' ? (completed ? -180 : 0) : completed ? 0 : -180;

    if (completed) {
      playTurnAudio();
    }

    setTurning((prev) =>
      prev ? { ...prev, angle: targetAngle, isDragging: false } : null
    );

    if (turnTimerRef.current) window.clearTimeout(turnTimerRef.current);
    turnTimerRef.current = window.setTimeout(() => {
      if (completed) {
        setSpreadIndex(sess.toSpread);
      }
      setTurning(null);
    }, 520);
  };

  useEffect(() => {
    return () => {
      if (turnTimerRef.current) window.clearTimeout(turnTimerRef.current);
    };
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;
      if (e.key === 'ArrowRight') navigateToStep(currentStep + 1);
      if (e.key === 'ArrowLeft') navigateToStep(currentStep - 1);
      if (e.key === 'Escape') {
        if (window.document.fullscreenElement) {
          void window.document.exitFullscreen();
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentStep, navigateToStep, onClose]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(window.document.fullscreenElement));
    };
    window.document.addEventListener('fullscreenchange', onFsChange);
    return () => window.document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!window.document.fullscreenElement) {
        await modalRootRef.current?.requestFullscreen();
      } else {
        await window.document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  // Determine visible pages for open spread (spreadIndex >= 1)
  const getPair = (spIdx: number): [BookPage, BookPage] => {
    const idx = Math.max(0, Math.min(openBookPairs.length - 1, spIdx - 1));
    return openBookPairs[idx];
  };

  const activePair = spreadIndex >= 1 ? getPair(spreadIndex) : undefined;
  const leftPage = turning
    ? turning.direction === 'next'
      ? getPair(turning.fromSpread)[0]
      : getPair(turning.toSpread)[0]
    : activePair?.[0];

  const rightPage = turning
    ? turning.direction === 'next'
      ? getPair(turning.toSpread)[1]
      : getPair(turning.fromSpread)[1]
    : activePair?.[1];

  const leafFrontPage = turning
    ? turning.direction === 'next'
      ? getPair(turning.fromSpread)[1]
      : getPair(turning.toSpread)[1]
    : undefined;

  const leafBackPage = turning
    ? turning.direction === 'next'
      ? getPair(turning.toSpread)[0]
      : getPair(turning.fromSpread)[0]
    : undefined;

  // Determine active content page indices for filtering Reading Circle annotations
  const activePageIndices = useMemo(() => {
    if (effectMode === 'single') {
      const p = sequentialPages[singleIndex];
      return p && p.contentPageIdx >= 0 ? [p.contentPageIdx] : [];
    }
    if (spreadIndex === 0 || !activePair) return [];
    const list: number[] = [];
    if (activePair[0].contentPageIdx >= 0) list.push(activePair[0].contentPageIdx);
    if (activePair[1].contentPageIdx >= 0) list.push(activePair[1].contentPageIdx);
    return list;
  }, [activePair, effectMode, sequentialPages, singleIndex, spreadIndex]);

  const visibleAnnotations = useMemo(() => {
    if (activePageIndices.length === 0) {
      return comments;
    }
    return comments.filter(
      (c) => activePageIndices.includes(c.pageIndex) || c.pageIndex === -1
    );
  }, [activePageIndices, comments]);

  useEffect(() => {
    setHighlightBar(null);
  }, [spreadIndex, singleIndex, effectMode]);

  const showHighlightFeedback = useCallback((msg: string) => {
    setHighlightToast(msg);
    window.setTimeout(() => {
      setHighlightToast((curr) => (curr === msg ? null : curr));
    }, 2400);
  }, []);

  const handleTextSelection = (contentPageIdx: number) => {
    if (contentPageIdx < 0) return;
    const selection = window.getSelection();
    const sel = selection?.toString().trim();
    if (sel && sel.length > 2) {
      let top = Math.max(76, window.innerHeight * 0.28);
      let left = window.innerWidth / 2;
      if (selection && selection.rangeCount > 0) {
        const rect = selection.getRangeAt(0).getBoundingClientRect();
        if (rect.width > 0 || rect.height > 0) {
          top = Math.max(68, rect.top - 48);
          left = Math.min(Math.max(150, rect.left + rect.width / 2), window.innerWidth - 150);
        }
      }
      setHighlightBar({
        quote: sel.slice(0, 220),
        pageIdx: contentPageIdx,
        top,
        left,
      });
    } else {
      setHighlightBar(null);
    }
  };

  const handleHeartSelectedLine = () => {
    if (!highlightBar) return;
    onAddAnnotation({
      quoteText: highlightBar.quote,
      body: '♥ Loved this line',
      pageIndex: highlightBar.pageIdx,
    });
    const pageNum = highlightBar.pageIdx + 1;
    setHighlightBar(null);
    window.getSelection()?.removeAllRanges();
    showHighlightFeedback(`Hearted line on p. ${pageNum}`);
  };

  const handleOpenNoteFromSelection = () => {
    if (!highlightBar) return;
    setSelectedQuote(highlightBar.quote);
    setTargetPage(highlightBar.pageIdx);
    setHighlightBar(null);
    setShowStudioDrawer(false);
    setShowNotesPanel(true);
  };

  const handleCopySelectedQuote = () => {
    if (!highlightBar) return;
    void navigator.clipboard?.writeText(`“${highlightBar.quote}” (${docItem.title})`);
    setHighlightBar(null);
    window.getSelection()?.removeAllRanges();
    showHighlightFeedback('Copied quote to clipboard');
  };

  const handleSubmitAnnotation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annotationBody.trim()) return;
    onAddAnnotation({
      quoteText: selectedQuote,
      body: annotationBody.trim(),
      pageIndex: targetPage,
    });
    setAnnotationBody('');
    setSelectedQuote('');
  };

  const copyCircleLink = () => {
    const base = `${window.location.origin}/book/${encodeURIComponent(docItem.slug || docItem.id)}`;
    const url =
      pubSettings.visibility === 'restricted-link' && pubSettings.restrictedCode
        ? `${base}?code=${encodeURIComponent(pubSettings.restrictedCode)}`
        : base;
    void navigator.clipboard?.writeText(url);
    onBookLinkShared?.(docItem.id);
    setCopiedCircle(true);
    setTimeout(() => setCopiedCircle(false), 1800);
  };

  // Progress ratio for layered stacked paper block thicknesses on outer edges
  const progressRatio = maxStep > 0 ? currentStep / maxStep : 0;
  const leftStackThickness = spreadIndex === 0 ? 0 : Math.max(3, Math.round(progressRatio * 12));
  const rightStackThickness = spreadIndex === 0 ? 0 : Math.max(3, Math.round((1 - progressRatio) * 12));

  const pageLabelReadout = useMemo(() => {
    if (effectMode === 'single') {
      const p = sequentialPages[singleIndex];
      return `${p?.label || 'Cover'} · ${singleIndex + 1} / ${sequentialPages.length}`;
    }
    if (spreadIndex === 0) {
      return `Front Cover · ${contentPages.length}p`;
    }
    const [l, r] = getPair(spreadIndex);
    const lTag = l.contentPageIdx >= 0 ? `${l.contentPageIdx + 1}` : l.label;
    const rTag = r.contentPageIdx >= 0 ? `${r.contentPageIdx + 1}` : r.label;
    return `${lTag}–${rTag} / ${contentPages.length}p`;
  }, [contentPages.length, effectMode, sequentialPages, singleIndex, spreadIndex]);

  const renderPageContent = (page: BookPage | undefined, side: 'left' | 'right' | 'single') => {
    if (!page) return null;

    if (page.kind === 'cover') {
      return (
        <div
          onClick={() => navigateToStep(1)}
          className="h-full flex flex-col justify-between p-6 md:p-8 bg-[var(--bg-surface)] cursor-pointer group/cover select-none"
        >
          <div className="flex items-center justify-between text-[11px] font-mono-nums text-[var(--text-muted)]">
            <span className="uppercase tracking-widest">October Flipbook</span>
            <span className="capitalize">{docItem.mood}</span>
          </div>

          <div className="my-auto flex flex-col items-center text-center space-y-4">
            <div className="w-40 md:w-44 transition-transform duration-300 group-hover/cover:-translate-y-1">
              <HardcoverBook
                title={docItem.title}
                author={docItem.ownerName}
                coverUrl={coverImage}
                coverDesign={docItem.coverDesign}
                mood={docItem.mood}
                size="md"
              />
            </div>
            <div className="space-y-1 max-w-xs">
              <h3 className="font-editorial text-xl font-medium text-[var(--text-primary)] leading-snug">
                {docItem.title}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">by {docItem.ownerName}</p>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span className="font-mono-nums">{docItem.wordCount} words</span>
            <span className="text-[var(--ink-warm)] font-medium group-hover/cover:underline">
              Click to open →
            </span>
          </div>
        </div>
      );
    }

    if (page.kind === 'frontispiece') {
      return (
        <div className="h-full flex flex-col justify-between p-7 md:p-9 bg-[var(--paper-surface)] relative">
          <div className="flex items-center justify-between text-[11px] font-mono-nums text-[var(--text-muted)]">
            <span className="uppercase tracking-widest">Title Folio</span>
            <span className="capitalize">{docItem.mood}</span>
          </div>

          <div className="my-auto flex flex-col items-center text-center space-y-4">
            <SketchOctopusEmblem className="w-10 h-10 text-[var(--ink-warm)] opacity-85" />
            <div className="space-y-1.5 max-w-xs">
              <h3 className="font-editorial text-2xl font-medium text-[var(--text-primary)] leading-snug">
                {docItem.title}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">Written by {docItem.ownerName}</p>
            </div>
            <SketchDivider className="w-28 h-4 text-[var(--ink-warm)]" />
            {docItem.synopsis && (
              <p className="text-xs text-[var(--text-muted)] max-w-xs leading-relaxed line-clamp-4">
                {docItem.synopsis}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono-nums text-[var(--text-muted)]">
            <span>{docItem.wordCount} words</span>
            <span>{contentPages.length} pages</span>
          </div>
        </div>
      );
    }

    if (page.kind === 'end') {
      return (
        <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-4 bg-[var(--paper-surface)]">
          <SketchTeacupPages className="w-28 h-22 text-[var(--text-muted)]" />
          <p className="font-editorial text-xl text-[var(--text-primary)]">Finis</p>
          <p className="text-xs text-[var(--text-muted)] max-w-[230px] leading-relaxed">
            Highlight any passage on earlier pages to leave collaborative notes for your Reading Circle.
          </p>
          <button
            type="button"
            onClick={() => navigateToStep(0)}
            className="px-3.5 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--ink-warm)] transition-colors"
          >
            Back to Cover
          </button>
        </div>
      );
    }

    const pageStyle: React.CSSProperties = {
      backgroundColor: activePaper.bg,
      color: activePaper.fg,
      backgroundImage: activePaper.bgImage,
      fontFamily: activeCustomFont
        ? `'${activeCustomFont.familyName}', var(--font-editorial)`
        : pubSettings.pageLayout === 'zine-collage'
          ? 'var(--font-mono)'
          : undefined,
    };

    const pageIllustration =
      pubSettings.showIllustrations &&
      pubSettings.illustrationUrls &&
      pubSettings.illustrationUrls.length > 0 &&
      page.contentPageIdx < pubSettings.illustrationUrls.length
        ? pubSettings.illustrationUrls[page.contentPageIdx]
        : null;

    return (
      <div
        onMouseUp={() => handleTextSelection(page.contentPageIdx)}
        style={pageStyle}
        className={`h-full flex flex-col justify-between p-7 md:p-10 relative select-text ${
          pubSettings.pageLayout === 'poetry-centered' ? 'text-center' : ''
        }`}
      >
        <div className="min-h-0 overflow-y-auto pr-1">
          <div
            style={{ color: activePaper.muted }}
            className="flex items-center justify-between text-[11px] font-mono-nums mb-5 pb-2 border-b border-current/15"
          >
            <span className="truncate">
              {side === 'left' ? docItem.title : docItem.ownerName}
            </span>
            <span>p. {page.contentPageIdx + 1}</span>
          </div>

          {pubSettings.pageLayout === 'epistolary-letter' &&
            page.contentPageIdx === 0 &&
            docItem.letterMeta && (
              <div
                style={{ color: activePaper.muted }}
                className="mb-4 pb-3 border-b border-current/15 text-xs space-y-0.5 text-left"
              >
                <p>To: {docItem.letterMeta.to}</p>
                <p>From: {docItem.letterMeta.from}</p>
                <p>{docItem.letterMeta.date}</p>
              </div>
            )}

          {pageIllustration && (
            <div className="mb-4 overflow-hidden rounded-lg border border-black/15 shadow-sm">
              <img
                src={pageIllustration}
                alt="Edition illustration"
                className="w-full max-h-40 object-cover"
              />
            </div>
          )}

          <div
            className={`october-editor text-[14px] md:text-[15px] leading-[1.78] ${
              pubSettings.pageLayout === 'poetry-centered' ? 'text-center' : ''
            }`}
            style={{ color: activePaper.fg }}
            dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(page.html) }}
          />
        </div>

        <div
          style={{ color: activePaper.muted }}
          className="pt-3 flex items-center justify-between text-[11px] shrink-0"
        >
          <button
            type="button"
            onClick={() => {
              setTargetPage(page.contentPageIdx);
              setShowStudioDrawer(false);
              setShowNotesPanel(true);
            }}
            className="hover:underline transition-colors"
          >
            + Annotate p. {page.contentPageIdx + 1}
          </button>
          <span className="font-mono-nums opacity-75">{page.contentPageIdx + 1}</span>
        </div>
      </div>
    );
  };

  // Dynamic turning shadow intensity (peaks mid-flip at -90deg)
  const turnProgress = turning ? Math.sin((Math.abs(turning.angle) / 180) * Math.PI) : 0;

  return (
    <motion.div
      ref={modalRootRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col"
      style={{ background: activeBackdrop.bgStyle }}
    >
      {/* Creative Publishing Studio & Reader Top Bar */}
      <header className="px-4 md:px-6 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/92 backdrop-blur-md text-[var(--text-primary)] flex items-center justify-between gap-3 shrink-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/30 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4 text-[var(--accent-primary)]" />
          </span>
          <div className="min-w-0">
            <h2 className="font-editorial text-base font-medium truncate text-[var(--text-primary)]">
              {docItem.title}
            </h2>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              by {docItem.ownerName} · {FORMAT_PRESETS.find((f) => f.id === pubSettings.format)?.label || 'Novel'} ·{' '}
              {pubSettings.visibility === 'public-library'
                ? 'Public Library'
                : pubSettings.visibility === 'restricted-link'
                  ? 'Restricted Beta Link'
                  : 'Private Manuscript'}
            </p>
          </div>
        </div>

        {/* Mode Switch: Animated Booklet vs Normal Accessible Reader */}
        <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] shrink-0">
          <button
            type="button"
            onClick={() => setReaderMode('flipbook')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              readerMode === 'flipbook'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Booklet
          </button>
          <button
            type="button"
            onClick={() => setReaderMode('accessible')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              readerMode === 'accessible'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Accessible Reader
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canEditPublication && onUpdateDocument && (
            <button
              type="button"
              onClick={() => {
                setShowStudioDrawer((v) => !v);
                setShowNotesPanel(false);
                setShowThoughtTree(false);
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                showStudioDrawer
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]'
                  : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span className="hidden sm:inline">Publish Studio</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setShowThoughtTree((v) => !v);
              setShowStudioDrawer(false);
              setShowNotesPanel(false);
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
              showThoughtTree
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]'
                : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span className="hidden lg:inline">Thought Tree</span>
            {(docItem.inspirations?.length || 0) > 0 && (
              <span className="font-mono-nums text-[11px] opacity-80">
                ({docItem.inspirations?.length})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handlePrintEdition}
            title="Print or Save Printable PDF"
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print PDF</span>
          </button>

          <button
            type="button"
            onClick={copyCircleLink}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-semibold hover:opacity-90 whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{copiedCircle ? 'Copied' : 'Share Link'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowNotesPanel((v) => !v);
              setShowStudioDrawer(false);
              setShowThoughtTree(false);
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
              showNotesPanel
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]'
                : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Notes</span>
            <span className="font-mono-nums text-[11px] opacity-80">({comments.length})</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            aria-label="Close publishing studio"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Reader Stage + Thumbnails + Reading Circle Drawer */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Collapsible Page Thumbnails Strip */}
        <AnimatePresence>
          {showThumbnails && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 204, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="h-full border-r border-[var(--border-hairline)] bg-[var(--bg-sidebar)]/95 backdrop-blur-md overflow-y-auto shrink-0 z-20"
            >
              <div className="p-3 space-y-2.5 w-[204px]">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] font-medium px-1">
                  <span>Pages ({sequentialPages.length})</span>
                  <button
                    type="button"
                    onClick={() => setShowThumbnails(false)}
                    className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {sequentialPages.map((pg, idx) => {
                    const isActive =
                      effectMode === 'single'
                        ? singleIndex === idx
                        : pg.kind === 'cover'
                          ? spreadIndex === 0
                          : spreadIndex > 0 &&
                            (activePair?.[0].label === pg.label ||
                              activePair?.[1].label === pg.label);

                    const plainSnippet =
                      pg.kind === 'content'
                        ? pg.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 70)
                        : '';

                    return (
                      <button
                        key={`${pg.label}-${idx}`}
                        type="button"
                        onClick={() => {
                          if (pg.kind === 'cover') {
                            navigateToStep(0);
                          } else if (pg.kind === 'frontispiece') {
                            navigateToStep(1);
                          } else if (pg.kind === 'end') {
                            navigateToStep(maxStep);
                          } else {
                            jumpToContentPage(pg.contentPageIdx);
                          }
                        }}
                        className={`text-left rounded-lg border p-1.5 transition-all space-y-1 ${
                          isActive
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)]/50'
                        }`}
                      >
                        <div className="aspect-[3/4] rounded overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-1.5 flex flex-col justify-between">
                          {pg.kind === 'cover' ? (
                            <img
                              src={coverImage}
                              alt={docItem.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover rounded-sm"
                            />
                          ) : pg.kind === 'frontispiece' ? (
                            <div className="my-auto text-center">
                              <p className="font-editorial text-[8px] font-semibold text-[var(--text-primary)] line-clamp-2">
                                {docItem.title}
                              </p>
                            </div>
                          ) : pg.kind === 'end' ? (
                            <p className="my-auto text-center font-editorial text-[9px] text-[var(--text-muted)]">
                              Finis
                            </p>
                          ) : (
                            <p className="text-[7px] leading-tight text-[var(--text-secondary)] line-clamp-6">
                              {plainSnippet || '...'}
                            </p>
                          )}
                        </div>
                        <p className="text-[10px] font-mono-nums text-center text-[var(--text-secondary)] truncate">
                          {pg.label}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Center Stage: Either Clean Accessible Reader OR 3D Booklet Stage */}
        {readerMode === 'accessible' ? (
          <div className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-8 py-8">
            <article
              style={{
                backgroundColor: activePaper.bg,
                color: activePaper.fg,
                backgroundImage: activePaper.bgImage,
                fontFamily: activeCustomFont
                  ? `'${activeCustomFont.familyName}', var(--font-editorial)`
                  : undefined,
              }}
              className="max-w-2xl mx-auto rounded-2xl border border-black/15 shadow-2xl px-6 sm:px-12 py-10 space-y-6"
            >
              {/* Accessible Reader Controls */}
              <div
                style={{ color: activePaper.muted }}
                className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-current/15 text-xs"
              >
                <span>Accessible Reading Mode · Zero page animations</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAccessibleFontSize((s) => Math.max(15, s - 2))}
                    className="px-2 py-1 rounded border border-current/20 hover:bg-[var(--bg-elevated)]"
                    aria-label="Decrease reading font size"
                  >
                    A-
                  </button>
                  <span className="font-mono-nums w-9 text-center">{accessibleFontSize}px</span>
                  <button
                    type="button"
                    onClick={() => setAccessibleFontSize((s) => Math.min(26, s + 2))}
                    className="px-2 py-1 rounded border border-current/20 hover:bg-[var(--bg-elevated)]"
                    aria-label="Increase reading font size"
                  >
                    A+
                  </button>
                </div>
              </div>

              <header
                className={`space-y-2 ${
                  pubSettings.pageLayout === 'poetry-centered' ? 'text-center' : ''
                }`}
              >
                <p
                  style={{ color: activePaper.muted }}
                  className="text-[11px] uppercase tracking-widest font-mono-nums"
                >
                  {FORMAT_PRESETS.find((f) => f.id === pubSettings.format)?.label || 'Edition'} ·{' '}
                  {docItem.wordCount} words
                </p>
                <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight">
                  {docItem.title}
                </h1>
                <p style={{ color: activePaper.muted }} className="text-sm">
                  by {docItem.ownerName}
                </p>
                {docItem.synopsis && (
                  <p style={{ color: activePaper.muted }} className="text-sm italic pt-1">
                    {docItem.synopsis}
                  </p>
                )}
              </header>

              {pubSettings.showIllustrations &&
                pubSettings.illustrationUrls &&
                pubSettings.illustrationUrls.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    {pubSettings.illustrationUrls.map((url, idx) => (
                      <img
                        key={idx}
                        src={url}
                        alt={`Edition artwork ${idx + 1}`}
                        className="w-full max-h-64 object-cover rounded-xl border border-black/15"
                      />
                    ))}
                  </div>
                )}

              <div
                style={{ fontSize: `${accessibleFontSize}px`, lineHeight: 1.85, color: activePaper.fg }}
                className={`october-editor ${
                  pubSettings.pageLayout === 'poetry-centered' ? 'text-center' : ''
                }`}
                dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(fullCompiledHtml) }}
              />
            </article>
          </div>
        ) : (
        <div className="flex-1 min-w-0 flex flex-col relative overflow-hidden">
          <div className="flex-1 overflow-auto p-4 md:p-8 flex items-center justify-center relative">
            {/* Floating Left Navigation Arrow */}
            <button
              type="button"
              onClick={() => navigateToStep(currentStep - 1)}
              disabled={currentStep === 0 || Boolean(turning)}
              title="Previous Page (Left Arrow)"
              className="hidden md:flex fixed md:absolute left-4 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)]/92 text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] shadow-lg backdrop-blur-md transition-all disabled:opacity-20 disabled:pointer-events-none"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* Floating Right Navigation Arrow */}
            <button
              type="button"
              onClick={() => navigateToStep(currentStep + 1)}
              disabled={currentStep >= maxStep || Boolean(turning)}
              title="Next Page (Right Arrow)"
              className="hidden md:flex fixed md:absolute right-4 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)]/92 text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] shadow-lg backdrop-blur-md transition-all disabled:opacity-20 disabled:pointer-events-none"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Publication Container Scaled by Zoom */}
            <div
              ref={stageContainerRef}
              style={{ transform: `scale(${zoomScale})`, transformOrigin: 'center center' }}
              className="transition-transform duration-200 ease-out w-full flex items-center justify-center"
            >
              {/* MODE A: SINGLE PAGE VIEW OR CLOSED COVER */}
              {(effectMode === 'single' || spreadIndex === 0) && (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={
                      effectMode === 'single'
                        ? `single-${singleIndex}`
                        : `cover-closed`
                    }
                    initial={{ opacity: 0, rotateY: -8, scale: 0.97 }}
                    animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                    exit={{ opacity: 0, rotateY: 8, scale: 0.97 }}
                    transition={{ duration: 0.28 }}
                    className="w-full max-w-[440px] h-[540px] rounded-r-2xl rounded-l-md p-2 bg-[var(--bg-sidebar)] border border-[var(--border-hairline)] shadow-[0_28px_72px_rgba(22,18,16,0.34)] relative"
                  >
                    {/* Realistic Left Spine Hinge Groove */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-2 left-2 w-4 z-20"
                      style={{
                        background:
                          'linear-gradient(to right, rgba(35,25,20,0.28), rgba(255,253,249,0.08) 45%, transparent)',
                      }}
                    />
                    <div className="h-full rounded-r-xl rounded-l-sm overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                      {effectMode === 'single'
                        ? renderPageContent(sequentialPages[singleIndex], 'single')
                        : renderPageContent(sequentialPages[0], 'single')}
                    </div>
                  </motion.div>
                </AnimatePresence>
              )}

              {/* MODE B: SLIDER PRESENTATION (2-page horizontal slide) */}
              {effectMode === 'slider' && spreadIndex > 0 && activePair && (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`slide-${spreadIndex}`}
                    initial={{ opacity: 0, x: 36 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -36 }}
                    transition={{ duration: 0.24 }}
                    className="w-full max-w-[920px] p-2.5 rounded-2xl bg-[var(--bg-sidebar)] border border-[var(--border-hairline)] shadow-[0_28px_78px_rgba(22,18,16,0.34)]"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] min-h-[460px] md:h-[540px] overflow-hidden">
                      <div className="relative h-full border-b md:border-b-0 md:border-r border-[var(--border-hairline)] overflow-hidden">
                        {renderPageContent(activePair[0], 'left')}
                      </div>
                      <div className="relative h-full overflow-hidden">
                        {renderPageContent(activePair[1], 'right')}
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>
              )}

              {/* MODE C: 3D BOOK / MAGAZINE SPREAD */}
              {effectMode === 'book' && spreadIndex > 0 && (
                <div className="w-full max-w-[940px] relative">
                  {/* Outer Hardcover Shell + Stacked Page Thickness */}
                  <div className="p-2 sm:p-2.5 rounded-2xl bg-[var(--bg-sidebar)] border border-[var(--border-hairline)] shadow-[0_30px_82px_rgba(22,18,16,0.36)] relative flex items-stretch">
                    {/* Left Stacked Page Thickness Edges */}
                    <div
                      aria-hidden="true"
                      style={{
                        width: `${leftStackThickness}px`,
                        backgroundImage:
                          'repeating-linear-gradient(to right, #cfc8ba 0px, #cfc8ba 1px, #9d9688 1px, #9d9688 2px)',
                      }}
                      className="hidden md:block shrink-0 rounded-l-md opacity-85 my-1"
                    />

                    {/* Bookmark Ribbon */}
                    <div
                      aria-hidden="true"
                      className="hidden md:block absolute -top-2 left-1/2 -translate-x-1/2 w-3 h-7 rounded-b-sm z-30 shadow-md"
                      style={{ backgroundColor: 'var(--ink-warm)' }}
                    />

                    {/* Two-Page Spread Stage */}
                    <div className="flipbook-stage flex-1 relative grid grid-cols-1 md:grid-cols-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--paper-surface)] min-h-[460px] md:h-[540px] overflow-hidden">
                      {/* LEFT STATIC PAGE */}
                      <div className="relative h-full border-b md:border-b-0 md:border-r border-[var(--border-hairline)] overflow-hidden">
                        {renderPageContent(leftPage, 'left')}

                        {/* Spine Crease Shadow */}
                        <div
                          aria-hidden="true"
                          className="hidden md:block pointer-events-none absolute inset-y-0 right-0 w-12"
                          style={{
                            background:
                              'linear-gradient(to left, rgba(0,0,0,0.28), rgba(0,0,0,0.08) 45%, transparent)',
                          }}
                        />

                        {/* Left Outer Edge Drag-to-Turn Strip */}
                        {spreadIndex > 1 && !turning && (
                          <div
                            onPointerDown={(e) => beginEdgeDrag('prev', e)}
                            onPointerMove={moveEdgeDrag}
                            onPointerUp={endEdgeDrag}
                            onPointerCancel={endEdgeDrag}
                            title="Drag or click corner to flip back"
                            className="hidden md:block absolute inset-y-12 left-0 w-9 z-20 cursor-grab active:cursor-grabbing"
                          />
                        )}

                        {/* Heyzine Bottom-Left Corner Peel Trigger */}
                        {spreadIndex > 1 && !turning && (
                          <button
                            type="button"
                            onClick={() => navigateToStep(spreadIndex - 1)}
                            title="Previous spread (Left Arrow)"
                            className="hidden md:flex group/curlL absolute bottom-0 left-0 w-16 h-16 items-end justify-start z-20"
                          >
                            <span className="w-7 h-7 group-hover/curlL:w-10 group-hover/curlL:h-10 transition-all duration-200 rounded-tr-xl border-t border-r border-black/15 flipbook-corner-curl flex items-center justify-center opacity-70 group-hover/curlL:opacity-100">
                              <ChevronLeft className="w-3.5 h-3.5 text-neutral-800" />
                            </span>
                          </button>
                        )}
                      </div>

                      {/* RIGHT STATIC PAGE */}
                      <div className="relative h-full overflow-hidden">
                        {renderPageContent(rightPage, 'right')}

                        {/* Spine Crease Shadow */}
                        <div
                          aria-hidden="true"
                          className="hidden md:block pointer-events-none absolute inset-y-0 left-0 w-12"
                          style={{
                            background:
                              'linear-gradient(to right, rgba(0,0,0,0.24), rgba(0,0,0,0.06) 45%, transparent)',
                          }}
                        />

                        {/* Right Outer Edge Drag-to-Turn Strip */}
                        {spreadIndex < totalBookPositions - 1 && !turning && (
                          <div
                            onPointerDown={(e) => beginEdgeDrag('next', e)}
                            onPointerMove={moveEdgeDrag}
                            onPointerUp={endEdgeDrag}
                            onPointerCancel={endEdgeDrag}
                            title="Drag or click corner to turn page"
                            className="hidden md:block absolute inset-y-12 right-0 w-9 z-20 cursor-grab active:cursor-grabbing"
                          />
                        )}

                        {/* Heyzine Bottom-Right Corner Peel Trigger */}
                        {spreadIndex < totalBookPositions - 1 && !turning && (
                          <button
                            type="button"
                            onClick={() => navigateToStep(spreadIndex + 1)}
                            title="Turn page (Right Arrow)"
                            className="hidden md:flex group/curlR absolute bottom-0 right-0 w-16 h-16 items-end justify-end z-20"
                          >
                            <span className="w-8 h-8 group-hover/curlR:w-11 group-hover/curlR:h-11 transition-all duration-200 rounded-tl-xl border-t border-l border-black/15 flipbook-corner-curl flex items-center justify-center opacity-80 group-hover/curlR:opacity-100">
                              <ChevronRight className="w-4 h-4 text-neutral-800" />
                            </span>
                          </button>
                        )}
                      </div>

                      {/* Underlying Dynamic Cast Shadow while Page Turns */}
                      {turning && (
                        <div
                          aria-hidden="true"
                          style={{ opacity: turnProgress * 0.42 }}
                          className="hidden md:block pointer-events-none absolute inset-0 bg-black z-20"
                        />
                      )}

                      {/* ANIMATED 3D TURNING LEAF (Front + Back Faces with Glossy Specular Highlight) */}
                      {turning && (
                        <div
                          style={{
                            transformOrigin: 'left center',
                            transform: `rotateY(${turning.angle}deg)`,
                          }}
                          className={`hidden md:block flipbook-leaf ${
                            turning.isDragging ? 'flipbook-leaf-dragging' : ''
                          } absolute top-0 bottom-0 left-1/2 w-1/2 z-30 pointer-events-none`}
                        >
                          {/* Front Face (Right side turning over) */}
                          <div className="flipbook-face absolute inset-0 bg-[var(--paper-surface)] border-l border-[var(--border-hairline)] overflow-hidden shadow-2xl">
                            {renderPageContent(leafFrontPage, 'right')}
                            <div
                              className="absolute inset-0 pointer-events-none"
                              style={{
                                background: `linear-gradient(to right, rgba(0,0,0,${
                                  0.18 + turnProgress * 0.16
                                }), rgba(255,255,255,${turnProgress * 0.14}) 42%, rgba(0,0,0,${
                                  turnProgress * 0.1
                                }) 100%)`,
                              }}
                            />
                          </div>

                          {/* Back Face (Next Left page revealed) */}
                          <div className="flipbook-face flipbook-face-back absolute inset-0 bg-[var(--paper-surface)] border-r border-[var(--border-hairline)] overflow-hidden shadow-2xl">
                            {renderPageContent(leafBackPage, 'left')}
                            <div
                              className="absolute inset-0 pointer-events-none"
                              style={{
                                background: `linear-gradient(to left, rgba(0,0,0,${
                                  0.22 + turnProgress * 0.16
                                }), rgba(255,255,255,${turnProgress * 0.12}) 45%, transparent 100%)`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right Stacked Page Thickness Edges */}
                    <div
                      aria-hidden="true"
                      style={{
                        width: `${rightStackThickness}px`,
                        backgroundImage:
                          'repeating-linear-gradient(to right, #cfc8ba 0px, #cfc8ba 1px, #9d9688 1px, #9d9688 2px)',
                      }}
                      className="hidden md:block shrink-0 rounded-r-md opacity-85 my-1"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Signature Floating Bottom Control Bar */}
          <div className="px-4 pb-4 pt-1 flex justify-center shrink-0 z-30 relative">
            <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-xl text-[var(--text-primary)] shadow-2xl relative">
              {/* Left Cluster: Thumbnails, Contents, Flip Effect, Backdrop */}
              <button
                type="button"
                onClick={() => setShowThumbnails((v) => !v)}
                title="Page Thumbnails"
                className={`p-2 rounded-xl transition-colors ${
                  showThumbnails
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : 'hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowTocMenu((v) => !v);
                    setShowEffectMenu(false);
                    setShowBackdropMenu(false);
                  }}
                  title="Table of Contents"
                  className={`p-2 rounded-xl transition-colors ${
                    showTocMenu
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <ListTree className="w-4 h-4" />
                </button>
                {showTocMenu && (
                  <div className="absolute bottom-12 left-0 w-60 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] p-2 shadow-2xl text-xs space-y-1 max-h-64 overflow-y-auto">
                    <p className="px-2 py-1 font-medium text-[var(--text-muted)]">Table of Contents</p>
                    <button
                      type="button"
                      onClick={() => {
                        navigateToStep(0);
                        setShowTocMenu(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-elevated)] flex justify-between"
                    >
                      <span>Front Cover</span>
                      <span className="font-mono-nums text-[var(--text-muted)]">Cover</span>
                    </button>
                    {tocItems.length === 0 ? (
                      <p className="px-2.5 py-1.5 text-[var(--text-muted)]">
                        Add H1–H3 headings in the editor to build chapters automatically.
                      </p>
                    ) : (
                      tocItems.map((item, idx) => (
                        <button
                          key={`${item.title}-${idx}`}
                          type="button"
                          onClick={() => {
                            jumpToContentPage(item.pageIndex);
                            setShowTocMenu(false);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-elevated)] flex items-center justify-between gap-2"
                        >
                          <span className="truncate">{item.title}</span>
                          <span className="font-mono-nums text-[var(--text-muted)] shrink-0">
                            p. {item.pageIndex + 1}
                          </span>
                        </button>
                      ))
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        navigateToStep(maxStep);
                        setShowTocMenu(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-elevated)] flex justify-between"
                    >
                      <span>Back Cover</span>
                      <span className="font-mono-nums text-[var(--text-muted)]">End</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowEffectMenu((v) => !v);
                    setShowTocMenu(false);
                    setShowBackdropMenu(false);
                  }}
                  title="Page Flip Effect"
                  className={`flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs transition-colors ${
                    showEffectMenu
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline capitalize">{effectMode}</span>
                </button>
                {showEffectMenu && (
                  <div className="absolute bottom-12 left-0 w-44 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] p-1.5 shadow-2xl text-xs space-y-1">
                    {(
                      [
                        { id: 'book', label: 'Magazine / 3D Book', icon: BookOpen },
                        { id: 'single', label: 'One Page Folio', icon: FileText },
                        { id: 'slider', label: 'Slider Presentation', icon: Layers },
                      ] as const
                    ).map((opt) => {
                      const ModeIcon = opt.icon;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setEffectMode(opt.id);
                            setShowEffectMenu(false);
                          }}
                          className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left ${
                            effectMode === opt.id
                              ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                          }`}
                        >
                          <ModeIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowBackdropMenu((v) => !v);
                    setShowTocMenu(false);
                    setShowEffectMenu(false);
                  }}
                  title="Reading Studio Backdrop"
                  className={`p-2 rounded-xl transition-colors ${
                    showBackdropMenu
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Palette className="w-4 h-4" />
                </button>
                {showBackdropMenu && (
                  <div className="absolute bottom-12 left-0 w-48 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] p-2 shadow-2xl text-xs space-y-1">
                    <p className="px-1.5 py-0.5 text-[var(--text-muted)] font-medium">Studio Backdrop</p>
                    {BACKDROPS.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setBackdropId(b.id);
                          setShowBackdropMenu(false);
                        }}
                        className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left ${
                          backdropId === b.id
                            ? 'bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] font-medium'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-[var(--border-hairline)] shrink-0"
                          style={{ backgroundColor: b.swatch }}
                        />
                        <span>{b.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <span className="h-5 w-px bg-[var(--border-hairline)] mx-0.5" />

              {/* Center Navigation Cluster */}
              <button
                type="button"
                onClick={() => navigateToStep(0)}
                disabled={currentStep === 0 || Boolean(turning)}
                title="First Page"
                className="p-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigateToStep(currentStep - 1)}
                disabled={currentStep === 0 || Boolean(turning)}
                title="Previous Page"
                className="p-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="font-mono-nums text-xs px-2.5 py-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] whitespace-nowrap">
                {pageLabelReadout}
              </span>

              <button
                type="button"
                onClick={() => navigateToStep(currentStep + 1)}
                disabled={currentStep >= maxStep || Boolean(turning)}
                title="Next Page"
                className="p-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigateToStep(maxStep)}
                disabled={currentStep >= maxStep || Boolean(turning)}
                title="Last Page"
                className="p-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
              >
                <ChevronsRight className="w-4 h-4" />
              </button>

              <span className="h-5 w-px bg-[var(--border-hairline)] mx-0.5 hidden sm:inline-block" />

              {/* Right Utility Cluster: Sound, Zoom -, Zoom +, Print, Fullscreen */}
              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                title={soundEnabled ? 'Mute page-turn sound' : 'Enable page-turn sound'}
                className="p-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-[var(--text-muted)]" />}
              </button>

              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.max(0.8, Number((z - 0.15).toFixed(2))))}
                disabled={zoomScale <= 0.8}
                title="Zoom Out"
                className="hidden sm:inline-flex p-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))}
                disabled={zoomScale >= 1.45}
                title="Zoom In"
                className="hidden sm:inline-flex p-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handlePrintEdition}
                title="Print / Save Printable PDF"
                className="hidden md:inline-flex p-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Printer className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                className="p-2 rounded-xl hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
        )}

        {/* Creative Publishing Studio Drawer */}
        {showStudioDrawer && canEditPublication && onUpdateDocument && (
          <aside className="w-full lg:w-[360px] border-t lg:border-t-0 lg:border-l border-[var(--border-hairline)] bg-[var(--bg-sidebar)] flex flex-col shrink-0 z-20 overflow-y-auto">
            <div className="p-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <div>
                <h3 className="font-editorial text-base font-medium text-[var(--text-primary)]">
                  Creative Publishing Studio
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Design chapbooks, zines, letters, or novels for print &amp; sharing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowStudioDrawer(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-5 text-xs">
              {/* Edition Format */}
              <div className="space-y-2">
                <p className="font-medium text-[var(--text-primary)]">Edition Format</p>
                <div className="grid grid-cols-2 gap-2">
                  {FORMAT_PRESETS.map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() =>
                        updatePublication({
                          format: fmt.id,
                          pageLayout: fmt.defaultLayout,
                          paperTexture: fmt.defaultPaper,
                        })
                      }
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        pubSettings.format === fmt.id
                          ? 'border-[var(--ink-warm)] bg-[var(--ink-warm)]/12 text-[var(--text-primary)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <p className="font-medium">{fmt.label}</p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                        {fmt.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Paper Texture */}
              <div className="space-y-2">
                <p className="font-medium text-[var(--text-primary)]">Paper Stock</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {(Object.keys(PAPER_TEXTURE_STYLES) as PublicationPaperTexture[]).map((key) => {
                    const p = PAPER_TEXTURE_STYLES[key];
                    const active = pubSettings.paperTexture === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => updatePublication({ paperTexture: key })}
                        className={`p-1.5 rounded-lg border text-center space-y-1 ${
                          active
                            ? 'border-[var(--ink-warm)]'
                            : 'border-[var(--border-hairline)]'
                        }`}
                      >
                        <div
                          style={{ backgroundColor: p.bg, backgroundImage: p.bgImage }}
                          className="h-6 rounded border border-black/20"
                        />
                        <span className="block text-[10px] text-[var(--text-secondary)] truncate">
                          {key}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Page Layout */}
              <div className="space-y-2">
                <p className="font-medium text-[var(--text-primary)]">Page Layout</p>
                <select
                  value={pubSettings.pageLayout}
                  onChange={(e) =>
                    updatePublication({ pageLayout: e.target.value as PublicationPageLayout })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                >
                  <option value="classic-book">Classic Book Margins</option>
                  <option value="poetry-centered">Poetry Centered Stanzas</option>
                  <option value="zine-collage">Indie Zine &amp; Typewriter</option>
                  <option value="epistolary-letter">Epistolary Letter Stationery</option>
                </select>
              </div>

              {/* Custom Font Selector */}
              <div className="space-y-2">
                <p className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                  Edition Font
                </p>
                <select
                  value={pubSettings.customFontId || ''}
                  onChange={(e) =>
                    updatePublication({ customFontId: e.target.value || undefined })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                >
                  <option value="">Default Editorial Serif</option>
                  {customFonts.map((font) => (
                    <option key={font.id} value={font.id}>
                      {font.familyName} (Uploaded)
                    </option>
                  ))}
                </select>
                {customFonts.length === 0 && (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Upload .ttf, .otf, or .woff2 fonts in Settings → Custom Fonts to use them here.
                  </p>
                )}
              </div>

              {/* Illustrations & Photography */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="font-medium text-[var(--text-primary)]">Illustrations &amp; Photos</p>
                  <label className="cursor-pointer inline-flex items-center gap-1 text-[11px] text-[var(--ink-warm)] hover:underline">
                    <ImagePlus className="w-3.5 h-3.5" />
                    Add Image
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleIllustrationUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                {(pubSettings.illustrationUrls || []).length > 0 ? (
                  <div className="grid grid-cols-3 gap-2">
                    {(pubSettings.illustrationUrls || []).map((url, idx) => (
                      <div key={idx} className="relative group rounded-lg overflow-hidden border border-[var(--border-hairline)]">
                        <img src={url} alt={`Artwork ${idx + 1}`} className="h-16 w-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            updatePublication({
                              illustrationUrls: (pubSettings.illustrationUrls || []).filter(
                                (_, i) => i !== idx
                              ),
                            })
                          }
                          aria-label="Remove illustration"
                          className="absolute top-1 right-1 p-1 rounded bg-black/75 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Add drawings or photography for zine spreads and chapbook pages.
                  </p>
                )}
              </div>

              {/* Privacy & First Publication Rights */}
              <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                <p className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                  Visibility &amp; Publishing Rights
                </p>
                <div className="space-y-1.5">
                  {(
                    [
                      {
                        id: 'private',
                        label: 'Private Manuscript',
                        desc: 'Never listed publicly. Safe for traditional publishing submissions.',
                      },
                      {
                        id: 'restricted-link',
                        label: 'Restricted Beta Link',
                        desc: 'Only invited beta readers with the private link can view.',
                      },
                      {
                        id: 'public-library',
                        label: 'Public in The October Library',
                        desc: 'Discoverable on Library shelves and your Writer Corner.',
                      },
                    ] as { id: PublicationVisibility; label: string; desc: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updatePublication({ visibility: opt.id })}
                      className={`w-full p-2.5 rounded-lg border text-left transition-colors ${
                        pubSettings.visibility === opt.id
                          ? 'border-[var(--ink-warm)] bg-[var(--ink-warm)]/12 text-[var(--text-primary)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <p className="font-medium flex items-center gap-1.5">
                        {opt.id === 'public-library' ? (
                          <Globe className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        )}
                        {opt.label}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{opt.desc}</p>
                    </button>
                  ))}
                </div>

                {pubSettings.visibility === 'restricted-link' && pubSettings.restrictedCode && (
                  <div className="p-2.5 rounded-lg border border-[var(--ink-warm)]/35 bg-[var(--bg-surface)] space-y-2">
                    <p className="text-[11px] font-mono-nums text-[var(--ink-warm)] break-all">
                      Private beta access code: {pubSettings.restrictedCode}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      Links expire automatically after 14 days and can be revoked anytime.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRegenerateRestrictedCode}
                        className="px-2.5 py-1 rounded border border-[var(--border-hairline)] text-[11px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        Rotate Code
                      </button>
                      <button
                        type="button"
                        onClick={() => updatePublication({ visibility: 'private' })}
                        className="px-2.5 py-1 rounded border border-rose-500/40 text-[11px] text-rose-400 hover:bg-rose-500/10"
                      >
                        Revoke Link
                      </button>
                    </div>
                  </div>
                )}

                {pubSettings.visibility === 'public-library' && (
                  <div className="space-y-2 pt-1">
                    {onPublishNewEdition && (
                      <div className="p-2.5 rounded-lg border border-[var(--ink-warm)]/35 bg-[var(--bg-surface)] space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-[var(--text-primary)] font-medium">
                            {docItem.publishedRevision
                              ? `Live Public Edition v${docItem.publishedRevision}`
                              : 'Public Library Edition'}
                          </span>
                          {hasUnpublishedEdits && (
                            <span className="text-[10px] text-[var(--ink-warm)]">
                              Private edits pending
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
                          Private manuscript edits never auto-republish. Publish a new edition when
                          you want readers to see your latest revision.
                        </p>
                        <button
                          type="button"
                          onClick={() => void onPublishNewEdition(docItem.id)}
                          className="w-full py-1.5 px-3 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90 transition-opacity"
                        >
                          Publish New Edition
                        </button>
                      </div>
                    )}
                    <select
                      value={pubSettings.shelfCategory || 'newly-published'}
                      onChange={(e) =>
                        updatePublication({
                          shelfCategory: e.target.value as LibraryShelfCategory,
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                    >
                      <option value="newly-published">Shelf: Newly Published</option>
                      <option value="undiscovered">Shelf: Undiscovered Authors</option>
                      <option value="poetry-essays">Shelf: Poems &amp; Personal Essays</option>
                      <option value="ongoing-novels">Shelf: Ongoing Novels</option>
                    </select>
                    <input
                      value={pubSettings.chapterUpdateNote || ''}
                      onChange={(e) =>
                        updatePublication({
                          chapterUpdateNote: e.target.value,
                          isOngoing: Boolean(e.target.value.trim()),
                        })
                      }
                      placeholder="Optional update note (e.g., Chapter 3 added)"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                    />
                  </div>
                )}
              </div>

              {/* Export & Organic Sharing */}
              <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={handlePrintEdition}
                  className="w-full py-2 px-3 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium hover:opacity-90 flex items-center justify-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Export Printable PDF Booklet
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void exportDocumentAsDocx(docItem)}
                    className="py-2 px-2.5 rounded-lg border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] font-medium flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                    Word (.docx)
                  </button>
                  <button
                    type="button"
                    onClick={() => void exportDocumentAsEpub(docItem)}
                    className="py-2 px-2.5 rounded-lg border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] font-medium flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                    eBook (.epub)
                  </button>
                </div>
                <button
                  type="button"
                  onClick={copySocialCaption}
                  className="w-full py-2 px-3 rounded-lg border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] font-medium flex items-center justify-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                  {copiedSocial
                    ? 'Caption Copied for Sharing!'
                    : 'Copy Share Caption (IG / Pinterest / WhatsApp)'}
                </button>
              </div>
            </div>
          </aside>
        )}

        {/* Public Thought Tree Drawer */}
        {showThoughtTree && (
          <aside className="w-full lg:w-[360px] border-t lg:border-t-0 lg:border-l border-[var(--border-hairline)] bg-[var(--bg-sidebar)] flex flex-col shrink-0 z-20">
            <div className="p-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-editorial text-base font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                  <GitBranch className="w-4 h-4 text-[var(--ink-warm)]" />
                  Thought Tree
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Inspirations, references, and creative roots behind this work.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowThoughtTree(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                aria-label="Hide Thought Tree"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <ThoughtTreePanel
                bookTitle={docItem.title}
                inspirations={docItem.inspirations || []}
                editable={Boolean(canEditPublication && onUpdateDocument)}
                moodboardItems={moodboardItems}
                onChangeInspirations={(next: BookInspirationNode[]) => {
                  onUpdateDocument?.({
                    ...docItem,
                    inspirations: next,
                    updatedAt: Date.now(),
                  });
                }}
                onSaveNodeToMoodboard={onSaveInspirationToMoodboard}
              />
            </div>
          </aside>
        )}

        {/* Reading Circle Collaborative Annotations Panel */}
        {showNotesPanel && (
          <aside className="w-full lg:w-[330px] border-t lg:border-t-0 lg:border-l border-[var(--border-hairline)] bg-[var(--bg-sidebar)] flex flex-col shrink-0 z-20">
            <div className="p-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <div>
                <h3 className="font-editorial text-base font-medium text-[var(--text-primary)]">
                  Reading Circle Notes
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Highlight any line on a page to anchor a note.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNotesPanel(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                aria-label="Hide reading circle notes"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {visibleAnnotations.length === 0 ? (
                <div className="py-8 flex flex-col items-center text-center space-y-2">
                  <SketchTeacupPages className="w-20 h-16 text-[var(--text-muted)] opacity-75" />
                  <p className="text-xs text-[var(--text-muted)] max-w-[220px]">
                    No circle notes on this spread yet. Highlight text on any page to start a note.
                  </p>
                </div>
              ) : (
                visibleAnnotations.map((c) => (
                  <div
                    key={c.id}
                    className={`rounded-lg border border-[var(--border-hairline)] p-3 space-y-2 ${
                      c.resolved ? 'opacity-55 bg-[var(--bg-canvas)]' : 'bg-[var(--bg-surface)]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span className="font-medium text-[var(--text-primary)]">{c.authorName}</span>
                      <button
                        type="button"
                        onClick={() => c.pageIndex >= 0 && jumpToContentPage(c.pageIndex)}
                        className="font-mono-nums hover:text-[var(--ink-warm)]"
                      >
                        {c.pageIndex >= 0 ? `p. ${c.pageIndex + 1}` : 'Margin'}
                      </button>
                    </div>
                    {c.quoteText && (
                      <p className="text-[11px] italic text-[var(--text-secondary)] bg-[var(--bg-elevated)] rounded px-2 py-1">
                        “{c.quoteText}”
                      </p>
                    )}
                    <p className="text-xs text-[var(--text-primary)] leading-relaxed">{c.body}</p>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => onToggleResolve(c.id)}
                        className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--ink-warm)]"
                      >
                        <Check className="w-3 h-3" />
                        {c.resolved ? 'Reopen' : 'Resolve'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleSubmitAnnotation}
              className="p-4 border-t border-[var(--border-hairline)] space-y-2.5 bg-[var(--bg-surface)]"
            >
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span>Posting as {currentUserName}</span>
                <span className="font-mono-nums">Page {targetPage + 1}</span>
              </div>
              {selectedQuote && (
                <div className="flex items-start justify-between gap-2 text-[11px] italic text-[var(--text-secondary)] bg-[var(--bg-elevated)] px-2.5 py-1.5 rounded">
                  <span className="line-clamp-2">“{selectedQuote}”</span>
                  <button type="button" onClick={() => setSelectedQuote('')}>
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              <textarea
                rows={2}
                value={annotationBody}
                onChange={(e) => setAnnotationBody(e.target.value)}
                placeholder="Leave a reading-circle annotation..."
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="submit"
                disabled={!annotationBody.trim()}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] disabled:opacity-40 hover:opacity-90"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                Post Annotation
              </button>
            </form>
          </aside>
        )}
      </div>

      {/* Floating Line-Highlight & Margin Heart Popover */}
      {highlightBar && (
        <div
          data-flipbook-highlight-bar="true"
          style={{
            top: highlightBar.top,
            left: highlightBar.left,
            transform: 'translateX(-50%)',
          }}
          className="fixed z-[60] flex items-center gap-0.5 p-1 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-2xl text-xs font-medium"
        >
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleHeartSelectedLine}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-92 transition-opacity whitespace-nowrap"
          >
            <Heart className="w-3.5 h-3.5 fill-current" />
            <span>Heart line</span>
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleOpenNoteFromSelection}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap"
          >
            <MessageSquarePlus className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>Margin note</span>
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleCopySelectedQuote}
            className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-[4px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap"
            title="Copy selected quote"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy</span>
          </button>
        </div>
      )}

      {highlightToast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] inline-flex items-center gap-2 px-3.5 py-2 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--accent-primary)]/40 text-xs font-medium text-[var(--text-primary)] shadow-xl pointer-events-none"
        >
          <Heart className="w-3.5 h-3.5 text-[var(--accent-primary)] fill-current" />
          <span>{highlightToast}</span>
        </div>
      )}
    </motion.div>
  );
};
