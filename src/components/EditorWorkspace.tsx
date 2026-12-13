import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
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
  Highlighter,
  History,
  Hourglass,
  Image as ImageIcon,
  Indent,
  Italic,
  LampDesk,
  LayoutGrid,
  Link2,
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
import { BetaFeedbackPane } from './BetaFeedbackPane';
import { DraftCompareWorkbench, appendParagraphHtml } from './DraftCompareWorkbench';
import { HardcoverBook } from './HardcoverBook';
import { extractMentionQuery, filterMentionCards } from '../utils/islandBridge';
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
const WritingRoomModal = lazy(() =>
  import('./WritingRoomModal').then((m) => ({ default: m.WritingRoomModal }))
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
  const [showWritingRoomModal, setShowWritingRoomModal] = useState(false);
  const [showStoryBibleDrawer, setShowStoryBibleDrawer] = useState(false);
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

  const editorRef = useRef<HTMLDivElement | null>(null);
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
  };

  const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    const mentionEl = target?.closest?.('.october-mention-token') as HTMLElement | null;
    if (mentionEl) {
      const cardId = mentionEl.getAttribute('data-card-id');
      if (cardId) {
        const found = cards.find((c) => c.id === cardId);
        if (found) {
          setQuickPeekCard(found);
          return;
        }
      }
    }
    if (quickPeekCard) {
      setQuickPeekCard(null);
    }
  };

  const handleContentInput = () => {
    if (!editorRef.current || betaPreviewMode) return;
    detectCaretMention();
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

  const measureClass =
    customization.measureWidth === 'narrow'
      ? 'max-w-[58ch]'
      : customization.measureWidth === 'wide'
      ? 'max-w-[82ch]'
      : 'max-w-[68ch]';

  const typoClass =
    writingRoom.typography === 'typewriter' || customization.typography === 'typewriter'
      ? 'font-mono-nums'
      : writingRoom.typography === 'sans' || customization.typography === 'sans'
      ? 'font-ui'
      : writingRoom.typography === 'garamond'
      ? 'font-engraved'
      : 'font-editorial';

  const elevationClass =
    customization.paperElevation === 'lifted'
      ? 'shadow-2xl'
      : customization.paperElevation === 'flat'
      ? 'shadow-none'
      : 'shadow-sm';

  const sheetSurfaceClass =
    customization.layoutMode === 'sheet'
      ? `bg-[var(--paper-surface)]/92 border border-[var(--border-hairline)]/55 p-8 sm:p-12 ${elevationClass}`
      : customization.layoutMode === 'folio'
      ? `bg-[var(--paper-surface)] border border-[var(--border-hairline)] p-8 sm:p-12 ${
          customization.paperElevation === 'flat' ? 'shadow-none' : 'shadow-2xl'
        }`
      : docItem.mood === 'zine'
      ? 'border border-[var(--ink-warm)]/35 p-6 sm:p-10'
      : 'px-4 sm:px-8 py-6 sm:py-9';

  const storySections = sections.filter((s) => s.kind === 'chapter' || s.kind === 'scene');
  const researchSections = sections.filter((s) => s.kind === 'research' || s.kind === 'note');

  return (
    <div className="flex-1 h-full flex overflow-hidden relative">
      {/* LEFT MANUSCRIPT BINDER (Scrivener-grade, Sketch-clean) */}
      {showLeft && (
        <aside className="w-[248px] shrink-0 h-full border-r border-[var(--border-hairline)]/35 bg-[var(--bg-sidebar)]/85 flex flex-col justify-between">
          <div className="p-3 space-y-3.5 overflow-y-auto flex-1">
            {/* Top row: <- Notebook, Sync, Music, Cards/Moodboard */}
            <div className="flex items-center justify-between gap-1">
              <button
                onClick={onBackToNotebook}
                className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Notebook</span>
              </button>

              <div className="flex items-center gap-0.5 relative">
                <span
                  title={isOnline ? 'Cloud & local cached' : 'Offline mode (saved locally)'}
                  className="p-1.5 text-[var(--text-muted)]"
                >
                  {isOnline ? <Cloud className="w-3.5 h-3.5" /> : <CloudOff className="w-3.5 h-3.5 text-amber-400" />}
                </span>
                <button
                  onClick={() => setShowMusicPopover((v) => !v)}
                  title={musicLabel}
                  className={`p-1.5 rounded-lg transition-colors relative ${
                    musicActive || showMusicPopover
                      ? 'text-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Music className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setShowCardsDrawer((v) => !v)}
                  title="Quick reference strip"
                  className={`p-1.5 rounded-lg transition-colors ${
                    showCardsDrawer
                      ? 'text-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Project Header + Continuous Book Read Toggle */}
            <div className="relative p-3 rounded-lg bg-[var(--bg-elevated)]/65 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-editorial text-sm font-semibold text-[var(--text-primary)] truncate">
                    {docItem.title}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5 font-mono-nums">
                    {totalManuscriptStats.totalWords} words · {storySections.length} ch
                  </p>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowDocMenu((v) => !v);
                  }}
                  className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-md bg-[var(--bg-canvas)]/70 text-[11px]">
                <button
                  type="button"
                  onClick={() => setContinuousReaderMode(false)}
                  className={`py-1 rounded font-medium transition-colors ${
                    !continuousReaderMode
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Edit Section
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveDraftId(null);
                    setContinuousReaderMode(true);
                  }}
                  className={`py-1 rounded font-medium transition-colors ${
                    continuousReaderMode
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Full Read
                </button>
              </div>

              {showDocMenu && (
                <div className="absolute right-0 top-10 z-30 w-48 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-2xl text-xs">
                  <button
                    onClick={() => {
                      setSplitMode('compare');
                      setShowDocMenu(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    Compare Drafts & Cuttings
                  </button>
                  <button
                    onClick={() => {
                      copyShareUrl();
                      setShowDocMenu(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    Copy Circle URL
                  </button>
                  <button
                    onClick={() => {
                      onOpenFlipbook();
                      setShowDocMenu(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    Open Flipbook
                  </button>
                </div>
              )}
            </div>

            {/* Chapters & Scenes (Draggable Reorder) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1 relative">
                <span className="text-[11px] font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  Manuscript ({storySections.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddSectionMenu((v) => !v)}
                  title="Add chapter, scene, research, or note"
                  className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>

                {showAddSectionMenu && (
                  <div className="absolute right-0 top-7 z-30 w-44 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 shadow-xl text-xs">
                    {(
                      [
                        { kind: 'chapter', label: '+ New Chapter' },
                        { kind: 'scene', label: '+ New Scene' },
                        { kind: 'research', label: '+ Research Doc' },
                        { kind: 'note', label: '+ Story Note' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.kind}
                        type="button"
                        onClick={() => handleAddSection(opt.kind)}
                        className="w-full text-left px-2.5 py-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                {storySections.map((sec) => {
                  const isActive = !continuousReaderMode && !activeDraftId && activeSection?.id === sec.id;
                  const isDropTarget = dragOverSectionId === sec.id && dragSectionId !== sec.id;
                  return (
                    <div
                      key={sec.id}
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
                      className={`group flex items-center gap-1.5 px-2 py-2 rounded-lg cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/45 hover:text-[var(--text-primary)]'
                      } ${isDropTarget ? 'ring-1 ring-[var(--ink-warm)]' : ''}`}
                    >
                      <GripVertical className="w-3 h-3 text-[var(--text-muted)] opacity-45 group-hover:opacity-100 shrink-0 cursor-grab" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium truncate">{sec.title}</p>
                        <p className="text-[10px] text-[var(--text-muted)] font-mono-nums">
                          {sec.kind} · {sec.wordCount}w
                        </p>
                      </div>
                      {sections.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSection(sec.id);
                          }}
                          title="Delete section"
                          className="opacity-0 group-hover:opacity-100 p-1 rounded text-[var(--text-muted)] hover:text-red-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Research & Notes Folder */}
            <div className="space-y-1.5 pt-1 border-t border-[var(--border-hairline)]/40">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5">
                  <FolderOpen className="w-3.5 h-3.5" />
                  Research & Notes ({researchSections.length})
                </span>
                <button
                  type="button"
                  onClick={() => handleAddSection('research')}
                  title="Add Research or Note"
                  className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
              {researchSections.length === 0 ? (
                <p className="px-2 text-[11px] text-[var(--text-muted)]">
                  Keep references & scene notes here.
                </p>
              ) : (
                <div className="space-y-1">
                  {researchSections.map((sec) => {
                    const isActive = !continuousReaderMode && !activeDraftId && activeSection?.id === sec.id;
                    return (
                      <div
                        key={sec.id}
                        onClick={() => {
                          setActiveDraftId(null);
                          setContinuousReaderMode(false);
                          setActiveSectionId(sec.id);
                        }}
                        className={`group flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/45'
                        }`}
                      >
                        <FileText className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                        <span className="text-xs truncate flex-1">{sec.title}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setReferenceSectionId(sec.id);
                            setSplitMode('reference');
                          }}
                          title="Open side-by-side"
                          className="opacity-0 group-hover:opacity-100 text-[10px] text-[var(--ink-warm)] hover:underline whitespace-nowrap"
                        >
                          Split
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Alternate Drafts & Cuttings */}
            <div className="space-y-2 pt-1 border-t border-[var(--border-hairline)]/40">
              <div className="flex items-center justify-between px-1">
                <button
                  onClick={() => setDraftsExpanded((v) => !v)}
                  className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>Alternate Drafts ({drafts.length})</span>
                  {draftsExpanded ? (
                    <ChevronDown className="w-3 h-3" />
                  ) : (
                    <ChevronRight className="w-3 h-3" />
                  )}
                </button>
                <button
                  onClick={() => onCreateDraft(`Alternate ${drafts.length + 1}`)}
                  title="Branch alternate draft"
                  className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {draftsExpanded && (
                <div className="space-y-1.5">
                  {drafts.map((dr) => (
                    <button
                      key={dr.id}
                      onClick={() => {
                        setContinuousReaderMode(false);
                        setActiveDraftId(dr.id);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg border transition-colors ${
                        activeDraftId === dr.id
                          ? 'border-[var(--accent-primary)]/70 bg-[var(--bg-elevated)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--text-muted)]/40'
                      }`}
                    >
                      <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                        {dr.title}
                      </p>
                      <p className="text-[10px] text-[var(--text-muted)] mt-0.5 font-mono-nums">
                        {dr.wordCount}w
                      </p>
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => setSplitMode((m) => (m === 'compare' ? 'none' : 'compare'))}
                    className="w-full py-1.5 px-2.5 rounded-lg border border-dashed border-[var(--border-hairline)] text-[11px] text-[var(--ink-warm)] hover:bg-[var(--bg-elevated)]/60 flex items-center justify-center gap-1.5"
                  >
                    <Scissors className="w-3 h-3" />
                    Compare & Cuttings ({(docItem.cuttings || []).length})
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="p-3 border-t border-[var(--border-hairline)]/35 text-[11px] text-[var(--text-muted)] flex items-center justify-between">
            <span>{activeDraft ? 'Alternate Draft' : continuousReaderMode ? 'Continuous Read' : 'Manuscript'}</span>
            <button
              onClick={() => setLeftOpen(false)}
              className="hover:text-[var(--text-primary)]"
            >
              Hide
            </button>
          </div>
        </aside>
      )}

      {/* CENTER WRITING CANVAS */}
      <div className="flex-1 h-full flex flex-col min-w-0 relative">
        {/* Top Editor Header — Quiet, direct access to October's writing tools */}
        <header className="px-4 sm:px-6 py-2.5 border-b border-[var(--border-hairline)]/40 bg-[var(--bg-canvas)] flex items-center justify-between gap-3 shrink-0 opacity-90 hover:opacity-100 focus-within:opacity-100 transition-opacity duration-200">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={onBackToNotebook}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[5px] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60 transition-colors whitespace-nowrap shrink-0"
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
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[5px] text-xs transition-colors whitespace-nowrap shrink-0 ${
                showLeft
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
              }`}
            >
              <ListTree className="w-3.5 h-3.5" />
              <span>Chapters</span>
            </button>

            <div className="hidden xl:block w-px h-4 bg-[var(--border-hairline)]/70 mx-1 shrink-0" />

            {/* Page Format (Writing Mood) quick switcher */}
            <div
              role="group"
              aria-label="Page format"
              className="hidden xl:inline-flex items-center gap-0.5 p-0.5 rounded-[5px] border border-[var(--border-hairline)]/70 bg-[var(--bg-surface)] shrink-0"
            >
              {MOOD_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    onUpdateDocument({ ...docItem, mood: m.id, updatedAt: Date.now() })
                  }
                  title={m.hint}
                  className={`px-2 py-1 rounded-[4px] text-[11px] transition-colors whitespace-nowrap ${
                    docItem.mood === m.id
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 relative" ref={moreMenuRef}>
            <button
              type="button"
              onClick={() => {
                setShowMoreMenu(false);
                setShowGoalPopover(false);
                setShowTimerPopover(false);
                setStoryBibleTab('wiki');
                setStoryBibleCardId(null);
                setShowStoryBibleDrawer((v) => !v);
              }}
              aria-expanded={showStoryBibleDrawer}
              title="Story Bible (Outline, Wiki, Cast, Moodboard, Timeline)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[5px] text-xs transition-colors whitespace-nowrap shrink-0 ${
                showStoryBibleDrawer
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Story Bible</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setQuietMode(false);
                setSplitMode((m) => (m === 'none' ? 'wiki' : 'none'));
              }}
              aria-pressed={showSplit}
              title="Split view (Wiki, Compare Drafts, Timeline, Reference)"
              className={`inline-flex items-center gap-1.5 px-2 py-1.5 rounded-[5px] text-xs transition-colors whitespace-nowrap shrink-0 ${
                showSplit
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Split</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMoreMenu(false);
                setShowWritingRoomModal(true);
              }}
              title="Writing Room lighting, paper texture & ambient sound"
              className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-[5px] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60 transition-colors whitespace-nowrap shrink-0"
            >
              <LampDesk className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Room</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMoreMenu(false);
                setShowGoalPopover(false);
                setShowTimerPopover(false);
                setShowMusicPopover((v) => !v);
              }}
              aria-label="Writing Music Player"
              title={musicActive ? `Music: ${musicLabel}` : 'Writing Music Player'}
              className={`p-1.5 rounded-[5px] transition-colors shrink-0 ${
                showMusicPopover || musicActive
                  ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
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
                setShowTimerPopover((v) => !v);
              }}
              aria-label="Writing Sprint Timer"
              title="Writing Sprint Timer"
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-[5px] text-xs transition-colors whitespace-nowrap shrink-0 ${
                timerRunning || showTimerPopover
                  ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] font-mono-nums'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
              }`}
            >
              <Hourglass className="w-3.5 h-3.5" />
              {timerRunning && <span>{formatTimer(timerSeconds)}</span>}
            </button>

            <div className="hidden sm:block w-px h-4 bg-[var(--border-hairline)]/70 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={() => {
                setShowMoreMenu(false);
                setShowTimerPopover(false);
                setShowBellPopover(false);
                setShowGoalPopover((v) => !v);
              }}
              title="Word count & session goal"
              className="font-mono-nums text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] px-2 py-1.5 rounded-[5px] hover:bg-[var(--bg-elevated)]/60 transition-colors whitespace-nowrap"
            >
              {activeWordCount}w
            </button>

            <button
              type="button"
              onClick={() => setQuietMode((v) => !v)}
              aria-pressed={quietMode}
              aria-label="Focus Mode"
              title={quietMode ? 'Exit Focus Mode' : 'Focus Mode'}
              className={`p-1.5 rounded-[5px] transition-colors shrink-0 ${
                quietMode
                  ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setQuietMode(false);
                setShowMoreMenu(false);
                if (showRight) {
                  setRightOpen(false);
                } else {
                  setRightTool('menu');
                  setRightOpen(true);
                }
              }}
              aria-expanded={showRight}
              aria-label="Inspector"
              title="Inspector (Format, Outline, Find, Spell Check, Stickers, History)"
              className={`inline-flex items-center gap-1.5 px-2 py-1.5 rounded-[5px] text-xs transition-colors whitespace-nowrap shrink-0 ${
                showRight && rightTool !== 'share'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
              }`}
            >
              {showRight ? (
                <PanelRightClose className="w-3.5 h-3.5" />
              ) : (
                <PanelRightOpen className="w-3.5 h-3.5" />
              )}
              <span className="hidden md:inline">Inspector</span>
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
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showRight && rightTool === 'share'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                  : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 border border-[var(--border-hairline)]/70'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowGoalPopover(false);
                setShowTimerPopover(false);
                setShowBellPopover(false);
                setShowMoreMenu((v) => !v);
              }}
              aria-label="More studio tools"
              aria-expanded={showMoreMenu}
              title="More tools & page settings"
              className={`p-1.5 rounded-[5px] transition-colors shrink-0 ${
                showMoreMenu
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
              }`}
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {/* Consolidated ⋯ Studio Menu */}
            {showMoreMenu && (
              <div
                role="menu"
                aria-label="Studio tools"
                className="absolute right-0 top-10 z-50 w-[276px] rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl p-1.5 text-xs space-y-0.5"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setStoryBibleTab('wiki');
                    setStoryBibleCardId(null);
                    setShowStoryBibleDrawer((v) => !v);
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[5px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <BookOpen className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Story Bible</span>
                  </span>
                  {showStoryBibleDrawer && (
                    <span className="text-[10px] text-[var(--accent-primary)] font-medium">Open</span>
                  )}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setQuietMode(false);
                    setSplitMode((m) => (m === 'none' ? 'wiki' : 'none'));
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[5px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Columns className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Split View</span>
                  </span>
                  {showSplit && (
                    <span className="text-[10px] text-[var(--accent-primary)] font-medium">On</span>
                  )}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowWritingRoomModal(true);
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[5px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <LampDesk className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Room &amp; Sound</span>
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowMusicPopover((v) => !v);
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[5px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Music className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Music Player</span>
                  </span>
                  {musicActive && (
                    <span className="text-[10px] text-[var(--accent-primary)] font-medium">Playing</span>
                  )}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowTimerPopover(true);
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[5px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Hourglass className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Sprint Timer</span>
                  </span>
                  {timerRunning && (
                    <span className="font-mono-nums text-[10px] text-[var(--accent-primary)]">
                      {formatTimer(timerSeconds)}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setQuietMode(false);
                    setRightTool('menu');
                    setRightOpen((v) => !v);
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[5px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <PanelRightOpen className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Inspector</span>
                  </span>
                  {showRight && (
                    <span className="text-[10px] text-[var(--accent-primary)] font-medium">Open</span>
                  )}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onOpenFlipbook();
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[5px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>Read as Flipbook</span>
                </button>

                <div className="my-1 border-t border-[var(--border-hairline)]/60" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setQuietMode((v) => !v);
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Moon className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Focus Mode</span>
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {quietMode ? 'On' : 'Esc'}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowFormattingBar((v) => !v);
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Type className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Formatting Toolbar</span>
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {showFormattingBar ? 'Shown' : 'Hidden'}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setQuietMode(false);
                    setRightTool('comments');
                    setRightOpen(true);
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <MessageSquare className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Comments &amp; Notes</span>
                  </span>
                  {comments.length > 0 && (
                    <span className="font-mono-nums text-[10px] text-[var(--accent-primary)]">
                      {comments.length}
                    </span>
                  )}
                </button>

                {/* Page Format (Mood) moved into document settings */}
                <div className="my-1 border-t border-[var(--border-hairline)]/60 pt-2 pb-1 px-2">
                  <p className="text-[10.5px] text-[var(--text-muted)] mb-1.5">Page format</p>
                  <div className="grid grid-cols-5 gap-1">
                    {MOOD_OPTIONS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          onUpdateDocument({ ...docItem, mood: m.id, updatedAt: Date.now() })
                        }
                        title={m.hint}
                        className={`px-1 py-1 rounded-[4px] text-[11px] text-center transition-colors whitespace-nowrap ${
                          docItem.mood === m.id
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="my-1 border-t border-[var(--border-hairline)]/60" />

                {onOpenIndieStudio && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onOpenIndieStudio();
                      setShowMoreMenu(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Paper &amp; Skins Studio</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowCardsDrawer((v) => !v);
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <LayoutGrid className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Story Reference Strip</span>
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {showCardsDrawer ? 'Shown' : 'Hidden'}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowMoreMenu(false);
                    onOpenSettings();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <Settings className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>Settings</span>
                </button>
              </div>
            )}

            {/* Popovers */}
            {showGoalPopover && (
              <div className="absolute right-12 top-11 z-40 w-64 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-2xl space-y-3">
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
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-nums text-[var(--text-primary)]"
                  />
                  <span className="text-xs text-[var(--text-muted)]">words</span>
                </div>
              </div>
            )}

            {showTimerPopover && (
              <div className="absolute right-8 top-11 z-40 w-72 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-2xl space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[var(--text-primary)]">Sprint Timer</p>
                  <div className="flex items-center gap-1 p-0.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[10px]">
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
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-nums text-[var(--text-primary)]"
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
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-nums text-[var(--text-primary)]"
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
                    className="flex-1 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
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
                    className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Reset
                  </button>
                </div>
              </div>
            )}

            {showBellPopover && (
              <div className="absolute right-4 top-11 z-40 w-72 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-2xl space-y-2.5">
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
                      className="w-full text-left p-2 rounded-lg bg-[var(--bg-elevated)] text-xs space-y-0.5 hover:opacity-90"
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
                className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs shrink-0 max-w-[200px]"
              >
                <p className="font-medium text-[var(--text-primary)] truncate">{card.title}</p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">{card.subtitle}</p>
              </div>
            ))}
            {moodboardItems.slice(0, 3).map((mb) => (
              <div
                key={mb.id}
                className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs shrink-0 max-w-[200px]"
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
            style={{
              width: showSplit ? `${splitPercent}%` : '100%',
              background: roomLighting.canvasBg || undefined,
            }}
            className="h-full overflow-y-auto px-4 sm:px-10 pt-7 pb-28 transition-[background] duration-300"
          >
            {continuousReaderMode ? (
              /* CONTINUOUS COMPLETE MANUSCRIPT READER */
              <div
                style={{
                  backgroundColor: roomLighting.paperBg || undefined,
                  color: roomLighting.paperInk || undefined,
                  ...roomTextureStyle,
                }}
                className={`${measureClass} mx-auto rounded-xl ${sheetSurfaceClass} space-y-10`}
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
              /* SINGLE CHAPTER / SCENE / DRAFT EDITOR */
              <div
                style={{
                  transform: `scale(${zoomPercent / 100})`,
                  transformOrigin: 'top center',
                  backgroundColor: roomLighting.paperBg || undefined,
                  color: roomLighting.paperInk || undefined,
                  ...roomTextureStyle,
                }}
                className={`${measureClass} mx-auto relative rounded-xl transition-all ${sheetSurfaceClass}`}
              >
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
                  <div className="mb-4 px-3.5 py-2 rounded-lg border border-[var(--ink-warm)]/40 bg-[var(--ink-warm)]/10 text-xs flex items-center justify-between gap-2">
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
                  placeholder="Chapter or Document Title"
                  className="w-full bg-transparent font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-current placeholder:opacity-45 focus:outline-none mb-2"
                />
                <hr className="w-12 border-0 border-t border-[var(--border-hairline)] mb-5" />

                {quickPeekCard && (
                  <div className="mb-4 rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--bg-surface)] p-4 shadow-md flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--accent-primary)]">
                        <span>Story Bible Quick-Peek</span>
                        <span aria-hidden="true">·</span>
                        <span className="uppercase tracking-wider">{quickPeekCard.cardType || 'entry'}</span>
                      </div>
                      <h4 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                        {quickPeekCard.title}
                      </h4>
                      {quickPeekCard.subtitle && (
                        <p className="text-xs text-[var(--text-muted)]">{quickPeekCard.subtitle}</p>
                      )}
                      {quickPeekCard.notes && (
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-3">
                          {quickPeekCard.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setStoryBibleCardId(quickPeekCard.id);
                          setStoryBibleTab(quickPeekCard.cardType === 'character' ? 'characters' : 'wiki');
                          setShowStoryBibleDrawer(true);
                          setQuickPeekCard(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90"
                      >
                        Open in Drawer
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuickPeekCard(null)}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                        aria-label="Close quick-peek card"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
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
                      className="absolute z-40 w-72 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl p-1.5 backdrop-blur-md"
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
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors flex items-center justify-between gap-2 ${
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
                    contentEditable={!betaPreviewMode}
                    suppressContentEditableWarning
                    onInput={handleContentInput}
                    onKeyDown={handleEditorKeyDown}
                    onClick={handleEditorClick}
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
                    className={`october-editor min-h-[420px] ${typoClass} ${
                      docItem.mood === 'diary'
                        ? 'mood-diary-paper'
                        : docItem.mood === 'novel'
                        ? 'mood-novel-prose'
                        : ''
                    }`}
                  />
                </div>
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
          className={
            customization.toolbarDock === 'top'
              ? 'order-first mx-auto mt-2 mb-1 z-30 max-w-[95%] overflow-x-auto transition-opacity duration-200'
              : 'absolute bottom-4 left-1/2 -translate-x-1/2 z-30 max-w-[95%] overflow-x-auto transition-opacity duration-200'
          }
        >
          <div className="flex items-center gap-1 px-3 py-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-md">
            <button onClick={() => execFormat('undo')} title="Undo" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Undo2 className="w-4 h-4" />
            </button>
            <button onClick={() => execFormat('redo')} title="Redo" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Redo2 className="w-4 h-4" />
            </button>

            <div className="w-px h-4 bg-[var(--border-hairline)] mx-1" />

            {/* Text Color */}
            <div className="relative">
              <button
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
                <div className="absolute bottom-10 left-0 flex gap-1.5 p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl">
                  {['#F4F1EA', '#E5A93B', '#60A5FA', '#8FB996', '#F87171', '#18181B'].map((c) => (
                    <button
                      key={c}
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
                <div className="absolute bottom-10 left-0 flex gap-1.5 p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl">
                  {['rgba(229,169,59,0.3)', 'rgba(96,165,250,0.3)', 'rgba(143,185,150,0.3)', 'transparent'].map(
                    (c, idx) => (
                      <button
                        key={idx}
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

            <button onClick={() => execFormat('bold')} title="Bold" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]">
              <Bold className="w-4 h-4" />
            </button>
            <button onClick={() => execFormat('italic')} title="Italic" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]">
              <Italic className="w-4 h-4" />
            </button>
            <button onClick={() => execFormat('underline')} title="Underline" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]">
              <Underline className="w-4 h-4" />
            </button>
            <button onClick={handleInsertSpoiler} title="Spoiler (select text to blur)" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <EyeOff className="w-4 h-4" />
            </button>

            <div className="w-px h-4 bg-[var(--border-hairline)] mx-1" />

            <button onClick={handleInsertLink} title="Insert link" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Link2 className="w-4 h-4" />
            </button>
            <label title="Insert image" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] cursor-pointer">
              <ImageIcon className="w-4 h-4" />
              <input type="file" accept="image/*" onChange={handleInsertImage} className="hidden" />
            </label>
            <button onClick={() => execFormat('formatBlock', 'BLOCKQUOTE')} title="Blockquote" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Quote className="w-4 h-4" />
            </button>
            <button onClick={() => execFormat('insertHorizontalRule')} title="Divider" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Minus className="w-4 h-4" />
            </button>

            <div className="w-px h-4 bg-[var(--border-hairline)] mx-1" />

            <button onClick={() => execFormat('outdent')} title="Unindent" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Outdent className="w-4 h-4" />
            </button>
            <button onClick={() => execFormat('indent')} title="Indent" className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <Indent className="w-4 h-4" />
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

      {/* RIGHT INSPECTOR SIDEBAR (Quiet Edge) */}
      {showRight && (
        <aside className="w-[286px] shrink-0 h-full border-l border-[var(--border-hairline)]/35 bg-[var(--bg-sidebar)]/80 flex flex-col justify-between">
          {rightTool === 'menu' ? (
            <>
              <div className="p-3 space-y-1 overflow-y-auto">
                <p className="px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)]">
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
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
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
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm text-[var(--ink-warm)] hover:bg-[var(--bg-elevated)] transition-colors font-medium"
                >
                  <span className="flex items-center gap-3">
                    <BookOpen className="w-4 h-4" />
                    <span>Flipbook</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                {(
                  [
                    { id: 'margin', label: 'Margin notes', icon: StickyNote },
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
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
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

              <div className="p-3 border-t border-[var(--border-hairline)]">
                <button
                  onClick={() => onCreateDraft(`Draft ${drafts.length + 1}`)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 transition-opacity"
                >
                  <Plus className="w-4 h-4" />
                  New Draft
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center gap-2">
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
                            className={`px-2.5 py-1.5 rounded-[5px] text-xs transition-colors ${
                              docItem.mood === m.id
                                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium'
                                : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
                            className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] text-left"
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
                          className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                        >
                          Bullet List
                        </button>
                        <button
                          onClick={() => execFormat('insertOrderedList')}
                          className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                        >
                          Numbered List
                        </button>
                        <button
                          onClick={() => execFormat('justifyLeft')}
                          className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                        >
                          Align Left
                        </button>
                        <button
                          onClick={() => execFormat('justifyCenter')}
                          className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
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
                        className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[var(--text-muted)]">Replace with</label>
                      <input
                        type="text"
                        value={replaceQuery}
                        onChange={(e) => setReplaceQuery(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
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
                      className="w-full py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium"
                    >
                      Replace All
                    </button>
                  </div>
                )}

                {/* SPELL CHECK & CUSTOM DICTIONARY */}
                {rightTool === 'spell' && (
                  <div className="space-y-4">
                    <div className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-1.5">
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
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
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
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium"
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
                          className="p-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] transition-colors flex flex-col items-center gap-1"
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
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      />
                      <button
                        onClick={() => {
                          onSaveVersion(versionLabel.trim() || `Snapshot ${versions.length + 1}`);
                          setVersionLabel('');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium"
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
                            className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-1.5"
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

                {/* MARGIN NOTES */}
                {rightTool === 'margin' && (
                  <div className="space-y-2">
                    <p className="text-[var(--text-muted)]">
                      Private writer scratchpad for plot reminders and ideas:
                    </p>
                    <textarea
                      rows={12}
                      value={docItem.marginNotes || ''}
                      onChange={(e) =>
                        onUpdateDocument({
                          ...docItem,
                          marginNotes: e.target.value,
                          updatedAt: Date.now(),
                        })
                      }
                      placeholder="Jot down scene cues, character motives, or research links..."
                      className="w-full p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] leading-relaxed focus:outline-none focus:border-[var(--accent-primary)]"
                    />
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
                        className="w-full p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      />
                      <button
                        type="submit"
                        disabled={!commentInput.trim()}
                        className="w-full py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium disabled:opacity-40"
                      >
                        Comment
                      </button>
                    </form>

                    {comments.map((c) => (
                      <div
                        key={c.id}
                        className={`p-3 rounded-lg border border-[var(--border-hairline)] space-y-2 ${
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
                    <div className="p-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                      <div className="min-w-0">
                        <p className="font-editorial text-sm text-[var(--text-primary)] truncate">
                          {docItem.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Share link or export file
                        </p>
                      </div>
                    </div>

                    <div className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2.5">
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
                            className="w-full py-1.5 px-2.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90 transition-opacity"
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
                      className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium"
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
                      className="w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] font-medium hover:bg-[var(--accent-primary)]/15 transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Export Print-Ready PDF (6×9 Book)
                    </button>

                    <button
                      onClick={handleExportMarkdown}
                      className="w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Markdown (.md)
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => void exportDocumentAsDocx(docItem)}
                        className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <Download className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                        Word (.docx)
                      </button>
                      <button
                        type="button"
                        onClick={() => void exportDocumentAsEpub(docItem)}
                        className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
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
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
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
                        className="px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium"
                      >
                        Add
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      <div className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex justify-between">
                        <span className="text-[var(--text-primary)]">{docItem.ownerName}</span>
                        <span className="text-[var(--text-muted)]">Owner</span>
                      </div>
                      {(docItem.collaboratorIds || []).map((cid) => (
                        <div
                          key={cid}
                          className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex justify-between items-center"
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
                          <div key={msg.id} className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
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
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      />
                      <button
                        type="submit"
                        className="p-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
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

      {showWritingRoomModal && (
        <Suspense fallback={null}>
          <WritingRoomModal
            projectTitle={docItem.title}
            config={writingRoom}
            onChange={(nextRoom) =>
              onUpdateDocument({
                ...docItem,
                writingRoom: nextRoom,
                updatedAt: Date.now(),
              })
            }
            onClose={() => setShowWritingRoomModal(false)}
          />
        </Suspense>
      )}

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
