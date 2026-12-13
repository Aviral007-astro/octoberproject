import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  Globe2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { StoryCard, WikiCategory } from '../types';
import { detectMentionedWikiCards } from '../utils/manuscriptUtils';

interface WikiReferencePaneProps {
  activeHtml: string;
  cards: StoryCard[];
  focusedCardId?: string | null;
  onSelectCard: (cardId: string | null) => void;
  onQuickCreateWikiEntry: (payload: {
    title: string;
    subtitle: string;
    notes: string;
    wikiCategory: WikiCategory;
  }) => void;
  onOpenFullWikiCard?: (card: StoryCard) => void;
}

const WIKI_FILTERS: { id: 'all' | WikiCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'character', label: 'Characters' },
  { id: 'location', label: 'Locations' },
  { id: 'language', label: 'Languages' },
  { id: 'object', label: 'Objects' },
  { id: 'event', label: 'Events' },
  { id: 'lore', label: 'Lore' },
];

export function resolveWikiCategory(card: StoryCard): WikiCategory {
  if (card.wikiCategory) return card.wikiCategory;
  if (card.cardType === 'character') return 'character';
  if (card.cardType === 'item') return 'object';
  if (card.cardType === 'scene') return 'location';
  return 'lore';
}

export const WikiReferencePane: React.FC<WikiReferencePaneProps> = ({
  activeHtml,
  cards,
  focusedCardId,
  onSelectCard,
  onQuickCreateWikiEntry,
  onOpenFullWikiCard,
}) => {
  const [filter, setFilter] = useState<'all' | WikiCategory>('all');
  const [query, setQuery] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newCategory, setNewCategory] = useState<WikiCategory>('character');
  const [newNotes, setNewNotes] = useState('');

  const mentioned = useMemo(
    () => detectMentionedWikiCards(activeHtml, cards),
    [activeHtml, cards]
  );

  const focusedCard = useMemo(
    () => (focusedCardId ? cards.find((c) => c.id === focusedCardId) || null : null),
    [cards, focusedCardId]
  );

  const filteredCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cards.filter((c) => {
      const cat = resolveWikiCategory(c);
      if (filter !== 'all' && cat !== filter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q) ||
        (c.aliases || []).some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [cards, filter, query]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onQuickCreateWikiEntry({
      title: newTitle.trim(),
      subtitle: newSubtitle.trim(),
      notes: newNotes.trim(),
      wikiCategory: newCategory,
    });
    setNewTitle('');
    setNewSubtitle('');
    setNewNotes('');
    setShowNewForm(false);
  };

  return (
    <div className="h-full flex flex-col bg-[var(--bg-surface)] text-[var(--text-primary)] overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-hairline)] space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-editorial text-base font-medium">Story Encyclopedia</h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              Characters, places, languages, objects & live chapter mentions
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewForm((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Entry
          </button>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search characters, places, artifacts..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs focus:outline-none focus:border-[var(--ink-warm)]"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {WIKI_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                filter === f.id
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Quick Create Entry Form */}
        {showNewForm && (
          <form
            onSubmit={handleCreate}
            className="p-3.5 rounded-lg border border-[var(--ink-warm)]/40 bg-[var(--bg-canvas)] space-y-2.5"
          >
            <div className="flex items-center justify-between text-xs font-medium">
              <span>Add Encyclopedia Entry</span>
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Name (e.g., Beacon Point)"
                className="px-2.5 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs focus:outline-none"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as WikiCategory)}
                className="px-2.5 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs focus:outline-none"
              >
                <option value="character">Character</option>
                <option value="location">Location</option>
                <option value="language">Language</option>
                <option value="object">Object / Artifact</option>
                <option value="event">Historical Event</option>
                <option value="lore">World Lore</option>
              </select>
            </div>
            <input
              type="text"
              value={newSubtitle}
              onChange={(e) => setNewSubtitle(e.target.value)}
              placeholder="Role, era, or short tagline"
              className="w-full px-2.5 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs focus:outline-none"
            />
            <textarea
              rows={3}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Key facts, sensory details, or continuity notes..."
              className="w-full px-2.5 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs resize-none focus:outline-none"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-3 py-1.5 rounded-md bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium"
              >
                Save to Wiki
              </button>
            </div>
          </form>
        )}

        {/* Focused Reference Card */}
        {focusedCard && (
          <div className="p-4 rounded-[6px] border border-[var(--ink-warm)]/45 bg-[var(--bg-canvas)] space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                {focusedCard.imageUrl ? (
                  <img
                    src={focusedCard.imageUrl}
                    alt={focusedCard.title}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-lg object-cover shrink-0 border border-[var(--border-hairline)]"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-[var(--bg-elevated)] flex items-center justify-center shrink-0">
                    <User className="w-5 h-5 text-[var(--ink-warm)]" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-[11px] text-[var(--ink-warm)] capitalize">
                    {resolveWikiCategory(focusedCard)}
                  </div>
                  <h4 className="font-editorial text-base font-medium truncate">
                    {focusedCard.title}
                  </h4>
                  {focusedCard.subtitle && (
                    <p className="text-xs text-[var(--text-muted)] truncate">
                      {focusedCard.subtitle}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectCard(null)}
                aria-label="Close detail"
                className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {focusedCard.notes && (
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {focusedCard.notes}
              </p>
            )}

            {focusedCard.traits && focusedCard.traits.length > 0 && (
              <div className="text-[11px] text-[var(--text-muted)]">
                <span className="text-[var(--text-secondary)] font-medium">Traits: </span>
                {focusedCard.traits.join(' · ')}
              </div>
            )}

            {focusedCard.characterSheet && focusedCard.characterSheet.panels.length > 0 && (
              <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5">
                <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Character Sheet Facts
                </div>
                {focusedCard.characterSheet.panels
                  .filter((p) => p.kind === 'attributes')
                  .flatMap((p) => p.attributes || [])
                  .filter((a) => (a.fieldType === 'tags' ? (a.tags || []).length > 0 : a.value.trim()))
                  .slice(0, 6)
                  .map((attr) => (
                    <div
                      key={attr.id}
                      className="flex items-baseline justify-between gap-2 text-xs"
                    >
                      <span className="text-[var(--text-muted)]">{attr.label}</span>
                      <span className="text-[var(--text-primary)] font-medium text-right">
                        {attr.fieldType === 'tags' ? (attr.tags || []).join(', ') : attr.value}
                      </span>
                    </div>
                  ))}
              </div>
            )}

            {onOpenFullWikiCard && (
              <button
                type="button"
                onClick={() => onOpenFullWikiCard(focusedCard)}
                className="w-full py-1.5 px-3 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] inline-flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Full Sheet in Story Wiki
              </button>
            )}
          </div>
        )}

        {/* Mentioned in this Chapter */}
        {mentioned.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-warm)]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Detected in Active Chapter ({mentioned.length})</span>
            </div>
            <div className="space-y-1.5">
              {mentioned.map(({ card, count }) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onSelectCard(card.id)}
                  className={`w-full p-2.5 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 ${
                    focusedCardId === card.id
                      ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 hover:bg-[var(--bg-elevated)]/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                      {card.title}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">
                      {resolveWikiCategory(card)} · {card.subtitle || 'Wiki entry'}
                    </div>
                  </div>
                  <span className="text-[11px] font-mono-nums text-[var(--text-muted)] shrink-0">
                    {count}×
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* All Matching Wiki Entries */}
        <div className="space-y-2">
          <div className="text-[11px] font-medium text-[var(--text-muted)]">
            All Encyclopedia Entries ({filteredCards.length})
          </div>
          {filteredCards.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              No matching wiki entries.
            </div>
          ) : (
            <div className="space-y-1.5">
              {filteredCards.map((c) => {
                const cat = resolveWikiCategory(c);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCard(c.id)}
                    className={`w-full p-2.5 rounded-lg border text-left transition-colors flex items-center gap-2.5 ${
                      focusedCardId === c.id
                        ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]/50'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)] overflow-hidden flex items-center justify-center shrink-0">
                      {c.imageUrl ? (
                        <img
                          src={c.imageUrl}
                          alt={c.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : cat === 'location' ? (
                        <MapPin className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      ) : cat === 'language' ? (
                        <Globe2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      ) : cat === 'character' ? (
                        <User className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      ) : (
                        <BookOpen className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                        {c.title}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate capitalize">
                        {cat}
                        {c.subtitle ? ` · ${c.subtitle}` : ''}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
