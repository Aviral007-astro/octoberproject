import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CheckSquare,
  Columns,
  FileText,
  Highlighter,
  Image as ImageIcon,
  MessageSquare,
  PenTool,
  Plus,
  Send,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { DEFAULT_COVERS } from '../data/seedData';
import {
  OutlineCard,
  OutlineCardHighlight,
  OutlineColumn,
  WritingDocument,
} from '../types';
import { ensureManuscriptSections } from '../utils/manuscriptUtils';

interface StoryOutlineBoardProps {
  columns: OutlineColumn[];
  documents: WritingDocument[];
  currentUserName: string;
  onChangeColumns: (next: OutlineColumn[]) => void;
  onOpenManuscriptSection?: (docId: string, sectionId?: string) => void;
  onOpenSketch?: () => void;
}

const HIGHLIGHT_TONE_CLASSES: Record<OutlineCardHighlight['tone'], string> = {
  amber: 'bg-amber-400/30 text-[var(--text-primary)] px-1 rounded-sm',
  rose: 'bg-rose-400/28 text-[var(--text-primary)] px-1 rounded-sm',
  sage: 'bg-emerald-400/25 text-[var(--text-primary)] px-1 rounded-sm',
  sky: 'bg-sky-400/25 text-[var(--text-primary)] px-1 rounded-sm',
};

function renderHighlightedText(text: string, highlights?: OutlineCardHighlight[]): React.ReactNode {
  if (!highlights || highlights.length === 0) return text;
  const active = highlights.filter((h) => h.phrase.trim().length > 0);
  if (active.length === 0) return text;

  const escaped = active.map((h) => h.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    const match = active.find((h) => h.phrase.toLowerCase() === part.toLowerCase());
    if (!match) return <React.Fragment key={idx}>{part}</React.Fragment>;
    return (
      <mark key={idx} className={HIGHLIGHT_TONE_CLASSES[match.tone]}>
        {part}
      </mark>
    );
  });
}

export const StoryOutlineBoard: React.FC<StoryOutlineBoardProps> = ({
  columns,
  documents,
  currentUserName,
  onChangeColumns,
  onOpenManuscriptSection,
  onOpenSketch,
}) => {
  const [selectedColId, setSelectedColId] = useState<string>(columns[0]?.id || '');
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [editingCardRef, setEditingCardRef] = useState<{ colId: string; cardId: string } | null>(
    null
  );
  const [highlightDraft, setHighlightDraft] = useState('');
  const [highlightTone, setHighlightTone] = useState<OutlineCardHighlight['tone']>('amber');

  // Comment thread drawer / inline composer
  const [commentTarget, setCommentTarget] = useState<{ colId: string; cardId: string } | null>(
    null
  );
  const [openCommentCards, setOpenCommentCards] = useState<Record<string, boolean>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [newTodoDrafts, setNewTodoDrafts] = useState<Record<string, string>>({});
  const [newBulletDrafts, setNewBulletDrafts] = useState<Record<string, string>>({});

  // Draft card picker modal
  const [showDraftPicker, setShowDraftPicker] = useState(false);
  const [draftTargetColId, setDraftTargetColId] = useState<string>(columns[0]?.id || '');

  // Image upload target
  const [imageUploadTarget, setImageUploadTarget] = useState<{
    type: 'column-cover' | 'card';
    colId: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeColId = useMemo(() => {
    if (columns.some((c) => c.id === selectedColId)) return selectedColId;
    return columns[0]?.id || '';
  }, [columns, selectedColId]);

  const manuscriptIndex = useMemo(
    () =>
      documents.map((doc) => ({
        doc,
        sections: ensureManuscriptSections(doc),
      })),
    [documents]
  );

  const updateColumn = (colId: string, updater: (col: OutlineColumn) => OutlineColumn) => {
    onChangeColumns(columns.map((c) => (c.id === colId ? updater(c) : c)));
  };

  const handleAddColumn = () => {
    const nextNum = columns.length + 1;
    const newCol: OutlineColumn = {
      id: `col-${Date.now()}`,
      title: `${nextNum}. New Story Beat`,
      coverImageUrl: DEFAULT_COVERS[columns.length % DEFAULT_COVERS.length].url,
      cards: [
        {
          id: `oc-${Date.now()}`,
          kind: 'note',
          heading: 'Key turning point or discovery',
          bullets: ['Add scene details, clues, or character shifts here'],
          createdAt: Date.now(),
        },
      ],
    };
    onChangeColumns([...columns, newCol]);
    setSelectedColId(newCol.id);
    setEditingColId(newCol.id);
  };

  const handleDeleteColumn = (colId: string) => {
    onChangeColumns(columns.filter((c) => c.id !== colId));
  };

  const handleMoveColumn = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= columns.length) return;
    const next = [...columns];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    onChangeColumns(next);
  };

  const handleAddCard = (colId: string, kind: OutlineCard['kind']) => {
    const targetId = colId || activeColId;
    if (!targetId) {
      handleAddColumn();
      return;
    }
    if (kind === 'draft') {
      setDraftTargetColId(targetId);
      setShowDraftPicker(true);
      return;
    }
    if (kind === 'image') {
      setImageUploadTarget({ type: 'card', colId: targetId });
      fileInputRef.current?.click();
      return;
    }

    const newCard: OutlineCard =
      kind === 'todo'
        ? {
            id: `oc-${Date.now()}`,
            kind: 'todo',
            heading: 'Scene Checklist',
            todos: [{ id: `td-${Date.now()}`, text: 'Foreshadow key clue', done: false }],
            createdAt: Date.now(),
          }
        : {
            id: `oc-${Date.now()}`,
            kind: 'note',
            heading: 'New beat note',
            bullets: ['What changes for your protagonist here?'],
            highlights: [],
            createdAt: Date.now(),
          };

    updateColumn(targetId, (col) => ({ ...col, cards: [...col.cards, newCard] }));
    setEditingCardRef({ colId: targetId, cardId: newCard.id });
  };

  const handleUpdateCard = (
    colId: string,
    cardId: string,
    updater: (card: OutlineCard) => OutlineCard
  ) => {
    updateColumn(colId, (col) => ({
      ...col,
      cards: col.cards.map((card) => (card.id === cardId ? updater(card) : card)),
    }));
  };

  const handleDeleteCard = (colId: string, cardId: string) => {
    updateColumn(colId, (col) => ({
      ...col,
      cards: col.cards.filter((card) => card.id !== cardId),
    }));
  };

  const handleMoveCard = (colId: string, idx: number, delta: -1 | 1) => {
    updateColumn(colId, (col) => {
      const target = idx + delta;
      if (target < 0 || target >= col.cards.length) return col;
      const nextCards = [...col.cards];
      const [moved] = nextCards.splice(idx, 1);
      nextCards.splice(target, 0, moved);
      return { ...col, cards: nextCards };
    });
  };

  const handlePinDraftToColumn = (
    docId: string,
    sectionId: string | undefined,
    label: string,
    wordCount: number
  ) => {
    const targetId = draftTargetColId || activeColId;
    if (!targetId) return;
    const draftCard: OutlineCard = {
      id: `oc-draft-${Date.now()}`,
      kind: 'draft',
      heading: label,
      linkedDocId: docId,
      linkedSectionId: sectionId,
      wordCount,
      createdAt: Date.now(),
    };
    updateColumn(targetId, (col) => ({ ...col, cards: [...col.cards, draftCard] }));
    setShowDraftPicker(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !imageUploadTarget) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      if (imageUploadTarget.type === 'column-cover') {
        updateColumn(imageUploadTarget.colId, (col) => ({
          ...col,
          coverImageUrl: reader.result as string,
        }));
      } else {
        const imgCard: OutlineCard = {
          id: `oc-img-${Date.now()}`,
          kind: 'image',
          heading: file.name.replace(/\.[^.]+$/, ''),
          imageUrl: reader.result,
          createdAt: Date.now(),
        };
        updateColumn(imageUploadTarget.colId, (col) => ({
          ...col,
          cards: [...col.cards, imgCard],
        }));
      }
      setImageUploadTarget(null);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddHighlight = (colId: string, cardId: string) => {
    const clean = highlightDraft.trim();
    if (!clean) return;
    handleUpdateCard(colId, cardId, (card) => ({
      ...card,
      highlights: [
        ...(card.highlights || []).filter((h) => h.phrase.toLowerCase() !== clean.toLowerCase()),
        { phrase: clean, tone: highlightTone },
      ],
    }));
    setHighlightDraft('');
  };

  const handleAddComment = (colId: string, cardId: string) => {
    const text = (replyDrafts[cardId] || '').trim();
    if (!text) return;
    handleUpdateCard(colId, cardId, (card) => ({
      ...card,
      comments: [
        ...(card.comments || []),
        {
          id: `oc-c-${Date.now()}`,
          authorName: currentUserName || 'You',
          avatarColor: '#D4A359',
          body: text,
          dateLabel: 'Just now',
        },
      ],
    }));
    setReplyDrafts((prev) => ({ ...prev, [cardId]: '' }));
    setOpenCommentCards((prev) => ({ ...prev, [cardId]: true }));
    setCommentTarget(null);
  };

  const toolButtons = [
    { id: 'note', label: 'Note', icon: StickyNote, action: () => handleAddCard(activeColId, 'note') },
    { id: 'todo', label: 'To-do', icon: CheckSquare, action: () => handleAddCard(activeColId, 'todo') },
    { id: 'column', label: 'Column', icon: Columns, action: handleAddColumn },
    { id: 'draft', label: 'Draft', icon: FileText, action: () => handleAddCard(activeColId, 'draft') },
    { id: 'image', label: 'Image', icon: ImageIcon, action: () => handleAddCard(activeColId, 'image') },
    {
      id: 'comment',
      label: 'Comment',
      icon: MessageSquare,
      action: () => {
        const col = columns.find((c) => c.id === activeColId) || columns[0];
        const firstCard = col?.cards[0];
        if (col && firstCard) {
          setCommentTarget({ colId: col.id, cardId: firstCard.id });
        }
      },
    },
    ...(onOpenSketch
      ? [{ id: 'sketch', label: 'Sketch', icon: PenTool, action: onOpenSketch }]
      : []),
  ];

  return (
    <div className="flex-1 min-h-0 flex overflow-hidden relative october-dot-grid">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Left Milanote-Inspired Vertical Tool Rail — Elevated October Styling */}
      <aside className="w-[68px] shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-sidebar)]/95 backdrop-blur-md flex flex-col items-center py-4 gap-1.5 z-20 overflow-y-auto">
        {toolButtons.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={tool.action}
              title={`Add ${tool.label} to active column`}
              className="w-12 py-2 rounded-lg flex flex-col items-center justify-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium leading-none">{tool.label}</span>
            </button>
          );
        })}
      </aside>

      {/* Horizontal Story Beat Columns Canvas */}
      <div className="flex-1 overflow-x-auto overflow-y-auto px-7 md:px-10 py-8">
        <div className="flex items-start gap-7 min-w-max pb-16">
          {columns.map((col, colIdx) => {
            const isSelected = col.id === activeColId;
            const draftCount = col.cards.filter((c) => c.kind === 'draft').length;
            const noteCount = col.cards.length - draftCount;

            return (
              <React.Fragment key={col.id}>
                <section
                  onClick={() => setSelectedColId(col.id)}
                  className={`w-[300px] shrink-0 rounded-xl border transition-colors ${
                    isSelected
                      ? 'border-[var(--ink-warm)]/60 bg-[var(--bg-surface)]/95'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 hover:border-[var(--text-muted)]/45'
                  }`}
                >
                  {/* Column Header */}
                  <div className="px-4 pt-4 pb-3 border-b border-[var(--border-hairline)]/60 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      {editingColId === col.id ? (
                        <input
                          type="text"
                          autoFocus
                          value={col.title}
                          onChange={(e) =>
                            updateColumn(col.id, (c) => ({ ...c, title: e.target.value }))
                          }
                          onBlur={() => setEditingColId(null)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') setEditingColId(null);
                          }}
                          className="flex-1 min-w-0 bg-[var(--bg-canvas)] px-2 py-0.5 rounded border border-[var(--ink-warm)] font-editorial text-sm font-medium text-[var(--text-primary)] focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onDoubleClick={() => setEditingColId(col.id)}
                          onClick={() => setEditingColId(col.id)}
                          title="Click to rename column"
                          className="text-left font-editorial text-[15px] font-medium text-[var(--text-primary)] leading-snug hover:text-[var(--ink-warm)] transition-colors"
                        >
                          {col.title}
                        </button>
                      )}

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={colIdx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveColumn(colIdx, -1);
                          }}
                          title="Move column left"
                          className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-25"
                        >
                          <ArrowLeft className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={colIdx === columns.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveColumn(colIdx, 1);
                          }}
                          title="Move column right"
                          className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-25"
                        >
                          <ArrowRight className="w-3 h-3" />
                        </button>
                        {columns.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteColumn(col.id);
                            }}
                            title="Delete column"
                            className="p-1 rounded text-[var(--text-muted)] hover:text-red-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-[11px] font-mono-nums text-[var(--text-muted)]">
                      {noteCount} {noteCount === 1 ? 'card' : 'cards'}
                      {draftCount > 0 && ` · ${draftCount} ${draftCount === 1 ? 'draft' : 'drafts'}`}
                    </p>
                  </div>

                  {/* Column Hero Reference Image */}
                  <div className="p-3 pb-0">
                    {col.coverImageUrl ? (
                      <div className="group relative aspect-[16/10] w-full rounded-lg overflow-hidden border border-[var(--border-hairline)]/70 bg-[var(--bg-canvas)]">
                        <img
                          src={col.coverImageUrl}
                          alt={col.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setImageUploadTarget({ type: 'column-cover', colId: col.id });
                            fileInputRef.current?.click();
                          }}
                          className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-2 right-2 px-2.5 py-1 rounded-md bg-black/75 text-white text-[10px] font-medium"
                        >
                          Replace cover
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setImageUploadTarget({ type: 'column-cover', colId: col.id });
                          fileInputRef.current?.click();
                        }}
                        className="w-full py-4 rounded-lg border border-dashed border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--ink-warm)]/60 transition-colors"
                      >
                        + Add scene still
                      </button>
                    )}
                  </div>

                  {/* Column Beat Cards Stack */}
                  <div className="p-3 space-y-2.5">
                    {col.cards.map((card, cardIdx) => {
                      const isEditing =
                        editingCardRef?.colId === col.id && editingCardRef?.cardId === card.id;
                      const isCommenting =
                        commentTarget?.colId === col.id && commentTarget?.cardId === card.id;

                      if (card.kind === 'draft') {
                        return (
                          <div
                            key={card.id}
                            className="group rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 hover:border-[var(--ink-warm)]/70 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  if (card.linkedDocId) {
                                    onOpenManuscriptSection?.(
                                      card.linkedDocId,
                                      card.linkedSectionId
                                    );
                                  }
                                }}
                                className="flex items-center gap-3 min-w-0 text-left flex-1"
                              >
                                <div className="w-9 h-10 rounded border border-[var(--border-hairline)] bg-[var(--paper-surface)] flex items-center justify-center shrink-0 text-[var(--ink-warm)]">
                                  <FileText className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-medium text-[var(--text-primary)] truncate group-hover:text-[var(--ink-warm)] transition-colors">
                                    {card.heading}
                                  </p>
                                  <p className="text-[11px] font-mono-nums text-[var(--text-muted)] mt-0.5">
                                    {card.wordCount ?? 0} words · Open in editor
                                  </p>
                                </div>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteCard(col.id, card.id)}
                                className="opacity-0 group-hover:opacity-100 p-1 text-[var(--text-muted)] hover:text-red-400"
                                title="Remove draft card"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      }

                      if (card.kind === 'image' && card.imageUrl) {
                        return (
                          <div
                            key={card.id}
                            className="group rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden"
                          >
                            <img
                              src={card.imageUrl}
                              alt={card.heading}
                              referrerPolicy="no-referrer"
                              className="w-full max-h-40 object-cover"
                            />
                            <div className="px-3 py-2 flex items-center justify-between gap-2">
                              <span className="text-xs text-[var(--text-secondary)] truncate">
                                {card.heading}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteCard(col.id, card.id)}
                                className="opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-red-400"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div key={card.id} className="space-y-2">
                          <div className="group rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 space-y-2 hover:border-[var(--text-muted)]/50 transition-colors">
                            {/* Card Header + Quick Actions */}
                            <div className="flex items-start justify-between gap-2">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={card.heading}
                                  onChange={(e) =>
                                    handleUpdateCard(col.id, card.id, (c) => ({
                                      ...c,
                                      heading: e.target.value,
                                    }))
                                  }
                                  className="flex-1 min-w-0 bg-[var(--bg-surface)] px-2 py-1 rounded border border-[var(--ink-warm)] text-xs font-medium text-[var(--text-primary)] focus:outline-none"
                                />
                              ) : (
                                <p className="text-[13px] font-medium text-[var(--text-primary)] leading-snug">
                                  {renderHighlightedText(card.heading, card.highlights)}
                                </p>
                              )}

                              <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingCardRef(
                                      isEditing ? null : { colId: col.id, cardId: card.id }
                                    )
                                  }
                                  title="Edit & highlight phrases"
                                  className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--ink-warm)]"
                                >
                                  <Highlighter className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCommentTarget(
                                      isCommenting ? null : { colId: col.id, cardId: card.id }
                                    )
                                  }
                                  title="Add editorial comment"
                                  className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                >
                                  <MessageSquare className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={cardIdx === 0}
                                  onClick={() => handleMoveCard(col.id, cardIdx, -1)}
                                  title="Move card up"
                                  className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-25"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={cardIdx === col.cards.length - 1}
                                  onClick={() => handleMoveCard(col.id, cardIdx, 1)}
                                  title="Move card down"
                                  className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-25"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCard(col.id, card.id)}
                                  title="Delete card"
                                  className="p-1 rounded text-[var(--text-muted)] hover:text-red-400"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            {/* Bullet list for Note cards */}
                            {card.kind === 'note' && card.bullets && card.bullets.length > 0 && (
                              <ul className="space-y-1.5 pl-3.5 list-disc text-xs text-[var(--text-secondary)] leading-relaxed">
                                {card.bullets.map((b, bIdx) => (
                                  <li key={bIdx} className="group/item">
                                    {isEditing ? (
                                      <div className="flex items-center gap-1">
                                        <input
                                          type="text"
                                          value={b}
                                          onChange={(e) =>
                                            handleUpdateCard(col.id, card.id, (c) => ({
                                              ...c,
                                              bullets: (c.bullets || []).map((line, i) =>
                                                i === bIdx ? e.target.value : line
                                              ),
                                            }))
                                          }
                                          className="flex-1 bg-[var(--bg-surface)] px-1.5 py-0.5 rounded border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] focus:outline-none"
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleUpdateCard(col.id, card.id, (c) => ({
                                              ...c,
                                              bullets: (c.bullets || []).filter(
                                                (_, i) => i !== bIdx
                                              ),
                                            }))
                                          }
                                          className="text-[var(--text-muted)] hover:text-red-400"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      </div>
                                    ) : (
                                      <span>{renderHighlightedText(b, card.highlights)}</span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            )}

                            {/* Interactive To-do items */}
                            {card.kind === 'todo' && (
                              <div className="space-y-1.5">
                                {(card.todos || []).map((td) => (
                                  <label
                                    key={td.id}
                                    className="flex items-start gap-2 text-xs text-[var(--text-secondary)] cursor-pointer"
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateCard(col.id, card.id, (c) => ({
                                          ...c,
                                          todos: (c.todos || []).map((t) =>
                                            t.id === td.id ? { ...t, done: !t.done } : t
                                          ),
                                        }))
                                      }
                                      className={`mt-0.5 w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                        td.done
                                          ? 'border-[var(--ink-warm)] bg-[var(--ink-warm)] text-[#141416]'
                                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                                      }`}
                                    >
                                      {td.done && <Check className="w-2.5 h-2.5" />}
                                    </button>
                                    <span
                                      className={
                                        td.done ? 'line-through text-[var(--text-muted)]' : ''
                                      }
                                    >
                                      {td.text}
                                    </span>
                                  </label>
                                ))}
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    const txt = (newTodoDrafts[card.id] || '').trim();
                                    if (!txt) return;
                                    handleUpdateCard(col.id, card.id, (c) => ({
                                      ...c,
                                      todos: [
                                        ...(c.todos || []),
                                        { id: `td-${Date.now()}`, text: txt, done: false },
                                      ],
                                    }));
                                    setNewTodoDrafts((prev) => ({ ...prev, [card.id]: '' }));
                                  }}
                                  className="pt-1 flex items-center gap-1"
                                >
                                  <input
                                    type="text"
                                    value={newTodoDrafts[card.id] || ''}
                                    onChange={(e) =>
                                      setNewTodoDrafts((prev) => ({
                                        ...prev,
                                        [card.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="+ Add scene beat..."
                                    className="flex-1 bg-transparent text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                                  />
                                </form>
                              </div>
                            )}

                            {/* Inline Edit + Phrase Highlighter Controls */}
                            {isEditing && card.kind === 'note' && (
                              <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={newBulletDrafts[card.id] || ''}
                                    onChange={(e) =>
                                      setNewBulletDrafts((prev) => ({
                                        ...prev,
                                        [card.id]: e.target.value,
                                      }))
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        const val = (newBulletDrafts[card.id] || '').trim();
                                        if (!val) return;
                                        handleUpdateCard(col.id, card.id, (c) => ({
                                          ...c,
                                          bullets: [...(c.bullets || []), val],
                                        }));
                                        setNewBulletDrafts((prev) => ({ ...prev, [card.id]: '' }));
                                      }
                                    }}
                                    placeholder="+ Add bullet point & press Enter"
                                    className="flex-1 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11px] text-[var(--text-primary)] focus:outline-none"
                                  />
                                </div>

                                <div className="space-y-1.5">
                                  <p className="text-[10px] font-medium text-[var(--text-muted)]">
                                    Highlight a clue or character name in this card
                                  </p>
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="text"
                                      value={highlightDraft}
                                      onChange={(e) => setHighlightDraft(e.target.value)}
                                      placeholder="Exact word or phrase..."
                                      className="flex-1 min-w-0 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11px] text-[var(--text-primary)] focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleAddHighlight(col.id, card.id)}
                                      className="px-2 py-1 rounded bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-[10px] font-medium shrink-0"
                                    >
                                      Mark
                                    </button>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5">
                                      {(
                                        [
                                          { id: 'amber', color: '#F59E0B', label: 'Clue' },
                                          { id: 'rose', color: '#F43F5E', label: 'Character' },
                                          { id: 'sage', color: '#10B981', label: 'Place' },
                                          { id: 'sky', color: '#0EA5E9', label: 'Motif' },
                                        ] as const
                                      ).map((t) => (
                                        <button
                                          key={t.id}
                                          type="button"
                                          onClick={() => setHighlightTone(t.id)}
                                          title={t.label}
                                          style={{ backgroundColor: t.color }}
                                          className={`w-4 h-4 rounded-full border-2 ${
                                            highlightTone === t.id
                                              ? 'border-white scale-110'
                                              : 'border-transparent opacity-65'
                                          }`}
                                        />
                                      ))}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setEditingCardRef(null)}
                                      className="text-[11px] font-medium text-[var(--ink-warm)] hover:underline"
                                    >
                                      Done
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Collapsible Editorial Comment Callout */}
                          {((card.comments && card.comments.length > 0) || isCommenting) && (
                            openCommentCards[card.id] || isCommenting ? (
                              <div className="relative pl-3">
                                <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)] mb-1">
                                  <span className="inline-flex items-center gap-1">
                                    <span aria-hidden="true">↑</span>
                                    <span>Editorial Note</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenCommentCards((prev) => ({
                                        ...prev,
                                        [card.id]: false,
                                      }));
                                      if (isCommenting) setCommentTarget(null);
                                    }}
                                    className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                  >
                                    Hide
                                  </button>
                                </div>
                                <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-2.5 shadow-sm">
                                  {(card.comments || []).map((cmt) => (
                                    <div key={cmt.id} className="flex items-start gap-2 text-xs">
                                      <div
                                        className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-semibold text-[#141416] shrink-0 mt-0.5"
                                        style={{ backgroundColor: cmt.avatarColor }}
                                      >
                                        {cmt.authorName.charAt(0).toUpperCase()}
                                      </div>
                                      <div className="min-w-0 space-y-0.5">
                                        <p className="text-[11px]">
                                          <span className="font-medium text-[var(--text-primary)]">
                                            {cmt.authorName}
                                          </span>{' '}
                                          <span className="text-[var(--text-muted)]">
                                            · {cmt.dateLabel}
                                          </span>
                                        </p>
                                        <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                                          {cmt.body}
                                        </p>
                                      </div>
                                    </div>
                                  ))}

                                  <form
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      handleAddComment(col.id, card.id);
                                    }}
                                    className="flex items-center gap-1.5 pt-1 border-t border-[var(--border-hairline)]/60"
                                  >
                                    <input
                                      type="text"
                                      value={replyDrafts[card.id] || ''}
                                      onChange={(e) =>
                                        setReplyDrafts((prev) => ({
                                          ...prev,
                                          [card.id]: e.target.value,
                                        }))
                                      }
                                      placeholder="Reply to note..."
                                      className="flex-1 min-w-0 bg-transparent text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                                    />
                                    <button
                                      type="submit"
                                      disabled={!(replyDrafts[card.id] || '').trim()}
                                      className="p-1 rounded text-[var(--ink-warm)] disabled:opacity-35"
                                    >
                                      <Send className="w-3 h-3" />
                                    </button>
                                  </form>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenCommentCards((prev) => ({
                                    ...prev,
                                    [card.id]: true,
                                  }))
                                }
                                className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--ink-warm)] transition-colors"
                              >
                                <MessageSquare className="w-3 h-3" />
                                <span className="font-mono-nums">
                                  {card.comments?.length}{' '}
                                  {card.comments?.length === 1 ? 'editorial note' : 'editorial notes'}
                                </span>
                              </button>
                            )
                          )}
                        </div>
                      );
                    })}

                    {/* Quick Add Footer Inside Column */}
                    <div className="pt-1 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAddCard(col.id, 'note')}
                        className="flex-1 py-1.5 rounded-lg border border-dashed border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--ink-warm)]/60 transition-colors"
                      >
                        + Note
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddCard(col.id, 'draft')}
                        className="px-2.5 py-1.5 rounded-lg border border-dashed border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--ink-warm)] hover:border-[var(--ink-warm)]/60 transition-colors"
                      >
                        + Draft
                      </button>
                    </div>
                  </div>
                </section>

                {/* Inter-Column Story Flow Connector */}
                {colIdx < columns.length - 1 && (
                  <div className="self-start pt-14 flex items-center text-[var(--text-muted)]/55 shrink-0 select-none">
                    <div className="w-5 h-px bg-[var(--border-hairline)]" />
                    <ArrowRight className="w-3.5 h-3.5 -ml-1" />
                  </div>
                )}
              </React.Fragment>
            );
          })}

          {/* Append New Column Card */}
          <button
            type="button"
            onClick={handleAddColumn}
            className="w-[240px] shrink-0 rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)]/40 hover:bg-[var(--bg-surface)]/80 hover:border-[var(--ink-warm)]/60 p-6 flex flex-col items-center justify-center gap-2 text-center transition-colors"
          >
            <Plus className="w-5 h-5 text-[var(--ink-warm)]" />
            <span className="font-editorial text-sm font-medium text-[var(--text-primary)]">
              Add Story Beat Column
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">
              Map another chapter, act, or turning point
            </span>
          </button>
        </div>
      </div>

      {/* Pin Manuscript Draft Picker Modal */}
      {showDraftPicker && (
        <div
          onClick={() => setShowDraftPicker(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                Link a Manuscript Draft
              </h3>
              <button
                type="button"
                onClick={() => setShowDraftPicker(false)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto space-y-2">
              {manuscriptIndex.map(({ doc, sections }) => (
                <div key={doc.id} className="space-y-1">
                  <p className="text-[11px] font-medium text-[var(--text-muted)] pt-1">
                    {doc.title}
                  </p>
                  {sections.map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() =>
                        handlePinDraftToColumn(
                          doc.id,
                          sec.id,
                          `${sec.title} (draft)`,
                          sec.wordCount
                        )
                      }
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--ink-warm)] text-left transition-colors"
                    >
                      <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                        {sec.title}
                      </span>
                      <span className="text-[11px] font-mono-nums text-[var(--text-muted)] shrink-0">
                        {sec.wordCount} words
                      </span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
