import React from 'react';
import {
  Bell,
  BookMarked,
  BookOpen,
  Check,
  Feather,
  MessageSquare,
  Sparkles,
  X,
} from 'lucide-react';
import { ActivityInboxItem, WritingDocument } from '../types';

interface ActivityInboxModalProps {
  open: boolean;
  onClose: () => void;
  items: ActivityInboxItem[];
  unfinishedDoc?: WritingDocument | null;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenTarget: (item: ActivityInboxItem) => void;
  onContinueUnfinished?: (docId: string) => void;
}

function kindIcon(kind: ActivityInboxItem['kind']) {
  switch (kind) {
    case 'highlight':
      return Sparkles;
    case 'bookshelf':
      return BookMarked;
    case 'published':
      return BookOpen;
    case 'guestbook':
      return Feather;
    default:
      return MessageSquare;
  }
}

export const ActivityInboxModal: React.FC<ActivityInboxModalProps> = ({
  open,
  onClose,
  items,
  unfinishedDoc,
  onMarkRead,
  onMarkAllRead,
  onOpenTarget,
  onContinueUnfinished,
}) => {
  if (!open) return null;

  const unreadCount = items.filter((i) => !i.read).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-[6px] bg-[var(--oct-surface)] border border-[var(--oct-border)] shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[var(--oct-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell size={16} className="text-[var(--oct-accent)]" />
            <div>
              <h2 className="text-base font-serif text-[var(--oct-text)]">
                Little things that happened
              </h2>
              <p className="text-[11px] text-[var(--oct-text-muted)]">
                Quiet notes from readers, circles, and your desk—no noise or streak pressure.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-xs text-[var(--oct-accent)] hover:underline whitespace-nowrap shrink-0"
              >
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-[var(--oct-text-muted)] hover:text-[var(--oct-text)]"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-4 space-y-3">
          {unfinishedDoc && onContinueUnfinished && (
            <div className="p-3.5 rounded-lg bg-[var(--oct-surface-2)] border border-[var(--oct-border)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-wider text-[var(--oct-accent)]">
                  Waiting on your desk
                </div>
                <div className="text-sm font-serif text-[var(--oct-text)] truncate">
                  {unfinishedDoc.title}
                </div>
                <div className="text-[11px] text-[var(--oct-text-muted)]">
                  {unfinishedDoc.wordCount.toLocaleString()} words so far · Pick up where you left off
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onContinueUnfinished(unfinishedDoc.id);
                  onClose();
                }}
                className="px-3 py-1.5 text-xs font-medium rounded-md bg-[var(--oct-accent)] text-[var(--oct-accent-text)] whitespace-nowrap shrink-0"
              >
                Continue
              </button>
            </div>
          )}

          {items.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <p className="text-sm text-[var(--oct-text)]">Your inbox is calm and clear.</p>
              <p className="text-xs text-[var(--oct-text-muted)]">
                When someone highlights a line, signs your guestbook, replies to a critique, or adds
                your book to a shelf, it will appear here.
              </p>
            </div>
          ) : (
            items.map((item) => {
              const Icon = kindIcon(item.kind);
              return (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-lg border transition-colors flex items-start justify-between gap-3 ${
                    item.read
                      ? 'bg-[var(--oct-surface)] border-[var(--oct-border)] opacity-80'
                      : 'bg-[var(--oct-surface-2)] border-[var(--oct-accent)]/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onMarkRead(item.id);
                      onOpenTarget(item);
                      onClose();
                    }}
                    className="flex items-start gap-2.5 text-left min-w-0 flex-1"
                  >
                    <Icon size={15} className="text-[var(--oct-accent)] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[var(--oct-text)]">{item.title}</div>
                      {item.subtitle && (
                        <p className="text-xs text-[var(--oct-text-muted)] mt-0.5 line-clamp-2">
                          {item.subtitle}
                        </p>
                      )}
                      <div className="text-[10px] text-[var(--oct-text-muted)] mt-1">
                        {new Date(item.createdAt).toLocaleString()}
                      </div>
                    </div>
                  </button>
                  {!item.read && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(item.id)}
                      title="Mark read"
                      className="p-1 text-[var(--oct-text-muted)] hover:text-[var(--oct-text)] shrink-0"
                    >
                      <Check size={14} />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
