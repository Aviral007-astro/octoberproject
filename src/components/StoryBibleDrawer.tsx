import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  ExternalLink,
  FileText,
  Layers,
  Plus,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import {
  ManuscriptSection,
  MoodboardItem,
  StoryCard,
  TimelineEvent,
  WikiCategory,
  WritingDocument,
} from '../types';
import { detectMentionedWikiCards } from '../utils/manuscriptUtils';
import { resolveWikiCategory } from './WikiReferencePane';

export type StoryBibleTab = 'outline' | 'wiki' | 'characters' | 'timeline' | 'moodboard';

interface StoryBibleDrawerProps {
  open: boolean;
  initialTab?: StoryBibleTab;
  focusedCardId?: string | null;
  document: WritingDocument;
  sections: ManuscriptSection[];
  activeSectionId: string;
  cards: StoryCard[];
  moodboardItems: MoodboardItem[];
  timelineEvents: TimelineEvent[];
  currentUserId: string;
  onClose: () => void;
  onSelectSection: (sectionId: string) => void;
  onInsertMention?: (card: StoryCard) => void;
  onAddCard: (card: StoryCard) => void;
  onAddTimelineEvent: (ev: TimelineEvent) => void;
  onOpenFullStoryBible?: (tab: StoryBibleTab, cardId?: string) => void;
}

const WIKI_CATEGORY_OPTIONS: { id: WikiCategory; label: string }[] = [
  { id: 'character', label: 'Character' },
  { id: 'location', label: 'Location' },
  { id: 'object', label: 'Object / Relic' },
  { id: 'lore', label: 'World Lore' },
  { id: 'language', label: 'Language' },
  { id: 'event', label: 'Event' },
];

export const StoryBibleDrawer: React.FC<StoryBibleDrawerProps> = ({
  open,
  initialTab = 'wiki',
  focusedCardId = null,
  document: docItem,
  sections,
  activeSectionId,
  cards,
  moodboardItems,
  timelineEvents,
  currentUserId,
  onClose,
  onSelectSection,
  onInsertMention,
  onAddCard,
  onAddTimelineEvent,
  onOpenFullStoryBible,
}) => {
  const [tab, setTab] = useState<StoryBibleTab>(initialTab);
  const [search, setSearch] = useState('');
  const [selectedCardId, setSelectedCardId] = useState<string | null>(focusedCardId);
  const [showAddCard, setShowAddCard] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newCategory, setNewCategory] = useState<WikiCategory>('character');
  const [newNotes, setNewNotes] = useState('');

  const [newEventDate, setNewEventDate] = useState('');
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventArc, setNewEventArc] = useState('Main Arc');

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  React.useEffect(() => {
    if (focusedCardId) {
      setSelectedCardId(focusedCardId);
      setTab('wiki');
    }
  }, [focusedCardId]);

  const activeSection = useMemo(
    () => sections.find((s) => s.id === activeSectionId) || sections[0],
    [sections, activeSectionId]
  );

  const detectedInChapter = useMemo(
    () => detectMentionedWikiCards(activeSection?.contentHtml || docItem.contentHtml || '', cards),
    [activeSection, docItem.contentHtml, cards]
  );

  const characterCards = useMemo(
    () => cards.filter((c) => resolveWikiCategory(c) === 'character'),
    [cards]
  );

  const filteredWikiCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((c) => {
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        (c.subtitle || '').toLowerCase().includes(q) ||
        (c.notes || '').toLowerCase().includes(q) ||
        (c.traits || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [cards, search]);

  const docTimelineEvents = useMemo(
    () =>
      timelineEvents
        .filter((ev) => !ev.docId || ev.docId === docItem.id)
        .sort((a, b) => a.chronologicalOrder - b.chronologicalOrder),
    [timelineEvents, docItem.id]
  );

  const selectedCard = useMemo(
    () => cards.find((c) => c.id === selectedCardId) || null,
    [cards, selectedCardId]
  );

  if (!open) return null;

  const handleQuickAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const cardType: StoryCard['cardType'] =
      newCategory === 'character'
        ? 'character'
        : newCategory === 'location' || newCategory === 'scene'
        ? 'scene'
        : newCategory === 'object'
        ? 'item'
        : 'lore';
    const card: StoryCard = {
      id: `card-${Date.now().toString(36)}`,
      ownerId: currentUserId,
      cardType,
      wikiCategory: newCategory,
      title,
      subtitle: newSubtitle.trim(),
      notes: newNotes.trim(),
      accentHex: '#C25224',
      traits: [],
      stats: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    onAddCard(card);
    setSelectedCardId(card.id);
    setNewTitle('');
    setNewSubtitle('');
    setNewNotes('');
    setShowAddCard(false);
  };

  const handleQuickAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newEventTitle.trim();
    if (!title) return;
    const order = docTimelineEvents.length + 1;
    onAddTimelineEvent({
      id: `tl-${Date.now().toString(36)}`,
      docId: docItem.id,
      sectionId: activeSectionId,
      title,
      summary: '',
      storyDate: newEventDate.trim() || `Beat ${order}`,
      chronologicalOrder: order,
      readerOrder: order,
      arcLabel: newEventArc.trim() || 'Main Arc',
      involvedCardIds: [],
      accentHex: '#C25224',
      createdAt: Date.now(),
    });
    setNewEventDate('');
    setNewEventTitle('');
  };

  const drawerTabs: { id: StoryBibleTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'outline', label: 'Outline', icon: Layers },
    { id: 'wiki', label: 'Wiki', icon: BookOpen },
    { id: 'characters', label: 'Cast', icon: User },
    { id: 'timeline', label: 'Timeline', icon: Clock },
  ];

  return (
    <aside
      aria-label="Story Bible Drawer"
      className="fixed inset-y-0 right-0 z-40 w-full max-w-[420px] border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl flex flex-col"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0">
        <div>
          <h2 className="font-editorial text-base font-medium">Story Bible</h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            Outline, encyclopedia, character cast &amp; timeline
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Story Bible drawer"
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 4-Tab Bar */}
      <div className="px-3 pt-2 border-b border-[var(--border-hairline)] flex items-center gap-1 shrink-0">
        {drawerTabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex-1 py-2 px-2 text-xs inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                active
                  ? 'border-[var(--accent-primary)] text-[var(--text-primary)] font-medium'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {tab === 'outline' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="text-[11px] uppercase tracking-wider font-medium text-[var(--text-muted)]">
                Manuscript Chapters ({sections.length})
              </div>
              <div className="space-y-1.5">
                {sections.map((sec, index) => {
                  const active = sec.id === activeSectionId;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => onSelectSection(sec.id)}
                      className={`w-full p-2.5 rounded-lg border text-left transition-colors flex items-start justify-between gap-2 ${
                        active
                          ? 'border-[var(--accent-primary)] bg-[var(--bg-canvas)]'
                          : 'border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)]/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {index + 1}. {sec.title || `Chapter ${index + 1}`}
                        </div>
                        {sec.summary && (
                          <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 mt-0.5">
                            {sec.summary}
                          </p>
                        )}
                      </div>
                      <FileText className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 mt-0.5" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] uppercase tracking-wider font-medium text-[var(--text-muted)]">
                  Moodboard ({moodboardItems.length})
                </div>
                {onOpenFullStoryBible && (
                  <button
                    type="button"
                    onClick={() => onOpenFullStoryBible('moodboard')}
                    className="text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
                  >
                    Open Moodboard →
                  </button>
                )}
              </div>
              {moodboardItems.length > 0 ? (
                <div className="grid grid-cols-2 gap-2">
                  {moodboardItems.slice(0, 6).map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 space-y-1"
                    >
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-full h-16 object-cover rounded"
                        />
                      )}
                      <div className="text-[11px] font-medium truncate">{item.title}</div>
                      {item.content && (
                        <div className="text-[10px] text-[var(--text-muted)] line-clamp-2">
                          {item.content}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  Pin reference images, color palettes, sketches, and story notes on the Moodboard.
                </p>
              )}
            </div>
          </div>
        )}

        {tab === 'wiki' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search characters, places, lore..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowAddCard((v) => !v)}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium inline-flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>

            {showAddCard && (
              <form
                onSubmit={handleQuickAddCard}
                className="p-3 rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--bg-canvas)] space-y-2"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Entry name"
                    className="px-2.5 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                  />
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as WikiCategory)}
                    className="px-2.5 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                  >
                    {WIKI_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  placeholder="Role or tagline"
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                />
                <textarea
                  rows={2}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Key continuity notes..."
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs resize-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddCard(false)}
                    className="px-2.5 py-1 text-xs text-[var(--text-muted)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1 rounded bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium"
                  >
                    Save Entry
                  </button>
                </div>
              </form>
            )}

            {selectedCard && (
              <div className="p-3.5 rounded-[6px] border border-[var(--accent-primary)]/45 bg-[var(--bg-canvas)] space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--accent-primary)]">
                      {resolveWikiCategory(selectedCard)}
                    </div>
                    <h3 className="font-editorial text-base font-medium truncate">
                      {selectedCard.title}
                    </h3>
                    {selectedCard.subtitle && (
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        {selectedCard.subtitle}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCardId(null)}
                    aria-label="Close detail"
                    className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {selectedCard.notes && (
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                    {selectedCard.notes}
                  </p>
                )}
                {selectedCard.traits.length > 0 && (
                  <div className="text-[11px] text-[var(--text-muted)]">
                    <span className="font-medium text-[var(--text-secondary)]">Traits: </span>
                    {selectedCard.traits.join(' · ')}
                  </div>
                )}
                <div className="flex items-center gap-3 pt-1">
                  {onInsertMention && (
                    <button
                      type="button"
                      onClick={() => onInsertMention(selectedCard)}
                      className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
                    >
                      Insert @{selectedCard.title}
                    </button>
                  )}
                  {onOpenFullStoryBible && (
                    <button
                      type="button"
                      onClick={() => onOpenFullStoryBible('wiki', selectedCard.id)}
                      className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Open Full Sheet
                    </button>
                  )}
                </div>
              </div>
            )}

            {detectedInChapter.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--accent-primary)]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Mentioned in This Chapter ({detectedInChapter.length})</span>
                </div>
                {detectedInChapter.map(({ card, count }) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setSelectedCardId(card.id)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 hover:bg-[var(--bg-canvas)] text-left flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-medium truncate">{card.title}</span>
                    <span className="text-[11px] font-mono-nums text-[var(--text-muted)]">
                      {count}×
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                All Story Wiki Cards ({filteredWikiCards.length})
              </div>
              {filteredWikiCards.map((card) => (
                <div
                  key={card.id}
                  className="p-2.5 rounded-lg border border-[var(--border-hairline)] hover:bg-[var(--bg-canvas)]/60 flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCardId(card.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                      {card.title}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate capitalize">
                      {resolveWikiCategory(card)}
                      {card.subtitle ? ` · ${card.subtitle}` : ''}
                    </div>
                  </button>
                  {onInsertMention && (
                    <button
                      type="button"
                      onClick={() => onInsertMention(card)}
                      className="text-[11px] font-medium text-[var(--accent-primary)] hover:underline shrink-0"
                    >
                      @Cite
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'characters' && (
          <div className="space-y-2.5">
            {characterCards.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-8 text-center">
                No character cards yet. Create one in Story Wiki to build a modular sheet.
              </p>
            ) : (
              characterCards.map((char) => (
                <div
                  key={char.id}
                  className="p-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {char.imageUrl ? (
                        <img
                          src={char.imageUrl}
                          alt={char.title}
                          className="w-9 h-9 rounded-full object-cover border border-[var(--border-hairline)] shrink-0"
                        />
                      ) : (
                        <div
                          className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                          style={{ backgroundColor: char.accentHex || '#C25224' }}
                        >
                          {(char.title || '?').slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{char.title}</div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {char.subtitle || 'Character'}
                        </div>
                      </div>
                    </div>
                    {onInsertMention && (
                      <button
                        type="button"
                        onClick={() => onInsertMention(char)}
                        className="text-[11px] font-medium text-[var(--accent-primary)] hover:underline shrink-0"
                      >
                        @Cite
                      </button>
                    )}
                  </div>
                  {char.notes && (
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-3">{char.notes}</p>
                  )}
                  {onOpenFullStoryBible && (
                    <button
                      type="button"
                      onClick={() => onOpenFullStoryBible('characters', char.id)}
                      className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Open Character Sheet
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'timeline' && (
          <div className="space-y-4">
            <form
              onSubmit={handleQuickAddEvent}
              className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2"
            >
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newEventDate}
                  onChange={(e) => setNewEventDate(e.target.value)}
                  placeholder="Story date (e.g. Oct 14)"
                  className="px-2.5 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                />
                <input
                  type="text"
                  value={newEventArc}
                  onChange={(e) => setNewEventArc(e.target.value)}
                  placeholder="Story arc"
                  className="px-2.5 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                />
              </div>
              <input
                type="text"
                required
                value={newEventTitle}
                onChange={(e) => setNewEventTitle(e.target.value)}
                placeholder="Event title..."
                className="w-full px-2.5 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-3 py-1 rounded bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium"
                >
                  Add Timeline Event
                </button>
              </div>
            </form>

            {docTimelineEvents.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-8 text-center">
                No timeline events linked to this draft yet.
              </p>
            ) : (
              <div className="space-y-2">
                {docTimelineEvents.map((ev, idx) => (
                  <div
                    key={ev.id}
                    className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono-nums font-medium text-[var(--accent-primary)]">
                        #{idx + 1} · {ev.storyDate}
                      </span>
                      <span className="text-[var(--text-muted)] truncate">{ev.arcLabel}</span>
                    </div>
                    <div className="text-xs font-medium text-[var(--text-primary)]">{ev.title}</div>
                    {ev.summary && (
                      <p className="text-[11px] text-[var(--text-secondary)]">{ev.summary}</p>
                    )}
                    {ev.sectionId && (
                      <button
                        type="button"
                        onClick={() => onSelectSection(ev.sectionId!)}
                        className="text-[11px] text-[var(--accent-primary)] hover:underline"
                      >
                        Jump to chapter →
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      {onOpenFullStoryBible && (
        <div className="px-4 py-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs shrink-0">
          <span className="text-[var(--text-muted)]">
            {cards.length} cards · {docTimelineEvents.length} events
          </span>
          <button
            type="button"
            onClick={() => onOpenFullStoryBible(tab)}
            className="font-medium text-[var(--accent-primary)] hover:underline inline-flex items-center gap-1"
          >
            <span>Open Full Story Bible</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>
      )}
    </aside>
  );
};
