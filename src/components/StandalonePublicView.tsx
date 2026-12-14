import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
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
  syncCommentToCloud,
} from '../services/storageService';
import { recordReadingActivity } from '../services/analyticsService';
import { SEED_LIBRARY_DOCUMENTS } from '../data/seedData';
import { sanitizeRichHtml } from '../utils/htmlSanitizer';
import { buildBookShareUrl, buildHighlightNotificationTitle } from '../utils/editorialHelpers';
import {
  applyInkHighlightsToBlockHtml,
  computeMarginNotePositions,
  findQuoteParagraphIndex,
  splitHtmlIntoParagraphBlocks,
} from '../utils/marginNotesLayout';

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

  const bookMatch = path.match(/^\/book\/([^/]+)$/);
  if (bookMatch) {
    return {
      kind: 'book',
      slugOrId: decodeURIComponent(bookMatch[1]),
      code: params.get('code') || undefined,
    };
  }

  const cornerMatch = path.match(/^\/@([^/]+)(\/books)?$/);
  if (cornerMatch) {
    return {
      kind: 'corner',
      handle: decodeURIComponent(cornerMatch[1]),
      showBooksOnly: Boolean(cornerMatch[2]),
    };
  }

  const circleMatch = path.match(/^\/circle\/([^/]+)$/);
  if (circleMatch) {
    return {
      kind: 'circle',
      slug: decodeURIComponent(circleMatch[1]),
    };
  }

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
  localPreviewDocument?: WritingDocument | null;
  onExitToStudio: (targetCircleSlug?: string) => void;
  onRequestSignIn: () => void;
  onSaveInspirationToMoodboard: (node: BookInspirationNode) => void;
  onToggleFollowLocal?: (handle: string) => void;
}

interface ActiveDraftSelection {
  quoteText: string;
  paragraphIndex: number;
}

export const StandalonePublicView: React.FC<StandalonePublicViewProps> = ({
  route,
  currentUid,
  currentProfile,
  localPreviewDocument = null,
  onExitToStudio,
  onRequestSignIn,
  onSaveInspirationToMoodboard,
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

  const [guestFirstName, setGuestFirstName] = useState<string>(() => {
    try {
      return localStorage.getItem('october_guest_reader_name_v1') || '';
    } catch {
      return '';
    }
  });
  const [draftSelection, setDraftSelection] = useState<ActiveDraftSelection | null>(null);
  const [draftNoteText, setDraftNoteText] = useState('');
  const [submittingNote, setSubmittingNote] = useState(false);
  const [hoveredNoteId, setHoveredNoteId] = useState<string | null>(null);
  const [showFlipbook, setShowFlipbook] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [readerToast, setReaderToast] = useState<string | null>(null);

  const proseColumnRef = useRef<HTMLDivElement | null>(null);
  const paragraphRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const [paragraphTops, setParagraphTops] = useState<Record<number, number>>({});

  const persistGuestFirstName = (name: string) => {
    setGuestFirstName(name);
    try {
      localStorage.setItem('october_guest_reader_name_v1', name.trim().slice(0, 40));
    } catch {
      // Ignore storage errors in private browsing
    }
  };

  const showToastMessage = (msg: string) => {
    setReaderToast(msg);
    window.setTimeout(() => {
      setReaderToast((curr) => (curr === msg ? null : curr));
    }, 2400);
  };

  const storySections = useMemo(
    () => (book?.sections || []).filter((s) => s.kind === 'chapter' || s.kind === 'scene'),
    [book?.sections]
  );
  const activeSectionTitle = storySections[activeSectionIdx]?.title || undefined;
  const isFinalPage = storySections.length <= 1 || activeSectionIdx >= storySections.length - 1;

  const activeSanitizedHtml = useMemo(() => {
    if (!book) return '';
    const raw =
      storySections.length > 0
        ? storySections[activeSectionIdx]?.contentHtml || book.contentHtml
        : book.contentHtml;
    return sanitizeRichHtml(raw);
  }, [book, storySections, activeSectionIdx]);

  const paragraphBlocks = useMemo(() => {
    const blocks = splitHtmlIntoParagraphBlocks(activeSanitizedHtml);
    if (!book?.title || blocks.length <= 1) return blocks;
    const normalizedTitle = book.title.replace(/\s+/g, ' ').trim().toLowerCase();
    const first = blocks[0];
    const firstIsHeading = /^<h[1-3]\b/i.test(first.html.trim());
    if (firstIsHeading && (first.plainText || '').replace(/\s+/g, ' ').trim().toLowerCase() === normalizedTitle) {
      return blocks.slice(1).map((b, idx) => ({ ...b, index: idx }));
    }
    return blocks;
  }, [activeSanitizedHtml, book?.title]);

  // Filter annotations belonging to the active section
  const activeSectionComments = useMemo(() => {
    return bookComments.filter((c) => {
      if (storySections.length <= 1) return true;
      return c.pageIndex === activeSectionIdx || c.pageIndex < 0;
    });
  }, [bookComments, storySections.length, activeSectionIdx]);

  // Match every annotation to its exact paragraph index
  const anchoredAnnotations = useMemo(() => {
    return activeSectionComments.map((comment) => {
      const matchedIdx = findQuoteParagraphIndex(paragraphBlocks, comment.quoteText);
      const paragraphIndex =
        matchedIdx >= 0 ? matchedIdx : Math.max(0, paragraphBlocks.length - 1);
      return {
        comment,
        paragraphIndex,
        hasInlineQuote: matchedIdx >= 0 && Boolean(comment.quoteText?.trim()),
      };
    });
  }, [activeSectionComments, paragraphBlocks]);

  // Measure paragraph vertical offsets relative to the prose column
  const measureParagraphOffsets = useCallback(() => {
    const col = proseColumnRef.current;
    if (!col) return;
    const colRect = col.getBoundingClientRect();
    const nextTops: Record<number, number> = {};
    for (const block of paragraphBlocks) {
      const el = paragraphRefs.current[block.index];
      if (el) {
        const rect = el.getBoundingClientRect();
        nextTops[block.index] = Math.max(0, Math.round(rect.top - colRect.top));
      }
    }
    setParagraphTops(nextTops);
  }, [paragraphBlocks]);

  useLayoutEffect(() => {
    measureParagraphOffsets();
    const onResize = () => measureParagraphOffsets();
    window.addEventListener('resize', onResize);
    const raf = window.requestAnimationFrame(measureParagraphOffsets);
    return () => {
      window.removeEventListener('resize', onResize);
      window.cancelAnimationFrame(raf);
    };
  }, [measureParagraphOffsets, book?.id, activeSectionIdx, draftSelection?.paragraphIndex]);

  // Compute collision-free right-margin positions for both active composer & saved notes
  const marginPositions = useMemo(() => {
    const inputs: Array<{ id: string; anchorTop: number; estimatedHeight: number }> = [];
    if (draftSelection) {
      inputs.push({
        id: '__draft_composer__',
        anchorTop: paragraphTops[draftSelection.paragraphIndex] ?? 0,
        estimatedHeight: 196,
      });
    }
    for (const item of anchoredAnnotations) {
      const quoteLines = item.comment.quoteText ? Math.ceil(item.comment.quoteText.length / 36) : 0;
      const bodyLines = Math.ceil((item.comment.body || '').length / 34);
      inputs.push({
        id: item.comment.id,
        anchorTop: paragraphTops[item.paragraphIndex] ?? 0,
        estimatedHeight: Math.max(76, 46 + (quoteLines + bodyLines) * 18),
      });
    }
    const placed = computeMarginNotePositions(inputs, 16);
    const map: Record<string, number> = {};
    for (const p of placed) {
      map[p.id] = p.top;
    }
    return map;
  }, [draftSelection, anchoredAnnotations, paragraphTops]);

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
        // 0. Instant local preview if writer opened "Preview book link" directly from The Page
        if (
          !routeBookCode &&
          localPreviewDocument &&
          (localPreviewDocument.id === routeBookSlug || localPreviewDocument.slug === routeBookSlug)
        ) {
          if (active) {
            setBook(localPreviewDocument);
            setLoading(false);
          }
          try {
            const resp = await fetch(
              `/api/public-books/${encodeURIComponent(localPreviewDocument.id)}/guest-notes`
            );
            if (active && resp.ok) {
              const json = (await resp.json()) as { notes?: DocumentComment[] };
              if (Array.isArray(json.notes)) {
                setBookComments(json.notes);
              }
            }
          } catch {
            // Non-fatal
          }
          return;
        }

        // 1. Restricted beta-reader invite code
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
                  : 'This restricted edition could not be verified.'
              );
              setLoading(false);
            }
            return;
          }
        }

        // 2. Built-in public editions (public-domain classics)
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
              // Non-fatal
            }
            return;
          }
        }

        // 3. Firestore public book by ID or slug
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
                : 'This published book edition could not be verified.'
            );
            setLoading(false);
          }
          return;
        }

        if (active) {
          setBook(null);
          if (routeBookCode) {
            setCodeError('This restricted link is invalid, expired, or revoked.');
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
  }, [routeKind, routeBookSlug, routeBookCode, routeCornerHandle, routeCircleSlug, localPreviewDocument]);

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
        setCodeError('Access code not found, expired, or revoked.');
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
    } catch (err) {
      setUnlocking(false);
      setCodeError(
        err instanceof ManuscriptIntegrityError
          ? err.message
          : 'Could not verify the restricted manuscript.'
      );
    }
  };

  const recordMarginAnnotation = async (payload: {
    quoteText: string;
    body: string;
    pageIndex: number;
    isHeart?: boolean;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!book) return { ok: false };
    const now = Date.now();
    const cleanedGuestName = guestFirstName.trim().slice(0, 40);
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
        // Fallback locally for preview drafts not yet published publicly
        const localNote: DocumentComment = {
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
        setBookComments((prev) => [localNote, ...prev]);
        return { ok: true };
      }
      setBookComments((prev) => [json.note!, ...prev]);
      return { ok: true };
    } catch {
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

  const handleParagraphMouseUp = useCallback((paragraphIndex: number) => {
    const selection = window.getSelection();
    const selectedText = selection?.toString().replace(/\s+/g, ' ').trim() || '';
    if (selectedText.length < 3) return;
    setDraftSelection({
      quoteText: selectedText.slice(0, 240),
      paragraphIndex,
    });
    setDraftNoteText('');
  }, []);

  // Also capture mouseup when a reader drags slightly outside a paragraph or dispatches mouseup on document
  useEffect(() => {
    const onDocMouseUp = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-margin-composer="true"]')) return;
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed) return;
      const selectedText = selection.toString().replace(/\s+/g, ' ').trim();
      if (selectedText.length < 3) return;
      const anchorEl =
        selection.anchorNode instanceof HTMLElement
          ? selection.anchorNode
          : selection.anchorNode?.parentElement;
      const paraEl = anchorEl?.closest?.('[data-book-paragraph]') as HTMLElement | null;
      if (!paraEl) return;
      const idx = Number(paraEl.getAttribute('data-book-paragraph'));
      if (!Number.isFinite(idx)) return;
      setDraftSelection({
        quoteText: selectedText.slice(0, 240),
        paragraphIndex: idx,
      });
      setDraftNoteText('');
    };
    document.addEventListener('mouseup', onDocMouseUp);
    return () => document.removeEventListener('mouseup', onDocMouseUp);
  }, []);

  const handleSubmitMarginNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftSelection) return;
    const body = draftNoteText.trim() || '♥ Highlighted this line';
    setSubmittingNote(true);
    const res = await recordMarginAnnotation({
      quoteText: draftSelection.quoteText,
      body,
      pageIndex: activeSectionIdx,
      isHeart: !draftNoteText.trim(),
    });
    setSubmittingNote(false);
    if (res.ok) {
      setDraftSelection(null);
      setDraftNoteText('');
      window.getSelection()?.removeAllRanges();
      showToastMessage('Saved to the margin.');
    } else if (res.error) {
      showToastMessage(res.error);
    }
  };

  const handleQuickHeartSelection = async () => {
    if (!draftSelection) return;
    setSubmittingNote(true);
    const res = await recordMarginAnnotation({
      quoteText: draftSelection.quoteText,
      body: '♥ Highlighted this line',
      pageIndex: activeSectionIdx,
      isHeart: true,
    });
    setSubmittingNote(false);
    if (res.ok) {
      setDraftSelection(null);
      setDraftNoteText('');
      window.getSelection()?.removeAllRanges();
      showToastMessage('Highlighted in the margin.');
    }
  };

  const handleCopyShareLink = () => {
    if (!book) return;
    const url = buildBookShareUrl(book, window.location.origin);
    void navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const readingMinutes = Math.max(1, Math.round((book?.wordCount || 200) / 230));

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      {/* Whisper-Quiet Broadsheet Top Edge — Zero SaaS clutter, plain typography */}
      <header className="sticky top-0 z-30 h-12 px-5 sm:px-10 bg-[var(--bg-canvas)]/92 backdrop-blur-sm border-b border-[var(--border-hairline)]/45 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onExitToStudio()}
          className="font-editorial text-base tracking-tight text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
        >
          October
        </button>

        <div className="flex items-center gap-5 text-xs">
          {book && (
            <>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
              >
                {copiedLink ? 'Link copied' : 'Copy link'}
              </button>
              <button
                type="button"
                onClick={() => setShowFlipbook(true)}
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
              >
                Flipbook
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onExitToStudio()}
            className="text-[var(--accent-primary)] font-medium hover:underline underline-offset-4 whitespace-nowrap"
          >
            Write in October
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1040px] mx-auto px-6 sm:px-12 pt-14 sm:pt-20 pb-24">
        {loading ? (
          <div className="py-28 text-center font-editorial italic text-base text-[var(--text-muted)]">
            Opening book…
          </div>
        ) : route.kind === 'book' ? (
          book ? (
            <article>
              {/* SEWN PAPERBACK CHAPBOOK FRONTISPIECE */}
              <header className="max-w-[62ch] pb-12 mb-12 border-b border-[var(--border-hairline)]/65 space-y-5">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)] font-mono-nums">
                  {book.ownerName || 'Anonymous'}
                  <span aria-hidden="true" className="mx-2">·</span>
                  {book.wordCount.toLocaleString()} words
                  <span aria-hidden="true" className="mx-2">·</span>
                  {readingMinutes} min read
                  {book.visibility === 'restricted-link' && (
                    <>
                      <span aria-hidden="true" className="mx-2">·</span>
                      <span className="text-[var(--accent-primary)]">Private proof</span>
                    </>
                  )}
                </p>

                <h1 className="font-editorial text-4xl sm:text-[52px] font-normal text-[var(--text-primary)] leading-[1.08] tracking-[-0.015em]">
                  {book.title || 'Untitled'}
                </h1>

                {book.synopsis && (
                  <p className="font-manuscript italic text-[18px] text-[var(--text-secondary)] leading-[1.65] max-w-[54ch]">
                    {book.synopsis}
                  </p>
                )}

                <p className="text-xs text-[var(--text-muted)] pt-1">
                  Select any sentence to highlight in ink and leave a note in the margin.
                </p>

                {storySections.length > 1 && (
                  <nav
                    aria-label="Chapters"
                    className="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs"
                  >
                    {storySections.map((sec, idx) => (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => {
                          setActiveSectionIdx(idx);
                          setDraftSelection(null);
                        }}
                        className={`pb-1 border-b transition-colors whitespace-nowrap ${
                          activeSectionIdx === idx
                            ? 'border-[var(--accent-primary)] text-[var(--text-primary)] font-medium'
                            : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}. {sec.title}
                      </button>
                    ))}
                  </nav>
                )}
              </header>

              {/* TWO-COLUMN PRINT BROADSHEET: PROSE + TRUE ANCHORED RIGHT MARGIN */}
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,62ch)_250px] gap-x-14 items-start">
                {/* Left Column: Crisp Paper Prose with Live Warm Ink Strokes */}
                <div ref={proseColumnRef} className="min-w-0 select-text">
                  {activeSectionTitle && storySections.length > 1 && (
                    <h2 className="font-editorial text-2xl sm:text-3xl font-normal text-[var(--text-primary)] mb-8">
                      {activeSectionTitle}
                    </h2>
                  )}

                  <div className="october-editor font-manuscript text-[18.5px] leading-[1.86] text-[var(--text-primary)]">
                    {paragraphBlocks.map((block) => {
                      const blockHighlights: Array<{
                        id: string;
                        quoteText: string;
                        isActive?: boolean;
                        isDraft?: boolean;
                      }> = [];

                      if (draftSelection && draftSelection.paragraphIndex === block.index) {
                        blockHighlights.push({
                          id: '__draft_composer__',
                          quoteText: draftSelection.quoteText,
                          isDraft: true,
                        });
                      }

                      for (const ann of anchoredAnnotations) {
                        if (ann.paragraphIndex === block.index && ann.hasInlineQuote && ann.comment.quoteText) {
                          blockHighlights.push({
                            id: ann.comment.id,
                            quoteText: ann.comment.quoteText,
                            isActive: hoveredNoteId === ann.comment.id,
                          });
                        }
                      }

                      const renderedHtml = applyInkHighlightsToBlockHtml(block.html, blockHighlights);
                      const inlineNotesForMobile = anchoredAnnotations.filter(
                        (a) => a.paragraphIndex === block.index
                      );

                      return (
                        <div
                          key={block.index}
                          ref={(el) => {
                            paragraphRefs.current[block.index] = el;
                          }}
                          data-book-paragraph={block.index}
                          onMouseUp={() => handleParagraphMouseUp(block.index)}
                          onMouseOver={(e) => {
                            const mark = (e.target as HTMLElement | null)?.closest?.(
                              'mark[data-note-id]'
                            ) as HTMLElement | null;
                            const noteId = mark?.getAttribute('data-note-id');
                            if (noteId && noteId !== '__draft_composer__') {
                              setHoveredNoteId(noteId);
                            }
                          }}
                          onMouseOut={(e) => {
                            const mark = (e.target as HTMLElement | null)?.closest?.(
                              'mark[data-note-id]'
                            );
                            if (mark) setHoveredNoteId(null);
                          }}
                          className="relative"
                        >
                          <div dangerouslySetInnerHTML={{ __html: renderedHtml }} />

                          {/* Mobile (< lg) Inline Composer & Notes right below the exact paragraph */}
                          {draftSelection && draftSelection.paragraphIndex === block.index && (
                            <div className="lg:hidden my-4 pl-4 border-l-2 border-[var(--accent-primary)]">
                              <MarginComposerForm
                                quoteText={draftSelection.quoteText}
                                noteText={draftNoteText}
                                guestFirstName={guestFirstName}
                                isSignedIn={Boolean(currentUid)}
                                submitting={submittingNote}
                                onChangeNote={setDraftNoteText}
                                onChangeGuestName={persistGuestFirstName}
                                onQuickHeart={() => void handleQuickHeartSelection()}
                                onSubmit={handleSubmitMarginNote}
                                onCancel={() => setDraftSelection(null)}
                              />
                            </div>
                          )}

                          {inlineNotesForMobile.length > 0 && (
                            <div className="lg:hidden my-3 pl-4 border-l border-[var(--border-hairline)] space-y-3">
                              {inlineNotesForMobile.map(({ comment }) => (
                                <div key={comment.id} className="text-xs space-y-0.5">
                                  <p className="font-medium text-[var(--text-primary)]">
                                    {comment.authorName}
                                  </p>
                                  <p className="font-manuscript text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                                    {comment.body}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Next Chapter Link OR Quiet Book Colophon */}
                  {!isFinalPage ? (
                    <div className="mt-14 pt-6 border-t border-[var(--border-hairline)]/50 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSectionIdx((idx) => Math.min(storySections.length - 1, idx + 1));
                          setDraftSelection(null);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="font-editorial text-base text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors"
                      >
                        Continue to {storySections[activeSectionIdx + 1]?.title || 'next chapter'} →
                      </button>
                    </div>
                  ) : (
                    <footer
                      data-book-colophon="true"
                      className="mt-20 pt-8 border-t border-[var(--border-hairline)]/55"
                    >
                      <p className="text-[13px] font-manuscript italic text-[var(--text-muted)]">
                        Made with October
                        <span aria-hidden="true" className="mx-2.5 not-italic">·</span>
                        <button
                          type="button"
                          onClick={() => onExitToStudio()}
                          className="not-italic font-sans text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-primary)] hover:underline underline-offset-4 transition-colors"
                        >
                          Start your own book →
                        </button>
                      </p>
                    </footer>
                  )}
                </div>

                {/* Right Column (Desktop): True Anchored Margin Notes Column */}
                <aside
                  data-book-margin="true"
                  aria-label="Reader margin notes"
                  className="hidden lg:block relative min-h-[260px]"
                >
                  {!draftSelection && anchoredAnnotations.length === 0 && (
                    <p className="text-[12px] font-manuscript italic text-[var(--text-muted)]/75 leading-relaxed pt-1">
                      Margin notes appear here beside the sentence they quote.
                    </p>
                  )}

                  {/* Inline Margin Composer Anchored Beside the Selected Paragraph */}
                  {draftSelection && (
                    <div
                      data-margin-composer="true"
                      style={{ top: `${marginPositions['__draft_composer__'] ?? 0}px` }}
                      className="absolute left-0 right-0 pl-3.5 border-l-2 border-[var(--accent-primary)] bg-[var(--bg-canvas)]/95 pb-2 transition-[top] duration-150"
                    >
                      <MarginComposerForm
                        quoteText={draftSelection.quoteText}
                        noteText={draftNoteText}
                        guestFirstName={guestFirstName}
                        isSignedIn={Boolean(currentUid)}
                        submitting={submittingNote}
                        onChangeNote={setDraftNoteText}
                        onChangeGuestName={persistGuestFirstName}
                        onQuickHeart={() => void handleQuickHeartSelection()}
                        onSubmit={handleSubmitMarginNote}
                        onCancel={() => setDraftSelection(null)}
                      />
                    </div>
                  )}

                  {/* Saved & Guest Margin Annotations Anchored Beside Exact Paragraphs */}
                  {anchoredAnnotations.map(({ comment }) => {
                    const topPx = marginPositions[comment.id] ?? 0;
                    const isActive = hoveredNoteId === comment.id;
                    return (
                      <div
                        key={comment.id}
                        data-margin-note={comment.id}
                        style={{ top: `${topPx}px` }}
                        onMouseEnter={() => setHoveredNoteId(comment.id)}
                        onMouseLeave={() => setHoveredNoteId(null)}
                        className={`absolute left-0 right-0 pl-3.5 border-l transition-all duration-150 ${
                          isActive
                            ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
                            : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <div className="text-[11px] font-medium text-[var(--text-primary)]">
                          {comment.authorName}
                        </div>
                        {comment.quoteText && (
                          <p className="mt-0.5 text-[11.5px] font-manuscript italic text-[var(--text-muted)] line-clamp-2 leading-snug">
                            “{comment.quoteText}”
                          </p>
                        )}
                        <p className="mt-1 text-[12.5px] font-manuscript leading-relaxed text-[var(--text-primary)]">
                          {comment.body}
                        </p>
                      </div>
                    );
                  })}
                </aside>
              </div>
            </article>
          ) : integrityError ? (
            <div className="max-w-md mx-auto py-16 space-y-4">
              <h1 className="font-editorial text-2xl text-[var(--text-primary)]">
                Could not verify edition
              </h1>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {integrityError}
              </p>
              <button
                type="button"
                onClick={() => onExitToStudio()}
                className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                Return to October →
              </button>
            </div>
          ) : (
            <div className="max-w-sm mx-auto py-16 space-y-5">
              <div className="space-y-1.5">
                <h1 className="font-editorial text-2xl text-[var(--text-primary)]">
                  Private manuscript
                </h1>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Enter the access code shared by the author to read this draft.
                </p>
              </div>
              <form onSubmit={handleUnlockByCode} className="space-y-3">
                <input
                  type="text"
                  value={accessCodeInput}
                  onChange={(e) => setAccessCodeInput(e.target.value)}
                  placeholder="Access code (e.g. OCT-BETA-742)"
                  className="w-full px-3 py-2 text-sm rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                />
                {codeError && <p className="text-xs text-[var(--accent-primary)]">{codeError}</p>}
                <button
                  type="submit"
                  disabled={unlocking}
                  className="w-full py-2 text-xs font-medium rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] disabled:opacity-55"
                >
                  {unlocking ? 'Checking…' : 'Open manuscript'}
                </button>
              </form>
            </div>
          )
        ) : route.kind === 'corner' ? (
          corner ? (
            <div className="max-w-[62ch] space-y-10">
              <header className="pb-6 border-b border-[var(--border-hairline)] space-y-2">
                <h1 className="font-editorial text-3xl text-[var(--text-primary)]">
                  {corner.displayName}
                </h1>
                <p className="text-xs text-[var(--text-muted)]">/@{corner.handle}</p>
                {corner.cornerConfig.tagline && (
                  <p className="font-manuscript italic text-base text-[var(--text-secondary)]">
                    {corner.cornerConfig.tagline}
                  </p>
                )}
              </header>
              <div className="space-y-6">
                {cornerBooks.length === 0 ? (
                  <p className="text-sm text-[var(--text-muted)]">No published books yet.</p>
                ) : (
                  cornerBooks.map((b) => (
                    <a
                      key={b.id}
                      href={`/book/${encodeURIComponent(b.slug || b.id)}`}
                      className="block pb-5 border-b border-[var(--border-hairline)]/50 group"
                    >
                      <h2 className="font-editorial text-xl text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors">
                        {b.title}
                      </h2>
                      <p className="text-xs text-[var(--text-muted)] font-mono-nums mt-1">
                        {b.wordCount.toLocaleString()} words
                      </p>
                    </a>
                  ))
                )}
              </div>
              {cornerGuestbook.length > 0 && (
                <section className="pt-4 space-y-3">
                  <h2 className="text-xs uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Guestbook
                  </h2>
                  {cornerGuestbook.slice(0, 6).map((g) => (
                    <div key={g.id} className="text-xs text-[var(--text-secondary)]">
                      <span className="font-medium text-[var(--text-primary)]">{g.authorName}:</span>{' '}
                      {g.message}
                    </div>
                  ))}
                </section>
              )}
            </div>
          ) : (
            <div className="py-16 text-center space-y-3">
              <p className="font-editorial text-xl text-[var(--text-primary)]">Writer not found</p>
              <button
                type="button"
                onClick={() => onExitToStudio()}
                className="text-xs text-[var(--accent-primary)] hover:underline"
              >
                Open October →
              </button>
            </div>
          )
        ) : null}
      </main>

      {readerToast && (
        <div className="fixed bottom-5 right-5 z-50 px-3.5 py-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] shadow-lg">
          {readerToast}
        </div>
      )}

      {showFlipbook && book && (
        <React.Suspense fallback={null}>
          <FlipbookModal
            document={book}
            comments={bookComments}
            currentUserName={currentProfile.displayName || guestFirstName || 'Reader'}
            customFonts={[]}
            canEditPublication={false}
            moodboardItems={[]}
            onUpdateDocument={() => {}}
            onSaveInspirationToMoodboard={onSaveInspirationToMoodboard}
            onAddAnnotation={async (payload) => {
              await recordMarginAnnotation({
                quoteText: payload.quoteText,
                body: payload.body,
                pageIndex: payload.pageIndex,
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

interface MarginComposerFormProps {
  quoteText: string;
  noteText: string;
  guestFirstName: string;
  isSignedIn: boolean;
  submitting: boolean;
  onChangeNote: (val: string) => void;
  onChangeGuestName: (val: string) => void;
  onQuickHeart: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}

const MarginComposerForm: React.FC<MarginComposerFormProps> = ({
  quoteText,
  noteText,
  guestFirstName,
  isSignedIn,
  submitting,
  onChangeNote,
  onChangeGuestName,
  onQuickHeart,
  onSubmit,
  onCancel,
}) => (
  <form onSubmit={onSubmit} className="space-y-2.5 text-xs">
    <div className="flex items-start justify-between gap-2">
      <p className="font-manuscript italic text-[11.5px] text-[var(--text-muted)] line-clamp-2 leading-snug">
        “{quoteText}”
      </p>
      <button
        type="button"
        onClick={onCancel}
        aria-label="Cancel highlight"
        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>

    <textarea
      rows={2}
      value={noteText}
      onChange={(e) => onChangeNote(e.target.value)}
      placeholder="Write a margin note…"
      aria-label="Margin note"
      autoFocus
      className="w-full px-2.5 py-1.5 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-manuscript text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
    />

    {!isSignedIn && (
      <input
        type="text"
        value={guestFirstName}
        onChange={(e) => onChangeGuestName(e.target.value)}
        placeholder="First name (optional)"
        aria-label="First name (optional)"
        maxLength={40}
        className="w-full px-2.5 py-1.5 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
      />
    )}

    <div className="flex items-center justify-between gap-2 pt-0.5">
      <button
        type="button"
        disabled={submitting}
        onClick={onQuickHeart}
        className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors"
      >
        ♥ Just highlight
      </button>
      <button
        type="submit"
        disabled={submitting}
        className="px-2.5 py-1 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-[11px] font-medium hover:opacity-92 disabled:opacity-45"
      >
        {submitting ? 'Saving…' : 'Leave note'}
      </button>
    </div>
  </form>
);
