import React, { useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ExternalLink,
  GitBranch,
  Image as ImageIcon,
  Link2,
  Music,
  Plus,
  Quote,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { BookInspirationNode, MoodboardItem } from '../types';
import { makeId } from '../services/storageService';
import { sanitizeMediaUrl } from '../utils/notebookCustomizer';

interface ThoughtTreePanelProps {
  bookTitle: string;
  inspirations: BookInspirationNode[];
  editable?: boolean;
  moodboardItems?: MoodboardItem[];
  onChangeInspirations?: (next: BookInspirationNode[]) => void;
  onSaveNodeToMoodboard?: (node: BookInspirationNode) => void;
}

const KIND_META: Record<
  string,
  { label: string; icon: React.ComponentType<{ size?: number; className?: string }> }
> = {
  quote: { label: 'Quote', icon: Quote },
  image: { label: 'Visual', icon: ImageIcon },
  note: { label: 'Note', icon: StickyNote },
  link: { label: 'Reference', icon: Link2 },
  sound: { label: 'Soundscape', icon: Music },
  book: { label: 'Book', icon: Quote },
  music: { label: 'Music', icon: Music },
  film: { label: 'Film', icon: ImageIcon },
  art: { label: 'Art', icon: ImageIcon },
  place: { label: 'Place', icon: Link2 },
};

export const ThoughtTreePanel: React.FC<ThoughtTreePanelProps> = ({
  bookTitle,
  inspirations,
  editable = false,
  moodboardItems = [],
  onChangeInspirations,
  onSaveNodeToMoodboard,
}) => {
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<BookInspirationNode['kind']>('note');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [showMoodboardPicker, setShowMoodboardPicker] = useState(false);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !onChangeInspirations) return;
    const nextNode: BookInspirationNode = {
      id: makeId('insp'),
      kind,
      title: title.trim().slice(0, 120),
      note: note.trim().slice(0, 600) || undefined,
      imageUrl: imageUrl.trim() ? sanitizeMediaUrl(imageUrl.trim()) : undefined,
      sourceUrl:
        sourceUrl.trim() && /^https?:\/\//i.test(sourceUrl.trim())
          ? sourceUrl.trim().slice(0, 500)
          : undefined,
      createdAt: Date.now(),
    };
    onChangeInspirations([nextNode, ...inspirations]);
    setTitle('');
    setNote('');
    setImageUrl('');
    setSourceUrl('');
    setAdding(false);
  };

  const handleImportFromMoodboard = (item: MoodboardItem) => {
    if (!onChangeInspirations) return;
    const mappedKind: BookInspirationNode['kind'] =
      item.itemType === 'quote'
        ? 'quote'
        : item.itemType === 'image' || item.itemType === 'pinterest' || item.itemType === 'sketch'
        ? 'image'
        : 'note';
    const node: BookInspirationNode = {
      id: makeId('insp'),
      kind: mappedKind,
      title: (item.title || 'Moodboard Fragment').slice(0, 120),
      note: (item.content || '').slice(0, 600) || undefined,
      imageUrl: item.imageUrl || item.drawingDataUrl || undefined,
      sourceUrl: item.sourceUrl,
      createdAt: Date.now(),
    };
    onChangeInspirations([node, ...inspirations]);
    setShowMoodboardPicker(false);
  };

  const handleSave = (node: BookInspirationNode) => {
    if (!onSaveNodeToMoodboard) return;
    onSaveNodeToMoodboard(node);
    setSavedIds((prev) => (prev.includes(node.id) ? prev : [...prev, node.id]));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--oct-border)]">
        <div className="flex items-center gap-2">
          <GitBranch size={15} className="text-[var(--oct-accent)] shrink-0" />
          <div>
            <h3 className="text-sm font-medium text-[var(--oct-text)]">
              Thought Tree · Inspirations Behind {bookTitle}
            </h3>
            <p className="text-xs text-[var(--oct-text-muted)]">
              {editable
                ? 'Attach notes, quotes, visuals, and references so readers can trace how this piece grew.'
                : 'Explore the fragments behind this piece and save any spark into your own workspace.'}
            </p>
          </div>
        </div>

        {editable && onChangeInspirations && (
          <div className="flex items-center gap-2">
            {moodboardItems.length > 0 && (
              <button
                type="button"
                onClick={() => setShowMoodboardPicker((v) => !v)}
                className="px-2.5 py-1.5 text-xs rounded-md border border-[var(--oct-border)] text-[var(--oct-text-muted)] hover:text-[var(--oct-text)] whitespace-nowrap shrink-0"
              >
                Pull from Moodboard
              </button>
            )}
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md bg-[var(--oct-accent)] text-[var(--oct-accent-text)] font-medium whitespace-nowrap shrink-0"
            >
              <Plus size={13} /> Add Spark
            </button>
          </div>
        )}
      </div>

      {showMoodboardPicker && editable && (
        <div className="p-3 rounded-lg bg-[var(--oct-surface-2)] border border-[var(--oct-border)] space-y-2">
          <div className="text-xs font-medium text-[var(--oct-text)]">
            Choose an item from your Moodboard to attach publicly:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
            {moodboardItems.slice(0, 12).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleImportFromMoodboard(item)}
                className="text-left p-2 rounded-md border border-[var(--oct-border)] hover:border-[var(--oct-accent)] bg-[var(--oct-surface)] transition-colors"
              >
                <div className="text-xs font-medium text-[var(--oct-text)] truncate">
                  {item.title || 'Untitled item'}
                </div>
                <div className="text-[11px] text-[var(--oct-text-muted)] truncate">
                  {item.content || item.itemType}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {adding && editable && (
        <form
          onSubmit={handleAdd}
          className="p-3.5 rounded-lg bg-[var(--oct-surface-2)] border border-[var(--oct-border)] space-y-3"
        >
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(KIND_META) as BookInspirationNode['kind'][]).map((k) => {
              const Icon = KIND_META[k].icon;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border whitespace-nowrap shrink-0 ${
                    kind === k
                      ? 'border-[var(--oct-accent)] text-[var(--oct-accent)] bg-[var(--oct-surface)]'
                      : 'border-[var(--oct-border)] text-[var(--oct-text-muted)]'
                  }`}
                >
                  <Icon size={12} /> {KIND_META[k].label}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title of this inspiration (e.g., Ferry timetable fragment)"
            className="w-full px-3 py-2 text-xs rounded-md bg-[var(--oct-surface)] border border-[var(--oct-border)] text-[var(--oct-text)]"
          />
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Why did this spark the chapter or poem?"
            className="w-full px-3 py-2 text-xs rounded-md bg-[var(--oct-surface)] border border-[var(--oct-border)] text-[var(--oct-text)]"
          />
          {kind === 'image' && (
            <input
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="Image URL (https://...)"
              className="w-full px-3 py-2 text-xs rounded-md bg-[var(--oct-surface)] border border-[var(--oct-border)] text-[var(--oct-text)]"
            />
          )}
          {(kind === 'link' || kind === 'sound') && (
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="Reference URL (https://...)"
              className="w-full px-3 py-2 text-xs rounded-md bg-[var(--oct-surface)] border border-[var(--oct-border)] text-[var(--oct-text)]"
            />
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="px-3 py-1.5 text-xs rounded-md border border-[var(--oct-border)] text-[var(--oct-text-muted)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 text-xs rounded-md bg-[var(--oct-accent)] text-[var(--oct-accent-text)] font-medium"
            >
              Attach to Thought Tree
            </button>
          </div>
        </form>
      )}

      {inspirations.length === 0 ? (
        <div className="p-4 rounded-lg border border-dashed border-[var(--oct-border)] text-xs text-[var(--oct-text-muted)]">
          No inspirations attached to this piece yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {inspirations.map((node) => {
            const meta = KIND_META[node.kind] || KIND_META.note;
            const Icon = meta.icon;
            const isSaved = savedIds.includes(node.id);
            return (
              <div
                key={node.id}
                className="p-3.5 rounded-lg bg-[var(--oct-surface-2)] border border-[var(--oct-border)] flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[var(--oct-text-muted)]">
                      <Icon size={12} className="text-[var(--oct-accent)]" />
                      {meta.label}
                    </span>
                    {editable && onChangeInspirations && (
                      <button
                        type="button"
                        onClick={() =>
                          onChangeInspirations(inspirations.filter((n) => n.id !== node.id))
                        }
                        title="Remove inspiration"
                        className="text-[var(--oct-text-muted)] hover:text-rose-400"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                  {node.imageUrl && (
                    <img
                      src={sanitizeMediaUrl(node.imageUrl)}
                      alt={node.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-28 object-cover rounded-md border border-[var(--oct-border)]"
                    />
                  )}
                  <div className="text-sm font-medium text-[var(--oct-text)]">{node.title}</div>
                  {node.note && (
                    <p className="text-xs text-[var(--oct-text-muted)] leading-relaxed">
                      {node.kind === 'quote' ? `“${node.note}”` : node.note}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--oct-border)]">
                  {node.sourceUrl ? (
                    <a
                      href={node.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-[var(--oct-accent)] hover:underline"
                    >
                      Open source <ExternalLink size={11} />
                    </a>
                  ) : (
                    <span className="text-[11px] text-[var(--oct-text-muted)]">
                      Branch of {bookTitle.slice(0, 24)}
                    </span>
                  )}

                  {onSaveNodeToMoodboard && (
                    <button
                      type="button"
                      onClick={() => handleSave(node)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border border-[var(--oct-border)] text-[var(--oct-text)] hover:border-[var(--oct-accent)] whitespace-nowrap shrink-0"
                    >
                      {isSaved ? (
                        <>
                          <Check size={12} className="text-emerald-400" /> Saved
                        </>
                      ) : (
                        <>
                          <BookmarkPlus size={12} /> Save to Moodboard
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
