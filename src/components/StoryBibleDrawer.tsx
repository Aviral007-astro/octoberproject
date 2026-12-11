import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  FileText,
  LayoutGrid,
  Plus,
  Search,
  UserRound,
  X,
} from 'lucide-react';
import {
  ManuscriptSection,
  MoodboardItem,
  StoryCard,
  TimelineEvent,
  WritingDocument,
} from '../types';

export type StoryBibleTab = 'outline' | 'wiki' | 'characters' | 'timeline';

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
  const [activeTab, setActiveTab] = useState<StoryBibleTab>(initialTab);
  const [search, setSearch] = useState('');
  const [selectedCardId, setSelectedCardId] = useState<string | null>(focusedCardId);
  const [newEntryTitle, setNewEntryTitle] = useState('');
  const [newEntryCategory, setNewEntryCategory] = useState<StoryCard['cardType']>('character');
  const [newEntrySummary, setNewEntrySummary] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState('');

  React.useEffect(() => {
    if (open && initialTab) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  React.useEffect(() => {
    if (focusedCardId) {
      setSelectedCardId(focusedCardId);
      const found = cards.find((c) => c.id === focusedCardId);
      if (found) {
        setActiveTab(found.cardType === 'character' ? 'characters' : 'wiki');
      }
    }
  }, [focusedCardId, cards]);

  const docTimelineEvents = useMemo(
    () =>
      timelineEvents
        .filter((e) => !e.docId || e.docId === docItem.id)
        .sort((a, b) => a.chronologicalOrder - b.chronologicalOrder),
    [timelineEvents, docItem.id]
  );

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((c) => {
      if (activeTab === 'characters' && c.cardType !== 'character') return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        (c.subtitle || '').toLowerCase().includes(q) ||
        (c.notes || '').toLowerCase().includes(q) ||
        (c.traits || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [cards, activeTab, search]);

  const selectedCard = useMemo(
    () => cards.find((c) => c.id === selectedCardId) || null,
    [cards, selectedCardId]
  );

  if (!open) return null;

  const handleQuickAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newEntryTitle.trim();
    if (!title) return;
    const kind: StoryCard['cardType'] = activeTab === 'characters' ? 'character' : newEntryCategory;
    const card: StoryCard = {
      id: `card-${Date.now().toString(36)}`,
      ownerId: currentUserId,
      cardType: kind,
      wikiCategory: kind === 'scene' ? 'location' : kind === 'item' ? 'object' : kind,
      title,
      subtitle: kind === 'character' ? 'Character Sheet' : 'Story Bible Entry',
      notes: newEntrySummary.trim() || 'Notes added from the Story Bible drawer.',
      accentHex: '#C25224',
      traits: [kind],
      stats: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    onAddCard(card);
    setSelectedCardId(card.id);
    setNewEntryTitle('');
    setNewEntrySummary('');
    setShowAddForm(false);
  };

  const handleQuickAddTimeline = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newEventTitle.trim();
    if (!title) return;
    const ev: TimelineEvent = {
      id: `tl-${Date.now().toString(36)}`,
      docId: docItem.id,
      sectionId: activeSectionId,
      title,
      summary: '',
      storyDate: newEventDate.trim() || `Beat ${docTimelineEvents.length + 1}`,
      chronologicalOrder: docTimelineEvents.length + 1,
      readerOrder: docTimelineEvents.length + 1,
      arcLabel: 'Main Arc',
      involvedCardIds: [],
      accentHex: '#C25224',
      createdAt: Date.now(),
    };
    onAddTimelineEvent(ev);
    setNewEventTitle('');
    setNewEventDate('');
  };

  const tabs: { id: StoryBibleTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'outline', label: 'Outline', icon: LayoutGrid },
    { id: 'wiki', label: 'Wiki', icon: BookOpen },
    { id: 'characters', label: 'Characters', icon: UserRound },
    { id: 'timeline', label: 'Timeline', icon: Calendar },
  ];

  return (
    <aside
      aria-label="Story Bible Drawer"
      className="fixed inset-y-0 right-0 z-40 w-full max-w-[420px] border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl flex flex-col"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-lg font-medium tracking-tight">Story Bible</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Type <span className="font-mono-nums text-[var(--accent-primary)]">@</span> in your draft to quick-peek characters &amp; locations
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Story Bible drawer"
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Unified Pillar Tabs */}
      <div className="px-4 pt-3 pb-2 border-b border-[var(--border-hairline)]/70">
        <div role="tablist" aria-label="Story Bible sections" className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]/70">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[var(--accent-primary)]' : ''}`} />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeTab === 'outline' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span className="font-medium text-[var(--text-secondary)]">Manuscript Chapters</span>
                <span className="font-mono-nums">{sections.length} sections</span>
              </div>
              <div className="space-y-1.5">
                {sections.map((sec, idx) => {
                  const isActive = sec.id === activeSectionId;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => onSelectSection(sec.id)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors ${
                        isActive
                          ? 'border-[var(--accent-primary)] bg-[var(--bg-canvas)]'
                          : 'border-[var(--border-hairline)]/70 hover:bg-[var(--bg-canvas)]/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {idx + 1}. {sec.title}
                        </span>
                        <span className="text-[11px] font-mono-nums text-[var(--text-muted)] shrink-0">
                          {sec.wordCount}w
                        </span>
                      </div>
                      {sec.summary ? (
                        <p className="text-xs text-[var(--text-muted)] mt-1 line-clamp-2">
                          {sec.summary}
                        </p>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {moodboardItems.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-[var(--border-hairline)]/60">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Outline Beats ({moodboardItems.length})
                </span>
                <div className="space-y-1.5">
                  {moodboardItems.slice(0, 8).map((item) => (
                    <div
                      key={item.id}
                      className="px-3 py-2 rounded-xl border border-[var(--border-hairline)]/70 bg-[var(--bg-canvas)]/50"
                    >
                      <p className="text-xs font-medium text-[var(--text-primary)]">
                        {item.title || 'Story Beat'}
                      </p>
                      {item.content ? (
                        <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-2">
                          {item.content}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {(activeTab === 'wiki' || activeTab === 'characters') && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={activeTab === 'characters' ? 'Search characters…' : 'Search characters, locations, lore…'}
                  aria-label="Search Story Bible"
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            {showAddForm && (
              <form
                onSubmit={handleQuickAddCard}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-2.5"
              >
                <input
                  type="text"
                  required
                  value={newEntryTitle}
                  onChange={(e) => setNewEntryTitle(e.target.value)}
                  placeholder={activeTab === 'characters' ? 'Character name…' : 'Entry title (e.g. Briarwood Harbor)…'}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                />
                {activeTab === 'wiki' && (
                  <select
                    value={newEntryCategory}
                    onChange={(e) => setNewEntryCategory(e.target.value as StoryCard['cardType'])}
                    aria-label="Entry category"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                  >
                    <option value="character">Character</option>
                    <option value="scene">Location / Scene</option>
                    <option value="lore">Lore</option>
                    <option value="item">Item / Relic</option>
                  </select>
                )}
                <textarea
                  rows={2}
                  value={newEntrySummary}
                  onChange={(e) => setNewEntrySummary(e.target.value)}
                  placeholder="Key traits, secrets, or sensory details…"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-2.5 py-1 rounded-lg text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium"
                  >
                    Save Entry
                  </button>
                </div>
              </form>
            )}

            {selectedCard && (
              <div className="rounded-xl border border-[var(--accent-primary)]/45 bg-[var(--bg-canvas)] p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider font-medium text-[var(--accent-primary)]">
                      {selectedCard.wikiCategory || selectedCard.cardType}
                    </p>
                    <h3 className="font-editorial text-base font-medium text-[var(--text-primary)]">
                      {selectedCard.title}
                    </h3>
                    {selectedCard.subtitle ? (
                      <p className="text-xs text-[var(--text-muted)]">{selectedCard.subtitle}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCardId(null)}
                    aria-label="Close entry preview"
                    className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                  {selectedCard.notes || 'No details yet.'}
                </p>
                <div className="flex items-center gap-2 pt-1">
                  {onInsertMention && (
                    <button
                      type="button"
                      onClick={() => onInsertMention(selectedCard)}
                      className="px-2.5 py-1 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-[11px] font-medium hover:opacity-90"
                    >
                      Insert @{selectedCard.title}
                    </button>
                  )}
                  {onOpenFullStoryBible && (
                    <button
                      type="button"
                      onClick={() => onOpenFullStoryBible(activeTab, selectedCard.id)}
                      className="px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Open Full Sheet
                    </button>
                  )}
                </div>
              </div>
            )}

            {filteredCards.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                No matching Story Bible entries yet. Add one above to quick-peek it with @mentions.
              </p>
            ) : (
              <div className="space-y-1.5">
                {filteredCards.map((card) => (
                  <div
                    key={card.id}
                    className={`rounded-xl border px-3 py-2.5 transition-colors ${
                      selectedCardId === card.id
                        ? 'border-[var(--accent-primary)] bg-[var(--bg-canvas)]'
                        : 'border-[var(--border-hairline)]/70 hover:bg-[var(--bg-canvas)]/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedCardId(card.id)}
                        className="text-left flex-1 min-w-0"
                      >
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {card.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {card.wikiCategory || card.cardType}
                          {card.subtitle ? ` · ${card.subtitle}` : ''}
                        </p>
                      </button>
                      {onInsertMention && (
                        <button
                          type="button"
                          onClick={() => onInsertMention(card)}
                          title={`Insert @${card.title}`}
                          className="px-2 py-1 rounded-md border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--accent-primary)] hover:bg-[var(--bg-elevated)] shrink-0"
                        >
                          @Cite
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'timeline' && (
          <div className="space-y-3">
            <form onSubmit={handleQuickAddTimeline} className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
              <p className="text-xs font-medium text-[var(--text-secondary)]">Add Story Beat</p>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newEventDate}
                  onChange={(e) => setNewEventDate(e.target.value)}
                  placeholder="Oct 14"
                  className="col-span-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                />
                <input
                  type="text"
                  required
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  placeholder="Scene or turning point…"
                  className="col-span-2 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-3 py-1 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium"
                >
                  Add to Timeline
                </button>
              </div>
            </form>

            {docTimelineEvents.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                No timeline beats recorded for this draft yet.
              </p>
            ) : (
              <ol className="space-y-2">
                {docTimelineEvents.map((ev, idx) => (
                  <li
                    key={ev.id}
                    className="rounded-xl border border-[var(--border-hairline)]/70 bg-[var(--bg-canvas)]/60 px-3.5 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                      <span className="font-medium text-[var(--accent-primary)]">{ev.storyDate}</span>
                      <span>#{idx + 1} · {ev.arcLabel || 'Main Arc'}</span>
                    </div>
                    <p className="text-sm font-medium text-[var(--text-primary)] mt-0.5">{ev.title}</p>
                    {ev.summary ? (
                      <p className="text-xs text-[var(--text-secondary)] mt-1">{ev.summary}</p>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      {onOpenFullStoryBible && (
        <div className="px-4 py-3 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 flex items-center justify-between">
          <span className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1">
            <FileText className="w-3.5 h-3.5" />
            {cards.length} entries · {docTimelineEvents.length} beats
          </span>
          <button
            type="button"
            onClick={() => onOpenFullStoryBible(activeTab)}
            className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
          >
            Open Full Story Bible →
          </button>
        </div>
      )}
    </aside>
  );
};
