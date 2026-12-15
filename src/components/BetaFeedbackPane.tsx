import React, { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Lock,
  MessageSquare,
  Send,
  Share2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  BetaReaderInvite,
  DocumentComment,
  ManuscriptSection,
} from '../types';

interface BetaFeedbackPaneProps {
  docTitle: string;
  activeSection: ManuscriptSection;
  comments: DocumentComment[];
  betaInvites: BetaReaderInvite[];
  selectionQuote: string;
  betaPreviewMode: boolean;
  onToggleBetaPreview: () => void;
  onAddFeedback: (payload: {
    quoteText: string;
    body: string;
    commentKind: 'feedback' | 'suggestion' | 'private-note';
    suggestedText?: string;
    isPrivate?: boolean;
  }) => void;
  onAcceptSuggestion: (comment: DocumentComment) => void;
  onDismissSuggestion: (commentId: string) => void;
  onReplyComment: (commentId: string, body: string) => void;
  onResolveComment: (commentId: string) => void;
  onCreateBetaInvite: (
    name: string,
    role: BetaReaderInvite['role'],
    expiresInDays?: number
  ) => void;
  onRevokeBetaInvite?: (invite: BetaReaderInvite) => void;
  onShareToForum?: () => void;
}

export const BetaFeedbackPane: React.FC<BetaFeedbackPaneProps> = ({
  docTitle,
  activeSection,
  comments,
  betaInvites,
  selectionQuote,
  betaPreviewMode,
  onToggleBetaPreview,
  onAddFeedback,
  onAcceptSuggestion,
  onDismissSuggestion,
  onReplyComment,
  onResolveComment,
  onCreateBetaInvite,
  onRevokeBetaInvite,
  onShareToForum,
}) => {
  const [kind, setKind] = useState<'feedback' | 'suggestion' | 'private-note'>('feedback');
  const [body, setBody] = useState('');
  const [suggestedText, setSuggestedText] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<BetaReaderInvite['role']>('beta-reader');
  const [inviteExpiresDays, setInviteExpiresDays] = useState<number>(14);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);
  const [showInviteForm, setShowInviteForm] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() && !(kind === 'suggestion' && suggestedText.trim())) return;
    onAddFeedback({
      quoteText: selectionQuote,
      body: body.trim() || (kind === 'suggestion' ? 'Suggested phrasing change' : ''),
      commentKind: kind,
      suggestedText: kind === 'suggestion' ? suggestedText.trim() : undefined,
      isPrivate: kind === 'private-note',
    });
    setBody('');
    setSuggestedText('');
  };

  const handleCopyInvite = async (inv: BetaReaderInvite) => {
    const link = `${window.location.origin}/?code=${encodeURIComponent(inv.inviteCode)}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedInviteId(inv.id);
      window.setTimeout(() => setCopiedInviteId(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="h-full flex flex-col bg-[var(--bg-surface)] text-[var(--text-primary)] overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-hairline)] space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-editorial text-base font-medium truncate">
              Human Feedback & Beta Review
            </h3>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              Reviewing {activeSection.title} · Suggestions never alter your original draft
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowInviteForm((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-medium inline-flex items-center gap-1 hover:bg-[var(--bg-elevated)] whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Invite Reader
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={onToggleBetaPreview}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              betaPreviewMode
                ? 'border-[var(--ink-warm)] bg-[var(--ink-warm)]/15 text-[var(--text-primary)]'
                : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            {betaPreviewMode ? 'Beta Reader View (Read-Only)' : 'Preview as Beta Reader'}
          </button>

          {onShareToForum && (
            <button
              type="button"
              onClick={onShareToForum}
              className="px-2.5 py-1.5 rounded-lg text-xs text-[var(--ink-warm)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              Post to Critique Forum
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Invite Beta Reader / Editor drawer */}
        {showInviteForm && (
          <div className="p-3.5 rounded-lg border border-[var(--ink-warm)]/40 bg-[var(--bg-canvas)] space-y-3">
            <div className="flex items-center justify-between text-xs font-medium">
              <span>Invite a friend, editor, or beta reader</span>
              <button
                type="button"
                onClick={() => setShowInviteForm(false)}
                className="p-0.5 text-[var(--text-muted)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!inviteName.trim()) return;
                onCreateBetaInvite(inviteName.trim(), inviteRole, inviteExpiresDays);
                setInviteName('');
              }}
              className="space-y-2"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  aria-label="Reader name or handle"
                  placeholder="Reader name or handle"
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs focus:outline-none"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as BetaReaderInvite['role'])}
                  aria-label="Invited reader role"
                  className="px-2 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs focus:outline-none"
                >
                  <option value="beta-reader">Beta Reader</option>
                  <option value="editor">Editor</option>
                  <option value="friend">Friend</option>
                </select>
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                  <span>Expires in</span>
                  <select
                    value={inviteExpiresDays}
                    onChange={(e) => setInviteExpiresDays(Number(e.target.value))}
                    aria-label="Invite link expiration"
                    className="px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11px] text-[var(--text-primary)] focus:outline-none"
                  >
                    <option value={7}>7 days</option>
                    <option value={14}>14 days</option>
                    <option value={30}>30 days</option>
                    <option value={90}>90 days</option>
                  </select>
                </label>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium whitespace-nowrap"
                >
                  Create Link
                </button>
              </div>
            </form>

            {betaInvites.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-[var(--border-hairline)]">
                {betaInvites.map((inv) => {
                  const isExpired =
                    typeof inv.expiresAt === 'number' && inv.expiresAt <= Date.now();
                  const isRevoked = Boolean(inv.revoked);
                  const isInactive = isRevoked || isExpired;
                  return (
                    <div
                      key={inv.id}
                      className={`flex items-center justify-between gap-2 text-xs py-1 ${
                        isInactive ? 'opacity-55' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate">
                          <span className="font-medium">{inv.name}</span>
                          <span className="text-[var(--text-muted)]"> · {inv.role}</span>
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)] font-mono-nums truncate">
                          {isRevoked
                            ? 'Revoked'
                            : isExpired
                              ? 'Expired'
                              : inv.expiresAt
                                ? `Expires ${new Date(inv.expiresAt).toLocaleDateString()}`
                                : 'Active invite'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {!isInactive && (
                          <button
                            type="button"
                            onClick={() => void handleCopyInvite(inv)}
                            className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-warm)] hover:underline whitespace-nowrap"
                          >
                            {copiedInviteId === inv.id ? (
                              <>
                                <Check className="w-3 h-3" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                Copy Link
                              </>
                            )}
                          </button>
                        )}
                        {!isRevoked && onRevokeBetaInvite && (
                          <button
                            type="button"
                            onClick={() => onRevokeBetaInvite(inv)}
                            className="text-[11px] text-rose-400 hover:underline whitespace-nowrap"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Compose Feedback or Non-Destructive Suggestion */}
        <form
          onSubmit={handleSubmit}
          className="p-3.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 space-y-2.5"
        >
          <div className="flex items-center gap-1 p-0.5 rounded-md bg-[var(--bg-elevated)]/70">
            {(
              [
                { id: 'feedback', label: 'Comment' },
                { id: 'suggestion', label: 'Suggest Edit' },
                { id: 'private-note', label: 'Private Note' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setKind(opt.id)}
                className={`flex-1 py-1 px-2 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                  kind === opt.id
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {selectionQuote ? (
            <div className="px-2.5 py-1.5 rounded bg-[var(--bg-elevated)]/60 text-[11px] italic text-[var(--text-secondary)]">
              Highlighted passage: “{selectionQuote}”
            </div>
          ) : (
            <p className="text-[11px] text-[var(--text-muted)]">
              Tip: Highlight any sentence in {docTitle} to anchor your comment or suggested edit.
            </p>
          )}

          {kind === 'suggestion' && (
            <textarea
              rows={2}
              value={suggestedText}
              onChange={(e) => setSuggestedText(e.target.value)}
              placeholder="Write your suggested phrasing (the original text stays untouched until accepted)..."
              className="w-full px-2.5 py-1.5 rounded border border-[var(--ink-warm)]/40 bg-[var(--bg-surface)] text-xs leading-relaxed resize-none focus:outline-none"
            />
          )}

          <textarea
            rows={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              kind === 'private-note'
                ? 'Leave private feedback visible only to the author...'
                : kind === 'suggestion'
                ? 'Why does this change help? (optional)'
                : 'Share an honest reader reaction, pacing note, or question...'
            }
            className="w-full px-2.5 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs leading-relaxed resize-none focus:outline-none"
          />

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1">
              {kind === 'private-note' && <Lock className="w-3 h-3" />}
              {kind === 'private-note'
                ? 'Private to author'
                : kind === 'suggestion'
                ? 'Non-destructive suggestion'
                : 'Visible to reading circle'}
            </span>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Send className="w-3 h-3" />
              {kind === 'suggestion' ? 'Send Suggestion' : 'Post Feedback'}
            </button>
          </div>
        </form>

        {/* Thread List */}
        {comments.length === 0 ? (
          <div className="py-8 text-center text-xs text-[var(--text-muted)]">
            <MessageSquare className="w-5 h-5 mx-auto mb-1.5 opacity-60" />
            No reader notes on this manuscript yet.
          </div>
        ) : (
          <div className="space-y-3">
            {comments.map((c) => {
              const isSuggestion = c.commentKind === 'suggestion' && c.suggestedText;
              const replyVal = replyDrafts[c.id] || '';
              return (
                <div
                  key={c.id}
                  className={`p-3.5 rounded-lg border space-y-2 ${
                    c.resolved
                      ? 'border-[var(--border-hairline)]/50 opacity-60'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {c.authorName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {c.commentKind === 'suggestion'
                          ? 'Suggested Edit'
                          : c.isPrivate
                          ? 'Private Feedback'
                          : 'Reader Note'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onResolveComment(c.id)}
                      className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      {c.resolved ? 'Reopen' : 'Resolve'}
                    </button>
                  </div>

                  {c.quoteText && (
                    <div className="px-2.5 py-1.5 rounded bg-black/15 text-[11px] italic text-[var(--text-muted)]">
                      “{c.quoteText}”
                    </div>
                  )}

                  {isSuggestion && (
                    <div className="p-2.5 rounded-md border border-[var(--ink-warm)]/35 bg-[var(--ink-warm)]/8 space-y-2">
                      <div className="text-[10px] font-medium text-[var(--ink-warm)]">
                        Suggested phrasing
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                        {c.suggestedText}
                      </p>
                      {c.suggestionStatus === 'accepted' ? (
                        <div className="text-[11px] text-emerald-400 font-medium inline-flex items-center gap-1">
                          <Check className="w-3 h-3" />
                          Accepted into manuscript (original saved to Cuttings)
                        </div>
                      ) : c.suggestionStatus === 'dismissed' ? (
                        <div className="text-[11px] text-[var(--text-muted)]">
                          Suggestion dismissed
                        </div>
                      ) : (
                        !betaPreviewMode && (
                          <div className="flex items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() => onAcceptSuggestion(c)}
                              className="px-2.5 py-1 rounded bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-[11px] font-medium inline-flex items-center gap-1"
                            >
                              <Check className="w-3 h-3" />
                              Accept Change
                            </button>
                            <button
                              type="button"
                              onClick={() => onDismissSuggestion(c.id)}
                              className="px-2.5 py-1 rounded border border-[var(--border-hairline)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            >
                              Dismiss
                            </button>
                          </div>
                        )
                      )}
                    </div>
                  )}

                  {c.body && (
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      {c.body}
                    </p>
                  )}

                  {c.replies.length > 0 && (
                    <div className="pl-3 border-l border-[var(--border-hairline)] space-y-1.5 pt-1">
                      {c.replies.map((r) => (
                        <div key={r.id} className="text-[11px]">
                          <span className="font-medium text-[var(--text-primary)]">
                            {r.authorName}:{' '}
                          </span>
                          <span className="text-[var(--text-secondary)]">{r.body}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!replyVal.trim()) return;
                      onReplyComment(c.id, replyVal.trim());
                      setReplyDrafts((prev) => ({ ...prev, [c.id]: '' }));
                    }}
                    className="flex items-center gap-1.5 pt-1"
                  >
                    <input
                      type="text"
                      value={replyVal}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                      }
                      placeholder="Reply..."
                      className="flex-1 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11px] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-2 py-1 rounded text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Reply
                    </button>
                  </form>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
