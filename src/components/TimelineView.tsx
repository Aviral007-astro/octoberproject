import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Clock,
  GitCompare,
  Plus,
  Table2,
  Trash2,
  Users,
} from 'lucide-react';
import { StoryCard, TimelineEvent, WritingDocument } from '../types';
import { ensureManuscriptSections } from '../utils/manuscriptUtils';

interface TimelineViewProps {
  documents: WritingDocument[];
  cards: StoryCard[];
  events: TimelineEvent[];
  defaultDocId?: string;
  compact?: boolean;
  onAddEvent: (ev: TimelineEvent) => void;
  onUpdateEvent: (ev: TimelineEvent) => void;
  onDeleteEvent: (id: string) => void;
  onOpenManuscriptSection?: (docId: string, sectionId?: string) => void;
}

type TimelineMode = 'chronological' | 'narrative' | 'spreadsheet' | 'relationships';

const ARC_COLORS = ['#C25224', '#3F5D47', '#D48A29', '#374757', '#6C4A58'];

export const TimelineView: React.FC<TimelineViewProps> = ({
  documents,
  cards,
  events,
  defaultDocId,
  compact = false,
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent,
  onOpenManuscriptSection,
}) => {
  const [mode, setMode] = useState<TimelineMode>('chronological');
  const [docFilter, setDocFilter] = useState<string>(defaultDocId || 'all');
  const [arcFilter, setArcFilter] = useState<string>('all');
  const [selectedCharacterId, setSelectedCharacterId] = useState<string>('all');

  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newArc, setNewArc] = useState('Main Arc');
  const [newLocation, setNewLocation] = useState('');

  const scopedEvents = useMemo(() => {
    return events.filter((ev) => {
      if (docFilter !== 'all' && ev.docId && ev.docId !== docFilter) return false;
      if (arcFilter !== 'all' && (ev.arcLabel || 'Main Arc') !== arcFilter) return false;
      if (
        selectedCharacterId !== 'all' &&
        !(ev.involvedCardIds || []).includes(selectedCharacterId)
      ) {
        return false;
      }
      return true;
    });
  }, [events, docFilter, arcFilter, selectedCharacterId]);

  const sortedEvents = useMemo(() => {
    const list = [...scopedEvents];
    if (mode === 'narrative') {
      return list.sort((a, b) => a.readerOrder - b.readerOrder);
    }
    return list.sort((a, b) => a.chronologicalOrder - b.chronologicalOrder);
  }, [scopedEvents, mode]);

  const arcs = useMemo(() => {
    const set = new Set<string>();
    events.forEach((ev) => set.add(ev.arcLabel || 'Main Arc'));
    return Array.from(set);
  }, [events]);

  const docMap = useMemo(() => {
    const map = new Map<string, WritingDocument>();
    documents.forEach((d) => map.set(d.id, d));
    return map;
  }, [documents]);

  const characterCards = useMemo(
    () => cards.filter((c) => c.cardType === 'character' || c.wikiCategory === 'character'),
    [cards]
  );

  const coAppearances = useMemo(() => {
    const pairCounts = new Map<string, { a: StoryCard; b: StoryCard; events: TimelineEvent[] }>();
    const cardById = new Map(cards.map((c) => [c.id, c]));
    for (const ev of scopedEvents) {
      const ids = Array.from(new Set(ev.involvedCardIds || []));
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const cardA = cardById.get(ids[i]);
          const cardB = cardById.get(ids[j]);
          if (!cardA || !cardB) continue;
          const key = [cardA.id, cardB.id].sort().join('::');
          const existing = pairCounts.get(key);
          if (existing) {
            existing.events.push(ev);
          } else {
            pairCounts.set(key, { a: cardA, b: cardB, events: [ev] });
          }
        }
      }
    }
    return Array.from(pairCounts.values()).sort((x, y) => y.events.length - x.events.length);
  }, [scopedEvents, cards]);

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const targetDoc =
      docFilter !== 'all' ? docMap.get(docFilter) || documents[0] : documents[0];
    const sections = targetDoc ? ensureManuscriptSections(targetDoc) : [];
    const nextOrder = events.length + 1;
    onAddEvent({
      id: `tl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      docId: targetDoc?.id || '',
      sectionId: sections[0]?.id,
      title,
      summary: '',
      storyDate: newDate.trim() || `Day ${nextOrder}`,
      chronologicalOrder: nextOrder,
      readerOrder: nextOrder,
      arcLabel: newArc.trim() || 'Main Arc',
      locationName: newLocation.trim() || undefined,
      involvedCardIds: [],
      accentHex: ARC_COLORS[arcs.length % ARC_COLORS.length],
      createdAt: Date.now(),
    });
    setNewTitle('');
    setNewDate('');
    setNewLocation('');
  };

  const swapOrder = (
    list: TimelineEvent[],
    index: number,
    delta: -1 | 1,
    field: 'chronologicalOrder' | 'readerOrder'
  ) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const current = list[index];
    const neighbor = list[targetIdx];
    const currentVal = current[field];
    const neighborVal = neighbor[field];
    onUpdateEvent({ ...current, [field]: neighborVal });
    onUpdateEvent({ ...neighbor, [field]: currentVal });
  };

  const toggleCharacterOnEvent = (ev: TimelineEvent, cardId: string) => {
    const exists = (ev.involvedCardIds || []).includes(cardId);
    const nextIds = exists
      ? (ev.involvedCardIds || []).filter((id) => id !== cardId)
      : [...(ev.involvedCardIds || []), cardId];
    onUpdateEvent({ ...ev, involvedCardIds: nextIds });
  };

  const modes: {
    id: TimelineMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'chronological', label: 'Chronological', icon: Clock },
    { id: 'narrative', label: 'Narrative Order', icon: GitCompare },
    { id: 'spreadsheet', label: 'Table', icon: Table2 },
    { id: 'relationships', label: 'Cast Matrix', icon: Users },
  ];

  return (
    <div className="flex-1 h-full overflow-y-auto bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div
        className={`mx-auto ${
          compact ? 'p-4 space-y-5' : 'max-w-5xl px-6 md:px-10 py-8 md:py-10 space-y-8'
        }`}
      >
        {/* Header + Underline Mode Switcher */}
        <header className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h1
                className={`font-editorial font-medium tracking-tight ${
                  compact ? 'text-xl' : 'text-3xl'
                }`}
              >
                Timeline
              </h1>
              <p className="text-xs text-[var(--text-muted)]">
                Chronological sequence, reader reveal order, and cast appearances.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!defaultDocId && documents.length > 1 && (
                <select
                  value={docFilter}
                  onChange={(e) => setDocFilter(e.target.value)}
                  aria-label="Filter by book"
                  className="px-2.5 py-1 rounded-[4px] border border-[var(--border-hairline)] bg-transparent text-xs text-[var(--text-secondary)] focus:outline-none"
                >
                  <option value="all">All Books</option>
                  {documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              )}
              {arcs.length > 1 && (
                <select
                  value={arcFilter}
                  onChange={(e) => setArcFilter(e.target.value)}
                  aria-label="Filter by arc"
                  className="px-2.5 py-1 rounded-[4px] border border-[var(--border-hairline)] bg-transparent text-xs text-[var(--text-secondary)] focus:outline-none"
                >
                  <option value="all">All Arcs</option>
                  {arcs.map((arc) => (
                    <option key={arc} value={arc}>
                      {arc}
                    </option>
                  ))}
                </select>
              )}
              {characterCards.length > 0 && (
                <select
                  value={selectedCharacterId}
                  onChange={(e) => setSelectedCharacterId(e.target.value)}
                  aria-label="Filter by character"
                  className="px-2.5 py-1 rounded-[4px] border border-[var(--border-hairline)] bg-transparent text-xs text-[var(--text-secondary)] focus:outline-none"
                >
                  <option value="all">All Cast</option>
                  {characterCards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <nav
            aria-label="Timeline views"
            className="flex items-center gap-6 overflow-x-auto border-b border-[var(--border-hairline)]"
          >
            {modes.map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`pb-2.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 -mb-px transition-colors ${
                    active
                      ? 'border-[var(--accent-primary)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </nav>
        </header>

        {/* Borderless Quick-Add Beat Row */}
        <form
          onSubmit={handleCreateEvent}
          className="flex flex-wrap items-center gap-2 pb-6 border-b border-[var(--border-hairline)]"
        >
          <input
            type="text"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            placeholder="Date / Era"
            aria-label="Event date or era"
            className="w-28 px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-transparent text-xs placeholder:text-[var(--text-muted)]/60 focus:outline-none focus:border-[var(--accent-primary)]"
          />
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add a scene or historical beat..."
            aria-label="New timeline event title"
            className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-transparent text-xs placeholder:text-[var(--text-muted)]/60 focus:outline-none focus:border-[var(--accent-primary)]"
          />
          <input
            type="text"
            value={newArc}
            onChange={(e) => setNewArc(e.target.value)}
            placeholder="Arc"
            aria-label="Story arc"
            className="w-28 px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-transparent text-xs placeholder:text-[var(--text-muted)]/60 focus:outline-none focus:border-[var(--accent-primary)]"
          />
          {!compact && (
            <input
              type="text"
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              placeholder="Location"
              aria-label="Event location"
              className="w-32 px-2.5 py-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-transparent text-xs placeholder:text-[var(--text-muted)]/60 focus:outline-none focus:border-[var(--accent-primary)]"
            />
          )}
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium inline-flex items-center gap-1 hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Event</span>
          </button>
        </form>

        {/* Empty State — Borderless */}
        {sortedEvents.length === 0 ? (
          <div className="py-12 space-y-1.5">
            <h2 className="font-editorial text-xl font-medium">No events yet</h2>
            <p className="text-xs text-[var(--text-muted)] max-w-md leading-relaxed">
              Add your first beat above to lay out dates alongside your chapters.
            </p>
          </div>
        ) : (
          <>
            {/* CONTINUOUS VERTICAL 1px LINE TIMELINE */}
            {(mode === 'chronological' || mode === 'narrative') && (
              <div className="pt-2 pb-12">
                {sortedEvents.map((ev, index) => {
                  const doc = ev.docId ? docMap.get(ev.docId) : undefined;
                  const sections = doc ? ensureManuscriptSections(doc) : [];
                  const linkedSec = sections.find((s) => s.id === ev.sectionId);
                  const orderField =
                    mode === 'narrative' ? 'readerOrder' : 'chronologicalOrder';
                  const isFlashback =
                    mode === 'narrative' && ev.readerOrder !== ev.chronologicalOrder;
                  const isLast = index === sortedEvents.length - 1;

                  return (
                    <article
                      key={ev.id}
                      className="group grid grid-cols-1 sm:grid-cols-[150px_1fr]"
                    >
                      {/* Left of the vertical line: Date, Arc & Location */}
                      <div className="sm:pr-6 sm:text-right pt-0.5 pb-1 sm:pb-10 space-y-0.5">
                        <input
                          type="text"
                          value={ev.storyDate}
                          onChange={(e) =>
                            onUpdateEvent({ ...ev, storyDate: e.target.value })
                          }
                          aria-label="Event date"
                          className="w-full sm:text-right bg-transparent font-mono-nums text-xs font-medium text-[var(--accent-primary)] focus:outline-none"
                        />
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {ev.arcLabel || 'Main Arc'}
                        </div>
                        {ev.locationName && (
                          <div className="text-[11px] text-[var(--text-muted)]/80 truncate">
                            {ev.locationName}
                          </div>
                        )}
                        {isFlashback && (
                          <div className="text-[10px] font-mono-nums text-[var(--text-muted)] pt-0.5">
                            Chrono #{ev.chronologicalOrder} · Reader #{ev.readerOrder}
                          </div>
                        )}
                      </div>

                      {/* Right of the continuous 1px vertical line */}
                      <div
                        className={`relative pl-6 border-l border-[var(--border-hairline)] space-y-2 ${
                          isLast ? 'pb-4' : 'pb-10'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="absolute -left-[4.5px] top-[9px] w-2 h-2 rounded-full ring-4 ring-[var(--bg-canvas)]"
                          style={{ backgroundColor: ev.accentHex || 'var(--accent-primary)' }}
                        />

                        <div className="flex items-start justify-between gap-3">
                          <input
                            type="text"
                            value={ev.title}
                            onChange={(e) => onUpdateEvent({ ...ev, title: e.target.value })}
                            aria-label="Event title"
                            className="flex-1 min-w-0 bg-transparent font-editorial text-xl font-medium text-[var(--text-primary)] leading-snug focus:outline-none"
                          />

                          <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => swapOrder(sortedEvents, index, -1, orderField)}
                              disabled={index === 0}
                              title="Move earlier"
                              className="p-1 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-25"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => swapOrder(sortedEvents, index, 1, orderField)}
                              disabled={index === sortedEvents.length - 1}
                              title="Move later"
                              className="p-1 rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-25"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteEvent(ev.id)}
                              title="Delete event"
                              className="p-1 rounded-[4px] text-[var(--text-muted)] hover:text-[#B9382C] hover:bg-[var(--bg-elevated)]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <textarea
                          rows={2}
                          value={ev.summary}
                          onChange={(e) => onUpdateEvent({ ...ev, summary: e.target.value })}
                          placeholder="What happens, what shifts, and what the reader learns..."
                          className="w-full bg-transparent text-sm leading-relaxed text-[var(--text-secondary)] placeholder:text-[var(--text-muted)]/55 focus:outline-none resize-none"
                        />

                        {(characterCards.length > 0 || (doc && onOpenManuscriptSection)) && (
                          <div className="pt-1 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                              {characterCards.map((c) => {
                                const active = (ev.involvedCardIds || []).includes(c.id);
                                return (
                                  <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => toggleCharacterOnEvent(ev, c.id)}
                                    className={`text-[11px] transition-colors ${
                                      active
                                        ? 'text-[var(--accent-primary)] font-medium underline underline-offset-4'
                                        : 'text-[var(--text-muted)]/70 hover:text-[var(--text-primary)]'
                                    }`}
                                  >
                                    {c.title}
                                  </button>
                                );
                              })}
                            </div>

                            {doc && onOpenManuscriptSection && (
                              <button
                                type="button"
                                onClick={() => onOpenManuscriptSection(doc.id, linkedSec?.id)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--accent-primary)]"
                              >
                                <BookOpen className="w-3 h-3" />
                                <span>{linkedSec?.title || doc.title}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* TABLE VIEW — Clean Hairline Rows */}
            {mode === 'spreadsheet' && (
              <div className="overflow-x-auto border-y border-[var(--border-hairline)]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="py-2.5 pr-3">Chrono</th>
                      <th className="py-2.5 px-3">Reader</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Event</th>
                      <th className="py-2.5 px-3">Arc</th>
                      <th className="py-2.5 px-3">Location</th>
                      <th className="py-2.5 px-3">Chapter</th>
                      <th className="py-2.5 pl-3 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]/60">
                    {sortedEvents.map((ev) => {
                      const doc = ev.docId ? docMap.get(ev.docId) : undefined;
                      const sections = doc ? ensureManuscriptSections(doc) : [];
                      return (
                        <tr key={ev.id} className="hover:bg-[var(--bg-elevated)]/40">
                          <td className="py-2 pr-3 w-16">
                            <input
                              type="number"
                              min={1}
                              value={ev.chronologicalOrder}
                              onChange={(e) =>
                                onUpdateEvent({
                                  ...ev,
                                  chronologicalOrder: Math.max(1, Number(e.target.value) || 1),
                                })
                              }
                              className="w-12 px-1.5 py-0.5 rounded-[4px] border border-[var(--border-hairline)] bg-transparent font-mono-nums"
                            />
                          </td>
                          <td className="py-2 px-3 w-16">
                            <input
                              type="number"
                              min={1}
                              value={ev.readerOrder}
                              onChange={(e) =>
                                onUpdateEvent({
                                  ...ev,
                                  readerOrder: Math.max(1, Number(e.target.value) || 1),
                                })
                              }
                              className="w-12 px-1.5 py-0.5 rounded-[4px] border border-[var(--border-hairline)] bg-transparent font-mono-nums"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={ev.storyDate}
                              onChange={(e) => onUpdateEvent({ ...ev, storyDate: e.target.value })}
                              className="w-28 bg-transparent font-mono-nums focus:outline-none"
                            />
                          </td>
                          <td className="py-2 px-3 font-medium">
                            <input
                              type="text"
                              value={ev.title}
                              onChange={(e) => onUpdateEvent({ ...ev, title: e.target.value })}
                              className="w-full min-w-[160px] bg-transparent focus:outline-none"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={ev.arcLabel}
                              onChange={(e) => onUpdateEvent({ ...ev, arcLabel: e.target.value })}
                              className="w-24 bg-transparent text-[var(--text-muted)] focus:outline-none focus:text-[var(--text-primary)]"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={ev.locationName || ''}
                              onChange={(e) =>
                                onUpdateEvent({ ...ev, locationName: e.target.value })
                              }
                              placeholder="—"
                              className="w-28 bg-transparent text-[var(--text-muted)] focus:outline-none focus:text-[var(--text-primary)]"
                            />
                          </td>
                          <td className="py-2 px-3">
                            {sections.length > 0 ? (
                              <select
                                value={ev.sectionId || ''}
                                onChange={(e) =>
                                  onUpdateEvent({ ...ev, sectionId: e.target.value || undefined })
                                }
                                className="px-2 py-0.5 rounded-[4px] border border-[var(--border-hairline)] bg-transparent text-xs"
                              >
                                <option value="">Unlinked</option>
                                {sections.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.title}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="text-[var(--text-muted)]">—</span>
                            )}
                          </td>
                          <td className="py-2 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() => onDeleteEvent(ev.id)}
                              aria-label={`Delete ${ev.title}`}
                              className="p-1 text-[var(--text-muted)] hover:text-[#B9382C]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* CAST MATRIX & CO-APPEARANCES — Borderless */}
            {mode === 'relationships' && (
              <div className="space-y-8">
                <section className="space-y-3">
                  <h2 className="font-editorial text-xl font-medium">
                    Cast Co-Appearances
                  </h2>
                  {coAppearances.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">
                      Mark two or more characters on timeline beats to see where their paths cross.
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                      {coAppearances.map((pair) => (
                        <div
                          key={`${pair.a.id}-${pair.b.id}`}
                          className="py-3 flex flex-wrap items-baseline justify-between gap-2"
                        >
                          <div className="text-sm font-medium text-[var(--text-primary)]">
                            {pair.a.title} &amp; {pair.b.title}
                            <span className="ml-2 text-xs font-normal text-[var(--text-muted)]">
                              {pair.events.map((e) => e.title).join(' · ')}
                            </span>
                          </div>
                          <span className="font-mono-nums text-xs text-[var(--accent-primary)]">
                            {pair.events.length} shared
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {characterCards.length > 0 && (
                  <section className="overflow-x-auto border-y border-[var(--border-hairline)]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)]">
                          <th className="py-2.5 pr-4">Character</th>
                          {sortedEvents.map((ev, i) => (
                            <th
                              key={ev.id}
                              title={ev.title}
                              className="py-2.5 px-2 text-center font-mono-nums"
                            >
                              #{i + 1}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-hairline)]/60">
                        {characterCards.map((char) => (
                          <tr key={char.id}>
                            <td className="py-2.5 pr-4 font-medium whitespace-nowrap">
                              {char.title}
                            </td>
                            {sortedEvents.map((ev) => {
                              const present = (ev.involvedCardIds || []).includes(char.id);
                              return (
                                <td key={ev.id} className="py-2.5 px-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => toggleCharacterOnEvent(ev, char.id)}
                                    title={`Toggle ${char.title} in ${ev.title}`}
                                    className={`w-4 h-4 rounded-[2px] border transition-colors ${
                                      present
                                        ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)]'
                                        : 'border-[var(--border-hairline)] hover:border-[var(--accent-primary)]'
                                    }`}
                                  />
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
