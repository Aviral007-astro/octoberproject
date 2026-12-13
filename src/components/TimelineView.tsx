import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Calendar,
  Clock,
  GitCompare,
  MapPin,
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
      docFilter !== 'all'
        ? docMap.get(docFilter) || documents[0]
        : documents[0];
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

  const modes: { id: TimelineMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'chronological', label: 'Chronological', icon: Clock },
    { id: 'narrative', label: 'Narrative Order', icon: GitCompare },
    { id: 'spreadsheet', label: 'Spreadsheet', icon: Table2 },
    { id: 'relationships', label: 'Relationships', icon: Users },
  ];

  return (
    <div className="flex-1 h-full overflow-y-auto bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className={`mx-auto ${compact ? 'p-4 space-y-4' : 'max-w-7xl px-5 md:px-8 py-6 md:py-8 space-y-6'}`}>
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
          <div className="space-y-1">
            <h1 className={`font-editorial font-medium tracking-tight ${compact ? 'text-xl' : 'text-2xl md:text-3xl'}`}>
              Story Timeline
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Track chronological history, reader reveal order, inline plot tables, and cast co-appearances.
            </p>
          </div>

          {/* 4-Mode Switcher */}
          <div className="flex items-center gap-1 overflow-x-auto">
            {modes.map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap border transition-colors ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filters + Quick Add Event */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-3 items-center">
          <form
            onSubmit={handleCreateEvent}
            className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
          >
            <input
              type="text"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              placeholder="Date / Era"
              className="w-28 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
            />
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Add timeline event..."
              className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
            />
            <input
              type="text"
              value={newArc}
              onChange={(e) => setNewArc(e.target.value)}
              placeholder="Arc"
              className="w-28 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
            />
            {!compact && (
              <input
                type="text"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                placeholder="Location"
                className="w-32 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
              />
            )}
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Event</span>
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            {!defaultDocId && documents.length > 1 && (
              <select
                value={docFilter}
                onChange={(e) => setDocFilter(e.target.value)}
                aria-label="Filter by book"
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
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
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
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
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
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

        {/* Empty State */}
        {sortedEvents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 py-14 px-6 text-center space-y-2">
            <Calendar className="w-6 h-6 text-[var(--accent-primary)] mx-auto opacity-80" />
            <h2 className="font-editorial text-lg font-medium">No timeline events yet</h2>
            <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
              Add your first scene or historical event above to map chronological dates alongside narrative reveal order.
            </p>
          </div>
        ) : (
          <>
            {/* CHRONOLOGICAL & NARRATIVE VIEWS */}
            {(mode === 'chronological' || mode === 'narrative') && (
              <div className="space-y-3">
                {sortedEvents.map((ev, index) => {
                  const doc = ev.docId ? docMap.get(ev.docId) : undefined;
                  const sections = doc ? ensureManuscriptSections(doc) : [];
                  const linkedSec = sections.find((s) => s.id === ev.sectionId);
                  const orderField =
                    mode === 'narrative' ? 'readerOrder' : 'chronologicalOrder';
                  const isFlashback =
                    mode === 'narrative' && ev.readerOrder !== ev.chronologicalOrder;

                  return (
                    <article
                      key={ev.id}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-mono-nums font-semibold text-white shrink-0 mt-0.5"
                            style={{ backgroundColor: ev.accentHex || '#C25224' }}
                          >
                            {index + 1}
                          </div>
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <input
                                type="text"
                                value={ev.storyDate}
                                onChange={(e) =>
                                  onUpdateEvent({ ...ev, storyDate: e.target.value })
                                }
                                className="bg-transparent font-mono-nums font-medium text-[var(--accent-primary)] w-28 focus:outline-none"
                              />
                              <span className="px-2 py-0.5 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-muted)]">
                                {ev.arcLabel || 'Main Arc'}
                              </span>
                              {ev.locationName && (
                                <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                                  <MapPin className="w-3 h-3" />
                                  {ev.locationName}
                                </span>
                              )}
                              {isFlashback && (
                                <span className="text-[10px] font-medium text-[var(--accent-primary)]">
                                  Chrono #{ev.chronologicalOrder} · Reader #{ev.readerOrder}
                                </span>
                              )}
                            </div>

                            <input
                              type="text"
                              value={ev.title}
                              onChange={(e) => onUpdateEvent({ ...ev, title: e.target.value })}
                              className="w-full bg-transparent font-editorial text-lg font-medium text-[var(--text-primary)] focus:outline-none"
                            />

                            <textarea
                              rows={2}
                              value={ev.summary}
                              onChange={(e) => onUpdateEvent({ ...ev, summary: e.target.value })}
                              placeholder="What happens, what changes, and what the reader learns..."
                              className="w-full bg-transparent text-xs leading-relaxed text-[var(--text-secondary)] placeholder:text-[var(--text-muted)]/60 focus:outline-none resize-none"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => swapOrder(sortedEvents, index, -1, orderField)}
                            disabled={index === 0}
                            title="Move earlier"
                            className="p-1.5 rounded-lg border border-[var(--border-hairline)] disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => swapOrder(sortedEvents, index, 1, orderField)}
                            disabled={index === sortedEvents.length - 1}
                            title="Move later"
                            className="p-1.5 rounded-lg border border-[var(--border-hairline)] disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteEvent(ev.id)}
                            title="Delete event"
                            className="p-1.5 rounded-lg border border-[var(--border-hairline)] text-[#B9382C]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Footer: Linked Chapter + Cast Tags */}
                      <div className="pt-2.5 border-t border-[var(--border-hairline)]/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {characterCards.map((c) => {
                            const active = (ev.involvedCardIds || []).includes(c.id);
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => toggleCharacterOnEvent(ev, c.id)}
                                className={`px-2 py-0.5 rounded-full text-[11px] border transition-colors ${
                                  active
                                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] font-medium'
                                    : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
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
                            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>{linkedSec?.title || doc.title}</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* SPREADSHEET VIEW */}
            {mode === 'spreadsheet' && (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="py-2.5 px-3">Chrono</th>
                      <th className="py-2.5 px-3">Reader</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Event Title</th>
                      <th className="py-2.5 px-3">Arc</th>
                      <th className="py-2.5 px-3">Location</th>
                      <th className="py-2.5 px-3">Chapter</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]/60">
                    {sortedEvents.map((ev) => {
                      const doc = ev.docId ? docMap.get(ev.docId) : undefined;
                      const sections = doc ? ensureManuscriptSections(doc) : [];
                      return (
                        <tr key={ev.id} className="hover:bg-[var(--bg-canvas)]/60">
                          <td className="py-2 px-3 w-16">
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
                              className="w-14 px-1.5 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-nums"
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
                              className="w-14 px-1.5 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-nums"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={ev.storyDate}
                              onChange={(e) => onUpdateEvent({ ...ev, storyDate: e.target.value })}
                              className="w-28 bg-transparent focus:outline-none"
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
                              className="w-24 bg-transparent focus:outline-none"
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
                              className="w-28 bg-transparent focus:outline-none"
                            />
                          </td>
                          <td className="py-2 px-3">
                            {sections.length > 0 ? (
                              <select
                                value={ev.sectionId || ''}
                                onChange={(e) =>
                                  onUpdateEvent({ ...ev, sectionId: e.target.value || undefined })
                                }
                                className="px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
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
                          <td className="py-2 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => onDeleteEvent(ev.id)}
                              className="p-1 text-[#B9382C] hover:opacity-75"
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

            {/* RELATIONSHIPS & CAST CO-APPEARANCE MATRIX */}
            {mode === 'relationships' && (
              <div className="space-y-5">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
                  <h2 className="font-editorial text-base font-medium">
                    Cast Co-Appearances Across Timeline
                  </h2>
                  {coAppearances.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">
                      Tag two or more characters on timeline events to reveal where their paths cross.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {coAppearances.map((pair) => (
                        <div
                          key={`${pair.a.id}-${pair.b.id}`}
                          className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                            <span>
                              {pair.a.title} &amp; {pair.b.title}
                            </span>
                            <span className="font-mono-nums text-[var(--accent-primary)]">
                              {pair.events.length} shared
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {pair.events.map((e) => e.title).join(' · ')}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {characterCards.length > 0 && (
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)]">
                          <th className="py-2.5 px-3">Character</th>
                          {sortedEvents.map((ev, i) => (
                            <th key={ev.id} className="py-2.5 px-2 text-center font-mono-nums">
                              #{i + 1}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-hairline)]/60">
                        {characterCards.map((char) => (
                          <tr key={char.id}>
                            <td className="py-2 px-3 font-medium whitespace-nowrap">
                              {char.title}
                            </td>
                            {sortedEvents.map((ev) => {
                              const present = (ev.involvedCardIds || []).includes(char.id);
                              return (
                                <td key={ev.id} className="py-2 px-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => toggleCharacterOnEvent(ev, char.id)}
                                    title={`Toggle ${char.title} in ${ev.title}`}
                                    className={`w-5 h-5 rounded-full border transition-colors ${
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
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
