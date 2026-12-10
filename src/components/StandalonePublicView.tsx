import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ExternalLink,
  Feather,
  Globe,
  KeyRound,
  Lock,
  MessageSquare,
  Send,
  UserPlus,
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
import { sanitizeMediaUrl } from '../utils/notebookCustomizer';
import { ThoughtTreePanel } from './ThoughtTreePanel';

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
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentNotice, setCommentNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setCodeError(null);
      setIntegrityError(null);

      if (route.kind === 'circle') {
        onExitToStudio(route.slug);
        return;
      }

      if (route.kind === 'book') {
        // 1. If an access code was provided in the URL, check /documentInvites/{code} first
        if (route.code) {
          try {
            const invite = await fetchDocumentInviteByCode(route.code);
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
                uid: currentUid,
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

        // 2. Fetch directly from Firestore public library by ID or slug
        try {
          const res = await fetchPublicDocumentByIdOrSlug(route.slugOrId);
          if (active && res) {
            setBook(res.document);
            setBookComments(res.comments);
            void recordReadingActivity({
              surface: 'public-reader',
              wordCount: res.document.wordCount,
              uid: currentUid,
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

        // 3. Fallback for built-in demo showcase books (explicitly labeled Sample)
        const demoBook = SEED_LIBRARY_DOCUMENTS.find(
          (d) => d.id === route.slugOrId || d.slug === route.slugOrId
        );
        if (active && demoBook) {
          setBook(demoBook);
          void recordReadingActivity({
            surface: 'public-reader',
            wordCount: demoBook.wordCount,
            uid: currentUid,
          });
          setLoading(false);
          return;
        }

        if (active) {
          setBook(null);
          if (route.code) {
            setCodeError('This restricted link is invalid, expired, or has been revoked by the author.');
          }
          setLoading(false);
        }
        return;
      }

      if (route.kind === 'corner') {
        const res = await fetchPublicCornerByHandle(route.handle);
        const books = await fetchPublicDocumentsByHandle(route.handle);
        if (active) {
          setCorner(res?.corner || null);
          setCornerGuestbook(res?.guestbook || []);
          setCornerBooks(books);
          setIsFollowing(
            (currentProfile.followedHandles || []).includes(route.handle.toLowerCase())
          );
          setLoading(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [route, currentProfile.followedHandles, onExitToStudio]);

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

  const handleSubmitPublicBookComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!book || !book.isPublic || book.isDemoSample || !commentBody.trim()) return;
    if (!currentUid) {
      onRequestSignIn();
      return;
    }
    setCommentSubmitting(true);
    setCommentNotice(null);
    const now = Date.now();
    const comment: DocumentComment = {
      id: makeId('cmt'),
      docId: book.id,
      authorId: currentUid,
      authorName: currentProfile.displayName || 'Reader',
      pageIndex: 0,
      quoteText: '',
      body: commentBody.trim().slice(0, 1800),
      commentKind: 'feedback',
      isPrivate: false,
      resolved: false,
      replies: [],
      createdAt: now,
      updatedAt: now,
    };
    const res = await syncCommentToCloud(comment, currentUid, 'publicBooks');
    setCommentSubmitting(false);
    if (res.ok) {
      setBookComments((prev) => [comment, ...prev]);
      setCommentBody('');
      setCommentNotice('Your note is now shared in this book’s public Reading Circle.');
      if (book.ownerId && book.ownerId !== currentUid) {
        void pushInboxNotification(
          book.ownerId,
          {
            recipientId: book.ownerId,
            kind: 'comment',
            sourceId: comment.id,
            actorName: currentProfile.displayName || 'Reader',
            title: `${currentProfile.displayName || 'A reader'} left a note on "${book.title}"`,
            subtitle: comment.body.slice(0, 140),
            targetId: book.id,
            targetType: 'book',
          },
          currentUid
        );
      }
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

        <div className="flex items-center gap-2 shrink-0">
          {!currentUid && (
            <button
              type="button"
              onClick={onRequestSignIn}
              className="px-3 py-1.5 text-xs rounded-md bg-[var(--oct-accent)] text-[var(--oct-accent-text)] font-medium whitespace-nowrap shrink-0"
            >
              Sign in to interact
            </button>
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
            <article className="space-y-8">
              <div className="flex flex-col sm:flex-row gap-6 pb-6 border-b border-[var(--oct-border)]">
                {book.coverUrl && (
                  <img
                    src={sanitizeMediaUrl(book.coverUrl)}
                    alt={book.title}
                    referrerPolicy="no-referrer"
                    className="w-36 h-48 object-cover rounded-lg border border-[var(--oct-border)] shrink-0"
                  />
                )}
                <div className="space-y-3 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--oct-text-muted)]">
                    <span className="uppercase tracking-wider">{book.mood}</span>
                    <span>·</span>
                    <span>{book.wordCount.toLocaleString()} words</span>
                    {book.visibility === 'restricted-link' && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-amber-400">
                          <Lock size={12} /> Restricted Beta Link
                        </span>
                      </>
                    )}
                    {book.isDemoSample && (
                      <>
                        <span>·</span>
                        <span className="text-amber-300">Sample Edition</span>
                      </>
                    )}
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-serif text-[var(--oct-text)] leading-tight">
                    {book.title}
                  </h1>
                  <div className="flex flex-wrap items-center gap-3 text-sm text-[var(--oct-text-muted)]">
                    <span>By {book.ownerName}</span>
                    {book.ownerHandle && (
                      <a
                        href={`/@${encodeURIComponent(book.ownerHandle)}`}
                        className="text-[var(--oct-accent)] hover:underline"
                      >
                        @{book.ownerHandle}
                      </a>
                    )}
                  </div>
                  {book.synopsis && (
                    <p className="text-sm text-[var(--oct-text-muted)] leading-relaxed max-w-2xl">
                      {book.synopsis}
                    </p>
                  )}
                </div>
              </div>

              {book.sections && book.sections.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[var(--oct-border)]">
                  {book.sections
                    .filter((s) => s.kind === 'chapter' || s.kind === 'scene')
                    .map((sec, idx) => (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => setActiveSectionIdx(idx)}
                        className={`px-3 py-1.5 text-xs border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                          activeSectionIdx === idx
                            ? 'border-[var(--oct-accent)] text-[var(--oct-text)] font-medium'
                            : 'border-transparent text-[var(--oct-text-muted)] hover:text-[var(--oct-text)]'
                        }`}
                      >
                        {sec.title}
                      </button>
                    ))}
                </div>
              )}

              <div
                className="prose prose-invert max-w-none font-serif text-base sm:text-lg leading-relaxed space-y-4 bg-[var(--oct-surface)] border border-[var(--oct-border)] rounded-xl p-6 sm:p-10"
                dangerouslySetInnerHTML={{
                  __html: sanitizeRichHtml(
                    book.sections && book.sections.length > 0
                      ? book.sections.filter((s) => s.kind === 'chapter' || s.kind === 'scene')[
                          activeSectionIdx
                        ]?.contentHtml || book.contentHtml
                      : book.contentHtml
                  ),
                }}
              />

              {(book.inspirations || []).length > 0 && (
                <section className="pt-4">
                  <ThoughtTreePanel
                    bookTitle={book.title}
                    inspirations={book.inspirations || []}
                    onSaveNodeToMoodboard={onSaveInspirationToMoodboard}
                  />
                </section>
              )}

              {(bookComments.length > 0 ||
                (book.isPublic && book.readingCircleEnabled && !book.isDemoSample)) && (
                <section className="space-y-4 pt-4 border-t border-[var(--oct-border)]">
                  <div className="flex items-center gap-2 text-sm font-medium text-[var(--oct-text)]">
                    <MessageSquare size={15} className="text-[var(--oct-accent)]" />
                    Public Reading Circle Notes ({bookComments.length})
                  </div>
                  {book.isPublic && book.readingCircleEnabled && !book.isDemoSample && (
                    <form
                      onSubmit={handleSubmitPublicBookComment}
                      className="p-4 rounded-xl bg-[var(--oct-surface)] border border-[var(--oct-border)] space-y-2.5"
                    >
                      <textarea
                        rows={2}
                        value={commentBody}
                        onChange={(e) => setCommentBody(e.target.value)}
                        placeholder={
                          currentUid
                            ? `Share a thoughtful reader note on "${book.title}"…`
                            : 'Sign in with Google to leave a Reading Circle note…'
                        }
                        className="w-full px-3 py-2 text-xs rounded-md bg-[var(--oct-bg)] border border-[var(--oct-border)] text-[var(--oct-text)]"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[var(--oct-text-muted)]">
                          {commentNotice || 'Public reader notes are visible to visitors.'}
                        </span>
                        <button
                          type="submit"
                          disabled={commentSubmitting || (Boolean(currentUid) && !commentBody.trim())}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[var(--oct-accent)] text-[var(--oct-accent-text)] disabled:opacity-50 whitespace-nowrap shrink-0"
                        >
                          <Send size={12} />
                          {currentUid ? 'Post Note' : 'Sign in to Comment'}
                        </button>
                      </div>
                    </form>
                  )}
                  <div className="space-y-2.5">
                    {bookComments.map((c) => (
                      <div
                        key={c.id}
                        className="p-3.5 rounded-lg bg-[var(--oct-surface)] border border-[var(--oct-border)] space-y-1"
                      >
                        <div className="text-xs font-medium text-[var(--oct-text)]">
                          {c.authorName}
                        </div>
                        {c.quoteText && (
                          <div className="text-xs italic text-[var(--oct-text-muted)]">
                            “{c.quoteText}”
                          </div>
                        )}
                        <p className="text-xs text-[var(--oct-text)]">{c.body}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </article>
          ) : integrityError ? (
            <div className="max-w-md mx-auto py-12 space-y-5">
              <div className="p-6 rounded-xl bg-[var(--oct-surface)] border border-rose-500/40 space-y-3">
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
              <div className="p-6 rounded-xl bg-[var(--oct-surface)] border border-[var(--oct-border)] space-y-4">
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
              <div className="p-6 rounded-xl bg-[var(--oct-surface)] border border-[var(--oct-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
                  <div className="rounded-xl overflow-hidden border border-[var(--oct-border)] bg-white">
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
                  <div className="p-5 rounded-xl bg-[var(--oct-surface)] border border-[var(--oct-border)] space-y-2">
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
                    <div className="p-5 rounded-xl bg-[var(--oct-surface)] border border-[var(--oct-border)] space-y-2">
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
                        className="p-4 rounded-xl bg-[var(--oct-surface)] border border-[var(--oct-border)] hover:border-[var(--oct-accent)] transition-colors space-y-1.5"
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
                    className="p-4 rounded-xl bg-[var(--oct-surface)] border border-[var(--oct-border)] space-y-3"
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
    </div>
  );
};
