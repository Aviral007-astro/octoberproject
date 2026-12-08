import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Bell,
  Bold,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Cloud,
  CloudOff,
  Copy,
  Download,
  EyeOff,
  GitBranch,
  Highlighter,
  History,
  Hourglass,
  Image as ImageIcon,
  Indent,
  Italic,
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
  Quote,
  Redo2,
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
import { DEFAULT_COVERS } from '../data/seedData';
import { countWordsFromHtml } from '../services/storageService';
import {
  CustomSticker,
  DocumentChatMessage,
  DocumentComment,
  DocumentDraft,
  DocumentVersion,
  MoodboardItem,
  NotebookCustomization,
  StickerPlacement,
  StoryCard,
  WritingDocument,
  WritingMood,
} from '../types';
import { DEFAULT_CUSTOMIZATION } from '../utils/notebookCustomizer';
import { BookCoverStudioModal } from './BookCoverStudioModal';
import { HardcoverBook } from './HardcoverBook';
import {
  SketchCurlyArrow,
  SketchDivider,
  SketchTeacupPages,
  SketchWaxLetter,
} from './HandIllustrations';
import { StickerStudioModal } from './StickerStudioModal';
import { WritingMusicPlayer } from './WritingMusicPlayer';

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

interface EditorWorkspaceProps {
  document: WritingDocument;
  drafts: DocumentDraft[];
  comments: DocumentComment[];
  versions: DocumentVersion[];
  chatMessages: DocumentChatMessage[];
  stickers: CustomSticker[];
  cards: StoryCard[];
  moodboardItems: MoodboardItem[];
  currentUserId: string;
  currentUserName: string;
  isOnline: boolean;
  onBackToNotebook: () => void;
  onOpenSettings: () => void;
  onOpenFlipbook: () => void;
  onUpdateDocument: (updated: WritingDocument) => void;
  onCreateDraft: (title: string) => void;
  onUpdateDraft: (draft: DocumentDraft) => void;
  onAddComment: (payload: { quoteText: string; body: string; pageIndex: number }) => void;
  onReplyComment: (commentId: string, body: string) => void;
  onResolveComment: (commentId: string) => void;
  onSaveVersion: (label: string) => void;
  onRestoreVersion: (version: DocumentVersion) => void;
  onSendChat: (text: string) => void;
  onSaveCustomSticker: (sticker: CustomSticker) => void;
  customization?: NotebookCustomization;
  onOpenIndieStudio?: () => void;
  onOpenOctoberAi?: () => void;
}

const MOOD_OPTIONS: { id: WritingMood; label: string; hint: string }[] = [
  { id: 'casual', label: 'Casual', hint: 'Open scratchpad' },
  { id: 'diary', label: 'Diary', hint: 'Ruled journal' },
  { id: 'letter', label: 'Letter', hint: 'Stationery post' },
  { id: 'novel', label: 'Novel', hint: 'Book manuscript' },
  { id: 'zine', label: 'Zine', hint: 'Editorial spread' },
];

export const EditorWorkspace: React.FC<EditorWorkspaceProps> = ({
  document: docItem,
  drafts,
  comments,
  versions,
  chatMessages,
  stickers,
  cards,
  moodboardItems,
  currentUserId,
  currentUserName,
  isOnline,
  onBackToNotebook,
  onOpenSettings,
  onOpenFlipbook,
  onUpdateDocument,
  onCreateDraft,
  onUpdateDraft,
  onAddComment,
  onReplyComment,
  onResolveComment,
  onSaveVersion,
  onRestoreVersion,
  onSendChat,
  onSaveCustomSticker,
  customization = DEFAULT_CUSTOMIZATION,
  onOpenIndieStudio,
  onOpenOctoberAi,
}) => {
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [quietMode, setQuietMode] = useState(false);
  const [rightTool, setRightTool] = useState<RightTool>('menu');
  const [draftsExpanded, setDraftsExpanded] = useState(true);
  const [zoomPercent, setZoomPercent] = useState(100);

  // Top popovers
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

  // Writing timer
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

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

  const activeDraft = useMemo(
    () => (activeDraftId ? drafts.find((d) => d.id === activeDraftId) || null : null),
    [activeDraftId, drafts]
  );

  const activeHtml = activeDraft ? activeDraft.contentHtml : docItem.contentHtml;
  const activeWordCount = activeDraft ? activeDraft.wordCount : docItem.wordCount;

  // Sync contentEditable when switching doc/draft
  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== activeHtml) {
      editorRef.current.innerHTML = activeHtml || '<p></p>';
    }
  }, [docItem.id, activeDraftId]);

  // Writing sprint timer tick
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleContentInput = () => {
    if (!editorRef.current) return;
    const html = editorRef.current.innerHTML;
    const wc = countWordsFromHtml(html);
    if (activeDraft) {
      onUpdateDraft({
        ...activeDraft,
        contentHtml: html,
        wordCount: wc,
        updatedAt: Date.now(),
      });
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
    const text = sel.toString();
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

  // Spell & Readability insights
  const spellInsights = useMemo(() => {
    const plain = activeHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const words = plain ? plain.split(' ') : [];
    const repeated: string[] = [];
    for (let i = 1; i < words.length; i++) {
      if (words[i].toLowerCase() === words[i - 1].toLowerCase() && words[i].length > 2) {
        repeated.push(words[i]);
      }
    }
    const sentences = plain.split(/[.!?]+/).filter((s) => s.trim().length > 0);
    const avgSentenceLen = sentences.length > 0 ? Math.round(words.length / sentences.length) : 0;
    return {
      sentencesCount: sentences.length,
      avgSentenceLen,
      repeatedWords: Array.from(new Set(repeated)).slice(0, 6),
    };
  }, [activeHtml]);

  const handleReplaceAll = () => {
    if (!findQuery) return;
    const flags = matchCase ? 'g' : 'gi';
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const nextHtml = activeHtml.replace(new RegExp(escaped, flags), replaceQuery);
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
    const url = `${window.location.origin}/?doc=${encodeURIComponent(docItem.id)}&circle=1`;
    void navigator.clipboard?.writeText(url);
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

  const measureClass =
    customization.measureWidth === 'narrow'
      ? 'max-w-[58ch]'
      : customization.measureWidth === 'wide'
      ? 'max-w-[82ch]'
      : 'max-w-[68ch]';

  const typoClass =
    customization.typography === 'typewriter'
      ? 'font-mono-nums'
      : customization.typography === 'sans'
      ? 'font-ui'
      : 'font-editorial';

  const sheetSurfaceClass =
    customization.layoutMode === 'sheet'
      ? 'bg-[var(--paper-surface)]/90 border border-[var(--border-hairline)]/55 p-8 sm:p-12 shadow-sm'
      : customization.layoutMode === 'folio'
      ? 'bg-[var(--paper-surface)] border border-[var(--border-hairline)] p-8 sm:p-12 shadow-xl'
      : docItem.mood === 'zine'
      ? 'border border-[var(--ink-warm)]/35 p-6 sm:p-10'
      : 'px-2 sm:px-6 py-4 sm:py-8';

  return (
    <div className="flex-1 h-full flex overflow-hidden relative">
      {/* LEFT DOCUMENT SIDEBAR (Quiet & Seamless) */}
      {showLeft && (
        <aside className="w-[236px] shrink-0 h-full border-r border-[var(--border-hairline)]/35 bg-[var(--bg-sidebar)]/80 flex flex-col justify-between">
          <div className="p-3 space-y-4 overflow-y-auto">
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
                  {musicActive && (
                    <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[var(--accent-primary)] animate-pulse" />
                  )}
                </button>
                <button
                  onClick={() => setShowCardsDrawer((v) => !v)}
                  title="Quick reference: Story Cards & Moodboard"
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

            {/* Active Main Document Item */}
            <div className="relative">
              <div
                onClick={() => setActiveDraftId(null)}
                className={`p-3 rounded-lg cursor-pointer transition-colors ${
                  activeDraftId === null
                    ? 'bg-[var(--bg-elevated)]/85'
                    : 'hover:bg-[var(--bg-elevated)]/45'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-editorial text-sm font-semibold text-[var(--text-primary)] truncate">
                    {docItem.title}
                  </p>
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
                <p className="text-[11px] text-[var(--text-muted)] mt-1">{docItem.ownerName}</p>
                <p className="text-[11px] text-[var(--text-muted)] mt-2 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {docItem.wordCount} words
                </p>
              </div>

              {showDocMenu && (
                <div className="absolute right-0 top-10 z-30 w-44 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-2xl text-xs">
                  <button
                    onClick={() => {
                      const title = window.prompt('Draft title:', `Draft ${drafts.length + 1}`);
                      if (title) onCreateDraft(title);
                      setShowDocMenu(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    New Draft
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

            {/* Drafts Section */}
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <button
                  onClick={() => setDraftsExpanded((v) => !v)}
                  className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>Drafts ({drafts.length})</span>
                  {draftsExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  onClick={() => onCreateDraft(`Draft ${drafts.length + 1}`)}
                  title="New branching draft"
                  className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {draftsExpanded && (
                <div className="space-y-2">
                  {drafts.map((dr) => (
                    <button
                      key={dr.id}
                      onClick={() => setActiveDraftId(dr.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors ${
                        activeDraftId === dr.id
                          ? 'border-[var(--accent-primary)]/70 bg-[var(--bg-elevated)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--text-muted)]/40'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {dr.title}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-1">
                        {dr.authorName} · {dr.wordCount}w
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="p-3 border-t border-[var(--border-hairline)]/35 text-[11px] text-[var(--text-muted)] flex items-center justify-between">
            <span>{activeDraft ? 'Editing Draft' : 'Main Manuscript'}</span>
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
        {/* Top Editor Header (Quiet Borderless Ellipsus Edge) */}
        <header className="px-5 py-2.5 border-b border-[var(--border-hairline)]/35 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {(!leftOpen || quietMode) && (
              <button
                onClick={() => {
                  setQuietMode(false);
                  setLeftOpen(true);
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60 whitespace-nowrap"
              >
                ← Notebook
              </button>
            )}

            {/* Mood Selector */}
            <div className="flex items-center gap-1 overflow-x-auto">
              {MOOD_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  onClick={() =>
                    onUpdateDocument({ ...docItem, mood: m.id, updatedAt: Date.now() })
                  }
                  title={m.hint}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    docItem.mood === m.id
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right Top Controls: Music (when left collapsed), Words, Goals, Timer, Quiet Mode, Bell, Collapse, Settings */}
          <div className="flex items-center gap-2 shrink-0 relative">
            {!showLeft && (
              <button
                onClick={() => setShowMusicPopover((v) => !v)}
                title={musicLabel}
                className={`p-2 rounded-lg transition-colors relative ${
                  musicActive || showMusicPopover
                    ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <Music className="w-4 h-4" />
                {musicActive && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] animate-pulse" />
                )}
              </button>
            )}
            <span className="font-mono-nums text-xs text-[var(--text-secondary)] hidden sm:inline">
              {activeWordCount} words
            </span>

            <button
              onClick={() => {
                setShowGoalPopover((v) => !v);
                setShowTimerPopover(false);
                setShowBellPopover(false);
              }}
              title="Word Goal"
              className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
            >
              <Target className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                setShowTimerPopover((v) => !v);
                setShowGoalPopover(false);
                setShowBellPopover(false);
              }}
              title="Sprint Timer"
              className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs transition-colors ${
                timerRunning
                  ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
              }`}
            >
              <Hourglass className="w-4 h-4" />
              {timerRunning && <span className="font-mono-nums">{formatTimer(timerSeconds)}</span>}
            </button>

            <button
              onClick={() => setQuietMode((v) => !v)}
              title="Quiet Mode (hide sidebars)"
              className={`p-2 rounded-lg transition-colors ${
                quietMode
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
              }`}
            >
              <Moon className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                setShowBellPopover((v) => !v);
                setShowGoalPopover(false);
                setShowTimerPopover(false);
              }}
              title="Activity & Comments"
              className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
            >
              <Bell className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                setQuietMode(false);
                setRightOpen((v) => !v);
              }}
              title="Toggle Inspector"
              className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
            >
              {showRight ? (
                <PanelRightClose className="w-4 h-4" />
              ) : (
                <PanelRightOpen className="w-4 h-4" />
              )}
            </button>

            {onOpenIndieStudio && (
              <button
                onClick={onOpenIndieStudio}
                title="Customize Layout & CSS (Indie-Web Studio)"
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--ink-warm)] hover:bg-[var(--bg-surface)] transition-colors"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            )}

            {onOpenOctoberAi && (
              <button
                onClick={onOpenOctoberAi}
                title="October AI — Thinking, Search & Art"
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--ink-warm)] hover:bg-[var(--bg-surface)] transition-colors"
              >
                <Sparkles className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={onOpenSettings}
              title="Settings"
              className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
            >
              <Settings className="w-4 h-4" />
            </button>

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
              <div className="absolute right-8 top-11 z-40 w-60 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-2xl space-y-3">
                <p className="text-xs font-medium text-[var(--text-primary)]">Writing Sprint Timer</p>
                <p className="font-mono-nums text-2xl font-semibold text-[var(--text-primary)] text-center">
                  {formatTimer(timerSeconds)}
                </p>
                <div className="flex gap-1.5 justify-center">
                  {[10, 25, 45].map((m) => (
                    <button
                      key={m}
                      onClick={() => {
                        setTimerRunning(false);
                        setTimerSeconds(m * 60);
                      }}
                      className="px-2.5 py-1 rounded border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      {m}m
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setTimerRunning((v) => !v)}
                    className="flex-1 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
                  >
                    {timerRunning ? 'Pause' : 'Start'}
                  </button>
                  <button
                    onClick={() => {
                      setTimerRunning(false);
                      setTimerSeconds(25 * 60);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]"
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
            {moodboardItems.slice(0, 2).map((mb) => (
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

        {/* Scrollable Writing Page */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-10 pt-8 pb-28">
          <div
            style={{ transform: `scale(${zoomPercent / 100})`, transformOrigin: 'top center' }}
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
                  dangerouslySetInnerHTML={{ __html: st.svgMarkup }}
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
                  className="bg-transparent font-mono-nums focus:outline-none text-[var(--text-primary)] w-36"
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
                      className="w-full bg-transparent text-[var(--text-primary)] font-editorial text-sm focus:outline-none mt-0.5"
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
                      className="w-full bg-transparent text-[var(--text-primary)] text-sm focus:outline-none mt-0.5"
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
                <SketchWaxLetter className="w-12 h-8 text-[var(--ink-warm)] shrink-0 opacity-80 hidden sm:block" />
              </div>
            )}

            {/* Document Title Input */}
            <input
              type="text"
              value={activeDraft ? activeDraft.title : docItem.title}
              onChange={(e) => {
                if (activeDraft) {
                  onUpdateDraft({ ...activeDraft, title: e.target.value, updatedAt: Date.now() });
                } else {
                  onUpdateDocument({ ...docItem, title: e.target.value, updatedAt: Date.now() });
                }
              }}
              placeholder="Document Title"
              className="w-full bg-transparent font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none mb-2"
            />
            <SketchDivider className="w-28 h-4 text-[var(--ink-warm)] opacity-55 mb-5" />

            {/* Main Rich Writing Area */}
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              onInput={handleContentInput}
              onMouseUp={handleEditorMouseUp}
              className={`october-editor min-h-[420px] text-[15.5px] ${typoClass} ${
                docItem.mood === 'diary'
                  ? 'mood-diary-paper'
                  : docItem.mood === 'novel'
                  ? 'mood-novel-prose'
                  : ''
              }`}
            />
          </div>
        </div>

        {/* Google Docs-style Floating Selection "Add Comment" Button */}
        {selectionRect && (
          <button
            onClick={handleStartCommentFromSelection}
            style={{ top: selectionRect.top, left: selectionRect.left }}
            className="fixed z-40 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--accent-primary)] text-xs font-medium text-[var(--text-primary)] shadow-xl hover:bg-[var(--accent-primary)] hover:text-[var(--accent-contrast)] transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Comment</span>
          </button>
        )}

        {/* Customizable Formatting Bar (Bottom Dock / Top Strip / Minimal) */}
        <div
          className={
            customization.toolbarDock === 'top'
              ? 'order-first mx-auto mt-2 mb-1 z-30 max-w-[95%] overflow-x-auto'
              : `absolute bottom-4 left-1/2 -translate-x-1/2 z-30 max-w-[95%] overflow-x-auto transition-opacity ${
                  customization.toolbarDock === 'minimal' ? 'opacity-45 hover:opacity-100 focus-within:opacity-100' : ''
                }`
          }
        >
          <div className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--border-hairline)]/65 bg-[var(--bg-surface)]/85 backdrop-blur-md shadow-xl">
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
              <option value={85} className="bg-[#18181B]">85%</option>
              <option value={100} className="bg-[#18181B]">100%</option>
              <option value={115} className="bg-[#18181B]">115%</option>
              <option value={125} className="bg-[#18181B]">125%</option>
            </select>
          </div>
        </div>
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
                    { id: 'format', label: 'Format', icon: Type },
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
                {/* FORMAT PANEL */}
                {rightTool === 'format' && (
                  <div className="space-y-4">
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

                {/* SPELL CHECK */}
                {rightTool === 'spell' && (
                  <div className="space-y-3">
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
                            dangerouslySetInnerHTML={{ __html: stk.svgMarkup }}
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
                        <div className="py-6 text-center space-y-2">
                          <SketchCurlyArrow className="w-20 h-12 mx-auto text-[var(--text-muted)] opacity-65" />
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Save a snapshot above to bookmark a milestone draft.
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
                                if (editorRef.current) editorRef.current.innerHTML = v.contentHtml;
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
                    <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center gap-3">
                      <SketchTeacupPages className="w-12 h-10 text-[var(--ink-warm)] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-editorial text-sm text-[var(--text-primary)] truncate">
                          {docItem.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Share as 3D flipbook or public story
                        </p>
                      </div>
                    </div>

                    <div className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2.5">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-[var(--text-primary)] font-medium">Publish to Public Feed</span>
                        <input
                          type="checkbox"
                          checked={docItem.isPublic}
                          onChange={() =>
                            onUpdateDocument({
                              ...docItem,
                              isPublic: !docItem.isPublic,
                              updatedAt: Date.now(),
                            })
                          }
                        />
                      </label>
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
                        {DEFAULT_COVERS.map((c) => {
                          const selected = docItem.coverUrl === c.url && !docItem.coverDesign;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() =>
                                onUpdateDocument({
                                  ...docItem,
                                  coverUrl: c.url,
                                  coverDesign: undefined,
                                  updatedAt: Date.now(),
                                })
                              }
                              title={c.label}
                              className={`rounded-md p-0.5 transition-all shrink-0 ${
                                selected
                                  ? 'ring-2 ring-[var(--accent-primary)] -translate-y-0.5'
                                  : 'opacity-80 hover:opacity-100'
                              }`}
                            >
                              <HardcoverBook title={c.label} coverUrl={c.url} size="xs" />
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
                      onClick={handleExportMarkdown}
                      className="w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Markdown (.md)
                    </button>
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
        <StickerStudioModal
          ownerId={currentUserId}
          onClose={() => setShowStickerStudio(false)}
          onSaveSticker={(stk) => {
            onSaveCustomSticker(stk);
            handlePlaceSticker(stk);
          }}
        />
      )}

      <AnimatePresence>
        {showCoverStudio && (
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
        )}
      </AnimatePresence>
    </div>
  );
};
