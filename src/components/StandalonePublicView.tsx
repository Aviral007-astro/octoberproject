import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Feather,
  Globe,
  Heart,
  KeyRound,
  Lock,
  MessageSquare,
  MessageSquarePlus,
  Send,
  UserPlus,
  X,
} from 'lucide-react';
import {
  BookInspirationNode,
  DocumentComment,
  GuestbookEntry,
  PublicCornerRecord,
  UserProfile,
  WritingDocument,
} from '../types';
import {
  ManuscriptIntegrityError,
  fetchDocumentInviteByCode,
  fetchPublicCornerByHandle,
  fetchPublicDocumentByIdOrSlug,
  fetchPublicDocumentsByHandle,
  makeId,
  pushInboxNotification,
  signCornerGuestbookInCloud,
  syncCommentToCloud,
  toggleFollowCornerInCloud,
} from '../services/storageService';
import { recordReadingActivity } from '../services/analyticsService';
import { SEED_LIBRARY_DOCUMENTS } from '../data/seedData';
import { sanitizeRichHtml } from '../utils/htmlSanitizer';
import { buildBookShareUrl, buildHighlightNotificationTitle } from '../utils/editorialHelpers';
import { HardcoverBook } from './HardcoverBook';
import { ThoughtTreePanel } from './ThoughtTreePanel';

const FlipbookModal = React.lazy(() =>
  import('./FlipbookModal').then((m) => ({ default: m.FlipbookModal }))
);

export type PublicRouteMatch =
  | { kind: 'book'; slugOrId: string; code?: string }
  | { kind: 'corner'; handle: string; showBooksOnly?: boolean }
  | { kind: 'circle'; slug: string };

export function parsePublicRouteFromLocation(): PublicRouteMatch | null {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);

  // Clean route: /book/:slugOrId
  const bookMatch = path.match(/^\/book\/([^/]+)$/);
  if (bookMatch) {
    return {
      kind: 'book',
      slugOrId: decodeURIComponent(bookMatch[1]),
      code: params.get('code') || undefined,
    };
  }

  // Clean route: /@:handle or /@:handle/books
  const cornerMatch = path.match(/^\/@([^/]+)(\/books)?$/);
  if (cornerMatch) {
    return {
      kind: 'corner',
      handle: decodeURIComponent(cornerMatch[1]),
      showBooksOnly: Boolean(cornerMatch[2]),
    };
  }

  // Clean route: /circle/:slug
  const circleMatch = path.match(/^\/circle\/([^/]+)$/);
  if (circleMatch) {
    return {
      kind: 'circle',
      slug: decodeURIComponent(circleMatch[1]),
    };
  }

  // Legacy query-param links: /?doc=... or /?code=...
  const legacyDoc = params.get('doc');
  const legacyCode = params.get('code');
  if (legacyDoc || legacyCode) {
    return {
      kind: 'book',
      slugOrId: legacyDoc || legacyCode || '',
      code: legacyCode || undefined,
    };
  }

  return null;
}

interface StandalonePublicViewProps {
  route: PublicRouteMatch;
  currentUid: string | null;
  currentProfile: UserProfile;
  onExitToStudio: (targetCircleSlug?: string) => void;
  onRequestSignIn: () => void;
  onSaveInspirationToMoodboard: (node: BookInspirationNode) => void;
  onToggleFollowLocal?: (handle: string) => void;
}

export const StandalonePublicView: React.FC<StandalonePublicViewProps> = ({
  route,
  currentUid,
  currentProfile,
  onExitToStudio,
  onRequestSignIn,
  onSaveInspirationToMoodboard,
  onToggleFollowLocal,
}) => {
  const [loading, setLoading] = useState(true);
  const [book, setBook] = useState<WritingDocument | null>(null);
  const [bookComments, setBookComments] = useState<DocumentComment[]>([]);
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [accessCodeInput, setAccessCodeInput] = useState(route.kind === 'book' ? route.code || '' : '');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [integrityError, setIntegrityError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  const [corner, setCorner] = useState<PublicCornerRecord | null>(null);
  const [cornerGuestbook, setCornerGuestbook] = useState<GuestbookEntry[]>([]);
  const [cornerBooks, setCornerBooks] = useState<WritingDocument[]>([]);
  const [gbMessage, setGbMessage] = useState('');
  const [gbStamp, setGbStamp] = useState('Wax Seal');
  const [gbSubmitting, setGbSubmitting] = useState(false);
  const [gbFeedback, setGbFeedback] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [commentBody, setCommentBody] = useState('');
  const [commentQuote, setCommentQuote] = useState('');
  const [guestFirstName, setGuestFirstName] = useState<string>(() => {
    try {
      return localStorage.getItem('october_guest_reader_name_v1') || '';
    } catch {
      return '';
    }
  });
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentNotice, setCommentNotice] = useState<string | null>(null);
  const [showFlipbook, setShowFlipbook] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [readerHighlightBar, setReaderHighlightBar] = useState<{
    quote: string;
    top: number;
    left: number;
    composingNote?: boolean;
  } | null>(null);
  const [inlineHighlightNote, setInlineHighlightNote] = useState('');
  const [readerToast, setReaderToast] = useState<string | null>(null);
  const commentSectionRef = useRef<HTMLElement | null>(null);

  const persistGuestFirstName = (name: string) => {
    setGuestFirstName(name);
    try {
      localStorage.setItem('october_guest_reader_name_v1', name.trim().slice(0, 40));
    } catch {
      // Ignore storage failures in private browsing
    }
  };

  const storySections = useMemo(
    () => (book?.sections || []).filter((s) => s.kind === 'chapter' || s.kind === 'scene'),
    [book?.sections]
  );
  const activeSectionTitle = storySections[activeSectionIdx]?.title || undefined;
  const isFinalPage = storySections.length <= 1 || activeSectionIdx >= storySections.length - 1;

  const showToastMessage = (msg: string) => {
    setReaderToast(msg);
    window.setTimeout(() => {
      setReaderToast((curr) => (curr === msg ? null : curr));
    }, 2400);
  };

  const onExitToStudioRef = useRef(onExitToStudio);
  onExitToStudioRef.current = onExitToStudio;
  const currentUidRef = useRef(currentUid);
  currentUidRef.current = currentUid;

  const routeKind = route.kind;
  const routeBookSlug = route.kind === 'book' ? route.slugOrId : '';
  const routeBookCode = route.kind === 'book' ? route.code || '' : '';
  const routeCornerHandle = route.kind === 'corner' ? route.handle : '';
  const routeCircleSlug = route.kind === 'circle' ? route.slug : '';

  useEffect(() => {
    if (routeKind === 'corner' && routeCornerHandle) {
      setIsFollowing(
        (currentProfile.followedHandles || []).includes(routeCornerHandle.toLowerCase())
      );
    }
  }, [routeKind, routeCornerHandle, currentProfile.followedHandles]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setCodeError(null);
      setIntegrityError(null);

      if (routeKind === 'circle') {
        onExitToStudioRef.current(routeCircleSlug);
        return;
      }

      if (routeKind === 'book') {
        // 1. If an access code was provided in the URL, check /documentInvites/{code} first
        if (routeBookCode) {
          try {
            const invite = await fetchDocumentInviteByCode(routeBookCode);
            if (active && invite) {
              setBook({
                id: invite.docId,
                ownerId: invite.ownerId,
                ownerName: invite.ownerName,
                title: invite.title,
                mood: invite.mood,
                contentHtml: invite.contentHtml,
                synopsis: invite.synopsis || '',
                coverUrl: invite.coverUrl,
                coverDesign: invite.coverDesign,
                wordCount: invite.wordCount,
                wordGoal: 500,
                isPublic: false,
                visibility: 'restricted-link',
                readingCircleEnabled: false,
                collaboratorIds: [],
                tags: ['restricted-link'],
                stickers: [],
                marginNotes: '',
                sections: invite.sections,
                publication: invite.publication,
                inspirations: invite.inspirations,
                createdAt: invite.createdAt,
                updatedAt: invite.updatedAt,
              });
              void recordReadingActivity({
                surface: 'restricted-invite',
                wordCount: invite.wordCount,
                uid: currentUidRef.current,
              });
              setLoading(false);
              return;
            }
          } catch (err) {
            if (active) {
              setBook(null);
              setIntegrityError(
                err instanceof ManuscriptIntegrityError
                  ? err.message
                  : 'This restricted manuscript edition failed integrity verification.'
              );
              setLoading(false);
            }
            return;
          }
        }

        // 2. Instant match for built-in public Library editions (by id, slug, or unprefixed slug)
        if (!routeBookCode) {
          const demoBook = SEED_LIBRARY_DOCUMENTS.find(
            (d) =>
              d.id === routeBookSlug ||
              d.slug === routeBookSlug ||
              d.id.replace(/^lib-/, '') === routeBookSlug
          );
          if (active && demoBook) {
            setBook(demoBook);
            void recordReadingActivity({
              surface: 'public-reader',
              wordCount: demoBook.wordCount,
              uid: currentUidRef.current,
            });
            setLoading(false);
            // Fetch any guest highlights & margin notes saved for this edition
            try {
              const resp = await fetch(
                `/api/public-books/${encodeURIComponent(demoBook.id)}/guest-notes`
              );
              if (active && resp.ok) {
                const json = (await resp.json()) as { notes?: DocumentComment[] };
                if (Array.isArray(json.notes)) {
                  setBookComments(json.notes);
                }
              }
            } catch {
              // Keep local state if guest notes endpoint is unreachable
            }
            return;
          }
        }

        // 3. Fetch directly from Firestore public library by ID or slug
        try {
          const res = await fetchPublicDocumentByIdOrSlug(routeBookSlug);
          if (active && res) {
            setBook(res.document);
            let mergedComments = [...res.comments];
            try {
              const resp = await fetch(
                `/api/public-books/${encodeURIComponent(res.document.id)}/guest-notes`
              );
              if (resp.ok) {
                const json = (await resp.json()) as { notes?: DocumentComment[] };
                if (Array.isArray(json.notes) && json.notes.length > 0) {
                  const seenIds = new Set(mergedComments.map((c) => c.id));
                  mergedComments = [
                    ...json.notes.filter((n) => !seenIds.has(n.id)),
                    ...mergedComments,
                  ].sort((a, b) => b.createdAt - a.createdAt);
                }
              }
            } catch {
              // Non-fatal
            }
            if (active) {
              setBookComments(mergedComments);
            }
            void recordReadingActivity({
              surface: 'public-reader',
              wordCount: res.document.wordCount,
              uid: currentUidRef.current,
            });
            setLoading(false);
            return;
          }
        } catch (err) {
          if (active) {
            setBook(null);
            setIntegrityError(
              err instanceof ManuscriptIntegrityError
                ? err.message
                : 'This published book edition could not be verified due to missing or corrupted chapters.'
            );
            setLoading(false);
          }
          return;
        }

        if (active) {
          setBook(null);
          if (routeBookCode) {
            setCodeError('This restricted link is invalid, expired, or has been revoked by the author.');
          }
          setLoading(false);
        }
        return;
      }

      if (routeKind === 'corner') {
        const res = await fetchPublicCornerByHandle(routeCornerHandle);
        const books = await fetchPublicDocumentsByHandle(routeCornerHandle);
        if (active) {
          setCorner(res?.corner || null);
          setCornerGuestbook(res?.guestbook || []);
          setCornerBooks(books);
          setLoading(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [routeKind, routeBookSlug, routeBookCode, routeCornerHandle, routeCircleSlug]);

  const handleUnlockByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessCodeInput.trim()) return;
    setUnlocking(true);
    setCodeError(null);
    setIntegrityError(null);
    try {
      const invite = await fetchDocumentInviteByCode(accessCodeInput.trim());
      setUnlocking(false);
      if (!invite) {
        setCodeError('That access code was not found, expired, or has been revoked by the author.');
        return;
      }
      setBook({
        id: invite.docId,
        ownerId: invite.ownerId,
        ownerName: invite.ownerName,
        title: invite.title,
        mood: invite.mood,
        contentHtml: invite.contentHtml,
        synopsis: invite.synopsis || '',
        coverUrl: invite.coverUrl,
        coverDesign: invite.coverDesign,
        wordCount: invite.wordCount,
        wordGoal: 500,
        isPublic: false,
        visibility: 'restricted-link',
        readingCircleEnabled: false,
        collaboratorIds: [],
        tags: ['restricted-link'],
        stickers: [],
        marginNotes: '',
        sections: invite.sections,
        publication: invite.publication,
        inspirations: invite.inspirations,
        createdAt: invite.createdAt,
        updatedAt: invite.updatedAt,
      });
      void recordReadingActivity({
        surface: 'restricted-invite',
        wordCount: invite.wordCount,
        uid: currentUid,
      });
    } catch (err) {
      setUnlocking(false);
      setCodeError(
        err instanceof ManuscriptIntegrityError
          ? err.message
          : 'Could not verify the restricted manuscript chapters.'
      );
    }
  };

  const handleSignGuestbook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!corner || !gbMessage.trim()) return;
    if (!currentUid) {
      onRequestSignIn();
      return;
    }
    setGbSubmitting(true);
    const entry: GuestbookEntry = {
      id: makeId('gb'),
      authorName: currentProfile.displayName || 'Visitor',
      authorHandle: currentProfile.handle || 'writer',
      message: gbMessage.trim(),
      stamp: gbStamp,
      createdAt: Date.now(),
    };
    const ok = await signCornerGuestbookInCloud(corner.handle, entry, currentUid);
    setGbSubmitting(false);
    if (ok) {
      setCornerGuestbook((prev) => [entry, ...prev]);
      setGbMessage('');
      setGbFeedback('Signed guestbook! Your note is saved for everyone visiting this corner.');
      if (corner.uid && corner.uid !== currentUid) {
        void pushInboxNotification(
          corner.uid,
          {
            recipientId: corner.uid,
            kind: 'guestbook',
            sourceId: entry.id,
            sourceHandle: corner.handle,
            actorName: currentProfile.displayName || 'Visitor',
            title: `${currentProfile.displayName || 'A visitor'} signed your Writer Corner guestbook`,
            subtitle: entry.message.slice(0, 140),
            targetId: corner.handle,
            targetType: 'corner',
          },
          currentUid
        );
      }
    } else {
      setGbFeedback('Could not save guestbook signature right now. Please try again.');
    }
  };

  const recordLineAnnotation = async (payload: {
    quoteText: string;
    body: string;
    pageIndex: number;
    isHeart?: boolean;
    guestNameOverride?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!book) return { ok: false };
    const now = Date.now();
    const cleanedGuestName = (payload.guestNameOverride ?? guestFirstName).trim().slice(0, 40);
    const readerName = currentUid
      ? currentProfile.displayName || 'Reader'
      : cleanedGuestName || 'A reader';

    if (currentUid && book.isPublic && !book.isDemoSample) {
      const comment: DocumentComment = {
        id: makeId('cmt'),
        docId: book.id,
        authorId: currentUid,
        authorName: readerName,
        pageIndex: payload.pageIndex,
        quoteText: payload.quoteText.slice(0, 260),
        body: payload.body.slice(0, 1800),
        commentKind: 'feedback',
        isPrivate: false,
        resolved: false,
        replies: [],
        createdAt: now,
        updatedAt: now,
      };
      setBookComments((prev) => [comment, ...prev]);
      const res = await syncCommentToCloud(comment, currentUid, 'publicBooks');
      if (book.ownerId && book.ownerId !== currentUid) {
        const title = payload.isHeart
          ? buildHighlightNotificationTitle(readerName, book.title, activeSectionTitle)
          : `${readerName} left a margin note on "${book.title}"`;
        void pushInboxNotification(
          book.ownerId,
          {
            recipientId: book.ownerId,
            kind: 'comment',
            sourceId: comment.id,
            actorName: readerName,
            title,
            subtitle: (payload.quoteText || payload.body).slice(0, 140),
            targetId: book.id,
            targetType: 'book',
          },
          currentUid
        );
      }
      return res;
    }

    // Zero-friction guest persistence via server endpoint (works without signing in)
    try {
      const resp = await fetch(`/api/public-books/${encodeURIComponent(book.id)}/guest-notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorName: cleanedGuestName || undefined,
          quoteText: payload.quoteText.slice(0, 260),
          body: payload.body.slice(0, 1000),
          pageIndex: payload.pageIndex,
        }),
      });
      const json = (await resp.json()) as { ok?: boolean; note?: DocumentComment; error?: string };
      if (!resp.ok || !json.ok || !json.note) {
        return { ok: false, error: json.error || 'Could not save your note right now.' };
      }
      setBookComments((prev) => [json.note!, ...prev]);
      return { ok: true };
    } catch {
      // Offline fallback so reading flow never breaks
      const fallbackComment: DocumentComment = {
        id: makeId('cmt'),
        docId: book.id,
        authorId: currentUid || 'guest-reader',
        authorName: readerName,
        pageIndex: payload.pageIndex,
        quoteText: payload.quoteText.slice(0, 260),
        body: payload.body.slice(0, 1000),
        commentKind: 'feedback',
        isPrivate: false,
        resolved: false,
        replies: [],
        createdAt: now,
        updatedAt: now,
      };
      setBookComments((prev) => [fallbackComment, ...prev]);
      return { ok: true };
    }
  };

  const handleReaderSelection = () => {
    const selection = window.getSelection();
    const text = selection?.toString().trim();
    if (!text || text.length < 3) {
      if (!readerHighlightBar?.composingNote) {
        setReaderHighlightBar(null);
      }
      return;
    }
    let top = Math.max(76, window.innerHeight * 0.3);
    let left = window.innerWidth / 2;
    if (selection && selection.rangeCount > 0) {
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      if (rect.width > 0 || rect.height > 0) {
        top = Math.max(68, rect.top - 52);
        left = Math.min(Math.max(175, rect.left + rect.width / 2), window.innerWidth - 175);
      }
    }
    setInlineHighlightNote('');
    setReaderHighlightBar({ quote: text.slice(0, 220), top, left, composingNote: false });
  };

  const handleHeartReaderLine = async () => {
    if (!readerHighlightBar) return;
    const quote = readerHighlightBar.quote;
    setReaderHighlightBar(null);
    window.getSelection()?.removeAllRanges();
    const res = await recordLineAnnotation({
      quoteText: quote,
      body: '♥ Loved this line',
      pageIndex: activeSectionIdx,
      isHeart: true,
    });
    if (res.ok) {
      showToastMessage('Line hearted. Saved to the margin.');
    } else if (res.error) {
      showToastMessage(res.error);
    }
  };

  const handleOpenInlineNoteComposer = () => {
    if (!readerHighlightBar) return;
    setReaderHighlightBar((prev) => (prev ? { ...prev, composingNote: true } : null));
  };

  const handleSaveInlineHighlightNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!readerHighlightBar || !inlineHighlightNote.trim()) return;
    setCommentSubmitting(true);
    const res = await recordLineAnnotation({
      quoteText: readerHighlightBar.quote,
      body: inlineHighlightNote.trim(),
      pageIndex: activeSectionIdx,
    });
    setCommentSubmitting(false);
    if (res.ok) {
      setReaderHighlightBar(null);
      setInlineHighlightNote('');
      window.getSelection()?.removeAllRanges();
      showToastMessage('Margin note saved. Thank you for reading.');
    } else if (res.error) {
      setCommentNotice(res.error);
    }
  };

  const handleCopyReaderQuote = () => {
    if (!readerHighlightBar || !book) return;
    void navigator.clipboard?.writeText(`“${readerHighlightBar.quote}” (${book.title})`);
    setReaderHighlightBar(null);
    window.getSelection()?.removeAllRanges();
    showToastMessage('Copied quote to clipboard');
  };

  const handleCopyShareLink = () => {
    if (!book) return;
    const url = buildBookShareUrl(book, window.location.origin);
    void navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleSubmitPublicBookComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!book || !commentBody.trim()) return;
    setCommentSubmitting(true);
    setCommentNotice(null);
    const res = await recordLineAnnotation({
      quoteText: commentQuote.trim(),
      body: commentBody.trim(),
      pageIndex: activeSectionIdx,
    });
    setCommentSubmitting(false);
    if (res.ok) {
      setCommentBody('');
      setCommentQuote('');
      setCommentNotice('Saved to the margin. Thank you for reading.');
    } else {
      setCommentNotice(res.error || 'Could not post your note right now. Please try again.');
    }
  };

  const handleToggleFollow = async () => {
    if (!corner) return;
    if (!currentUid) {
      onRequestSignIn();
      return;
    }
    const ok = await toggleFollowCornerInCloud(corner.handle, isFollowing, currentUid);
    if (ok) {
      setIsFollowing((v) => !v);
      setCorner((prev) =>
        prev
          ? {
              ...prev,
              followerCount: Math.max(0, prev.followerCount + (isFollowing ? -1 : 1)),
            }
          : prev
      );
      onToggleFollowLocal?.(corner.handle);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--oct-bg)] text-[var(--oct-text)] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[var(--oct-border)] bg-[var(--oct-surface)]/95 backdrop-blur px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onExitToStudio()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--oct-text-muted)] hover:text-[var(--oct-text)] whitespace-nowrap shrink-0"
          >
            <ArrowLeft size={14} /> Open October Studio
          </button>
          <span className="text-[var(--oct-border)]">|</span>
          <span className="inline-flex items-center gap-1.5 text-sm font-serif text-[var(--oct-text)] truncate">
            <Feather size={14} className="text-[var(--oct-accent)] shrink-0" />
            October
          </span>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          {!currentUid && (
            <>
              <button
                type="button"
                onClick={() => onExitToStudio()}
                className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors whitespace-nowrap shrink-0"
              >
                Start your own book
              </button>
              <button
                type="button"
                onClick={onRequestSignIn}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-8 py-8">
        {loading ? (
          <div className="py-24 text-center text-sm text-[var(--oct-text-muted)]">
            Opening shared page from The October Library…
          </div>
        ) : route.kind === 'book' ? (
          book ? (
            <article className="space-y-10">
              <div className="flex flex-col sm:flex-row items-start gap-8 pb-8 border-b border-[var(--border-hairline)]/65">
                <div className="w-[152px] sm:w-[170px] shrink-0">
                  <HardcoverBook
                    title={book.title}
                    author={book.ownerName}
                    coverUrl={book.coverUrl}
                    coverDesign={book.coverDesign}
                    mood={book.mood}
                    size="md"
                  />
                </div>
                <div className="space-y-4 min-w-0 flex-1 pt-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] font-mono-nums">
                    <span>{book.mood}</span>
                    <span>·</span>
                    <span>{book.wordCount.toLocaleString()} words</span>
                    {book.visibility === 'restricted-link' && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-[var(--accent-warm)]">
                          <Lock size={11} /> Restricted Edition
                        </span>
                      </>
                    )}
                    {book.isDemoSample && (
                      <>
                        <span>·</span>
                        <span className="text-[var(--accent-warm)]">Sample Edition</span>
                      </>
                    )}
                  </div>

                  <h1 className="font-editorial text-3xl sm:text-[42px] font-medium text-[var(--text-primary)] leading-[1.08] tracking-tight">
                    {book.title}
                  </h1>

                  <div className="flex flex-wrap items-center gap-3 text-sm text-[var(--text-secondary)]">
                    <span>by {book.ownerName}</span>
                    {book.ownerHandle && (
                      <a
                        href={`/@${encodeURIComponent(book.ownerHandle)}`}
                        className="text-[var(--accent-primary)] hover:underline"
                      >
                        @{book.ownerHandle}
                      </a>
                    )}
                  </div>

                  {book.synopsis && (
                    <p className="font-manuscript italic text-[17px] text-[var(--text-secondary)] leading-relaxed max-w-[54ch]">
                      {book.synopsis}
                    </p>
                  )}

                  <div className="pt-2 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => setShowFlipbook(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-[6px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-92 transition-opacity whitespace-nowrap"
                    >
                      <BookOpen size={14} />
                      <span>Read as Flipbook</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyShareLink}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
                    >
                      {copiedLink ? <Check size={13} className="text-[var(--accent-sage)]" /> : <Copy size={13} />}
                      <span>{copiedLink ? 'Book link copied' : 'Copy book link'}</span>
                    </button>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Select any sentence below to heart a line or leave a margin note.
                    </span>
                  </div>
                </div>
              </div>

              {storySections.length > 1 && (
                <div className="flex items-center gap-5 overflow-x-auto pb-1 border-b border-[var(--border-hairline)]/55">
                  {storySections.map((sec, idx) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => {
                        setActiveSectionIdx(idx);
                        setReaderHighlightBar(null);
                      }}
                      className={`pb-2.5 text-xs border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                        activeSectionIdx === idx
                          ? 'border-[var(--accent-primary)] text-[var(--text-primary)] font-medium'
                          : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {sec.title}
                    </button>
                  ))}
                </div>
              )}

              <div
                onMouseUp={handleReaderSelection}
                className="bg-[var(--bg-surface)] border border-[var(--border-hairline)]/65 rounded-[6px] px-6 sm:px-14 py-10 sm:py-14 shadow-sm select-text"
              >
                {activeSectionTitle && (
                  <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[var(--text-primary)] mb-8 max-w-[64ch] mx-auto">
                    {activeSectionTitle}
                  </h2>
                )}
                <div
                  className="october-editor font-manuscript text-[18px] leading-[1.82] max-w-[64ch] mx-auto text-[var(--text-primary)] space-y-5"
                  dangerouslySetInnerHTML={{
                    __html: sanitizeRichHtml(
                      storySections.length > 0
                        ? storySections[activeSectionIdx]?.contentHtml || book.contentHtml
                        : book.contentHtml
                    ),
                  }}
                />

                {!isFinalPage ? (
                  <div className="mt-12 pt-6 border-t border-[var(--border-hairline)]/45 max-w-[64ch] mx-auto flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSectionIdx((idx) => Math.min(storySections.length - 1, idx + 1));
                        setReaderHighlightBar(null);
                      }}
                      className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors"
                    >
                      Continue to {storySections[activeSectionIdx + 1]?.title || 'next section'} →
                    </button>
                  </div>
                ) : (
                  <footer
                    data-book-colophon="true"
                    className="mt-14 pt-8 border-t border-[var(--border-hairline)]/50 max-w-[64ch] mx-auto text-center"
                  >
                    <p className="text-[12.5px] font-manuscript italic text-[var(--text-muted)] tracking-[0.01em]">
                      Made with October
                      <span aria-hidden="true" className="mx-2 not-italic">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={() => onExitToStudio()}
                        className="not-italic font-sans text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent-primary)] hover:underline underline-offset-4 transition-colors"
                      >
                        Start your own book →
                      </button>
                    </p>
                  </footer>
                )}
              </div>

              {(book.inspirations || []).length > 0 && (
                <section className="pt-2">
                  <ThoughtTreePanel
                    bookTitle={book.title}
                    inspirations={book.inspirations || []}
                    onSaveNodeToMoodboard={onSaveInspirationToMoodboard}
                  />
                </section>
              )}

              <section
                ref={commentSectionRef}
                className="space-y-4 pt-6 border-t border-[var(--border-hairline)]/65"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-editorial font-medium text-[var(--text-primary)]">
                    <Heart size={15} className="text-[var(--accent-primary)]" />
                    <span>Reader Highlights &amp; Margin Notes ({bookComments.length})</span>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Select any line above to highlight or leave a note without an account
                  </span>
                </div>

                <form
                  onSubmit={handleSubmitPublicBookComment}
                  className="p-4 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]/70 space-y-3"
                >
                  {commentQuote && (
                    <div className="flex items-start justify-between gap-2 px-3 py-2 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]/80 text-xs italic font-manuscript text-[var(--text-secondary)]">
                      <span>“{commentQuote}”</span>
                      <button
                        type="button"
                        onClick={() => setCommentQuote('')}
                        aria-label="Clear quoted line"
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  )}
                  <textarea
                    rows={2}
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    placeholder={`Leave a quiet margin note on “${book.title}”…`}
                    aria-label="Margin note"
                    className="w-full px-3 py-2 text-sm font-manuscript rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[200px]">
                      {!currentUid && (
                        <input
                          type="text"
                          value={guestFirstName}
                          onChange={(e) => persistGuestFirstName(e.target.value)}
                          placeholder="First name (optional)"
                          aria-label="Your first name (optional)"
                          maxLength={40}
                          className="w-44 px-2.5 py-1.5 text-xs rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
                        />
                      )}
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {commentNotice ||
                          (currentUid
                            ? 'Your note will notify the author.'
                            : 'No account needed. Leave a name or post as a reader.')}
                      </span>
                    </div>
                    <button
                      type="submit"
                      disabled={commentSubmitting || !commentBody.trim()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-[6px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] disabled:opacity-45 whitespace-nowrap shrink-0"
                    >
                      <Send size={12} />
                      <span>Post Margin Note</span>
                    </button>
                  </div>
                </form>

                {bookComments.length > 0 && (
                  <div className="space-y-2.5">
                    {bookComments.map((c) => {
                      const isHeart = c.body.startsWith('♥');
                      return (
                        <div
                          key={c.id}
                          className="p-4 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]/65 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5">
                              {isHeart && (
                                <Heart
                                  size={12}
                                  className="text-[var(--accent-primary)] fill-current"
                                />
                              )}
                              {c.authorName}
                            </span>
                            {c.pageIndex >= 0 && (
                              <span className="text-[11px] font-mono-nums text-[var(--text-muted)]">
                                Section {c.pageIndex + 1}
                              </span>
                            )}
                          </div>
                          {c.quoteText && (
                            <blockquote className="pl-3 border-l-2 border-[var(--accent-primary)]/50 text-sm italic font-manuscript text-[var(--text-secondary)]">
                              “{c.quoteText}”
                            </blockquote>
                          )}
                          <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                            {c.body}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </article>
          ) : integrityError ? (
            <div className="max-w-md mx-auto py-12 space-y-5">
              <div className="p-6 rounded-[6px] bg-[var(--oct-surface)] border border-rose-500/40 space-y-3">
                <h1 className="text-lg font-serif text-[var(--oct-text)]">
                  Manuscript Integrity Check Failed
                </h1>
                <p className="text-xs text-rose-300 leading-relaxed">{integrityError}</p>
                <p className="text-xs text-[var(--oct-text-muted)]">
                  October refuses to display partial or corrupted manuscript chapters. Ask the author
                  to publish a fresh edition.
                </p>
                <button
                  type="button"
                  onClick={() => onExitToStudio()}
                  className="px-4 py-2 text-xs rounded-md bg-[var(--oct-accent)] text-[var(--oct-accent-text)] font-medium"
                >
                  Return to October Studio
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-md mx-auto py-12 space-y-5">
              <div className="p-6 rounded-[6px] bg-[var(--oct-surface)] border border-[var(--oct-border)] space-y-4">
                <div className="flex items-center gap-2 text-[var(--oct-accent)]">
                  <KeyRound size={18} />
                  <h1 className="text-lg font-serif text-[var(--oct-text)]">
                    Private or Restricted Manuscript
                  </h1>
                </div>
                <p className="text-xs text-[var(--oct-text-muted)] leading-relaxed">
                  This book is either private to its author or protected by a restricted beta-reader
                  access code. If the author shared an access code with you, enter it below.
                </p>
                <form onSubmit={handleUnlockByCode} className="space-y-3">
                  <input
                    type="text"
                    value={accessCodeInput}
                    onChange={(e) => setAccessCodeInput(e.target.value)}
                    placeholder="Enter beta access code (e.g. OCT-BETA-742)"
                    className="w-full px-3 py-2 text-sm rounded-md bg-[var(--oct-bg)] border border-[var(--oct-border)] text-[var(--oct-text)]"
                  />
                  {codeError && <p className="text-xs text-rose-400">{codeError}</p>}
                  <button
                    type="submit"
                    disabled={unlocking}
                    className="w-full py-2 text-xs font-medium rounded-md bg-[var(--oct-accent)] text-[var(--oct-accent-text)] disabled:opacity-60"
                  >
                    {unlocking ? 'Checking access code…' : 'Unlock Restricted Manuscript'}
                  </button>
                </form>
              </div>
            </div>
          )
        ) : route.kind === 'corner' ? (
          corner ? (
            <div className="space-y-8">
              <div className="p-6 rounded-[6px] bg-[var(--oct-surface)] border border-[var(--oct-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold text-[var(--oct-accent-text)] shrink-0"
                      style={{ backgroundColor: corner.avatarColor || '#E5A93B' }}
                    >
                      {(corner.displayName || 'W').slice(0, 1).toUpperCase()}
                    </span>
                    <div>
                      <h1 className="text-2xl font-serif text-[var(--oct-text)]">
                        {corner.displayName}
                      </h1>
                      <div className="text-xs text-[var(--oct-text-muted)]">
                        /@{corner.handle} · {corner.followerCount} followers
                      </div>
                    </div>
                  </div>
                  {corner.cornerConfig.tagline && (
                    <p className="text-sm text-[var(--oct-text-muted)] pt-1">
                      {corner.cornerConfig.tagline}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleToggleFollow}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 ${
                    isFollowing
                      ? 'border-[var(--oct-accent)] text-[var(--oct-accent)] bg-[var(--oct-surface-2)]'
                      : 'border-transparent bg-[var(--oct-accent)] text-[var(--oct-accent-text)]'
                  }`}
                >
                  {isFollowing ? (
                    <>
                      <Check size={14} /> Following
                    </>
                  ) : (
                    <>
                      <UserPlus size={14} /> Follow Writer
                    </>
                  )}
                </button>
              </div>

              {!route.showBooksOnly &&
                corner.cornerConfig.cornerMode === 'code' &&
                corner.cornerConfig.customHtml && (
                  <div className="rounded-[6px] overflow-hidden border border-[var(--oct-border)] bg-white">
                    <iframe
                      title={`${corner.displayName}'s Indie Corner`}
                      sandbox=""
                      className="w-full h-[540px] border-0"
                      srcDoc={`<!doctype html><html><head><style>${(
                        corner.cornerConfig.customCss || ''
                      ).replace(/<\/style/gi, '')}</style></head><body>${
                        corner.cornerConfig.customHtml
                      }</body></html>`}
                    />
                  </div>
                )}

              {!route.showBooksOnly && corner.cornerConfig.cornerMode !== 'code' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-5 rounded-[6px] bg-[var(--oct-surface)] border border-[var(--oct-border)] space-y-2">
                    <div className="text-xs uppercase tracking-wider text-[var(--oct-text-muted)]">
                      On My Desk Right Now
                    </div>
                    <p className="text-sm text-[var(--oct-text)]">
                      {corner.cornerConfig.statusLine || 'Writing quietly.'}
                    </p>
                    {corner.cornerConfig.currentlyWriting && (
                      <p className="text-xs text-[var(--oct-text-muted)]">
                        Writing: {corner.cornerConfig.currentlyWriting}
                      </p>
                    )}
                    {corner.cornerConfig.currentlyReading && (
                      <p className="text-xs text-[var(--oct-text-muted)]">
                        Reading: {corner.cornerConfig.currentlyReading}
                      </p>
                    )}
                  </div>
                  {(corner.cornerConfig.favoriteLinks || []).length > 0 && (
                    <div className="p-5 rounded-[6px] bg-[var(--oct-surface)] border border-[var(--oct-border)] space-y-2">
                      <div className="text-xs uppercase tracking-wider text-[var(--oct-text-muted)]">
                        Bookmarks &amp; Webring
                      </div>
                      <ul className="space-y-1.5">
                        {corner.cornerConfig.favoriteLinks.map((lnk) => (
                          <li key={lnk.id}>
                            <a
                              href={lnk.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs text-[var(--oct-accent)] hover:underline"
                            >
                              <Globe size={12} /> {lnk.label} <ExternalLink size={11} />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <section className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium text-[var(--oct-text)]">
                  <BookOpen size={15} className="text-[var(--oct-accent)]" />
                  Published Books by @{corner.handle} ({cornerBooks.length})
                </div>
                {cornerBooks.length === 0 ? (
                  <p className="text-xs text-[var(--oct-text-muted)]">
                    No public library editions published by this writer yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {cornerBooks.map((b) => (
                      <a
                        key={b.id}
                        href={`/book/${encodeURIComponent(b.slug || b.id)}`}
                        className="p-4 rounded-[6px] bg-[var(--oct-surface)] border border-[var(--oct-border)] hover:border-[var(--oct-accent)] transition-colors space-y-1.5"
                      >
                        <div className="text-base font-serif text-[var(--oct-text)]">{b.title}</div>
                        <p className="text-xs text-[var(--oct-text-muted)] line-clamp-2">
                          {b.synopsis || 'Open in The October Library'}
                        </p>
                        <div className="text-[11px] text-[var(--oct-text-muted)]">
                          {b.wordCount.toLocaleString()} words · {b.mood}
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </section>

              {corner.cornerConfig.showGuestbook !== false && (
                <section className="space-y-4 pt-4 border-t border-[var(--oct-border)]">
                  <h2 className="text-sm font-medium text-[var(--oct-text)]">
                    Visitor Guestbook ({cornerGuestbook.length})
                  </h2>
                  <form
                    onSubmit={handleSignGuestbook}
                    className="p-4 rounded-[6px] bg-[var(--oct-surface)] border border-[var(--oct-border)] space-y-3"
                  >
                    <textarea
                      rows={2}
                      value={gbMessage}
                      onChange={(e) => setGbMessage(e.target.value)}
                      placeholder={
                        currentUid
                          ? `Leave a quiet note in ${corner.displayName}'s guestbook…`
                          : 'Sign in with Google to sign this writer’s guestbook…'
                      }
                      className="w-full px-3 py-2 text-xs rounded-md bg-[var(--oct-bg)] border border-[var(--oct-border)] text-[var(--oct-text)]"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <select
                        value={gbStamp}
                        onChange={(e) => setGbStamp(e.target.value)}
                        className="px-2.5 py-1.5 text-xs rounded-md bg-[var(--oct-bg)] border border-[var(--oct-border)] text-[var(--oct-text)]"
                      >
                        <option value="Wax Seal">Wax Seal</option>
                        <option value="Teacup">Teacup</option>
                        <option value="Pressed Leaf">Pressed Leaf</option>
                        <option value="Brass Nib">Brass Nib</option>
                      </select>
                      <button
                        type="submit"
                        disabled={gbSubmitting}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[var(--oct-accent)] text-[var(--oct-accent-text)] whitespace-nowrap shrink-0"
                      >
                        <Send size={12} /> {currentUid ? 'Sign Guestbook' : 'Sign in to Sign'}
                      </button>
                    </div>
                    {gbFeedback && (
                      <p className="text-xs text-[var(--oct-text-muted)]">{gbFeedback}</p>
                    )}
                  </form>

                  <div className="space-y-2.5">
                    {cornerGuestbook.map((entry) => (
                      <div
                        key={entry.id}
                        className="p-3.5 rounded-lg bg-[var(--oct-surface)] border border-[var(--oct-border)] space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[var(--oct-text)]">
                            {entry.authorName}
                            {entry.authorHandle && (
                              <span className="text-[var(--oct-text-muted)] font-normal ml-1.5">
                                @{entry.authorHandle}
                              </span>
                            )}
                          </span>
                          <span className="text-[11px] text-[var(--oct-text-muted)]">
                            {entry.stamp || 'Wax Seal'}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--oct-text)] leading-relaxed">
                          {entry.message}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          ) : (
            <div className="py-20 text-center space-y-3">
              <h1 className="text-xl font-serif text-[var(--oct-text)]">
                Corner /@{route.handle} not found yet
              </h1>
              <p className="text-xs text-[var(--oct-text-muted)]">
                This writer has not published their personal corner to the web yet.
              </p>
              <button
                type="button"
                onClick={() => onExitToStudio()}
                className="px-4 py-2 text-xs rounded-md bg-[var(--oct-accent)] text-[var(--oct-accent-text)] font-medium"
              >
                Explore The October Library
              </button>
            </div>
          )
        ) : null}
      </main>

      {/* Floating Line-Highlight & Inline Guest Margin Note Popover on Public Book */}
      {readerHighlightBar && (
        <div
          data-reader-highlight-bar="true"
          style={{
            top: readerHighlightBar.top,
            left: readerHighlightBar.left,
            transform: 'translateX(-50%)',
          }}
          className="fixed z-50 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-2xl text-xs"
        >
          {!readerHighlightBar.composingNote ? (
            <div className="flex items-center gap-0.5 p-1 font-medium">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void handleHeartReaderLine()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-92 transition-opacity whitespace-nowrap"
              >
                <Heart size={13} className="fill-current" />
                <span>Heart line</span>
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleOpenInlineNoteComposer}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap"
              >
                <MessageSquarePlus size={13} className="text-[var(--accent-primary)]" />
                <span>Margin note</span>
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleCopyReaderQuote}
                className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-[4px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap"
              >
                <Copy size={13} />
                <span>Copy</span>
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSaveInlineHighlightNote}
              className="w-[310px] p-3 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-manuscript italic text-[12px] text-[var(--text-secondary)] line-clamp-2">
                  “{readerHighlightBar.quote}”
                </p>
                <button
                  type="button"
                  onClick={() => setReaderHighlightBar(null)}
                  aria-label="Close note popover"
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
                >
                  <X size={13} />
                </button>
              </div>
              <textarea
                rows={2}
                autoFocus
                value={inlineHighlightNote}
                onChange={(e) => setInlineHighlightNote(e.target.value)}
                placeholder="Write a quick margin note…"
                aria-label="Quick margin note"
                className="w-full px-2.5 py-1.5 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-manuscript text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <div className="flex items-center justify-between gap-2">
                {!currentUid ? (
                  <input
                    type="text"
                    value={guestFirstName}
                    onChange={(e) => persistGuestFirstName(e.target.value)}
                    placeholder="First name (optional)"
                    aria-label="First name (optional)"
                    maxLength={40}
                    className="flex-1 min-w-0 px-2 py-1 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                ) : (
                  <span className="text-[11px] text-[var(--text-muted)] truncate">
                    as {currentProfile.displayName || 'Reader'}
                  </span>
                )}
                <button
                  type="submit"
                  disabled={commentSubmitting || !inlineHighlightNote.trim()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-[11.5px] font-medium disabled:opacity-45 whitespace-nowrap shrink-0"
                >
                  <span>Save note</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {readerToast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 px-3.5 py-2 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--accent-primary)]/40 text-xs font-medium text-[var(--text-primary)] shadow-xl pointer-events-none"
        >
          <Heart size={13} className="text-[var(--accent-primary)] fill-current" />
          <span>{readerToast}</span>
        </div>
      )}

      {showFlipbook && book && (
        <React.Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-canvas)]/90 text-xs text-[var(--text-muted)]">
              Opening Flipbook edition…
            </div>
          }
        >
          <FlipbookModal
            document={book}
            comments={bookComments}
            currentUserName={
              currentUid
                ? currentProfile.displayName || 'Reader'
                : guestFirstName.trim() || 'A reader'
            }
            canEditPublication={false}
            onSaveInspirationToMoodboard={onSaveInspirationToMoodboard}
            onAddAnnotation={(payload) => {
              void recordLineAnnotation({
                quoteText: payload.quoteText,
                body: payload.body,
                pageIndex: payload.pageIndex,
                isHeart: payload.body.startsWith('♥'),
              });
            }}
            onToggleResolve={() => {}}
            onToggleReadingCircle={() => {}}
            onClose={() => setShowFlipbook(false)}
          />
        </React.Suspense>
      )}
    </div>
  );
};
