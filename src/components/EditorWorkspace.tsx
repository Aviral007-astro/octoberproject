import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlignCenter,
  AlignLeft,
  ArrowLeft,
  Bell,
  Bold,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Cloud,
  CloudOff,
  Columns,
  Copy,
  Download,
  EyeOff,
  FileText,
  FolderOpen,
  GitBranch,
  GripVertical,
  Heading1,
  Heading2,
  Highlighter,
  History,
  Hourglass,
  Image as ImageIcon,
  Indent,
  Italic,
  LayoutGrid,
  Link2,
  List,
  ListOrdered,
  ListTree,
  MessageCircle,
  MessageSquare,
  Minus,
  Moon,
  MoreHorizontal,
  Music,
  Outdent,
  Palette,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Printer,
  Quote,
  Redo2,
  Scissors,
  Search,
  Send,
  SeparatorHorizontal,
  Settings,
  Share2,
  SlidersHorizontal,
  Sparkles,
  SpellCheck,
  Sticker,
  StickyNote,
  Target,
  Trash2,
  Type,
  Underline,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import { BOOKCLOTH_PALETTE, buildClothCoverDesign } from '../utils/bookclothPalette';
import { countWordsFromHtml } from '../services/storageService';
import {
  AppTheme,
  BetaReaderInvite,
  CustomFontAsset,
  CustomSticker,
  CutParagraphItem,
  DictionaryEntry,
  DocumentChatMessage,
  DocumentComment,
  DocumentDraft,
  DocumentVersion,
  ManuscriptSection,
  ManuscriptSectionKind,
  MoodboardItem,
  NotebookCustomization,
  StickerPlacement,
  StoryCard,
  TimelineEvent,
  WikiCategory,
  WritingDocument,
  WritingMood,
  WritingRoomConfig,
} from '../types';
import { analyzeTextWithDictionary } from '../utils/fontAndDictionary';
import { escapeHtmlText, sanitizeRichHtml, sanitizeSvgMarkup } from '../utils/htmlSanitizer';
import {
  exportDocumentAsDocx,
  exportDocumentAsEpub,
  exportDocumentAsPrintPdf,
} from '../utils/importExportEngine';
import { clampInviteExpiryDays, generateSecureInviteCode } from '../utils/manuscriptSyncEngine';
import { DEFAULT_CUSTOMIZATION } from '../utils/notebookCustomizer';
import {
  AmbientSoundEngine,
  DEFAULT_WRITING_ROOM,
  compileManuscriptStats,
  detectMentionedWikiCards,
  ensureManuscriptSections,
  getWritingRoomLightingStyle,
  getWritingRoomTextureStyle,
} from '../utils/manuscriptUtils';
import { computeTypewriterScrollTop } from '../utils/typewriterScroll';
import type { BonfireSprintBadgeState } from './BonfireDock';
import { BetaFeedbackPane } from './BetaFeedbackPane';
import { DraftCompareWorkbench, appendParagraphHtml } from './DraftCompareWorkbench';
import { HardcoverBook } from './HardcoverBook';
import { extractMentionQuery, filterMentionCards } from '../utils/islandBridge';
import {
  DOC_PAGE_HEIGHT_PX,
  DOC_PAGE_MARGIN_BOTTOM_PX,
  DOC_PAGE_MARGIN_TOP_PX,
  DOC_PAGE_STRIDE_PX,
  getTotalPagesHeight,
  getVisualPageForY,
  getVisualPageTopY,
} from '../utils/docPagination';
import {
  addNoteToPage,
  buildVisualPageKey,
  countNotesByVisualPage,
  deleteNoteFromPage,
  getNotesForPage,
  updateNoteOnPage,
} from '../utils/pageMarginNotes';
import { StoryBibleDrawer, StoryBibleTab } from './StoryBibleDrawer';
import { TimelineView } from './TimelineView';
import { WikiReferencePane } from './WikiReferencePane';
import { WritingMusicPlayer } from './WritingMusicPlayer';

const BookCoverStudioModal = lazy(() =>
  import('./BookCoverStudioModal').then((m) => ({ default: m.BookCoverStudioModal }))
);
const StickerStudioModal = lazy(() =>
  import('./StickerStudioModal').then((m) => ({ default: m.StickerStudioModal }))
);

type RightTool =
  | 'menu'
  | 'format'
  | 'outline'
  | 'find'
  | 'spell'
  | 'stickers'
  | 'history'
  | 'margin'
  | 'comments'
  | 'share'
  | 'collaborators'
  | 'chat';

type SplitPaneMode =
  | 'none'
  | 'wiki'
  | 'compare'
  | 'timeline'
  | 'reference'
  | 'feedback';

interface EditorWorkspaceProps {
  document: WritingDocument;
  initialSectionId?: string | null;
  drafts: DocumentDraft[];
  comments: DocumentComment[];
  versions: DocumentVersion[];
  chatMessages: DocumentChatMessage[];
  stickers: CustomSticker[];
  cards: StoryCard[];
  moodboardItems: MoodboardItem[];
  timelineEvents: TimelineEvent[];
  currentUserId: string;
  currentUserName: string;
  isOnline: boolean;
  onBackToNotebook: () => void;
  onOpenSettings: () => void;
  onOpenFlipbook: () => void;
  onUpdateDocument: (updated: WritingDocument) => void;
  onTogglePublish?: (docId: string) => void | Promise<void>;
  onPublishNewEdition?: (docId: string) => void | Promise<void>;
  onCreateDraft: (title: string) => void;
  onUpdateDraft: (draft: DocumentDraft) => void;
  onAddComment: (payload: {
    quoteText: string;
    body: string;
    pageIndex: number;
    commentKind?: 'feedback' | 'suggestion' | 'private-note';
    suggestedText?: string;
    isPrivate?: boolean;
    sectionId?: string;
    sectionTitle?: string;
  }) => void;
  onUpdateComment?: (comment: DocumentComment) => void;
  onReplyComment: (commentId: string, body: string) => void;
  onResolveComment: (commentId: string) => void;
  onSaveVersion: (label: string) => void;
  onRestoreVersion: (version: DocumentVersion) => void;
  onSendChat: (text: string) => void;
  onSaveCustomSticker: (sticker: CustomSticker) => void;
  onAddCard: (card: StoryCard) => void;
  onAddTimelineEvent: (ev: TimelineEvent) => void;
  onUpdateTimelineEvent: (ev: TimelineEvent) => void;
  onDeleteTimelineEvent: (id: string) => void;
  onOpenWikiCardInStudio?: (cardId: string) => void;
  onOpenStoryBible?: (tab: StoryBibleTab, cardId?: string) => void;
  onShareExcerptToForum?: (payload: { title: string; body: string }) => void;
  customization?: NotebookCustomization;
  activeCustomFont?: CustomFontAsset | null;
  customDictionary?: DictionaryEntry[];
  onAddDictionaryWord?: (word: string, category?: DictionaryEntry['category']) => void;
  extrasEnabled?: boolean;
  onOpenIndieStudio?: () => void;
  onBookLinkShared?: (docId: string) => void;
  onSyncRestrictedInvite?: (
    doc: WritingDocument,
    code: string,
    label?: string,
    options?: { expiresInDays?: number; role?: BetaReaderInvite['role'] }
  ) => void;
  onRevokeRestrictedInvite?: (code: string) => void;
  allDocuments?: WritingDocument[];
  onSelectDocument?: (docId: string) => void;
  onCreateDocument?: () => void;
  onDeleteDocument?: (docId: string) => void;
  onUpdateCard?: (card: StoryCard) => void;
  onTypingActivity?: () => void;
  bonfireMode?: 'closed' | 'docked' | 'fullscreen';
  bonfireBadge?: BonfireSprintBadgeState | null;
  onToggleBonfire?: () => void;
  onPreviewBookLink?: (doc: WritingDocument) => void;
  theme?: AppTheme;
  onToggleTheme?: () => void;
  isSignedIn?: boolean;
  onSignIn?: () => void;
  onSignOut?: () => void;
}

const MOOD_OPTIONS: { id: WritingMood; label: string; hint: string }[] = [
  { id: 'novel', label: 'Novel', hint: 'Book manuscript' },
  { id: 'zine', label: 'Zine', hint: 'Editorial spread' },
  { id: 'letter', label: 'Letter', hint: 'Stationery post' },
  { id: 'diary', label: 'Diary', hint: 'Ruled journal' },
  { id: 'casual', label: 'Note', hint: 'Open scratchpad' },
];

export const EditorWorkspace: React.FC<EditorWorkspaceProps> = ({
  document: docItem,
  initialSectionId,
  drafts,
  comments,
  versions,
  chatMessages,
  stickers,
  cards,
  moodboardItems,
  timelineEvents,
  currentUserId,
  currentUserName,
  isOnline,
  onBackToNotebook,
  onOpenSettings,
  onOpenFlipbook,
  onUpdateDocument,
  onTogglePublish,
  onPublishNewEdition,
  onCreateDraft,
  onUpdateDraft,
  onAddComment,
  onUpdateComment,
  onReplyComment,
  onResolveComment,
  onSaveVersion,
  onRestoreVersion,
  onSendChat,
  onSaveCustomSticker,
  onAddCard,
  onAddTimelineEvent,
  onUpdateTimelineEvent,
  onDeleteTimelineEvent,
  onOpenWikiCardInStudio,
  onOpenStoryBible,
  onShareExcerptToForum,
  customization = DEFAULT_CUSTOMIZATION,
  activeCustomFont = null,
  customDictionary = [],
  onAddDictionaryWord,
  onOpenIndieStudio,
  onBookLinkShared,
  onSyncRestrictedInvite,
  onRevokeRestrictedInvite,
  allDocuments = [],
  onSelectDocument,
  onCreateDocument,
  onDeleteDocument,
  onUpdateCard,
  onTypingActivity,
  bonfireMode = 'closed',
  bonfireBadge = null,
  onToggleBonfire,
  onPreviewBookLink,
  theme = 'autumn-folio',
  onToggleTheme,
  isSignedIn = false,
  onSignIn,
  onSignOut,
}) => {
  const sections = useMemo(() => ensureManuscriptSections(docItem), [docItem]);
  const [activeSectionId, setActiveSectionId] = useState<string>(
    initialSectionId && sections.some((s) => s.id === initialSectionId)
      ? initialSectionId
      : sections[0]?.id || ''
  );
  const [continuousReaderMode, setContinuousReaderMode] = useState(false);
  const [dragSectionId, setDragSectionId] = useState<string | null>(null);
  const [dragOverSectionId, setDragOverSectionId] = useState<string | null>(null);
  const [showAddSectionMenu, setShowAddSectionMenu] = useState(false);

  // Split-screen companion workspace
  const [splitMode, setSplitMode] = useState<SplitPaneMode>('none');
  const [splitPercent, setSplitPercent] = useState(56);
  const [referenceSectionId, setReferenceSectionId] = useState<string>(
    sections[1]?.id || sections[0]?.id || ''
  );
  const [focusedWikiCardId, setFocusedWikiCardId] = useState<string | null>(null);
  const [betaPreviewMode, setBetaPreviewMode] = useState(false);
  const [showStoryBibleDrawer, setShowStoryBibleDrawer] = useState(false);
  const [showMarginRail, setShowMarginRail] = useState(true);
  const [marginDraftsByPage, setMarginDraftsByPage] = useState<Record<number, string>>({});
  const [editingMarginNoteId, setEditingMarginNoteId] = useState<string | null>(null);
  const [editingMarginNoteText, setEditingMarginNoteText] = useState('');
  const [editingMarginPageNum, setEditingMarginPageNum] = useState<number>(1);
  const [visualPageCount, setVisualPageCount] = useState(1);
  const [activeVisualPage, setActiveVisualPage] = useState(1);
  const [expandedMarginPage, setExpandedMarginPage] = useState<number | null>(null);
  const pageStackRef = useRef<HTMLDivElement | null>(null);
  const paginationRafRef = useRef<number | null>(null);
  const scrollSyncRafRef = useRef<number | null>(null);
  const [storyBibleTab, setStoryBibleTab] = useState<StoryBibleTab>('wiki');
  const [storyBibleCardId, setStoryBibleCardId] = useState<string | null>(null);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [quickPeekCard, setQuickPeekCard] = useState<StoryCard | null>(null);
  const [editorToast, setEditorToast] = useState<string | null>(null);

  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);
  const [quietMode, setQuietMode] = useState(false);
  const [rightTool, setRightTool] = useState<RightTool>('menu');
  const [draftsExpanded, setDraftsExpanded] = useState(true);
  const [zoomPercent, setZoomPercent] = useState(100);

  // Top popovers & More menu
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showFormattingBar, setShowFormattingBar] = useState(true);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const [showGoalPopover, setShowGoalPopover] = useState(false);
  const [showTimerPopover, setShowTimerPopover] = useState(false);
  const [showBellPopover, setShowBellPopover] = useState(false);
  const [showMusicPopover, setShowMusicPopover] = useState(false);
  const [showCardsDrawer, setShowCardsDrawer] = useState(false);
  const [showDocMenu, setShowDocMenu] = useState(false);
  const [showStickerStudio, setShowStickerStudio] = useState(false);
  const [showCoverStudio, setShowCoverStudio] = useState(false);
  const [musicActive, setMusicActive] = useState(false);
  const [musicLabel, setMusicLabel] = useState('Writing Music Player');

  // Variable writing sprint timer
  const [timerMode, setTimerMode] = useState<'countdown' | 'stopwatch'>('countdown');
  const [configuredMinutes, setConfiguredMinutes] = useState(25);
  const [configuredSeconds, setConfiguredSeconds] = useState(0);
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerChime, setTimerChime] = useState(true);
  const [timerCompleted, setTimerCompleted] = useState(false);

  // Formatting popovers
  const [showColorMenu, setShowColorMenu] = useState(false);
  const [showHighlightMenu, setShowHighlightMenu] = useState(false);

  // Selection comment anchor
  const [selectionQuote, setSelectionQuote] = useState('');
  const [selectionRect, setSelectionRect] = useState<{ top: number; left: number } | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Find & Replace
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [matchCase, setMatchCase] = useState(false);

  // Version / Chat / Collaborator inputs
  const [versionLabel, setVersionLabel] = useState('');
  const [chatText, setChatText] = useState('');
  const [collabUidInput, setCollabUidInput] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [addingQuickNote, setAddingQuickNote] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteRole, setNewNoteRole] = useState('');
  const [newNoteBody, setNewNoteBody] = useState('');
  const [editingPeekNotes, setEditingPeekNotes] = useState(false);
  const [peekNotesDraft, setPeekNotesDraft] = useState('');

  const editorRef = useRef<HTMLDivElement | null>(null);
  const editorScrollRef = useRef<HTMLDivElement | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const ambientEngineRef = useRef<AmbientSoundEngine | null>(null);

  const writingRoom: WritingRoomConfig = useMemo(
    () => ({ ...DEFAULT_WRITING_ROOM, ...(docItem.writingRoom || {}) }),
    [docItem.writingRoom]
  );

  const activeSection = useMemo(
    () => sections.find((s) => s.id === activeSectionId) || sections[0],
    [activeSectionId, sections]
  );

  const activeDraft = useMemo(
    () => (activeDraftId ? drafts.find((d) => d.id === activeDraftId) || null : null),
    [activeDraftId, drafts]
  );

  const activeHtml = activeDraft
    ? activeDraft.contentHtml
    : activeSection
    ? activeSection.contentHtml
    : docItem.contentHtml;

  const totalManuscriptStats = useMemo(() => compileManuscriptStats(sections), [sections]);
  const activeWordCount = activeDraft
    ? activeDraft.wordCount
    : activeSection
    ? activeSection.wordCount
    : docItem.wordCount;

  const mentionedWikiCards = useMemo(
    () => detectMentionedWikiCards(activeHtml, cards),
    [activeHtml, cards]
  );

  const pushToast = (msg: string) => {
    setEditorToast(msg);
    window.setTimeout(() => setEditorToast(null), 2400);
  };

  // Sync active section when doc or initialSectionId changes
  useEffect(() => {
    if (initialSectionId && sections.some((s) => s.id === initialSectionId)) {
      setActiveSectionId(initialSectionId);
      setContinuousReaderMode(false);
    } else if (!sections.some((s) => s.id === activeSectionId) && sections[0]) {
      setActiveSectionId(sections[0].id);
    }
  }, [docItem.id, initialSectionId]);

  // Ambient Soundscape sync for this project's Writing Room
  useEffect(() => {
    if (!ambientEngineRef.current) {
      ambientEngineRef.current = new AmbientSoundEngine();
    }
    ambientEngineRef.current.play(writingRoom.ambientSound, writingRoom.ambientVolume);
    return () => {
      ambientEngineRef.current?.stop();
    };
  }, [writingRoom.ambientSound, writingRoom.ambientVolume]);

  // Keyboard shortcut: Escape exits Focus Mode or closes popovers
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showMoreMenu) setShowMoreMenu(false);
        if (showGoalPopover) setShowGoalPopover(false);
        if (showTimerPopover) setShowTimerPopover(false);
        if (showBellPopover) setShowBellPopover(false);
        if (quietMode) setQuietMode(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (showMoreMenu && moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [quietMode, showMoreMenu, showGoalPopover, showTimerPopover, showBellPopover]);

  // Sync contentEditable when switching doc/section/draft
  useEffect(() => {
    const safeActiveHtml = sanitizeRichHtml(activeHtml || '<p></p>');
    if (editorRef.current && editorRef.current.innerHTML !== safeActiveHtml) {
      editorRef.current.innerHTML = safeActiveHtml || '<p></p>';
    }
    setActiveVisualPage(1);
    setExpandedMarginPage(null);
    setEditingMarginNoteId(null);
    setEditingMarginNoteText('');
  }, [docItem.id, activeDraftId, activeSection?.id, continuousReaderMode]);

  const playSprintChime = useCallback(() => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(528, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.18);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.16, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.15);
      window.setTimeout(() => {
        void ctx.close().catch(() => {});
      }, 1300);
    } catch {
      // Audio playback blocked or unavailable
    }
  }, []);

  // Writing sprint timer tick
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (timerMode === 'stopwatch') {
          return prev + 1;
        }
        if (prev <= 1) {
          setTimerRunning(false);
          setTimerCompleted(true);
          if (timerChime) playSprintChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [playSprintChime, timerChime, timerMode, timerRunning]);

  const applyCustomDuration = (mins: number, secs: number) => {
    const safeM = Math.max(0, Math.min(180, Math.floor(mins) || 0));
    const safeS = Math.max(0, Math.min(59, Math.floor(secs) || 0));
    const total = safeM * 60 + safeS;
    setConfiguredMinutes(safeM);
    setConfiguredSeconds(safeS);
    setTimerRunning(false);
    setTimerCompleted(false);
    setTimerMode('countdown');
    setTimerSeconds(total > 0 ? total : 60);
    if (total === 0) setConfiguredMinutes(1);
  };

  const formatTimer = (sec: number) => {
    const total = Math.max(0, Math.floor(sec));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60)
      .toString()
      .padStart(2, '0');
    const s = (total % 60).toString().padStart(2, '0');
    return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
  };

  const commitSections = (nextSections: ManuscriptSection[], extraPatch?: Partial<WritingDocument>) => {
    const compiled = compileManuscriptStats(nextSections);
    onUpdateDocument({
      ...docItem,
      ...extraPatch,
      sections: nextSections,
      contentHtml: compiled.compiledHtml || nextSections[0]?.contentHtml || docItem.contentHtml,
      wordCount: compiled.totalWords,
      updatedAt: Date.now(),
    });
  };

  const handleAddSection = (kind: ManuscriptSectionKind) => {
    const countOfKind = sections.filter((s) => s.kind === kind).length + 1;
    const defaultTitle =
      kind === 'chapter'
        ? `Chapter ${countOfKind}`
        : kind === 'scene'
        ? `Scene ${countOfKind}`
        : kind === 'research'
        ? `Research Note ${countOfKind}`
        : `Author Note ${countOfKind}`;
    const nextSec: ManuscriptSection = {
      id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      kind,
      title: defaultTitle,
      summary: '',
      status: 'draft',
      contentHtml:
        kind === 'chapter' || kind === 'scene'
          ? `<h1>${defaultTitle}</h1><p></p>`
          : '<p></p>',
      wordCount: kind === 'chapter' || kind === 'scene' ? 2 : 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    const nextSections = [...sections, nextSec];
    commitSections(nextSections);
    setActiveDraftId(null);
    setActiveSectionId(nextSec.id);
    setContinuousReaderMode(false);
    setShowAddSectionMenu(false);
    pushToast(`Added ${defaultTitle}`);
  };

  const handleDeleteSection = (secId: string) => {
    if (sections.length <= 1) return;
    const nextSections = sections.filter((s) => s.id !== secId);
    commitSections(nextSections);
    if (activeSectionId === secId && nextSections[0]) {
      setActiveSectionId(nextSections[0].id);
    }
  };

  const handleReorderSection = (sourceId: string, targetId: string) => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    const fromIdx = sections.findIndex((s) => s.id === sourceId);
    const toIdx = sections.findIndex((s) => s.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const next = [...sections];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    commitSections(next);
  };

  const handleSaveCutting = (text: string, reason = '') => {
    const clean = text.trim();
    if (!clean) return;
    const item: CutParagraphItem = {
      id: `cut-${Date.now()}`,
      sectionId: activeSection?.id,
      sectionTitle: activeSection?.title || docItem.title,
      text: clean,
      reason: reason.trim() || undefined,
      savedAt: Date.now(),
    };
    onUpdateDocument({
      ...docItem,
      cuttings: [item, ...(docItem.cuttings || [])],
      updatedAt: Date.now(),
    });
    pushToast('Saved paragraph to Cuttings Archive');
  };

  const handleDeleteCutting = (cuttingId: string) => {
    onUpdateDocument({
      ...docItem,
      cuttings: (docItem.cuttings || []).filter((c) => c.id !== cuttingId),
      updatedAt: Date.now(),
    });
  };

  const handleMergeParagraphIntoCurrent = (paragraphText: string) => {
    const nextHtml = sanitizeRichHtml(appendParagraphHtml(activeHtml, paragraphText));
    if (editorRef.current) {
      editorRef.current.innerHTML = nextHtml;
    }
    if (activeDraft) {
      onUpdateDraft({
        ...activeDraft,
        contentHtml: nextHtml,
        wordCount: countWordsFromHtml(nextHtml),
        updatedAt: Date.now(),
      });
    } else if (activeSection) {
      const nextSections = sections.map((s) =>
        s.id === activeSection.id
          ? { ...s, contentHtml: nextHtml, wordCount: countWordsFromHtml(nextHtml), updatedAt: Date.now() }
          : s
      );
      commitSections(nextSections);
    }
    pushToast('Merged paragraph into current chapter');
  };

  const handleRestoreWholeHtml = (html: string, label: string) => {
    const safeHtml = sanitizeRichHtml(html);
    if (editorRef.current) {
      editorRef.current.innerHTML = safeHtml;
    }
    if (activeDraft) {
      onUpdateDraft({
        ...activeDraft,
        contentHtml: safeHtml,
        wordCount: countWordsFromHtml(safeHtml),
        updatedAt: Date.now(),
      });
    } else if (activeSection) {
      const nextSections = sections.map((s) =>
        s.id === activeSection.id
          ? { ...s, contentHtml: safeHtml, wordCount: countWordsFromHtml(safeHtml), updatedAt: Date.now() }
          : s
      );
      commitSections(nextSections);
    }
    pushToast(`Restored "${label}"`);
  };

  const handleAcceptSuggestion = (comment: DocumentComment) => {
    if (!comment.suggestedText) return;
    let nextHtml = activeHtml;
    if (comment.quoteText && nextHtml.includes(comment.quoteText)) {
      handleSaveCutting(comment.quoteText, `Replaced by accepted suggestion from ${comment.authorName}`);
      nextHtml = nextHtml.replace(comment.quoteText, escapeHtmlText(comment.suggestedText));
    } else {
      nextHtml = appendParagraphHtml(nextHtml, comment.suggestedText);
    }
    const safeNextHtml = sanitizeRichHtml(nextHtml);
    if (editorRef.current) {
      editorRef.current.innerHTML = safeNextHtml;
    }
    nextHtml = safeNextHtml;
    if (activeSection && !activeDraft) {
      const nextSections = sections.map((s) =>
        s.id === activeSection.id
          ? { ...s, contentHtml: nextHtml, wordCount: countWordsFromHtml(nextHtml), updatedAt: Date.now() }
          : s
      );
      commitSections(nextSections);
    } else if (activeDraft) {
      onUpdateDraft({
        ...activeDraft,
        contentHtml: nextHtml,
        wordCount: countWordsFromHtml(nextHtml),
        updatedAt: Date.now(),
      });
    }
    onUpdateComment?.({
      ...comment,
      suggestionStatus: 'accepted',
      resolved: true,
      updatedAt: Date.now(),
    });
    pushToast('Accepted suggestion — original line kept in Cuttings');
  };

  const handleStartSplitResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const container = splitContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const onMove = (ev: PointerEvent) => {
      const pct = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 100;
      setSplitPercent(Math.max(34, Math.min(72, Math.round(pct))));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const editorSurfaceWrapRef = useRef<HTMLDivElement | null>(null);
  const [mentionCaretPos, setMentionCaretPos] = useState<{ top: number; left: number } | null>(null);
  const [mentionActiveIdx, setMentionActiveIdx] = useState(0);

  const mentionMatches = useMemo(
    () => (mentionQuery !== null ? filterMentionCards(cards, mentionQuery) : []),
    [cards, mentionQuery]
  );

  useEffect(() => {
    setMentionActiveIdx(0);
  }, [mentionQuery, mentionMatches.length]);

  const measureCaretPosition = (): { top: number; left: number } | null => {
    const sel = window.getSelection();
    const wrap = editorSurfaceWrapRef.current;
    if (!sel || sel.rangeCount === 0 || !wrap) return null;
    const range = sel.getRangeAt(0).cloneRange();
    range.collapse(true);
    let rect = range.getBoundingClientRect();
    if ((!rect || (rect.width === 0 && rect.height === 0 && rect.top === 0 && rect.left === 0)) && range.getClientRects().length > 0) {
      rect = range.getClientRects()[0];
    }
    const wrapRect = wrap.getBoundingClientRect();
    if (!rect || (rect.top === 0 && rect.left === 0)) {
      return { top: 44, left: 0 };
    }
    const rawTop = rect.bottom - wrapRect.top + 8;
    const rawLeft = rect.left - wrapRect.left;
    const maxLeft = Math.max(0, wrapRect.width - 280);
    return {
      top: Math.max(8, Math.round(rawTop)),
      left: Math.max(0, Math.min(Math.round(rawLeft), Math.round(maxLeft))),
    };
  };

  const detectCaretMention = () => {
    const sel = window.getSelection();
    if (!sel || !sel.isCollapsed || !editorRef.current) {
      setMentionQuery(null);
      setMentionCaretPos(null);
      return;
    }
    const anchor = sel.anchorNode;
    if (!anchor || !editorRef.current.contains(anchor)) {
      setMentionQuery(null);
      setMentionCaretPos(null);
      return;
    }
    if (anchor.nodeType === Node.TEXT_NODE) {
      const beforeCaret = (anchor.textContent || '').slice(0, sel.anchorOffset);
      const found = extractMentionQuery(beforeCaret);
      if (found) {
        setMentionQuery(found.query);
        setMentionCaretPos(measureCaretPosition());
      } else {
        setMentionQuery(null);
        setMentionCaretPos(null);
      }
    } else {
      setMentionQuery(null);
      setMentionCaretPos(null);
    }
  };

  const handleInsertMentionCard = (card: StoryCard, replaceTrailingQuery = false) => {
    if (!editorRef.current || betaPreviewMode) return;
    editorRef.current.focus();
    const sel = window.getSelection();
    if (replaceTrailingQuery && sel && sel.isCollapsed && sel.anchorNode?.nodeType === Node.TEXT_NODE) {
      const textNode = sel.anchorNode as Text;
      const before = (textNode.textContent || '').slice(0, sel.anchorOffset);
      const match = before.match(/(^|[\s(>])@([a-zA-Z0-9' -]{0,28})$/);
      if (match) {
        const atIndex = before.lastIndexOf('@');
        const range = window.document.createRange();
        range.setStart(textNode, atIndex);
        range.setEnd(textNode, sel.anchorOffset);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
    const safeId = escapeHtmlText(card.id);
    const safeTitle = escapeHtmlText(card.title);
    const safeKind = escapeHtmlText(card.cardType || 'entry');
    window.document.execCommand(
      'insertHTML',
      false,
      `<span class="october-mention-token" data-card-id="${safeId}" title="Story Bible · ${safeKind}">@${safeTitle}</span>&nbsp;`
    );
    setMentionQuery(null);
    setMentionCaretPos(null);
    handleContentInput();
  };

  const syncFocusedParagraph = useCallback((shouldCenterScroll = false) => {
    const root = editorRef.current;
    if (!root) return;
    const children = Array.from(root.children) as HTMLElement[];
    if (!quietMode) {
      children.forEach((el) => el.classList.remove('october-focus-active'));
      return;
    }
    const sel = window.getSelection();
    let activeBlock: HTMLElement | null = null;
    if (sel && sel.rangeCount > 0 && root.contains(sel.anchorNode)) {
      let node: Node | null = sel.anchorNode;
      while (node && node.parentNode !== root) {
        node = node.parentNode;
      }
      if (node && node instanceof HTMLElement && node.parentNode === root) {
        activeBlock = node;
      }
    }
    if (!activeBlock && children.length > 0) {
      activeBlock = children[0];
    }
    children.forEach((el) => {
      if (el === activeBlock) {
        el.classList.add('october-focus-active');
      } else {
        el.classList.remove('october-focus-active');
      }
    });

    // Typewriter Scroll: gently keep the active paragraph / caret centered vertically
    if (shouldCenterScroll && activeBlock && editorScrollRef.current) {
      const container = editorScrollRef.current;
      const containerRect = container.getBoundingClientRect();
      let activeRect = activeBlock.getBoundingClientRect();
      if (sel && sel.rangeCount > 0 && root.contains(sel.anchorNode)) {
        const rangeRect = sel.getRangeAt(0).getBoundingClientRect();
        if (rangeRect.height > 0) {
          activeRect = rangeRect;
        }
      }
      const nextTop = computeTypewriterScrollTop({
        currentScrollTop: container.scrollTop,
        activeRectTop: activeRect.top,
        activeRectHeight: activeRect.height,
        containerRectTop: containerRect.top,
        containerHeight: containerRect.height,
      });
      if (nextTop !== null) {
        const prefersReduced =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        container.scrollTo({
          top: nextTop,
          behavior: prefersReduced ? 'auto' : 'smooth',
        });
      }
    }
  }, [quietMode]);

  const recomputePagination = useCallback(() => {
    const editor = editorRef.current;
    const stack = pageStackRef.current;
    if (!editor || !stack || continuousReaderMode) return;

    const scale = Math.max(0.5, zoomPercent / 100);
    const children = Array.from(editor.children) as HTMLElement[];

    // Clear previous runtime page-push offsets (never persisted into saved HTML)
    for (const el of children) {
      if (el.dataset.pagePush) {
        el.style.marginTop = '';
        delete el.dataset.pagePush;
      }
    }

    const stackTop = stack.getBoundingClientRect().top;
    let maxPageIndex = 0;
    let pendingForcedPage: number | null = null;

    for (let i = 0; i < children.length; i++) {
      const el = children[i];
      const rect = el.getBoundingClientRect();
      const elTop = (rect.top - stackTop) / scale;
      const elHeight = rect.height / scale;

      if (el.matches('hr.october-page-break, hr[data-page-break="true"]')) {
        const hrPage = Math.max(0, Math.floor(Math.max(0, elTop) / DOC_PAGE_STRIDE_PX));
        pendingForcedPage = hrPage + 1;
        maxPageIndex = Math.max(maxPageIndex, hrPage + 1);
        continue;
      }

      const currentPage = Math.max(0, Math.floor(Math.max(0, elTop) / DOC_PAGE_STRIDE_PX));
      const pageTopUsable = currentPage * DOC_PAGE_STRIDE_PX + DOC_PAGE_MARGIN_TOP_PX;
      const pageBottomUsable =
        currentPage * DOC_PAGE_STRIDE_PX + (DOC_PAGE_HEIGHT_PX - DOC_PAGE_MARGIN_BOTTOM_PX);

      if (pendingForcedPage !== null) {
        const targetPage = Math.max(pendingForcedPage, currentPage);
        const targetTop = targetPage * DOC_PAGE_STRIDE_PX + DOC_PAGE_MARGIN_TOP_PX;
        const push = Math.max(0, Math.round(targetTop - elTop));
        if (push > 0) {
          el.style.marginTop = `${push}px`;
          el.dataset.pagePush = String(targetPage + 1);
        }
        pendingForcedPage = null;
        const afterRect = el.getBoundingClientRect();
        const afterBottom = (afterRect.bottom - stackTop) / scale;
        const endPage = Math.max(
          targetPage,
          Math.floor(Math.max(0, afterBottom - 1) / DOC_PAGE_STRIDE_PX)
        );
        maxPageIndex = Math.max(maxPageIndex, endPage);
        continue;
      }

      const inTopGap = elTop < pageTopUsable - 1;
      const pastBottomUsable =
        elTop >= pageBottomUsable - 1 ||
        (elTop + elHeight > pageBottomUsable && elTop > pageTopUsable + 4);

      if (inTopGap || pastBottomUsable) {
        const targetPage = inTopGap ? currentPage : currentPage + 1;
        const targetTop = targetPage * DOC_PAGE_STRIDE_PX + DOC_PAGE_MARGIN_TOP_PX;
        const push = Math.max(0, Math.round(targetTop - elTop));
        if (push > 0) {
          el.style.marginTop = `${push}px`;
          el.dataset.pagePush = String(targetPage + 1);
        }
        const afterRect = el.getBoundingClientRect();
        const afterBottom = (afterRect.bottom - stackTop) / scale;
        const endPage = Math.max(
          targetPage,
          Math.floor(Math.max(0, afterBottom - 1) / DOC_PAGE_STRIDE_PX)
        );
        maxPageIndex = Math.max(maxPageIndex, endPage);
      } else {
        const endPage = Math.max(
          currentPage,
          Math.floor(Math.max(0, elTop + elHeight - 1) / DOC_PAGE_STRIDE_PX)
        );
        maxPageIndex = Math.max(maxPageIndex, endPage);
      }
    }

    // Fallback for bare text nodes or images extending below the last block
    const editorRect = editor.getBoundingClientRect();
    const editorBottom = (editorRect.bottom - stackTop) / scale;
    if (editorBottom > DOC_PAGE_HEIGHT_PX - 12) {
      maxPageIndex = Math.max(
        maxPageIndex,
        Math.floor(Math.max(0, editorBottom - 1) / DOC_PAGE_STRIDE_PX)
      );
    }

    const nextPageCount = Math.max(1, maxPageIndex + 1);
    setVisualPageCount((prev) => (prev === nextPageCount ? prev : nextPageCount));
    setActiveVisualPage((prev) => (prev > nextPageCount ? nextPageCount : prev));
  }, [continuousReaderMode, zoomPercent]);

  const schedulePagination = useCallback(() => {
    if (paginationRafRef.current !== null) {
      window.cancelAnimationFrame(paginationRafRef.current);
    }
    paginationRafRef.current = window.requestAnimationFrame(() => {
      paginationRafRef.current = null;
      recomputePagination();
    });
  }, [recomputePagination]);

  const syncActiveVisualPageFromCaret = useCallback(() => {
    const editor = editorRef.current;
    const stack = pageStackRef.current;
    if (!editor || !stack || continuousReaderMode) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !sel.anchorNode || !editor.contains(sel.anchorNode)) {
      return;
    }
    const range = sel.getRangeAt(0).cloneRange();
    range.collapse(true);
    let rect = range.getBoundingClientRect();
    if (rect.height === 0 && rect.top === 0) {
      const anchorEl =
        sel.anchorNode.nodeType === Node.ELEMENT_NODE
          ? (sel.anchorNode as HTMLElement)
          : sel.anchorNode.parentElement;
      if (anchorEl && editor.contains(anchorEl)) {
        rect = anchorEl.getBoundingClientRect();
      }
    }
    if (rect.top === 0 && rect.bottom === 0) return;
    const scale = Math.max(0.5, zoomPercent / 100);
    const yInStack = (rect.top - stack.getBoundingClientRect().top) / scale;
    const pageNum = getVisualPageForY(yInStack, visualPageCount);
    setActiveVisualPage((prev) => (prev === pageNum ? prev : pageNum));
  }, [continuousReaderMode, zoomPercent, visualPageCount]);

  const scrollToVisualPage = useCallback(
    (pageNum: number) => {
      const clamped = Math.max(1, Math.min(visualPageCount, Math.floor(pageNum)));
      setActiveVisualPage(clamped);
      const container = editorScrollRef.current;
      if (!container) return;
      const scale = Math.max(0.5, zoomPercent / 100);
      const targetTop = Math.max(0, getVisualPageTopY(clamped) * scale);
      const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      container.scrollTo({
        top: targetTop,
        behavior: prefersReduced ? 'auto' : 'smooth',
      });
    },
    [visualPageCount, zoomPercent]
  );

  const handleEditorScroll = useCallback(() => {
    if (continuousReaderMode) return;
    if (scrollSyncRafRef.current !== null) return;
    scrollSyncRafRef.current = window.requestAnimationFrame(() => {
      scrollSyncRafRef.current = null;
      const container = editorScrollRef.current;
      const stack = pageStackRef.current;
      if (!container || !stack) return;
      const scale = Math.max(0.5, zoomPercent / 100);
      const containerRect = container.getBoundingClientRect();
      const stackRect = stack.getBoundingClientRect();
      const probeY = (containerRect.top + containerRect.height * 0.28 - stackRect.top) / scale;
      const pageNum = getVisualPageForY(probeY, visualPageCount);
      setActiveVisualPage((prev) => (prev === pageNum ? prev : pageNum));
    });
  }, [continuousReaderMode, zoomPercent, visualPageCount]);

  useEffect(() => {
    schedulePagination();
    return () => {
      if (paginationRafRef.current !== null) {
        window.cancelAnimationFrame(paginationRafRef.current);
        paginationRafRef.current = null;
      }
    };
  }, [
    schedulePagination,
    docItem.id,
    activeDraftId,
    activeSection?.id,
    continuousReaderMode,
    writingRoom.fontSizePx,
    writingRoom.lineHeight,
    writingRoom.typography,
    customization.measureWidth,
    customization.typography,
    docItem.mood,
    leftOpen,
    rightOpen,
    showMarginRail,
    splitMode,
  ]);

  useEffect(() => {
    const stack = pageStackRef.current;
    if (!stack || typeof ResizeObserver === 'undefined') return;
    let lastWidth = stack.getBoundingClientRect().width;
    const ro = new ResizeObserver((entries) => {
      const nextWidth = entries[0]?.contentRect.width ?? lastWidth;
      if (Math.abs(nextWidth - lastWidth) > 2) {
        lastWidth = nextWidth;
        schedulePagination();
      }
    });
    ro.observe(stack);
    return () => ro.disconnect();
  }, [schedulePagination, continuousReaderMode]);

  useEffect(() => {
    const onSelectionChange = () => {
      if (quietMode) syncFocusedParagraph(true);
      syncActiveVisualPageFromCaret();
    };
    if (quietMode) syncFocusedParagraph(true);
    window.document.addEventListener('selectionchange', onSelectionChange);
    return () => window.document.removeEventListener('selectionchange', onSelectionChange);
  }, [quietMode, syncFocusedParagraph, syncActiveVisualPageFromCaret, activeSectionId, activeDraftId]);

  const insertManualPageBreak = useCallback(() => {
    const editor = editorRef.current;
    if (!editor || betaPreviewMode) return;

    const sel = window.getSelection();
    const hadSelectionInEditor = Boolean(
      sel && sel.rangeCount > 0 && sel.anchorNode && editor.contains(sel.anchorNode)
    );
    if (!hadSelectionInEditor) {
      editor.focus();
    }

    const hr = window.document.createElement('hr');
    hr.className = 'october-page-break';
    hr.setAttribute('data-page-break', 'true');

    const nextP = window.document.createElement('p');
    nextP.appendChild(window.document.createElement('br'));

    let inserted = false;

    if (hadSelectionInEditor && sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      range.deleteContents();

      let block: Node | null = range.startContainer;
      while (block && block.parentNode !== editor) {
        block = block.parentNode;
      }

      if (block && block.nodeType === Node.ELEMENT_NODE && block.parentNode === editor) {
        const tailRange = window.document.createRange();
        tailRange.selectNodeContents(block);
        tailRange.setStart(range.endContainer, range.endOffset);
        const tailFrag = tailRange.extractContents();
        if (tailFrag.textContent && tailFrag.textContent.trim().length > 0) {
          nextP.innerHTML = '';
          nextP.appendChild(tailFrag);
        }
        if (block.textContent === '' && !(block as HTMLElement).querySelector('br, img')) {
          (block as HTMLElement).appendChild(window.document.createElement('br'));
        }
        block.parentNode.insertBefore(hr, block.nextSibling);
        block.parentNode.insertBefore(nextP, hr.nextSibling);
        inserted = true;
      }
    }

    if (!inserted) {
      editor.appendChild(hr);
      editor.appendChild(nextP);
    }

    if (sel) {
      const caretRange = window.document.createRange();
      caretRange.setStart(nextP, 0);
      caretRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(caretRange);
    }

    const html = sanitizeRichHtml(editor.innerHTML);
    const wc = countWordsFromHtml(html);
    if (activeDraft) {
      onUpdateDraft({
        ...activeDraft,
        contentHtml: html,
        wordCount: wc,
        updatedAt: Date.now(),
      });
    } else if (activeSection) {
      const nextSections = sections.map((s) =>
        s.id === activeSection.id
          ? { ...s, contentHtml: html, wordCount: wc, updatedAt: Date.now() }
          : s
      );
      commitSections(nextSections);
    } else {
      onUpdateDocument({
        ...docItem,
        contentHtml: html,
        wordCount: wc,
        updatedAt: Date.now(),
      });
    }

    window.requestAnimationFrame(() => {
      recomputePagination();
      const stack = pageStackRef.current;
      if (stack) {
        const scale = Math.max(0.5, zoomPercent / 100);
        const newY = (nextP.getBoundingClientRect().top - stack.getBoundingClientRect().top) / scale;
        const targetPage = Math.max(1, Math.floor(Math.max(0, newY) / DOC_PAGE_STRIDE_PX) + 1);
        setActiveVisualPage(targetPage);
        if (editorScrollRef.current) {
          editorScrollRef.current.scrollTo({
            top: Math.max(0, getVisualPageTopY(targetPage) * scale),
            behavior: 'smooth',
          });
        }
      }
    });
  }, [
    betaPreviewMode,
    activeDraft,
    activeSection,
    sections,
    docItem,
    onUpdateDraft,
    onUpdateDocument,
    recomputePagination,
    zoomPercent,
  ]);

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (mentionQuery !== null && mentionMatches.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionActiveIdx((i) => (i + 1) % mentionMatches.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionActiveIdx((i) => (i - 1 + mentionMatches.length) % mentionMatches.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const chosen = mentionMatches[mentionActiveIdx] || mentionMatches[0];
        if (chosen) handleInsertMentionCard(chosen, true);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setMentionQuery(null);
        setMentionCaretPos(null);
      }
    }

    // Google Docs shortcut: Ctrl+Enter / Cmd+Enter inserts a clean page break without a new heading
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      insertManualPageBreak();
      return;
    }

    // Backspace at the very start of a block following a manual page break removes the break cleanly
    if (e.key === 'Backspace' && !e.ctrlKey && !e.metaKey && !e.altKey && editorRef.current) {
      const sel = window.getSelection();
      if (sel && sel.isCollapsed && sel.rangeCount > 0 && editorRef.current.contains(sel.anchorNode)) {
        let block: Node | null = sel.anchorNode;
        while (block && block.parentNode !== editorRef.current) {
          block = block.parentNode;
        }
        if (block && block.nodeType === Node.ELEMENT_NODE) {
          const blockEl = block as HTMLElement;
          const prevEl = blockEl.previousElementSibling as HTMLElement | null;
          if (prevEl && prevEl.matches('hr.october-page-break, hr[data-page-break="true"]')) {
            const probeRange = window.document.createRange();
            probeRange.setStart(blockEl, 0);
            probeRange.setEnd(sel.anchorNode!, sel.anchorOffset);
            if (probeRange.toString().length === 0) {
              e.preventDefault();
              const beforeBreak = prevEl.previousElementSibling as HTMLElement | null;
              prevEl.remove();
              if (blockEl.textContent?.trim() === '' && beforeBreak) {
                blockEl.remove();
                const endRange = window.document.createRange();
                endRange.selectNodeContents(beforeBreak);
                endRange.collapse(false);
                sel.removeAllRanges();
                sel.addRange(endRange);
              }
              handleContentInput();
              return;
            }
          }
        }
      }
    }

    // Markdown block shortcuts on Space (# , ## , ### , > , - , * )
    if (e.key === ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const sel = window.getSelection();
      if (sel && sel.isCollapsed && sel.anchorNode && sel.anchorNode.nodeType === Node.TEXT_NODE) {
        const textBefore = (sel.anchorNode.textContent || '').slice(0, sel.anchorOffset);
        const shortcutMap: Record<string, { cmd: string; val?: string }> = {
          '#': { cmd: 'formatBlock', val: 'h1' },
          '##': { cmd: 'formatBlock', val: 'h2' },
          '###': { cmd: 'formatBlock', val: 'h3' },
          '>': { cmd: 'formatBlock', val: 'blockquote' },
          '-': { cmd: 'insertUnorderedList' },
          '*': { cmd: 'insertUnorderedList' },
        };
        const match = shortcutMap[textBefore];
        if (match) {
          e.preventDefault();
          const range = window.document.createRange();
          range.setStart(sel.anchorNode, 0);
          range.setEnd(sel.anchorNode, sel.anchorOffset);
          sel.removeAllRanges();
          sel.addRange(range);
          window.document.execCommand('delete', false);
          window.document.execCommand(match.cmd, false, match.val);
          handleContentInput();
        }
      }
    }
  };

  const openQuickPeekCard = (card: StoryCard) => {
    setQuickPeekCard(card);
    setPeekNotesDraft(card.notes || '');
    setEditingPeekNotes(false);
  };

  const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    syncFocusedParagraph(quietMode);
    const target = e.target as HTMLElement | null;
    const mentionEl = target?.closest?.('.october-mention-token') as HTMLElement | null;
    if (mentionEl) {
      const cardId = mentionEl.getAttribute('data-card-id');
      if (cardId) {
        const found = cards.find((c) => c.id === cardId);
        if (found) {
          openQuickPeekCard(found);
          return;
        }
      }
    }
    if (quickPeekCard) {
      setQuickPeekCard(null);
      setEditingPeekNotes(false);
    }
  };

  const handleEditorMouseOver = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    const mentionEl = target?.closest?.('.october-mention-token') as HTMLElement | null;
    if (!mentionEl) return;
    const cardId = mentionEl.getAttribute('data-card-id');
    if (!cardId || quickPeekCard?.id === cardId) return;
    const found = cards.find((c) => c.id === cardId);
    if (found) {
      openQuickPeekCard(found);
    }
  };

  const handleSaveQuickNote = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newNoteTitle.trim();
    if (!title) return;
    const now = Date.now();
    const created: StoryCard = {
      id: `note-${now}-${Math.random().toString(36).slice(2, 6)}`,
      ownerId: currentUserId,
      cardType: 'character',
      wikiCategory: 'character',
      title,
      subtitle: newNoteRole.trim(),
      notes: newNoteBody.trim(),
      traits: [],
      stats: [],
      accentHex: '#B84A24',
      linkedDocIds: [docItem.id],
      createdAt: now,
      updatedAt: now,
    };
    onAddCard(created);
    setNewNoteTitle('');
    setNewNoteRole('');
    setNewNoteBody('');
    setAddingQuickNote(false);
    openQuickPeekCard(created);
  };

  const handleContentInput = () => {
    if (!editorRef.current || betaPreviewMode) return;
    onTypingActivity?.();
    detectCaretMention();
    syncFocusedParagraph(true);
    schedulePagination();
    window.requestAnimationFrame(() => syncActiveVisualPageFromCaret());
    const html = sanitizeRichHtml(editorRef.current.innerHTML);
    const wc = countWordsFromHtml(html);
    if (activeDraft) {
      onUpdateDraft({
        ...activeDraft,
        contentHtml: html,
        wordCount: wc,
        updatedAt: Date.now(),
      });
    } else if (activeSection) {
      const nextSections = sections.map((s) =>
        s.id === activeSection.id
          ? { ...s, contentHtml: html, wordCount: wc, updatedAt: Date.now() }
          : s
      );
      commitSections(nextSections);
    } else {
      onUpdateDocument({
        ...docItem,
        contentHtml: html,
        wordCount: wc,
        updatedAt: Date.now(),
      });
    }
  };

  const execFormat = (command: string, value?: string) => {
    editorRef.current?.focus();
    window.document.execCommand(command, false, value);
    handleContentInput();
  };

  const handleInsertSpoiler = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const text = escapeHtmlText(sel.toString());
    const span = `<span class="october-spoiler" data-revealed="false" title="Click to reveal spoiler">${text}</span>`;
    window.document.execCommand('insertHTML', false, span);
    handleContentInput();
  };

  const handleInsertLink = () => {
    const sel = window.getSelection();
    const url = window.prompt('Enter link URL (https://...)');
    if (!url) return;
    if (sel && !sel.isCollapsed) {
      execFormat('createLink', url);
    } else {
      window.document.execCommand(
        'insertHTML',
        false,
        `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`
      );
      handleContentInput();
    }
  };

  const handleInsertImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        editorRef.current?.focus();
        window.document.execCommand(
          'insertHTML',
          false,
          `<img src="${reader.result}" alt="${file.name}" />`
        );
        handleContentInput();
      }
    };
    reader.readAsDataURL(file);
  };

  const handleEditorMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    // Toggle spoiler on click
    const target = e.target as HTMLElement;
    if (target?.classList?.contains('october-spoiler')) {
      const revealed = target.getAttribute('data-revealed') === 'true';
      target.setAttribute('data-revealed', revealed ? 'false' : 'true');
      handleContentInput();
      return;
    }

    const sel = window.getSelection();
    const text = sel?.toString().trim() || '';
    if (text.length > 1 && sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      setSelectionQuote(text.slice(0, 220));
      setSelectionRect({
        top: Math.max(64, rect.top - 44),
        left: Math.min(window.innerWidth - 180, Math.max(20, rect.left + rect.width / 2 - 70)),
      });
    } else {
      setSelectionRect(null);
    }
  };

  const handleStartCommentFromSelection = () => {
    if (selectionQuote) {
      // Highlight selection visually with Google-Docs style anchor
      window.document.execCommand(
        'insertHTML',
        false,
        `<span class="october-comment-anchor">${selectionQuote}</span>`
      );
      handleContentInput();
    }
    setRightOpen(true);
    setQuietMode(false);
    setRightTool('comments');
    setSelectionRect(null);
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim()) return;
    onAddComment({
      quoteText: selectionQuote,
      body: commentInput.trim(),
      pageIndex: -1,
    });
    setCommentInput('');
    setSelectionQuote('');
  };

  // Extract outline headings from HTML
  const outlineHeadings = useMemo(() => {
    const matches: { level: number; text: string }[] = [];
    const regex = /<h([1-3])[^>]*>(.*?)<\/h\1>/gi;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(activeHtml)) !== null) {
      const clean = m[2].replace(/<[^>]+>/g, '').trim();
      if (clean) matches.push({ level: Number(m[1]), text: clean });
    }
    return matches;
  }, [activeHtml]);

  // Spell, Readability & Custom Dictionary insights
  const spellInsights = useMemo(
    () => analyzeTextWithDictionary(activeHtml, customDictionary, cards),
    [activeHtml, customDictionary, cards]
  );

  const handleReplaceAll = () => {
    if (!findQuery) return;
    const flags = matchCase ? 'g' : 'gi';
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const safeReplacement = escapeHtmlText(replaceQuery);
    const nextHtml = sanitizeRichHtml(activeHtml.replace(new RegExp(escaped, flags), safeReplacement));
    if (editorRef.current) {
      editorRef.current.innerHTML = nextHtml;
    }
    handleContentInput();
  };

  const handlePlaceSticker = (stk: CustomSticker) => {
    const placement: StickerPlacement = {
      id: `sp-${Date.now()}`,
      stickerId: stk.id,
      name: stk.name,
      svgMarkup: stk.svgMarkup,
      xPercent: 72 + Math.round(Math.random() * 14),
      yPx: 40 + (docItem.stickers?.length || 0) * 65,
      scale: 1,
      rotation: Math.round((Math.random() - 0.5) * 14),
    };
    onUpdateDocument({
      ...docItem,
      stickers: [...(docItem.stickers || []), placement],
      updatedAt: Date.now(),
    });
  };

  const handleRemoveSticker = (placementId: string) => {
    onUpdateDocument({
      ...docItem,
      stickers: (docItem.stickers || []).filter((s) => s.id !== placementId),
      updatedAt: Date.now(),
    });
  };

  const handleExportMarkdown = () => {
    const plain = activeHtml
      .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n')
      .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n')
      .replace(/<blockquote[^>]*>(.*?)<\/blockquote>/gi, '> $1\n\n')
      .replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
      .replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n')
      .replace(/<[^>]+>/g, '');
    const blob = new Blob([plain], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = `${docItem.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyShareUrl = () => {
    const base = `${window.location.origin}/book/${encodeURIComponent(docItem.slug || docItem.id)}`;
    const url =
      docItem.publication?.visibility === 'restricted-link' && docItem.publication.restrictedCode
        ? `${base}?code=${encodeURIComponent(docItem.publication.restrictedCode)}`
        : base;
    void navigator.clipboard?.writeText(url);
    onBookLinkShared?.(docItem.id);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleMusicPlayingChange = useCallback((active: boolean, label: string) => {
    setMusicActive(active);
    setMusicLabel(label);
  }, []);

  const goalProgress = Math.min(
    100,
    Math.round((activeWordCount / Math.max(1, docItem.wordGoal || 500)) * 100)
  );

  const showLeft = leftOpen && !quietMode;
  const showRight = rightOpen && !quietMode;
  const showSplit = splitMode !== 'none' && !quietMode;

  const roomLighting = getWritingRoomLightingStyle(writingRoom.lighting);
  const roomTextureStyle = getWritingRoomTextureStyle(writingRoom.paperTexture);

  // Standard Google Docs US Letter width at 96 DPI (8.5in = 816px)
  const measureClass =
    customization.measureWidth === 'narrow'
      ? 'max-w-[740px]'
      : customization.measureWidth === 'wide'
      ? 'max-w-[960px]'
      : 'max-w-[816px]';

  const typoClass =
    writingRoom.typography === 'typewriter' || customization.typography === 'typewriter'
      ? 'font-mono-nums'
      : writingRoom.typography === 'sans' || customization.typography === 'sans'
      ? 'font-ui'
      : writingRoom.typography === 'garamond'
      ? 'font-engraved'
      : 'font-editorial';

  // Standard Google Docs US Letter length (11in = 1056px) with 1-inch desktop margins (96px horizontal, 72px vertical)
  const sheetSurfaceClass =
    'w-full rounded-2xl bg-[var(--bg-surface)] px-7 sm:px-14 md:px-[96px] py-10 sm:py-[72px] min-h-[1056px] shadow-[0_2px_22px_rgba(0,0,0,0.04)] dark:shadow-[0_6px_30px_rgba(0,0,0,0.34)] ring-1 ring-[var(--border-hairline)]';

  const storySections = sections.filter((s) => s.kind === 'chapter' || s.kind === 'scene');
  const researchSections = sections.filter((s) => s.kind === 'research' || s.kind === 'note');

  const fallbackPageId = sections[0]?.id || 'page-1';
  const currentSectionKey = activeDraft
    ? `draft:${activeDraft.id}`
    : activeSection?.id || fallbackPageId;
  const activePageIndex = Math.max(
    0,
    storySections.findIndex((s) => s.id === activeSection?.id)
  );
  const getVisualPageNotes = useCallback(
    (pageNum: number) =>
      getNotesForPage(
        docItem.marginNotes,
        buildVisualPageKey(currentSectionKey, pageNum),
        fallbackPageId
      ),
    [docItem.marginNotes, currentSectionKey, fallbackPageId]
  );
  const activePageMarginNotes = useMemo(
    () => getVisualPageNotes(activeVisualPage),
    [getVisualPageNotes, activeVisualPage]
  );
  const sectionMarginSummary = useMemo(
    () =>
      countNotesByVisualPage(
        docItem.marginNotes,
        currentSectionKey,
        fallbackPageId,
        visualPageCount
      ),
    [docItem.marginNotes, currentSectionKey, fallbackPageId, visualPageCount]
  );

  const handleAddPageMarginNote = (e?: React.FormEvent, targetPageNum: number = activeVisualPage) => {
    e?.preventDefault();
    const draft = (marginDraftsByPage[targetPageNum] || '').trim();
    if (!draft) return;
    const pageKey = buildVisualPageKey(currentSectionKey, targetPageNum);
    const nextRaw = addNoteToPage(docItem.marginNotes, pageKey, fallbackPageId, draft);
    onUpdateDocument({
      ...docItem,
      marginNotes: nextRaw,
      updatedAt: Date.now(),
    });
    setMarginDraftsByPage((prev) => ({ ...prev, [targetPageNum]: '' }));
    setExpandedMarginPage(targetPageNum);
  };

  const handleSaveEditedMarginNote = (noteId: string, targetPageNum: number = editingMarginPageNum) => {
    const pageKey = buildVisualPageKey(currentSectionKey, targetPageNum);
    const nextRaw = updateNoteOnPage(
      docItem.marginNotes,
      pageKey,
      fallbackPageId,
      noteId,
      editingMarginNoteText
    );
    onUpdateDocument({
      ...docItem,
      marginNotes: nextRaw,
      updatedAt: Date.now(),
    });
    setEditingMarginNoteId(null);
    setEditingMarginNoteText('');
  };

  const handleDeletePageMarginNote = (noteId: string, targetPageNum: number = activeVisualPage) => {
    const pageKey = buildVisualPageKey(currentSectionKey, targetPageNum);
    const nextRaw = deleteNoteFromPage(docItem.marginNotes, pageKey, fallbackPageId, noteId);
    onUpdateDocument({
      ...docItem,
      marginNotes: nextRaw,
      updatedAt: Date.now(),
    });
  };

  const showSideMarginRail = showMarginRail && !quietMode && !showSplit && !continuousReaderMode;

  return (
    <div className="flex-1 h-full flex overflow-hidden relative bg-[var(--bg-canvas)]">
      {/* LEFT STATIONERY EDGE RAIL (Books, Pages, and @notes) */}
      {showLeft && (
        <aside
          data-drafts-rail="true"
          className="w-[244px] shrink-0 h-full bg-[var(--bg-sidebar)] flex flex-col justify-between"
        >
          <div className="px-4 py-4 space-y-6 overflow-y-auto flex-1">
            {/* Wordmark */}
            <div className="flex items-baseline justify-between gap-2 pb-1">
              <span className="font-editorial text-lg tracking-tight text-[var(--text-primary)]">
                October
              </span>
              <span className="text-[11px] font-mono-nums text-[var(--text-muted)]">
                {isOnline ? 'Saved' : 'Offline'}
              </span>
            </div>

            {/* Books / Drafts Switcher */}
            {allDocuments.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Books
                  </span>
                  {onCreateDocument && (
                    <button
                      type="button"
                      onClick={onCreateDocument}
                      className="text-[11px] font-medium px-2 py-0.5 rounded-full text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/10 transition-colors"
                    >
                      + New
                    </button>
                  )}
                </div>
                <div className="space-y-1">
                  {allDocuments.map((d) => {
                    const isCurrent = d.id === docItem.id;
                    return (
                      <div
                        key={d.id}
                        className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl transition-colors ${
                          isCurrent
                            ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] font-medium'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/65 hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectDocument?.(d.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="text-xs truncate">{d.title || 'Untitled'}</p>
                          <p className="text-[10px] font-mono-nums opacity-70">
                            {d.wordCount}w
                          </p>
                        </button>
                        {allDocuments.length > 1 && onDeleteDocument && !isCurrent && (
                          <button
                            type="button"
                            onClick={() => onDeleteDocument(d.id)}
                            aria-label={`Delete ${d.title}`}
                            className="opacity-0 group-hover:opacity-100 text-[11px] text-[var(--text-muted)] hover:text-red-500 px-1"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Chapters & Live Paginated Pages */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Chapters ({storySections.length})
                </span>
                <button
                  type="button"
                  onClick={() => handleAddSection('chapter')}
                  className="text-[11px] font-medium px-2 py-0.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/10 transition-colors"
                >
                  + Chapter
                </button>
              </div>

              <div className="space-y-0.5">
                {storySections.map((sec) => {
                  const isActive = !continuousReaderMode && !activeDraftId && activeSection?.id === sec.id;
                  const isDropTarget = dragOverSectionId === sec.id && dragSectionId !== sec.id;
                  return (
                    <div key={sec.id} className="space-y-0.5">
                      <div
                        draggable
                        onDragStart={() => setDragSectionId(sec.id)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dragOverSectionId !== sec.id) setDragOverSectionId(sec.id);
                        }}
                        onDragLeave={() => setDragOverSectionId(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (dragSectionId) handleReorderSection(dragSectionId, sec.id);
                          setDragSectionId(null);
                          setDragOverSectionId(null);
                        }}
                        onDragEnd={() => {
                          setDragSectionId(null);
                          setDragOverSectionId(null);
                        }}
                        onClick={() => {
                          setActiveDraftId(null);
                          setContinuousReaderMode(false);
                          setActiveSectionId(sec.id);
                        }}
                        className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] font-medium'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/55 hover:text-[var(--text-primary)]'
                        } ${isDropTarget ? 'ring-1 ring-[var(--ink-warm)]' : ''}`}
                      >
                        <span className="text-xs truncate flex-1">{sec.title}</span>
                        <span className="text-[10px] opacity-70 font-mono-nums shrink-0">
                          {sec.wordCount}w
                        </span>
                        {sections.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteSection(sec.id);
                            }}
                            title="Delete chapter"
                            className="opacity-0 group-hover:opacity-100 text-[11px] text-[var(--text-muted)] hover:text-red-500 pl-1"
                          >
                            ×
                          </button>
                        )}
                      </div>

                      {isActive && visualPageCount > 1 && (
                        <div className="pl-4 pr-1 py-0.5 space-y-0.5">
                          {Array.from({ length: visualPageCount }, (_, idx) => {
                            const pageNum = idx + 1;
                            const pageNoteCount = sectionMarginSummary.byPage[pageNum] || 0;
                            const isCurrentPage = activeVisualPage === pageNum;
                            return (
                              <button
                                key={pageNum}
                                type="button"
                                onClick={() => scrollToVisualPage(pageNum)}
                                className={`w-full flex items-center justify-between px-2.5 py-1 rounded-lg text-[11px] transition-colors ${
                                  isCurrentPage
                                    ? 'bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] font-medium'
                                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/45'
                                }`}
                              >
                                <span className="font-mono-nums">Page {pageNum}</span>
                                {pageNoteCount > 0 && (
                                  <span className="text-[10px] opacity-80 font-mono-nums">
                                    {pageNoteCount} {pageNoteCount === 1 ? 'note' : 'notes'}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {storySections.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveDraftId(null);
                    setContinuousReaderMode((v) => !v);
                  }}
                  className={`text-[11px] px-3 py-1 rounded-full transition-colors ${
                    continuousReaderMode
                      ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] font-medium'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {continuousReaderMode ? 'Back to page editor' : 'Read full manuscript'}
                </button>
              )}
            </div>

            {/* Lightweight @character / place notes */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Notes (@)
                </span>
                <button
                  type="button"
                  onClick={() => setAddingQuickNote((v) => !v)}
                  className="text-[11px] font-medium px-2 py-0.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/10 transition-colors"
                >
                  {addingQuickNote ? 'Cancel' : '+ Note'}
                </button>
              </div>

              {addingQuickNote && (
                <form onSubmit={handleSaveQuickNote} className="space-y-2 py-1">
                  <input
                    type="text"
                    value={newNoteTitle}
                    onChange={(e) => setNewNoteTitle(e.target.value)}
                    placeholder="Name (e.g. Nora)"
                    aria-label="Character or place name"
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40"
                  />
                  <input
                    type="text"
                    value={newNoteRole}
                    onChange={(e) => setNewNoteRole(e.target.value)}
                    placeholder="Role or place (optional)"
                    aria-label="Role or place"
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40"
                  />
                  <textarea
                    rows={3}
                    value={newNoteBody}
                    onChange={(e) => setNewNoteBody(e.target.value)}
                    placeholder="3 lines of notes…"
                    aria-label="Short notes"
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40"
                  />
                  <button
                    type="submit"
                    disabled={!newNoteTitle.trim()}
                    className="w-full py-2 rounded-full bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/22 text-xs font-medium disabled:opacity-45 transition-colors"
                  >
                    Save note
                  </button>
                </form>
              )}

              {cards.length === 0 && !addingQuickNote ? (
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed px-1">
                  Add a person or place, then type <span className="font-mono-nums">@Name</span> on the page to peek anytime.
                </p>
              ) : (
                <div className="space-y-0.5">
                  {cards.slice(0, 14).map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => openQuickPeekCard(card)}
                      className="w-full text-left px-3 py-1.5 rounded-xl hover:bg-[var(--bg-elevated)]/65 transition-colors flex items-baseline justify-between gap-2"
                    >
                      <span className="text-xs text-[var(--text-primary)] truncate">
                        @{card.title}
                      </span>
                      {card.subtitle && (
                        <span className="text-[10px] text-[var(--text-muted)] truncate max-w-[90px]">
                          {card.subtitle}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Quiet Footer: Theme, Account, Hide */}
          <div className="px-4 py-3 text-[11px] text-[var(--text-muted)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              {onToggleTheme && (
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="hover:text-[var(--text-primary)] transition-colors"
                >
                  {theme === 'hearth-dusk' ? 'Paper' : 'Dusk'}
                </button>
              )}
              {isSignedIn ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="hover:text-[var(--text-primary)] transition-colors truncate max-w-[90px]"
                  title="Sign out"
                >
                  {currentUserName}
                </button>
              ) : (
                onSignIn && (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="hover:text-[var(--text-primary)] transition-colors"
                  >
                    Sign in
                  </button>
                )
              )}
            </div>
            <button
              type="button"
              onClick={() => setLeftOpen(false)}
              className="hover:text-[var(--text-primary)] transition-colors"
            >
              Hide
            </button>
          </div>
        </aside>
      )}

      {/* CENTER WRITING CANVAS */}
      <div className="@container flex-1 h-full flex flex-col min-w-0 relative">
        {/* Top Editor Header — Container-Aware, Collision-Free, Lite & Roundy */}
        <header className="px-3 sm:px-5 h-13 bg-[var(--bg-canvas)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
            <button
              type="button"
              onClick={onBackToNotebook}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/65 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Desk</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setQuietMode(false);
                setLeftOpen((v) => !v);
              }}
              aria-expanded={showLeft}
              className={`px-2.5 py-1.5 rounded-full text-xs transition-colors whitespace-nowrap shrink-0 ${
                showLeft
                  ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/65'
              }`}
            >
              Pages
            </button>

            {/* Writing Format / Mood Switcher — expands to pills when container has room, compacts to a soft select when sidebars are open */}
            <div
              role="group"
              aria-label="Writing format"
              className="hidden @[960px]:flex items-center gap-0.5 ml-1 p-0.5 rounded-full bg-[var(--bg-surface)]/80"
            >
              {(['novel', 'zine', 'letter', 'diary'] as WritingMood[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() =>
                    onUpdateDocument({ ...docItem, mood: m, updatedAt: Date.now() })
                  }
                  className={`px-2.5 py-1 rounded-full text-[11.5px] capitalize transition-colors whitespace-nowrap ${
                    docItem.mood === m
                      ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] font-medium'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <select
              aria-label="Writing format"
              value={docItem.mood}
              onChange={(e) =>
                onUpdateDocument({
                  ...docItem,
                  mood: e.target.value as WritingMood,
                  updatedAt: Date.now(),
                })
              }
              className="@[960px]:hidden ml-0.5 px-2.5 py-1 rounded-full bg-[var(--bg-surface)] text-[11.5px] capitalize text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus:outline-none cursor-pointer shrink-0"
            >
              {(['novel', 'zine', 'letter', 'diary'] as WritingMood[]).map((m) => (
                <option
                  key={m}
                  value={m}
                  className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                >
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 shrink-0 relative" ref={moreMenuRef}>
            <button
              type="button"
              onClick={() => {
                if (onOpenStoryBible) {
                  onOpenStoryBible('wiki');
                } else {
                  setShowCardsDrawer((v) => !v);
                }
              }}
              title="Story Bible & World Reference"
              className={`hidden @[540px]:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs transition-colors whitespace-nowrap ${
                showCardsDrawer
                  ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/65'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden @[800px]:inline">Story Bible</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setQuietMode(false);
                setSplitMode((curr) => (curr === 'none' ? 'wiki' : 'none'));
              }}
              aria-pressed={splitMode !== 'none'}
              title="Split reference pane"
              className={`hidden @[600px]:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs transition-colors whitespace-nowrap ${
                splitMode !== 'none'
                  ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/65'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span className="hidden @[880px]:inline">Split</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMoreMenu(false);
                setShowGoalPopover(false);
                setShowTimerPopover(false);
                setShowBellPopover(false);
                setShowMusicPopover((v) => !v);
              }}
              aria-pressed={musicActive}
              title={musicLabel}
              className={`hidden @[480px]:inline-flex items-center gap-1 px-2 py-1.5 rounded-full text-xs transition-colors whitespace-nowrap ${
                musicActive || showMusicPopover
                  ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/65'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMoreMenu(false);
                setShowGoalPopover(false);
                setShowBellPopover(false);
                setShowMusicPopover(false);
                setShowTimerPopover((v) => !v);
              }}
              title="Sprint Timer"
              className={`hidden @[480px]:inline-flex items-center gap-1 px-2 py-1.5 rounded-full text-xs font-mono-nums transition-colors whitespace-nowrap ${
                timerRunning || showTimerPopover
                  ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/65'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {timerRunning && <span>{formatTimer(timerSeconds)}</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMoreMenu(false);
                setShowTimerPopover(false);
                setShowBellPopover(false);
                setShowMusicPopover(false);
                setShowGoalPopover((v) => !v);
              }}
              title="Word count & session goal"
              className="hidden @[440px]:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full font-mono-nums text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/65 transition-colors whitespace-nowrap"
            >
              <span>{activeWordCount} words</span>
            </button>

            <button
              type="button"
              onClick={onOpenFlipbook}
              title="Read as Flipbook"
              className="hidden @[520px]:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/65 transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden @[860px]:inline">Read</span>
            </button>

            <button
              type="button"
              onClick={() => setQuietMode((v) => !v)}
              aria-pressed={quietMode}
              title={
                quietMode
                  ? 'Exit Focus Mode'
                  : 'Focus Mode (dims surrounding paragraphs and centers active line)'
              }
              className={`px-2.5 py-1.5 rounded-full text-xs transition-colors whitespace-nowrap shrink-0 ${
                quietMode
                  ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/65'
              }`}
            >
              Focus
            </button>

            <button
              type="button"
              onClick={() => {
                setQuietMode(false);
                setShowMoreMenu(false);
                if (showRight && rightTool !== 'share') {
                  setRightOpen(false);
                } else {
                  setRightTool(rightTool === 'share' ? 'menu' : rightTool || 'menu');
                  setRightOpen(true);
                }
              }}
              aria-pressed={showRight && rightTool !== 'share'}
              title="Inspector (Page & Format, Outline, Find & Replace, Spell Check, Comments, Version History)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs transition-colors whitespace-nowrap shrink-0 ${
                showRight && rightTool !== 'share'
                  ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/65'
              }`}
            >
              {showRight && rightTool !== 'share' ? (
                <PanelRightClose className="w-3.5 h-3.5" />
              ) : (
                <PanelRightOpen className="w-3.5 h-3.5" />
              )}
              <span className="hidden @[720px]:inline">Inspector</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setQuietMode(false);
                setShowMoreMenu(false);
                setShowGoalPopover(false);
                setShowTimerPopover(false);
                if (showRight && rightTool === 'share') {
                  setRightOpen(false);
                } else {
                  setRightTool('share');
                  setRightOpen(true);
                }
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showRight && rightTool === 'share'
                  ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]'
                  : 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20'
              }`}
            >
              Share
            </button>

            <button
              type="button"
              onClick={() => {
                setShowGoalPopover(false);
                setShowTimerPopover(false);
                setShowBellPopover(false);
                setShowMusicPopover(false);
                setShowMoreMenu((v) => !v);
              }}
              aria-label="More editor tools"
              aria-expanded={showMoreMenu}
              className={`p-1.5 rounded-full transition-colors shrink-0 ${
                showMoreMenu
                  ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/65'
              }`}
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {/* Full Editor Tools Menu */}
            {showMoreMenu && (
              <div
                role="menu"
                aria-label="Editor tools"
                className="absolute right-0 top-11 z-50 w-[240px] max-h-[75vh] overflow-y-auto rounded-2xl bg-[var(--bg-surface)] shadow-2xl ring-1 ring-[var(--border-hairline)] p-2 text-xs space-y-0.5"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onOpenFlipbook();
                    setShowMoreMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-[var(--text-primary)] font-medium hover:bg-[var(--bg-elevated)]/70 transition-colors"
                >
                  Read as Flipbook
                </button>

                {onPreviewBookLink && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowMoreMenu(false);
                      onPreviewBookLink(docItem);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                  >
                    Preview book link →
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowFormattingBar((v) => !v);
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                >
                  <span>Formatting bar</span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {showFormattingBar ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowMarginRail((v) => !v);
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                >
                  <span>Page margin notes</span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {showMarginRail ? 'Shown' : 'Hidden'}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setQuietMode(false);
                    setRightOpen((v) => !v);
                    if (!rightOpen) setRightTool('comments');
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                >
                  <span>Inspector &amp; notes</span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {showRight ? 'Open' : 'Off'}
                  </span>
                </button>

                <div className="my-1.5" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowMoreMenu(false);
                    if (onOpenStoryBible) {
                      onOpenStoryBible('wiki');
                    } else {
                      setShowCardsDrawer((v) => !v);
                    }
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                >
                  Story Bible &amp; World
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setQuietMode(false);
                    setSplitMode((curr) => (curr === 'none' ? 'wiki' : 'none'));
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                >
                  <span>Split reference pane</span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {splitMode !== 'none' ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowMusicPopover((v) => !v);
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                >
                  <span>Writing music</span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {musicActive ? 'Playing' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowTimerPopover(true);
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-[4px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <span>Sprint timer</span>
                  <span className="font-mono-nums text-[10px] text-[var(--text-muted)]">
                    {timerRunning ? formatTimer(timerSeconds) : '25:00'}
                  </span>
                </button>

                <div className="my-1 border-t border-[var(--border-hairline)]/60" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setQuietMode(false);
                    setRightTool('history');
                    setRightOpen(true);
                    setShowMoreMenu(false);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-[4px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  Version history
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setQuietMode(false);
                    setRightTool('find');
                    setRightOpen(true);
                    setShowMoreMenu(false);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-[4px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  Find &amp; replace
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowCoverStudio(true);
                    setShowMoreMenu(false);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-[4px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  Book cover studio
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowStickerStudio(true);
                    setShowMoreMenu(false);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-[4px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  Stickers
                </button>

                {onOpenIndieStudio && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowMoreMenu(false);
                      onOpenIndieStudio();
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-[4px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                  >
                    Indie Studio &amp; CSS
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowMoreMenu(false);
                    onOpenSettings();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-[4px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  Settings
                </button>
              </div>
            )}

            {/* Popovers */}
            {showGoalPopover && (
              <div className="absolute right-12 top-11 z-40 w-64 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-2xl space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-primary)]">Session Word Goal</span>
                  <span className="font-mono-nums text-[var(--accent-primary)]">{goalProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-[var(--bg-canvas)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent-primary)] transition-all"
                    style={{ width: `${goalProgress}%` }}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={50}
                    max={100000}
                    value={docItem.wordGoal || 500}
                    onChange={(e) =>
                      onUpdateDocument({
                        ...docItem,
                        wordGoal: Math.max(50, Number(e.target.value) || 500),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-nums text-[var(--text-primary)]"
                  />
                  <span className="text-xs text-[var(--text-muted)]">words</span>
                </div>
              </div>
            )}

            {showTimerPopover && (
              <div className="absolute right-8 top-11 z-40 w-72 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-2xl space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[var(--text-primary)]">Sprint Timer</p>
                  <div className="flex items-center gap-1 p-0.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[10px]">
                    <button
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setTimerCompleted(false);
                        setTimerMode('countdown');
                        setTimerSeconds(
                          Math.max(1, configuredMinutes * 60 + configuredSeconds)
                        );
                      }}
                      className={`px-2 py-0.5 rounded ${
                        timerMode === 'countdown'
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      Countdown
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setTimerCompleted(false);
                        setTimerMode('stopwatch');
                        setTimerSeconds(0);
                      }}
                      className={`px-2 py-0.5 rounded ${
                        timerMode === 'stopwatch'
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      Stopwatch
                    </button>
                  </div>
                </div>

                <div className="text-center space-y-0.5">
                  <p className="font-mono-nums text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
                    {formatTimer(timerSeconds)}
                  </p>
                  {timerCompleted && (
                    <p className="text-[11px] text-[var(--accent-primary)] font-medium">
                      Sprint finished · take a breath or restart
                    </p>
                  )}
                </div>

                {timerMode === 'countdown' && (
                  <>
                    <div className="grid grid-cols-6 gap-1">
                      {[5, 10, 15, 25, 45, 60].map((m) => {
                        const isPreset =
                          configuredMinutes === m && configuredSeconds === 0;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => applyCustomDuration(m, 0)}
                            className={`py-1 rounded border text-[11px] font-mono-nums transition-colors ${
                              isPreset
                                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--text-primary)]'
                                : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {m}m
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <label className="space-y-1">
                        <span className="text-[10px] text-[var(--text-muted)] block">
                          Minutes (0–180)
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={180}
                          value={configuredMinutes}
                          onChange={(e) =>
                            applyCustomDuration(Number(e.target.value), configuredSeconds)
                          }
                          className="w-full px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-nums text-[var(--text-primary)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[10px] text-[var(--text-muted)] block">
                          Seconds (0–59)
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={59}
                          value={configuredSeconds}
                          onChange={(e) =>
                            applyCustomDuration(configuredMinutes, Number(e.target.value))
                          }
                          className="w-full px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-nums text-[var(--text-primary)]"
                        />
                      </label>
                    </div>

                    <label className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] cursor-pointer pt-0.5">
                      <span>Play soft chime when timer ends</span>
                      <input
                        type="checkbox"
                        checked={timerChime}
                        onChange={(e) => setTimerChime(e.target.checked)}
                      />
                    </label>
                  </>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!timerRunning && timerMode === 'countdown' && timerSeconds <= 0) {
                        setTimerSeconds(
                          Math.max(1, configuredMinutes * 60 + configuredSeconds)
                        );
                      }
                      setTimerCompleted(false);
                      setTimerRunning((v) => !v);
                    }}
                    className="flex-1 py-1.5 rounded-[4px] text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
                  >
                    {timerRunning ? 'Pause' : 'Start'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setTimerCompleted(false);
                      setTimerSeconds(
                        timerMode === 'countdown'
                          ? Math.max(1, configuredMinutes * 60 + configuredSeconds)
                          : 0
                      );
                    }}
                    className="px-3 py-1.5 rounded-[4px] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Reset
                  </button>
                </div>
              </div>
            )}

            {showBellPopover && (
              <div className="absolute right-4 top-11 z-40 w-72 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-2xl space-y-2.5">
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  Recent Comments & Circle Notes
                </p>
                {comments.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">No annotations yet.</p>
                ) : (
                  comments.slice(0, 4).map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setRightOpen(true);
                        setRightTool('comments');
                        setShowBellPopover(false);
                      }}
                      className="w-full text-left p-2 rounded-[4px] bg-[var(--bg-elevated)] text-xs space-y-0.5 hover:opacity-90"
                    >
                      <p className="font-medium text-[var(--text-primary)]">{c.authorName}</p>
                      <p className="text-[var(--text-secondary)] line-clamp-1">{c.body}</p>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </header>

        {/* Quick Story Cards & Moodboard Reference Drawer */}
        {showCardsDrawer && (
          <div className="px-6 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center gap-3 overflow-x-auto shrink-0">
            <span className="text-xs font-medium text-[var(--text-muted)] whitespace-nowrap">
              Story Reference:
            </span>
            {cards.slice(0, 4).map((card) => (
              <div
                key={card.id}
                className="px-3 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs shrink-0 max-w-[200px]"
              >
                <p className="font-medium text-[var(--text-primary)] truncate">{card.title}</p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">{card.subtitle}</p>
              </div>
            ))}
            {moodboardItems.slice(0, 3).map((mb) => (
              <div
                key={mb.id}
                className="px-3 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs shrink-0 max-w-[200px]"
              >
                <p className="font-medium text-[var(--accent-primary)] truncate">{mb.title}</p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">{mb.content}</p>
              </div>
            ))}
          </div>
        )}

        {/* MAIN RESIZABLE WRITING + SPLIT-SCREEN WORKSPACE */}
        <div ref={splitContainerRef} className="flex-1 flex min-h-0 overflow-hidden relative">
          {/* Primary Manuscript Pane */}
          <div
            ref={editorScrollRef}
            onScroll={handleEditorScroll}
            data-typewriter-scroll={quietMode ? 'true' : 'false'}
            style={{
              width: showSplit ? `${splitPercent}%` : '100%',
              background: roomLighting.canvasBg || undefined,
            }}
            className={`h-full overflow-y-auto px-4 sm:px-10 pt-8 transition-[background] duration-300 ${
              quietMode ? 'pb-[48vh]' : 'pb-28'
            }`}
          >
            {continuousReaderMode ? (
              /* CONTINUOUS COMPLETE MANUSCRIPT READER */
              <div
                style={{
                  backgroundColor: roomLighting.paperBg || undefined,
                  color: roomLighting.paperInk || undefined,
                  ...roomTextureStyle,
                }}
                className={`${measureClass} mx-auto ${sheetSurfaceClass} space-y-10`}
              >
                <div className="pb-6 border-b border-[var(--border-hairline)] space-y-2">
                  <p className="text-xs text-[var(--text-muted)]">
                    Complete Manuscript · {storySections.length} sections · {totalManuscriptStats.totalWords} words
                  </p>
                  <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight">
                    {docItem.title}
                  </h1>
                  {docItem.synopsis && (
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      {docItem.synopsis}
                    </p>
                  )}
                </div>

                {storySections.map((sec, idx) => (
                  <article key={sec.id} className="space-y-3 pb-8 border-b border-[var(--border-hairline)]/45 last:border-b-0">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                      <span>
                        {String(idx + 1).padStart(2, '0')}. {sec.title} · {sec.wordCount} words
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSectionId(sec.id);
                          setContinuousReaderMode(false);
                        }}
                        className="text-[var(--ink-warm)] hover:underline font-medium"
                      >
                        Edit Section
                      </button>
                    </div>
                    <div
                      style={{
                        fontSize: `${writingRoom.fontSizePx}px`,
                        lineHeight: writingRoom.lineHeight,
                      }}
                      className={`october-editor ${typoClass}`}
                      dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(sec.contentHtml) }}
                    />
                  </article>
                ))}
              </div>
            ) : (
              /* GOOGLE DOCS LIVE MULTI-PAGE STACK + ALIGNED PER-PAGE MARGIN NOTES */
              <div
                className={`mx-auto flex flex-col @[1060px]:flex-row items-start justify-center gap-6 ${
                  showSideMarginRail
                    ? customization.measureWidth === 'wide'
                      ? 'max-w-[1240px]'
                      : 'max-w-[1112px]'
                    : measureClass
                }`}
              >
                <div className={`${measureClass} flex-1 min-w-0 w-full flex flex-col`}>
                  <div
                    ref={pageStackRef}
                    data-writing-page="true"
                    data-page-count={visualPageCount}
                    style={{
                      transform: `scale(${zoomPercent / 100})`,
                      transformOrigin: 'top center',
                      minHeight: `${getTotalPagesHeight(visualPageCount)}px`,
                      marginBottom:
                        zoomPercent === 100
                          ? undefined
                          : `${Math.round(
                              getTotalPagesHeight(visualPageCount) * (zoomPercent / 100 - 1)
                            )}px`,
                    }}
                    className="w-full relative"
                  >
                    {/* Stacked Individual US Letter Paper Sheets */}
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
                      {Array.from({ length: visualPageCount }, (_, idx) => {
                        const pageNum = idx + 1;
                        return (
                          <div
                            key={pageNum}
                            data-doc-sheet={pageNum}
                            style={{
                              top: `${idx * DOC_PAGE_STRIDE_PX}px`,
                              height: `${DOC_PAGE_HEIGHT_PX}px`,
                              backgroundColor: roomLighting.paperBg || undefined,
                              ...roomTextureStyle,
                            }}
                            className="absolute inset-x-0 rounded-2xl bg-[var(--bg-surface)] shadow-[0_2px_22px_rgba(0,0,0,0.04)] dark:shadow-[0_6px_30px_rgba(0,0,0,0.34)] ring-1 ring-[var(--border-hairline)] flex flex-col justify-end"
                          >
                            <div className="px-7 sm:px-14 md:px-[96px] pb-6 flex items-center justify-between text-[11px] text-[var(--text-muted)]/75 font-mono-nums">
                              <span className="truncate max-w-[60%]">
                                {pageNum > 1
                                  ? activeDraft?.title || activeSection?.title || docItem.title
                                  : ''}
                              </span>
                              <span>
                                Page {pageNum} of {visualPageCount}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Seamless Continuous Writing Layer Flowing Across Sheets */}
                    <div
                      style={{ color: roomLighting.paperInk || undefined }}
                      className="relative z-10 w-full px-7 sm:px-14 md:px-[96px] pt-[72px] pb-[76px]"
                    >
                      {/* Quiet Page Indicator & Page Break Utility Bar (Page 1 only) */}
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-6 text-[11.5px] text-[var(--text-muted)] select-none">
                        <div className="flex items-center gap-1.5 font-mono-nums">
                          <span>
                            {activeDraft
                              ? `${activeDraft.title} · Page ${activeVisualPage} of ${visualPageCount}`
                              : `Page ${activeVisualPage} of ${visualPageCount}`}
                          </span>
                          {visualPageCount > 1 && (
                            <span className="inline-flex items-center gap-0.5 ml-1">
                              <button
                                type="button"
                                disabled={activeVisualPage <= 1}
                                onClick={() => scrollToVisualPage(activeVisualPage - 1)}
                                aria-label="Previous page"
                                className="px-1.5 py-0.5 rounded-full hover:bg-[var(--bg-elevated)]/70 disabled:opacity-30 transition-colors"
                              >
                                ←
                              </button>
                              <button
                                type="button"
                                disabled={activeVisualPage >= visualPageCount}
                                onClick={() => scrollToVisualPage(activeVisualPage + 1)}
                                aria-label="Next page"
                                className="px-1.5 py-0.5 rounded-full hover:bg-[var(--bg-elevated)]/70 disabled:opacity-30 transition-colors"
                              >
                                →
                              </button>
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {!quietMode && (
                            <button
                              type="button"
                              onClick={() => setShowMarginRail((v) => !v)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-colors ${
                                showMarginRail
                                  ? 'bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] font-medium'
                                  : 'hover:bg-[var(--bg-elevated)]/70 hover:text-[var(--text-primary)]'
                              }`}
                            >
                              <StickyNote className="w-3 h-3" />
                              <span>
                                Margin notes
                                {sectionMarginSummary.total > 0
                                  ? ` (${sectionMarginSummary.total})`
                                  : ''}
                              </span>
                            </button>
                          )}
                          {!betaPreviewMode && (
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={insertManualPageBreak}
                              title="Insert a clean page break (Ctrl+Enter)"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full hover:bg-[var(--bg-elevated)]/70 hover:text-[var(--text-primary)] transition-colors"
                            >
                              <SeparatorHorizontal className="w-3 h-3" />
                              <span>Page break</span>
                            </button>
                          )}
                        </div>
                      </div>
                {/* Placed Stickers on Page */}
                {(docItem.stickers || []).map((st) => (
                  <div
                    key={st.id}
                    style={{
                      left: `${st.xPercent}%`,
                      top: `${st.yPx}px`,
                      transform: `rotate(${st.rotation}deg)`,
                    }}
                    className="group absolute z-20 w-16 h-16 select-none"
                  >
                    <div
                      className="w-full h-full drop-shadow-md"
                      dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(st.svgMarkup) }}
                    />
                    <button
                      onClick={() => handleRemoveSticker(st.id)}
                      title="Remove sticker"
                      className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-2 -right-2 w-5 h-5 rounded-full bg-black/80 text-white flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}

                {/* Beta Reader Mode Notice */}
                {betaPreviewMode && (
                  <div className="mb-4 px-3.5 py-2 rounded-[4px] border border-[var(--ink-warm)]/40 bg-[var(--ink-warm)]/10 text-xs flex items-center justify-between gap-2">
                    <span>
                      Beta Reader Preview — highlight any sentence to leave feedback or suggest edits without changing the original draft.
                    </span>
                    <button
                      type="button"
                      onClick={() => setBetaPreviewMode(false)}
                      className="font-medium text-[var(--ink-warm)] hover:underline whitespace-nowrap"
                    >
                      Exit Preview
                    </button>
                  </div>
                )}

                {/* Live Clickable In-Manuscript Character & World Wiki Strip */}
                {mentionedWikiCards.length > 0 && (
                  <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
                    <span>Mentioned here:</span>
                    {mentionedWikiCards.slice(0, 6).map(({ card: wCard }, idx) => (
                      <React.Fragment key={wCard.id}>
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <button
                          type="button"
                          onClick={() => {
                            setFocusedWikiCardId(wCard.id);
                            setQuietMode(false);
                            setSplitMode('wiki');
                          }}
                          className="text-[var(--ink-warm)] hover:underline font-medium"
                        >
                          {wCard.title}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                )}

                {/* Mood-specific Headers */}
                {docItem.mood === 'diary' && (
                  <div className="mb-6 pb-4 border-b border-[var(--border-hairline)] flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
                    <input
                      type="text"
                      value={docItem.diaryMeta?.date || 'December 7, 2026'}
                      onChange={(e) =>
                        onUpdateDocument({
                          ...docItem,
                          diaryMeta: {
                            date: e.target.value,
                            weather: docItem.diaryMeta?.weather || 'Overcast',
                            feeling: docItem.diaryMeta?.feeling || 'Reflective',
                          },
                        })
                      }
                      className="bg-transparent font-mono-nums focus:outline-none text-current w-36"
                    />
                    <span>·</span>
                    <input
                      type="text"
                      value={docItem.diaryMeta?.weather || 'Crisp & Overcast'}
                      onChange={(e) =>
                        onUpdateDocument({
                          ...docItem,
                          diaryMeta: {
                            date: docItem.diaryMeta?.date || 'December 7, 2026',
                            weather: e.target.value,
                            feeling: docItem.diaryMeta?.feeling || 'Reflective',
                          },
                        })
                      }
                      className="bg-transparent focus:outline-none w-32"
                    />
                    <span>·</span>
                    <input
                      type="text"
                      value={docItem.diaryMeta?.feeling || 'Grounded'}
                      onChange={(e) =>
                        onUpdateDocument({
                          ...docItem,
                          diaryMeta: {
                            date: docItem.diaryMeta?.date || 'December 7, 2026',
                            weather: docItem.diaryMeta?.weather || 'Crisp & Overcast',
                            feeling: e.target.value,
                          },
                        })
                      }
                      className="bg-transparent focus:outline-none text-[var(--accent-primary)] w-28"
                    />
                  </div>
                )}

                {docItem.mood === 'letter' && (
                  <div className="mb-6 pb-5 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                      <div>
                        <span className="text-[var(--text-muted)] block">To</span>
                        <input
                          type="text"
                          value={docItem.letterMeta?.to || 'Dear Friend,'}
                          onChange={(e) =>
                            onUpdateDocument({
                              ...docItem,
                              letterMeta: {
                                to: e.target.value,
                                from: docItem.letterMeta?.from || currentUserName,
                                date: docItem.letterMeta?.date || 'December 7, 2026',
                              },
                            })
                          }
                          className="w-full bg-transparent text-current font-editorial text-sm focus:outline-none mt-0.5"
                        />
                      </div>
                      <div>
                        <span className="text-[var(--text-muted)] block">From</span>
                        <input
                          type="text"
                          value={docItem.letterMeta?.from || currentUserName}
                          onChange={(e) =>
                            onUpdateDocument({
                              ...docItem,
                              letterMeta: {
                                to: docItem.letterMeta?.to || 'Dear Friend,',
                                from: e.target.value,
                                date: docItem.letterMeta?.date || 'December 7, 2026',
                              },
                            })
                          }
                          className="w-full bg-transparent text-current text-sm focus:outline-none mt-0.5"
                        />
                      </div>
                      <div>
                        <span className="text-[var(--text-muted)] block">Date</span>
                        <input
                          type="text"
                          value={docItem.letterMeta?.date || 'December 7, 2026'}
                          onChange={(e) =>
                            onUpdateDocument({
                              ...docItem,
                              letterMeta: {
                                to: docItem.letterMeta?.to || 'Dear Friend,',
                                from: docItem.letterMeta?.from || currentUserName,
                                date: e.target.value,
                              },
                            })
                          }
                          className="w-full bg-transparent font-mono-nums text-[var(--text-secondary)] text-xs focus:outline-none mt-1"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Active Chapter / Draft Title Input */}
                <input
                  type="text"
                  value={
                    activeDraft
                      ? activeDraft.title
                      : sections.length > 1 && activeSection
                      ? activeSection.title
                      : docItem.title
                  }
                  onChange={(e) => {
                    if (activeDraft) {
                      onUpdateDraft({ ...activeDraft, title: e.target.value, updatedAt: Date.now() });
                    } else if (sections.length > 1 && activeSection) {
                      const nextSections = sections.map((s) =>
                        s.id === activeSection.id
                          ? { ...s, title: e.target.value, updatedAt: Date.now() }
                          : s
                      );
                      commitSections(nextSections);
                    } else {
                      onUpdateDocument({ ...docItem, title: e.target.value, updatedAt: Date.now() });
                    }
                  }}
                  placeholder="Page or Chapter Title"
                  className="w-full bg-transparent font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-current placeholder:opacity-40 focus:outline-none mb-5"
                />

                {quickPeekCard && (
                  <div
                    data-character-peek="true"
                    className="mb-5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-md flex items-start gap-4"
                  >
                    {quickPeekCard.imageUrl && (
                      <img
                        src={quickPeekCard.imageUrl}
                        alt={quickPeekCard.title}
                        className="w-14 h-16 object-cover rounded-[2px] border border-[var(--border-hairline)] shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <h4 className="font-editorial text-lg font-medium text-[var(--text-primary)] truncate">
                            @{quickPeekCard.title}
                          </h4>
                          {quickPeekCard.subtitle && (
                            <span className="text-xs text-[var(--text-muted)] truncate">
                              · {quickPeekCard.subtitle}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-xs">
                          {onUpdateCard && !editingPeekNotes && (
                            <button
                              type="button"
                              onClick={() => {
                                setPeekNotesDraft(quickPeekCard.notes || '');
                                setEditingPeekNotes(true);
                              }}
                              className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            >
                              Edit
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setQuickPeekCard(null);
                              setEditingPeekNotes(false);
                            }}
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            aria-label="Close note card"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {editingPeekNotes ? (
                        <div className="space-y-2 pt-1">
                          <textarea
                            rows={3}
                            value={peekNotesDraft}
                            onChange={(e) => setPeekNotesDraft(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const updated = {
                                  ...quickPeekCard,
                                  notes: peekNotesDraft.trim(),
                                  updatedAt: Date.now(),
                                };
                                onUpdateCard?.(updated);
                                setQuickPeekCard(updated);
                                setEditingPeekNotes(false);
                              }}
                              className="px-2.5 py-1 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPeekNotes(false)}
                              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed whitespace-pre-line line-clamp-3">
                          {quickPeekCard.notes || 'No notes yet. Click Edit to jot 3 lines.'}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Main Rich Writing Area + Floating Cursor @mention Popover */}
                <div ref={editorSurfaceWrapRef} className="relative">
                  {mentionQuery !== null && mentionMatches.length > 0 && (
                    <div
                      role="listbox"
                      aria-label="Story Bible mention suggestions"
                      data-mention-popover="true"
                      style={
                        mentionCaretPos
                          ? { top: `${mentionCaretPos.top}px`, left: `${mentionCaretPos.left}px` }
                          : { top: '36px', left: '0px' }
                      }
                      className="absolute z-40 w-72 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl p-1.5 backdrop-blur-md"
                    >
                      <div className="px-2.5 py-1 flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)]">
                        <span>Story Bible @mention</span>
                        <span className="font-mono-nums text-[10px]">↑↓ · Enter</span>
                      </div>
                      {mentionMatches.map((card, idx) => {
                        const isSelected = idx === mentionActiveIdx;
                        return (
                          <button
                            key={card.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onMouseEnter={() => setMentionActiveIdx(idx)}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleInsertMentionCard(card, true);
                            }}
                            className={`w-full text-left px-2.5 py-1.5 rounded-[4px] transition-colors flex items-center justify-between gap-2 ${
                              isSelected
                                ? 'bg-[var(--accent-primary)]/14 text-[var(--text-primary)]'
                                : 'hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="text-xs font-medium text-[var(--text-primary)] truncate block">
                                @{card.title}
                              </span>
                              {card.subtitle && (
                                <span className="text-[11px] text-[var(--text-muted)] truncate block">
                                  {card.subtitle}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] uppercase tracking-wider text-[var(--accent-primary)] shrink-0">
                              {card.cardType || 'entry'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div
                    ref={editorRef}
                    data-focus-mode={quietMode ? 'true' : 'false'}
                    contentEditable={!betaPreviewMode}
                    suppressContentEditableWarning
                    onFocus={() => {
                      try {
                        window.document.execCommand('defaultParagraphSeparator', false, 'p');
                      } catch {
                        // ignore unsupported browser execCommand
                      }
                    }}
                    onInput={handleContentInput}
                    onKeyDown={handleEditorKeyDown}
                    onClick={handleEditorClick}
                    onMouseOver={handleEditorMouseOver}
                    onMouseUp={handleEditorMouseUp}
                    style={{
                      fontSize: `${writingRoom.fontSizePx}px`,
                      lineHeight: writingRoom.lineHeight,
                      fontFamily: activeCustomFont
                        ? `'${activeCustomFont.familyName}', var(--font-editorial)`
                        : undefined,
                      caretColor:
                        writingRoom.cursorStyle === 'ink-bar' || writingRoom.cursorStyle === 'block'
                          ? roomLighting.accent || '#E5A93B'
                          : undefined,
                    }}
                    className={`october-editor min-h-[720px] ${typoClass} ${
                      docItem.mood === 'diary'
                        ? 'mood-diary-paper'
                        : docItem.mood === 'novel'
                        ? 'mood-novel-prose'
                        : ''
                    }`}
                  />
                </div>
                    </div>
                  </div>

                  {/* Quiet Footer Navigation Below Paper Stack */}
                  <div className="mt-5 px-2 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)] select-none">
                    <div className="flex items-center gap-1.5">
                      {visualPageCount > 1 && (
                        <>
                          <button
                            type="button"
                            disabled={activeVisualPage <= 1}
                            onClick={() => scrollToVisualPage(activeVisualPage - 1)}
                            className="px-3 py-1.5 rounded-full hover:bg-[var(--bg-elevated)]/70 hover:text-[var(--text-primary)] disabled:opacity-30 transition-colors"
                          >
                            ← Page {Math.max(1, activeVisualPage - 1)}
                          </button>
                          <span className="font-mono-nums text-[11px] px-1">
                            {activeVisualPage} / {visualPageCount}
                          </span>
                          <button
                            type="button"
                            disabled={activeVisualPage >= visualPageCount}
                            onClick={() => scrollToVisualPage(activeVisualPage + 1)}
                            className="px-3 py-1.5 rounded-full hover:bg-[var(--bg-elevated)]/70 hover:text-[var(--text-primary)] disabled:opacity-30 transition-colors"
                          >
                            Page {Math.min(visualPageCount, activeVisualPage + 1)} →
                          </button>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {!betaPreviewMode && (
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={insertManualPageBreak}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/18 font-medium transition-colors"
                        >
                          <SeparatorHorizontal className="w-3.5 h-3.5" />
                          <span>+ Page break</span>
                        </button>
                      )}
                      {!activeDraft && storySections.length > 1 && activePageIndex < storySections.length - 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = storySections[activePageIndex + 1];
                            if (next) setActiveSectionId(next.id);
                          }}
                          className="px-3 py-1.5 rounded-full hover:bg-[var(--bg-elevated)]/70 hover:text-[var(--text-primary)] transition-colors"
                        >
                          Next chapter →
                        </button>
                      )}
                      {!activeDraft && (
                        <button
                          type="button"
                          onClick={() => handleAddSection('chapter')}
                          className="px-3 py-1.5 rounded-full hover:bg-[var(--bg-elevated)]/70 hover:text-[var(--text-primary)] transition-colors"
                        >
                          + New chapter
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* SYNCED PER-PAGE MARGIN NOTES RAIL */}
                {showSideMarginRail && (
                  <aside
                    data-page-margin-notes="true"
                    aria-label="Page margin notes"
                    className="w-full @[1060px]:w-[252px] shrink-0"
                  >
                    {/* Wide Viewport: Aligned Per-Sheet Margin Cards */}
                    <div
                      style={{
                        minHeight: `${Math.round(
                          getTotalPagesHeight(visualPageCount) * (zoomPercent / 100)
                        )}px`,
                      }}
                      className="hidden @[1060px]:block relative w-full"
                    >
                      {Array.from({ length: visualPageCount }, (_, idx) => {
                        const pageNum = idx + 1;
                        const pageNotes = getVisualPageNotes(pageNum);
                        const isActiveCard = activeVisualPage === pageNum;
                        const isExpanded =
                          isActiveCard || pageNotes.length > 0 || expandedMarginPage === pageNum;
                        const draftVal = marginDraftsByPage[pageNum] || '';
                        const topPx = Math.round(getVisualPageTopY(pageNum) * (zoomPercent / 100));

                        return (
                          <div
                            key={pageNum}
                            data-margin-page-card={pageNum}
                            style={{ top: `${topPx}px` }}
                            onClick={() => {
                              if (activeVisualPage !== pageNum) setActiveVisualPage(pageNum);
                            }}
                            className={`absolute inset-x-0 rounded-2xl transition-all ${
                              isExpanded
                                ? `bg-[var(--bg-surface)]/90 p-4 space-y-3 shadow-[0_2px_16px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.22)] ring-1 ${
                                    isActiveCard
                                      ? 'ring-[var(--accent-primary)]/30'
                                      : 'ring-[var(--border-hairline)]'
                                  }`
                                : 'bg-[var(--bg-surface)]/55 px-3.5 py-2.5 ring-1 ring-[var(--border-hairline)]/70 hover:bg-[var(--bg-surface)]/85'
                            }`}
                          >
                            {!isExpanded ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveVisualPage(pageNum);
                                  setExpandedMarginPage(pageNum);
                                }}
                                className="w-full flex items-center justify-between text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                              >
                                <span className="flex items-center gap-1.5">
                                  <StickyNote className="w-3.5 h-3.5 opacity-70" />
                                  <span>Page {pageNum} notes</span>
                                </span>
                                <span className="text-[11px] text-[var(--accent-primary)] font-medium">
                                  + Add
                                </span>
                              </button>
                            ) : (
                              <>
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5">
                                    <StickyNote className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                                    <span className="text-xs font-medium text-[var(--text-primary)]">
                                      Page {pageNum} notes
                                    </span>
                                    {pageNotes.length > 0 && (
                                      <span className="text-[10px] font-mono-nums text-[var(--text-muted)]">
                                        ({pageNotes.length})
                                      </span>
                                    )}
                                  </div>
                                  {pageNum === 1 && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setShowMarginRail(false);
                                      }}
                                      aria-label="Hide margin notes"
                                      className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/65 transition-colors"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>

                                {pageNotes.length === 0 ? (
                                  <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed">
                                    No margin notes on Page {pageNum} yet.
                                  </p>
                                ) : (
                                  <div className="space-y-2 max-h-[420px] overflow-y-auto pr-0.5">
                                    {pageNotes.map((note) => {
                                      const isEditing =
                                        editingMarginNoteId === note.id &&
                                        editingMarginPageNum === pageNum;
                                      return (
                                        <div
                                          key={note.id}
                                          className="group rounded-xl bg-[var(--bg-canvas)]/90 p-3 text-xs space-y-1.5"
                                        >
                                          {isEditing ? (
                                            <div className="space-y-2">
                                              <textarea
                                                rows={3}
                                                value={editingMarginNoteText}
                                                onChange={(e) => setEditingMarginNoteText(e.target.value)}
                                                className="w-full rounded-lg bg-[var(--bg-surface)] p-2 text-xs text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40"
                                              />
                                              <div className="flex items-center gap-1.5">
                                                <button
                                                  type="button"
                                                  onClick={() => handleSaveEditedMarginNote(note.id, pageNum)}
                                                  className="px-2.5 py-1 rounded-full bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] text-[11px] font-medium"
                                                >
                                                  Save
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    setEditingMarginNoteId(null);
                                                    setEditingMarginNoteText('');
                                                  }}
                                                  className="px-2 py-1 rounded-full text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                                >
                                                  Cancel
                                                </button>
                                              </div>
                                            </div>
                                          ) : (
                                            <>
                                              <p className="text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap break-words">
                                                {note.text}
                                              </p>
                                              <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity pt-0.5">
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    setEditingMarginPageNum(pageNum);
                                                    setEditingMarginNoteId(note.id);
                                                    setEditingMarginNoteText(note.text);
                                                  }}
                                                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                                >
                                                  Edit
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => handleDeletePageMarginNote(note.id, pageNum)}
                                                  className="text-[11px] text-[var(--text-muted)] hover:text-rose-500"
                                                >
                                                  Delete
                                                </button>
                                              </div>
                                            </>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}

                                <form
                                  onSubmit={(e) => handleAddPageMarginNote(e, pageNum)}
                                  className="space-y-2 pt-1"
                                >
                                  <textarea
                                    rows={2}
                                    value={draftVal}
                                    onChange={(e) =>
                                      setMarginDraftsByPage((prev) => ({
                                        ...prev,
                                        [pageNum]: e.target.value,
                                      }))
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                                        e.preventDefault();
                                        handleAddPageMarginNote(undefined, pageNum);
                                      }
                                    }}
                                    placeholder={`Jot a margin note for Page ${pageNum}…`}
                                    aria-label={`New margin note for Page ${pageNum}`}
                                    className="w-full rounded-xl bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40 resize-none"
                                  />
                                  <button
                                    type="submit"
                                    disabled={!draftVal.trim()}
                                    className="w-full py-1.5 rounded-full bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20 text-xs font-medium disabled:opacity-40 transition-colors"
                                  >
                                    + Add note
                                  </button>
                                </form>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Compact Viewport: Active Page Margin Card with Page Switcher */}
                    <div className="@[1060px]:hidden rounded-2xl bg-[var(--bg-surface)]/85 p-4 space-y-3 shadow-[0_2px_16px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.22)] ring-1 ring-[var(--border-hairline)]">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <StickyNote className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                          <span className="text-xs font-medium text-[var(--text-primary)]">
                            Page {activeVisualPage} notes
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowMarginRail(false)}
                          aria-label="Hide margin notes"
                          className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/65 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {visualPageCount > 1 && (
                        <div className="flex flex-wrap gap-1">
                          {Array.from({ length: visualPageCount }, (_, idx) => {
                            const p = idx + 1;
                            const count = sectionMarginSummary.byPage[p] || 0;
                            return (
                              <button
                                key={p}
                                type="button"
                                onClick={() => scrollToVisualPage(p)}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-mono-nums transition-colors ${
                                  activeVisualPage === p
                                    ? 'bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] font-medium'
                                    : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                P{p}
                                {count > 0 ? ` · ${count}` : ''}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {activePageMarginNotes.length === 0 ? (
                        <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed">
                          No margin notes on Page {activeVisualPage} yet.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-[36vh] overflow-y-auto pr-0.5">
                          {activePageMarginNotes.map((note) => (
                            <div
                              key={note.id}
                              className="rounded-xl bg-[var(--bg-canvas)]/90 p-3 text-xs space-y-1.5"
                            >
                              <p className="text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap break-words">
                                {note.text}
                              </p>
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => handleDeletePageMarginNote(note.id, activeVisualPage)}
                                  className="text-[11px] text-[var(--text-muted)] hover:text-rose-500"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <form
                        onSubmit={(e) => handleAddPageMarginNote(e, activeVisualPage)}
                        className="space-y-2 pt-1"
                      >
                        <textarea
                          rows={2}
                          value={marginDraftsByPage[activeVisualPage] || ''}
                          onChange={(e) =>
                            setMarginDraftsByPage((prev) => ({
                              ...prev,
                              [activeVisualPage]: e.target.value,
                            }))
                          }
                          placeholder={`Jot a margin note for Page ${activeVisualPage}…`}
                          className="w-full rounded-xl bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40 resize-none"
                        />
                        <button
                          type="submit"
                          disabled={!(marginDraftsByPage[activeVisualPage] || '').trim()}
                          className="w-full py-1.5 rounded-full bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20 text-xs font-medium disabled:opacity-40 transition-colors"
                        >
                          + Add note
                        </button>
                      </form>
                    </div>
                  </aside>
                )}
              </div>
            )}
          </div>

          {/* DRAGGABLE RESIZE HANDLE + SPLIT-SCREEN COMPANION PANE */}
          {showSplit && (
            <>
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize split-screen workspace"
                onPointerDown={handleStartSplitResize}
                className="w-1.5 shrink-0 cursor-col-resize bg-[var(--border-hairline)]/60 hover:bg-[var(--ink-warm)] transition-colors"
              />
              <div
                style={{ width: `${100 - splitPercent}%` }}
                className="h-full min-w-[280px] flex flex-col bg-[var(--bg-surface)] overflow-hidden"
              >
                {/* Split-Screen Mode Tabs */}
                <div className="px-3 py-2 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0 bg-[var(--bg-sidebar)]/60">
                  <div className="flex items-center gap-1 overflow-x-auto">
                    {(
                      [
                        { id: 'wiki', label: 'Wiki' },
                        { id: 'compare', label: 'Drafts & Diff' },
                        { id: 'timeline', label: 'Timeline' },
                        { id: 'reference', label: '2nd Pane' },
                        { id: 'feedback', label: 'Feedback' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSplitMode(m.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                          splitMode === m.id
                            ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSplitMode('none')}
                    title="Close split-screen"
                    className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Split-Screen Content */}
                <div className="flex-1 min-h-0 overflow-hidden">
                  {splitMode === 'wiki' && (
                    <WikiReferencePane
                      activeHtml={activeHtml}
                      cards={cards}
                      focusedCardId={focusedWikiCardId}
                      onSelectCard={(id) => setFocusedWikiCardId(id)}
                      onQuickCreateWikiEntry={({ title, subtitle, notes, wikiCategory }) => {
                        const cardType: StoryCard['cardType'] =
                          wikiCategory === 'character'
                            ? 'character'
                            : wikiCategory === 'object'
                            ? 'item'
                            : wikiCategory === 'location' || wikiCategory === 'scene'
                            ? 'scene'
                            : 'lore';
                        const now = Date.now();
                        const created: StoryCard = {
                          id: `card-${now}`,
                          ownerId: currentUserId,
                          cardType,
                          wikiCategory,
                          customTypeLabel: wikiCategory.charAt(0).toUpperCase() + wikiCategory.slice(1),
                          title,
                          subtitle,
                          notes,
                          accentHex: '#D4A359',
                          traits: [],
                          stats: [],
                          createdAt: now,
                          updatedAt: now,
                        };
                        onAddCard(created);
                        setFocusedWikiCardId(created.id);
                      }}
                      onOpenFullWikiCard={(c) => onOpenWikiCardInStudio?.(c.id)}
                    />
                  )}

                  {splitMode === 'compare' && (
                    <DraftCompareWorkbench
                      sectionTitle={activeSection?.title || docItem.title}
                      currentHtml={activeHtml}
                      drafts={drafts}
                      versions={versions}
                      cuttings={docItem.cuttings || []}
                      onCreateAlternateDraft={(title) => onCreateDraft(title)}
                      onSelectDraftForEdit={(id) => {
                        setContinuousReaderMode(false);
                        setActiveDraftId(id);
                      }}
                      onSaveCheckpoint={(label) => {
                        onSaveVersion(label);
                        pushToast(`Saved snapshot "${label}"`);
                      }}
                      onRestoreWholeHtml={handleRestoreWholeHtml}
                      onMergeParagraphIntoCurrent={handleMergeParagraphIntoCurrent}
                      onSaveCutting={handleSaveCutting}
                      onDeleteCutting={handleDeleteCutting}
                    />
                  )}

                  {splitMode === 'timeline' && (
                    <TimelineView
                      documents={[docItem]}
                      cards={cards}
                      events={timelineEvents}
                      defaultDocId={docItem.id}
                      compact
                      onAddEvent={onAddTimelineEvent}
                      onUpdateEvent={onUpdateTimelineEvent}
                      onDeleteEvent={onDeleteTimelineEvent}
                      onOpenManuscriptSection={(_docId, secId) => {
                        if (secId && sections.some((s) => s.id === secId)) {
                          setActiveDraftId(null);
                          setContinuousReaderMode(false);
                          setActiveSectionId(secId);
                        }
                      }}
                    />
                  )}

                  {splitMode === 'reference' && (
                    <div className="h-full flex flex-col overflow-hidden">
                      <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                          Reading:
                        </span>
                        <select
                          value={referenceSectionId}
                          onChange={(e) => setReferenceSectionId(e.target.value)}
                          className="flex-1 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs focus:outline-none"
                        >
                          {sections.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title} ({s.kind})
                            </option>
                          ))}
                          {drafts.map((d) => (
                            <option key={`ref-draft-${d.id}`} value={`draft:${d.id}`}>
                              Alternate Draft: {d.title}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex-1 overflow-y-auto p-5">
                        {(() => {
                          if (referenceSectionId.startsWith('draft:')) {
                            const dr = drafts.find(
                              (d) => d.id === referenceSectionId.replace('draft:', '')
                            );
                            if (!dr) return null;
                            return (
                              <div className="space-y-3">
                                <h4 className="font-editorial text-xl font-medium">{dr.title}</h4>
                                <div
                                  className="october-editor font-editorial text-sm leading-relaxed text-[var(--text-secondary)]"
                                  dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(dr.contentHtml) }}
                                />
                              </div>
                            );
                          }
                          const refSec =
                            sections.find((s) => s.id === referenceSectionId) || sections[0];
                          if (!refSec) return null;
                          return (
                            <div className="space-y-3">
                              <div className="flex items-center justify-between gap-2">
                                <h4 className="font-editorial text-xl font-medium">
                                  {refSec.title}
                                </h4>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveDraftId(null);
                                    setContinuousReaderMode(false);
                                    setActiveSectionId(refSec.id);
                                  }}
                                  className="text-xs text-[var(--ink-warm)] hover:underline whitespace-nowrap"
                                >
                                  Edit in Main Pane
                                </button>
                              </div>
                              <div
                                className="october-editor font-editorial text-sm leading-relaxed text-[var(--text-secondary)]"
                                dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(refSec.contentHtml) }}
                              />
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  )}

                  {splitMode === 'feedback' && activeSection && (
                    <BetaFeedbackPane
                      docTitle={docItem.title}
                      activeSection={activeSection}
                      comments={comments}
                      betaInvites={docItem.betaInvites || []}
                      selectionQuote={selectionQuote}
                      betaPreviewMode={betaPreviewMode}
                      onToggleBetaPreview={() => setBetaPreviewMode((v) => !v)}
                      onAddFeedback={(payload) => {
                        onAddComment({
                          ...payload,
                          pageIndex: -1,
                          sectionId: activeSection.id,
                          sectionTitle: activeSection.title,
                        });
                        setSelectionQuote('');
                        pushToast(
                          payload.commentKind === 'suggestion'
                            ? 'Suggested edit added'
                            : 'Feedback posted'
                        );
                      }}
                      onAcceptSuggestion={handleAcceptSuggestion}
                      onDismissSuggestion={(cid) => {
                        const target = comments.find((c) => c.id === cid);
                        if (target) {
                          onUpdateComment?.({
                            ...target,
                            suggestionStatus: 'dismissed',
                            resolved: true,
                            updatedAt: Date.now(),
                          });
                        }
                      }}
                      onReplyComment={onReplyComment}
                      onResolveComment={onResolveComment}
                      onCreateBetaInvite={(name, role, expiresInDays) => {
                        const safeDays = clampInviteExpiryDays(expiresInDays ?? 14);
                        const now = Date.now();
                        const invite: BetaReaderInvite = {
                          id: `inv-${now}`,
                          name,
                          role,
                          targetSectionId: activeSection.id,
                          inviteCode: generateSecureInviteCode(),
                          createdAt: now,
                          expiresAt: now + safeDays * 86_400_000,
                          revoked: false,
                        };
                        const updatedDoc: WritingDocument = {
                          ...docItem,
                          readingCircleEnabled: true,
                          betaInvites: [invite, ...(docItem.betaInvites || [])],
                          updatedAt: now,
                        };
                        onUpdateDocument(updatedDoc);
                        onSyncRestrictedInvite?.(updatedDoc, invite.inviteCode, name, {
                          expiresInDays: safeDays,
                          role,
                        });
                        pushToast(`Created ${safeDays}-day review invite for ${name}`);
                      }}
                      onRevokeBetaInvite={(invite) => {
                        const updatedDoc: WritingDocument = {
                          ...docItem,
                          betaInvites: (docItem.betaInvites || []).map((item) =>
                            item.id === invite.id ? { ...item, revoked: true } : item
                          ),
                          updatedAt: Date.now(),
                        };
                        onUpdateDocument(updatedDoc);
                        onRevokeRestrictedInvite?.(invite.inviteCode);
                        pushToast(`Revoked invite for ${invite.name}`);
                      }}
                      onShareToForum={
                        onShareExcerptToForum
                          ? () => {
                              const plain = activeHtml
                                .replace(/<[^>]+>/g, ' ')
                                .replace(/\s+/g, ' ')
                                .trim()
                                .slice(0, 1400);
                              onShareExcerptToForum({
                                title: `Beta Critique Request: ${docItem.title} — ${activeSection.title}`,
                                body: `Looking for human beta reader feedback on pacing, voice, and clarity.\n\n---\n\n${plain}`,
                              });
                              pushToast('Shared excerpt to Critique Forum');
                            }
                          : undefined
                      }
                    />
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Medium / Notion-Style Floating Formatting & Margin Bubble Bar */}
        {selectionRect && (
          <div
            data-editor-bubble-bar="true"
            style={{ top: selectionRect.top, left: selectionRect.left }}
            className="fixed z-40 flex items-center gap-0.5 p-1 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-2xl text-xs font-medium"
          >
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                execFormat('bold');
              }}
              aria-label="Bold"
              title="Bold"
              className="p-1.5 rounded-[4px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                execFormat('italic');
              }}
              aria-label="Italic"
              title="Italic"
              className="p-1.5 rounded-[4px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                execFormat('underline');
              }}
              aria-label="Underline"
              title="Underline"
              className="p-1.5 rounded-[4px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <Underline className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                execFormat('formatBlock', 'h2');
              }}
              aria-label="Heading"
              title="Heading"
              className="px-1.5 py-1 rounded-[4px] text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              H2
            </button>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                execFormat('formatBlock', 'blockquote');
              }}
              aria-label="Quote"
              title="Blockquote"
              className="p-1.5 rounded-[4px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <Quote className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                handleInsertLink();
              }}
              aria-label="Link"
              title="Insert link"
              className="p-1.5 rounded-[4px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <Link2 className="w-3.5 h-3.5" />
            </button>

            <span className="w-px h-4 bg-[var(--border-hairline)] mx-1" aria-hidden="true" />

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleStartCommentFromSelection}
              className="flex items-center gap-1 px-2 py-1 rounded-[4px] text-[var(--text-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-contrast)] transition-colors whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Comment</span>
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setQuietMode(false);
                setSplitMode('feedback');
                setSelectionRect(null);
              }}
              className="flex items-center gap-1 px-2 py-1 rounded-[4px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap"
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Suggest</span>
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                handleSaveCutting(selectionQuote, 'Saved from editor selection');
                setSelectionRect(null);
              }}
              className="flex items-center gap-1 px-2 py-1 rounded-[4px] text-[var(--ink-warm)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap"
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>Cut</span>
            </button>
          </div>
        )}

        {/* Quiet Toast Notification */}
        {editorToast && (
          <div className="absolute bottom-16 right-5 z-50 px-3.5 py-2 rounded-[6px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium shadow-xl flex items-center gap-2 pointer-events-none">
            <Check className="w-3.5 h-3.5" />
            <span>{editorToast}</span>
          </div>
        )}

        {/* Formatting Toolbar (visible by default; hidden in Focus Mode or toggleable in ⋯) */}
        {showFormattingBar && !quietMode && (
        <div
          aria-label="Formatting toolbar"
          className={
            customization.toolbarDock === 'top'
              ? 'order-first mx-auto mt-2 mb-1 z-30 max-w-[96%] overflow-x-auto transition-opacity duration-200'
              : 'absolute bottom-4 left-1/2 -translate-x-1/2 z-30 max-w-[96%] overflow-x-auto transition-opacity duration-200'
          }
        >
          <div className="flex items-center gap-0.5 sm:gap-1 px-3 py-1.5 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md shadow-[0_6px_28px_rgba(0,0,0,0.10)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.45)] ring-1 ring-[var(--border-hairline)]">
            <button type="button" onClick={() => execFormat('undo')} title="Undo" className="p-1.5 rounded-full hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Undo2 className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => execFormat('redo')} title="Redo" className="p-1.5 rounded-full hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Redo2 className="w-4 h-4" />
            </button>

            <div className="w-px h-4 bg-[var(--border-hairline)] mx-1" />

            <button type="button" onClick={() => execFormat('formatBlock', 'H1')} title="Heading 1" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Heading1 className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => execFormat('formatBlock', 'H2')} title="Heading 2" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Heading2 className="w-4 h-4" />
            </button>

            <div className="w-px h-4 bg-[var(--border-hairline)] mx-1" />

            <button type="button" onClick={() => execFormat('bold')} title="Bold" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]">
              <Bold className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => execFormat('italic')} title="Italic" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]">
              <Italic className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => execFormat('underline')} title="Underline" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]">
              <Underline className="w-4 h-4" />
            </button>
            <button type="button" onClick={handleInsertSpoiler} title="Spoiler (select text to blur)" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <EyeOff className="w-4 h-4" />
            </button>

            <div className="w-px h-4 bg-[var(--border-hairline)] mx-1" />

            {/* Text Color */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowColorMenu((v) => !v);
                  setShowHighlightMenu(false);
                }}
                title="Text color"
                className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
              >
                <Type className="w-4 h-4" />
              </button>
              {showColorMenu && (
                <div className="absolute bottom-10 left-0 flex gap-1.5 p-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl">
                  {['#F4F1EA', '#E5A93B', '#60A5FA', '#8FB996', '#F87171', '#18181B'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        execFormat('foreColor', c);
                        setShowColorMenu(false);
                      }}
                      className="w-5 h-5 rounded-full border border-[var(--border-hairline)]"
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Highlight Color */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowHighlightMenu((v) => !v);
                  setShowColorMenu(false);
                }}
                title="Highlight color"
                className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
              >
                <Highlighter className="w-4 h-4" />
              </button>
              {showHighlightMenu && (
                <div className="absolute bottom-10 left-0 flex gap-1.5 p-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl">
                  {['rgba(229,169,59,0.3)', 'rgba(96,165,250,0.3)', 'rgba(143,185,150,0.3)', 'transparent'].map(
                    (c, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          execFormat('hiliteColor', c);
                          setShowHighlightMenu(false);
                        }}
                        className="w-5 h-5 rounded-full border border-[var(--border-hairline)]"
                        style={{ backgroundColor: c === 'transparent' ? '#27272A' : c }}
                      />
                    )
                  )}
                </div>
              )}
            </div>

            <div className="w-px h-4 bg-[var(--border-hairline)] mx-1" />

            <button type="button" onClick={() => execFormat('insertUnorderedList')} title="Bullet list" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <List className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => execFormat('insertOrderedList')} title="Numbered list" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <ListOrdered className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => execFormat('justifyLeft')} title="Align left" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <AlignLeft className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => execFormat('justifyCenter')} title="Align center" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <AlignCenter className="w-4 h-4" />
            </button>

            <div className="w-px h-4 bg-[var(--border-hairline)] mx-1" />

            <button type="button" onClick={handleInsertLink} title="Insert link" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Link2 className="w-4 h-4" />
            </button>
            <label title="Insert image" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] cursor-pointer">
              <ImageIcon className="w-4 h-4" />
              <input type="file" accept="image/*" onChange={handleInsertImage} className="hidden" />
            </label>
            <button type="button" onClick={() => execFormat('formatBlock', 'BLOCKQUOTE')} title="Blockquote" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Quote className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => execFormat('insertHorizontalRule')} title="Divider" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={insertManualPageBreak}
              title="Insert page break (Ctrl+Enter)"
              aria-label="Insert page break"
              className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
            >
              <SeparatorHorizontal className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => execFormat('outdent')} title="Unindent" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Outdent className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => execFormat('indent')} title="Indent" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Indent className="w-4 h-4" />
            </button>

            <div className="w-px h-4 bg-[var(--border-hairline)] mx-1" />

            <button type="button" onClick={() => setShowStickerStudio(true)} title="Stickers" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Sticker className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => setShowCoverStudio(true)} title="Book cover studio" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Palette className="w-4 h-4" />
            </button>

            <div className="w-px h-4 bg-[var(--border-hairline)] mx-1" />

            <select
              value={zoomPercent}
              onChange={(e) => setZoomPercent(Number(e.target.value))}
              aria-label="Zoom level"
              className="bg-transparent text-xs font-mono-nums text-[var(--text-secondary)] focus:outline-none px-1 cursor-pointer"
            >
              <option value={85} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">85%</option>
              <option value={100} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">100%</option>
              <option value={115} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">115%</option>
              <option value={125} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">125%</option>
            </select>
          </div>
        </div>
        )}
      </div>

      {/* RIGHT INSPECTOR SIDEBAR */}
      {showRight && (
        <aside className="w-[280px] shrink-0 h-full bg-[var(--bg-sidebar)] flex flex-col justify-between">
          {rightTool === 'menu' ? (
            <>
              <div className="p-3.5 space-y-1 overflow-y-auto">
                <p className="px-3 py-1.5 text-xs font-medium text-[var(--text-muted)]">
                  Studio Tools
                </p>
                {(
                  [
                    { id: 'format', label: 'Page & format', icon: Type },
                    { id: 'outline', label: 'Outline', icon: ListTree },
                    { id: 'find', label: 'Find & replace', icon: Search },
                    { id: 'spell', label: 'Spell check', icon: SpellCheck },
                    { id: 'stickers', label: 'Stickers', icon: Sticker },
                    { id: 'history', label: 'Version history', icon: History },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setRightTool(item.id)}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  );
                })}

                <button
                  onClick={onOpenFlipbook}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/10 transition-colors font-medium"
                >
                  <span className="flex items-center gap-3">
                    <BookOpen className="w-4 h-4" />
                    <span>Flipbook</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                {(
                  [
                    {
                      id: 'margin',
                      label: `Margin notes (${activePageMarginNotes.length})`,
                      icon: StickyNote,
                    },
                    { id: 'comments', label: `Comments (${comments.length})`, icon: MessageSquare },
                    { id: 'share', label: 'Share & export', icon: Share2 },
                    { id: 'collaborators', label: 'Collaborators', icon: Users },
                    { id: 'chat', label: 'Chat', icon: MessageCircle },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setRightTool(item.id)}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  );
                })}
              </div>

              <div className="p-3.5">
                <button
                  onClick={() => onCreateDraft(`Draft ${drafts.length + 1}`)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-full text-xs font-medium bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  New Draft
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-4 py-3 flex items-center gap-2">
                <button
                  onClick={() => setRightTool('menu')}
                  className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <h3 className="font-editorial text-base font-semibold text-[var(--text-primary)] capitalize">
                  {rightTool === 'find'
                    ? 'Find & Replace'
                    : rightTool === 'spell'
                    ? 'Spell Check'
                    : rightTool === 'history'
                    ? 'Version History'
                    : rightTool === 'margin'
                    ? 'Margin Notes'
                    : rightTool}
                </h3>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
                {/* FORMAT & DOCUMENT STYLE PANEL */}
                {rightTool === 'format' && (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <p className="text-[var(--text-muted)] font-medium">Page Format</p>
                      <div className="flex flex-wrap gap-1.5">
                        {MOOD_OPTIONS.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() =>
                              onUpdateDocument({ ...docItem, mood: m.id, updatedAt: Date.now() })
                            }
                            title={m.hint}
                            className={`px-3 py-1.5 rounded-full text-xs transition-colors ${
                              docItem.mood === m.id
                                ? 'bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] font-medium'
                                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[var(--text-muted)] font-medium">Block Style</p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          { label: 'Heading 1', tag: 'H1' },
                          { label: 'Heading 2', tag: 'H2' },
                          { label: 'Body Text', tag: 'P' },
                          { label: 'Quote', tag: 'BLOCKQUOTE' },
                        ].map((b) => (
                          <button
                            key={b.tag}
                            onClick={() => execFormat('formatBlock', b.tag)}
                            className="px-2.5 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] text-left"
                          >
                            {b.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[var(--text-muted)] font-medium">Lists & Alignment</p>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          onClick={() => execFormat('insertUnorderedList')}
                          className="px-2.5 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                        >
                          Bullet List
                        </button>
                        <button
                          onClick={() => execFormat('insertOrderedList')}
                          className="px-2.5 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                        >
                          Numbered List
                        </button>
                        <button
                          onClick={() => execFormat('justifyLeft')}
                          className="px-2.5 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                        >
                          Align Left
                        </button>
                        <button
                          onClick={() => execFormat('justifyCenter')}
                          className="px-2.5 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                        >
                          Center
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* OUTLINE PANEL */}
                {rightTool === 'outline' && (
                  <div className="space-y-2">
                    {outlineHeadings.length === 0 ? (
                      <p className="text-[var(--text-muted)]">
                        Add H1 or H2 headings in Format to auto-build your document outline.
                      </p>
                    ) : (
                      outlineHeadings.map((h, i) => (
                        <div
                          key={i}
                          style={{ paddingLeft: `${(h.level - 1) * 12}px` }}
                          className="py-1.5 text-[var(--text-primary)] border-b border-[var(--border-hairline)]/50 truncate"
                        >
                          {h.text}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* FIND & REPLACE */}
                {rightTool === 'find' && (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-[var(--text-muted)]">Find</label>
                      <input
                        type="text"
                        value={findQuery}
                        onChange={(e) => setFindQuery(e.target.value)}
                        className="w-full px-3 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[var(--text-muted)]">Replace with</label>
                      <input
                        type="text"
                        value={replaceQuery}
                        onChange={(e) => setReplaceQuery(e.target.value)}
                        className="w-full px-3 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-[var(--text-secondary)]">
                      <input
                        type="checkbox"
                        checked={matchCase}
                        onChange={(e) => setMatchCase(e.target.checked)}
                      />
                      Match case
                    </label>
                    <button
                      onClick={handleReplaceAll}
                      className="w-full py-2 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium"
                    >
                      Replace All
                    </button>
                  </div>
                )}

                {/* SPELL CHECK & CUSTOM DICTIONARY */}
                {rightTool === 'spell' && (
                  <div className="space-y-4">
                    <div className="p-3 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">Sentences</span>
                        <span className="font-mono-nums text-[var(--text-primary)]">
                          {spellInsights.sentencesCount}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">Avg. Sentence Length</span>
                        <span className="font-mono-nums text-[var(--text-primary)]">
                          {spellInsights.avgSentenceLen} words
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">Custom Dictionary Terms</span>
                        <span className="font-mono-nums text-[var(--ink-warm)]">
                          {customDictionary.length} saved
                        </span>
                      </div>
                    </div>

                    <div>
                      <p className="text-[var(--text-muted)] mb-1.5">Repeated Adjacent Words</p>
                      {spellInsights.repeatedWords.length === 0 ? (
                        <p className="text-[var(--text-secondary)]">No repeated words detected.</p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {spellInsights.repeatedWords.map((w, i) => (
                            <span
                              key={i}
                              className="px-2 py-1 rounded bg-amber-500/15 text-amber-400 font-mono-nums"
                            >
                              {w}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                      <p className="text-[var(--text-muted)]">
                        Unfamiliar Names &amp; Terms ({spellInsights.unfamiliarWords.length})
                      </p>
                      {spellInsights.unfamiliarWords.length === 0 ? (
                        <p className="text-[var(--text-secondary)]">
                          All detected proper nouns and coined terms are recognized.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {spellInsights.unfamiliarWords.map((item) => (
                            <div
                              key={item.word}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                            >
                              <span className="text-[var(--text-primary)] truncate">
                                {item.word}
                                {item.count > 1 && (
                                  <span className="ml-1.5 text-[10px] font-mono-nums text-[var(--text-muted)]">
                                    ×{item.count}
                                  </span>
                                )}
                              </span>
                              {onAddDictionaryWord && (
                                <button
                                  type="button"
                                  onClick={() => onAddDictionaryWord(item.word, 'term')}
                                  className="text-[11px] font-medium text-[var(--ink-warm)] hover:underline shrink-0"
                                >
                                  + Dictionary
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {spellInsights.recognizedCustomWords.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
                        <p className="text-[var(--text-muted)]">
                          Recognized from Dictionary &amp; Wiki
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                          {spellInsights.recognizedCustomWords.join(' · ')}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* STICKERS PANEL */}
                {rightTool === 'stickers' && (
                  <div className="space-y-4">
                    <button
                      onClick={() => setShowStickerStudio(true)}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium"
                    >
                      <Palette className="w-4 h-4" />
                      Make Custom Sticker
                    </button>
                    <p className="text-[var(--text-muted)]">
                      Click any sticker to place it onto your page:
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {stickers.map((stk) => (
                        <button
                          key={stk.id}
                          onClick={() => handlePlaceSticker(stk)}
                          title={`Add ${stk.name}`}
                          className="p-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] transition-colors flex flex-col items-center gap-1"
                        >
                          <div
                            className="w-12 h-12"
                            dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(stk.svgMarkup) }}
                          />
                          <span className="text-[10px] text-[var(--text-secondary)] truncate w-full text-center">
                            {stk.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* VERSION HISTORY */}
                {rightTool === 'history' && (
                  <div className="space-y-3">
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={versionLabel}
                        onChange={(e) => setVersionLabel(e.target.value)}
                        placeholder="Snapshot label..."
                        className="flex-1 px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      />
                      <button
                        onClick={() => {
                          onSaveVersion(versionLabel.trim() || `Snapshot ${versions.length + 1}`);
                          setVersionLabel('');
                        }}
                        className="px-3 py-1.5 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium"
                      >
                        Save
                      </button>
                    </div>
                    <div className="space-y-2">
                      {versions.length === 0 ? (
                        <div className="py-6 text-center">
                          <p className="text-[11px] text-[var(--text-muted)]">
                            No saved snapshots yet.
                          </p>
                        </div>
                      ) : (
                        versions.map((v) => (
                          <div
                            key={v.id}
                            className="p-3 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-1.5"
                          >
                            <div className="flex justify-between items-center">
                              <span className="font-medium text-[var(--text-primary)]">{v.label}</span>
                              <span className="font-mono-nums text-[var(--text-muted)]">{v.wordCount}w</span>
                            </div>
                            <button
                              onClick={() => {
                                onRestoreVersion(v);
                                if (editorRef.current) {
                                  editorRef.current.innerHTML = sanitizeRichHtml(v.contentHtml);
                                }
                              }}
                              className="text-[var(--ink-warm)] hover:underline"
                            >
                              Restore this version
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* PER-PAGE MARGIN NOTES */}
                {rightTool === 'margin' && (
                  <div className="space-y-3">
                    <div className="space-y-2">
                      <p className="text-[var(--text-muted)]">
                        Margin notes for Page {activeVisualPage} of {visualPageCount} ({activeSection?.title || docItem.title}):
                      </p>
                      {visualPageCount > 1 && (
                        <div className="flex flex-wrap gap-1">
                          {Array.from({ length: visualPageCount }, (_, idx) => {
                            const p = idx + 1;
                            const count = sectionMarginSummary.byPage[p] || 0;
                            return (
                              <button
                                key={p}
                                type="button"
                                onClick={() => scrollToVisualPage(p)}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-mono-nums transition-colors ${
                                  activeVisualPage === p
                                    ? 'bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] font-medium'
                                    : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                P{p}
                                {count > 0 ? ` · ${count}` : ''}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <form
                      onSubmit={(e) => handleAddPageMarginNote(e, activeVisualPage)}
                      className="space-y-2"
                    >
                      <textarea
                        rows={3}
                        value={marginDraftsByPage[activeVisualPage] || ''}
                        onChange={(e) =>
                          setMarginDraftsByPage((prev) => ({
                            ...prev,
                            [activeVisualPage]: e.target.value,
                          }))
                        }
                        placeholder={`Add a margin note for Page ${activeVisualPage}…`}
                        className="w-full p-3 rounded-xl bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] leading-relaxed focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40"
                      />
                      <button
                        type="submit"
                        disabled={!(marginDraftsByPage[activeVisualPage] || '').trim()}
                        className="w-full py-2 rounded-full bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/22 font-medium disabled:opacity-40 transition-colors"
                      >
                        + Add note to Page {activeVisualPage}
                      </button>
                    </form>

                    {activePageMarginNotes.length === 0 ? (
                      <p className="text-[var(--text-muted)] text-center py-4">
                        No notes on Page {activeVisualPage} yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {activePageMarginNotes.map((note) => (
                          <div
                            key={note.id}
                            className="p-3 rounded-xl bg-[var(--bg-surface)] space-y-1.5"
                          >
                            <p className="text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
                              {note.text}
                            </p>
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => handleDeletePageMarginNote(note.id, activeVisualPage)}
                                className="text-[11px] text-[var(--text-muted)] hover:text-rose-500"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* GOOGLE DOCS-STYLE COMMENTS */}
                {rightTool === 'comments' && (
                  <div className="space-y-3">
                    <form onSubmit={handlePostComment} className="space-y-2 pb-3 border-b border-[var(--border-hairline)]">
                      {selectionQuote && (
                        <p className="italic text-[11px] text-[var(--text-secondary)] bg-[var(--bg-elevated)] px-2.5 py-1.5 rounded">
                          “{selectionQuote}”
                        </p>
                      )}
                      <textarea
                        rows={2}
                        value={commentInput}
                        onChange={(e) => setCommentInput(e.target.value)}
                        placeholder="Add a Google Docs–style comment..."
                        className="w-full p-2.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      />
                      <button
                        type="submit"
                        disabled={!commentInput.trim()}
                        className="w-full py-1.5 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium disabled:opacity-40"
                      >
                        Comment
                      </button>
                    </form>

                    {comments.map((c) => (
                      <div
                        key={c.id}
                        className={`p-3 rounded-[4px] border border-[var(--border-hairline)] space-y-2 ${
                          c.resolved ? 'opacity-55 bg-[var(--bg-canvas)]' : 'bg-[var(--bg-surface)]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[var(--text-primary)]">{c.authorName}</span>
                          <button
                            onClick={() => onResolveComment(c.id)}
                            className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-primary)]"
                          >
                            <Check className="w-3 h-3" />
                            {c.resolved ? 'Reopen' : 'Resolve'}
                          </button>
                        </div>
                        {c.quoteText && (
                          <p className="italic text-[11px] text-[var(--text-secondary)] bg-black/15 px-2 py-1 rounded">
                            “{c.quoteText}”
                          </p>
                        )}
                        <p className="text-[var(--text-primary)] leading-relaxed">{c.body}</p>

                        {c.replies.map((r) => (
                          <div key={r.id} className="pl-2.5 border-l border-[var(--border-hairline)] space-y-0.5">
                            <p className="font-medium text-[11px] text-[var(--text-secondary)]">
                              {r.authorName}
                            </p>
                            <p className="text-[11px] text-[var(--text-primary)]">{r.body}</p>
                          </div>
                        ))}

                        <div className="flex gap-1.5 pt-1">
                          <input
                            type="text"
                            value={replyDrafts[c.id] || ''}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                            }
                            placeholder="Reply..."
                            className="flex-1 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-primary)]"
                          />
                          <button
                            onClick={() => {
                              const txt = replyDrafts[c.id]?.trim();
                              if (!txt) return;
                              onReplyComment(c.id, txt);
                              setReplyDrafts((prev) => ({ ...prev, [c.id]: '' }));
                            }}
                            className="px-2 py-1 rounded bg-[var(--bg-elevated)] text-[11px] text-[var(--text-primary)]"
                          >
                            Reply
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* SHARE & EXPORT */}
                {rightTool === 'share' && (
                  <div className="space-y-4">
                    <div className="pb-3 border-b border-[var(--border-hairline)] space-y-2.5">
                      <div className="min-w-0">
                        <p className="font-editorial text-base text-[var(--text-primary)] truncate">
                          {docItem.title || 'Untitled'}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Send friends a quiet chapbook link where they can highlight lines in the margin.
                        </p>
                      </div>
                      {onPreviewBookLink && (
                        <button
                          type="button"
                          onClick={() => onPreviewBookLink(docItem)}
                          className="w-full py-2 px-3 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-92 transition-opacity"
                        >
                          Open book link preview →
                        </button>
                      )}
                    </div>

                    <div className="p-3 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2.5">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-[var(--text-primary)] font-medium">Publish to Public Feed</span>
                        <input
                          type="checkbox"
                          checked={docItem.isPublic}
                          onChange={() => {
                            if (onTogglePublish) {
                              void onTogglePublish(docItem.id);
                            } else {
                              onUpdateDocument({
                                ...docItem,
                                isPublic: !docItem.isPublic,
                                updatedAt: Date.now(),
                              });
                            }
                          }}
                        />
                      </label>
                      {docItem.isPublic && onPublishNewEdition && (
                        <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[var(--text-muted)]">
                              {docItem.publishedRevision
                                ? `Published Edition v${docItem.publishedRevision}`
                                : 'Published Edition'}
                            </span>
                            {((docItem.publishedContentHash &&
                              docItem.contentHash &&
                              docItem.contentHash !== docItem.publishedContentHash) ||
                              (typeof docItem.revision === 'number' &&
                                typeof docItem.publishedRevision === 'number' &&
                                docItem.revision > docItem.publishedRevision)) && (
                              <span className="text-[10px] text-[var(--ink-warm)]">
                                Unpublished private edits
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => void onPublishNewEdition(docItem.id)}
                            className="w-full py-1.5 px-2.5 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90 transition-opacity"
                          >
                            Publish New Edition
                          </button>
                          <p className="text-[10px] text-[var(--text-muted)]">
                            Private edits stay private until you publish a new edition.
                          </p>
                        </div>
                      )}
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-[var(--text-primary)] font-medium">Reading Circle Annotations</span>
                        <input
                          type="checkbox"
                          checked={docItem.readingCircleEnabled}
                          onChange={() =>
                            onUpdateDocument({
                              ...docItem,
                              readingCircleEnabled: !docItem.readingCircleEnabled,
                              updatedAt: Date.now(),
                            })
                          }
                        />
                      </label>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[var(--text-muted)]">Hardcover Book Edition</p>
                        <button
                          type="button"
                          onClick={() => setShowCoverStudio(true)}
                          className="text-xs text-[var(--ink-warm)] hover:underline flex items-center gap-1"
                        >
                          <Palette className="w-3 h-3" />
                          Cover Studio
                        </button>
                      </div>
                      <div className="flex gap-2.5 overflow-x-auto py-1 px-0.5">
                        {BOOKCLOTH_PALETTE.map((swatch) => {
                          const selected =
                            !docItem.coverUrl && docItem.coverDesign?.bgHex === swatch.bgHex;
                          return (
                            <button
                              key={swatch.id}
                              type="button"
                              onClick={() =>
                                onUpdateDocument({
                                  ...docItem,
                                  coverUrl: '',
                                  coverDesign: buildClothCoverDesign(swatch, {
                                    titleFont: docItem.coverDesign?.titleFont || 'editorial',
                                    titleAlign: docItem.coverDesign?.titleAlign || 'left',
                                    authorLine: docItem.coverDesign?.authorLine,
                                  }),
                                  updatedAt: Date.now(),
                                })
                              }
                              title={swatch.label}
                              className={`rounded-[4px] p-0.5 transition-all shrink-0 ${
                                selected
                                  ? 'ring-2 ring-[var(--accent-primary)] -translate-y-0.5'
                                  : 'opacity-85 hover:opacity-100'
                              }`}
                            >
                              <HardcoverBook
                                title={swatch.label}
                                coverUrl=""
                                coverDesign={buildClothCoverDesign(swatch)}
                                size="xs"
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      onClick={copyShareUrl}
                      className="w-full flex items-center justify-center gap-2 py-2 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedLink ? 'Copied Share Link!' : 'Copy Reading Circle Link'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        exportDocumentAsPrintPdf(docItem, {
                          trimSize: 'trade-6x9',
                          customFontFamily: activeCustomFont?.familyName,
                        })
                      }
                      className="w-full flex items-center justify-center gap-2 py-2 rounded-[4px] border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] font-medium hover:bg-[var(--accent-primary)]/15 transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Export Print-Ready PDF (6×9 Book)
                    </button>

                    <button
                      onClick={handleExportMarkdown}
                      className="w-full flex items-center justify-center gap-2 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Markdown (.md)
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => void exportDocumentAsDocx(docItem)}
                        className="flex items-center justify-center gap-1.5 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <Download className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                        Word (.docx)
                      </button>
                      <button
                        type="button"
                        onClick={() => void exportDocumentAsEpub(docItem)}
                        className="flex items-center justify-center gap-1.5 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <Download className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                        eBook (.epub)
                      </button>
                    </div>
                  </div>
                )}

                {/* COLLABORATORS */}
                {rightTool === 'collaborators' && (
                  <div className="space-y-3">
                    <p className="text-[var(--text-muted)]">
                      Add collaborator UID or share the Reading Circle link:
                    </p>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={collabUidInput}
                        onChange={(e) => setCollabUidInput(e.target.value)}
                        placeholder="Collaborator UID..."
                        className="flex-1 px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      />
                      <button
                        onClick={() => {
                          const uid = collabUidInput.trim();
                          if (!uid) return;
                          onUpdateDocument({
                            ...docItem,
                            collaboratorIds: Array.from(new Set([...(docItem.collaboratorIds || []), uid])),
                            updatedAt: Date.now(),
                          });
                          setCollabUidInput('');
                        }}
                        className="px-3 py-1.5 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium"
                      >
                        Add
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      <div className="p-2.5 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex justify-between">
                        <span className="text-[var(--text-primary)]">{docItem.ownerName}</span>
                        <span className="text-[var(--text-muted)]">Owner</span>
                      </div>
                      {(docItem.collaboratorIds || []).map((cid) => (
                        <div
                          key={cid}
                          className="p-2.5 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex justify-between items-center"
                        >
                          <span className="text-[var(--text-primary)] truncate">{cid}</span>
                          <button
                            onClick={() =>
                              onUpdateDocument({
                                ...docItem,
                                collaboratorIds: docItem.collaboratorIds.filter((id) => id !== cid),
                              })
                            }
                            className="text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* COLLABORATOR CHAT */}
                {rightTool === 'chat' && (
                  <div className="flex flex-col h-full justify-between space-y-3">
                    <div className="space-y-2">
                      {chatMessages.length === 0 ? (
                        <p className="text-[var(--text-muted)]">
                          Start a discussion with your co-authors or reading circle.
                        </p>
                      ) : (
                        chatMessages.map((msg) => (
                          <div key={msg.id} className="p-2.5 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                            <p className="font-medium text-[var(--accent-primary)]">{msg.authorName}</p>
                            <p className="text-[var(--text-primary)] mt-0.5">{msg.text}</p>
                          </div>
                        ))
                      )}
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!chatText.trim()) return;
                        onSendChat(chatText.trim());
                        setChatText('');
                      }}
                      className="flex gap-1.5 pt-2 border-t border-[var(--border-hairline)]"
                    >
                      <input
                        type="text"
                        value={chatText}
                        onChange={(e) => setChatText(e.target.value)}
                        placeholder="Message collaborators..."
                        className="flex-1 px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      />
                      <button
                        type="submit"
                        className="p-2 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      )}

      <WritingMusicPlayer
        isOpen={showMusicPopover}
        onClose={() => setShowMusicPopover(false)}
        onPlayingStateChange={handleMusicPlayingChange}
      />

      {showStickerStudio && (
        <Suspense fallback={null}>
          <StickerStudioModal
            ownerId={currentUserId}
            onClose={() => setShowStickerStudio(false)}
            onSaveSticker={(stk) => {
              onSaveCustomSticker(stk);
              handlePlaceSticker(stk);
            }}
          />
        </Suspense>
      )}

      <AnimatePresence>
        {showCoverStudio && (
          <Suspense fallback={null}>
            <BookCoverStudioModal
              title={docItem.title}
              author={docItem.ownerName}
              mood={docItem.mood}
              wordCount={docItem.wordCount}
              initialCoverUrl={docItem.coverUrl}
              initialCoverDesign={docItem.coverDesign}
              onSave={({ coverUrl, coverDesign }) => {
                onUpdateDocument({
                  ...docItem,
                  coverUrl,
                  coverDesign,
                  updatedAt: Date.now(),
                });
                setShowCoverStudio(false);
              }}
              onClose={() => setShowCoverStudio(false)}
            />
          </Suspense>
        )}
      </AnimatePresence>

      <StoryBibleDrawer
        open={showStoryBibleDrawer}
        initialTab={storyBibleTab}
        focusedCardId={storyBibleCardId}
        document={docItem}
        sections={sections}
        activeSectionId={activeSectionId}
        cards={cards}
        moodboardItems={moodboardItems}
        timelineEvents={timelineEvents}
        currentUserId={currentUserId}
        onClose={() => setShowStoryBibleDrawer(false)}
        onSelectSection={(secId) => {
          setActiveSectionId(secId);
          setActiveDraftId(null);
        }}
        onInsertMention={(card) => {
          handleInsertMentionCard(card, false);
          setShowStoryBibleDrawer(false);
        }}
        onAddCard={onAddCard}
        onAddTimelineEvent={onAddTimelineEvent}
        onOpenFullStoryBible={
          onOpenStoryBible || onOpenWikiCardInStudio
            ? (drawerTab, cardId) => {
                setShowStoryBibleDrawer(false);
                if (onOpenStoryBible) {
                  onOpenStoryBible(drawerTab, cardId);
                } else if (cardId && onOpenWikiCardInStudio) {
                  onOpenWikiCardInStudio(cardId);
                }
              }
            : undefined
        }
      />
    </div>
  );
};
