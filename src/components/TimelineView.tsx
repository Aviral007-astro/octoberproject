import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Calendar,
  Clock,
  Columns,
  Filter,
  GitBranch,
  Lock,
  MapPin,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Search,
  Star,
  Table2,
  Trash2,
  Unlock,
  UserRound,
  Users,
  X,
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
  onOpenManuscriptSection: (docId: string, sectionId?: string) => void;
}

type TimelinePerspective = 'timeline' | 'spreadsheet' | 'narrative' | 'relationship';

const ARC_COLORS = ['#E5A93B', '#60A5FA', '#C85A32', '#8FB996', '#A78BFA', '#E29CA7'];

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
  const [selectedDocId, setSelectedDocId] = useState<string>(
    defaultDocId ||
      documents.find((d) => d.id === 'doc-lighthouse-novel')?.id ||
      documents[0]?.id ||
      ''
  );
  const [perspective, setPerspective] = useState<TimelinePerspective>(
    compact ? 'narrative' : 'timeline'
  );
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [showInspector, setShowInspector] = useState<boolean>(false);
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCharacterId, setFilterCharacterId] = useState<string>('all');
  const [filterArc, setFilterArc] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  // Inspector add inputs
  const [newArcDraft, setNewArcDraft] = useState('');

  // Add event modal form
  const [title, setTitle] = useState('');
  const [storyDate, setStoryDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [durationLabel, setDurationLabel] = useState('');
  const [isSpanning, setIsSpanning] = useState(false);
  const [summary, setSummary] = useState('');
  const [arcLabel, setArcLabel] = useState('Main Arc');
  const [locationName, setLocationName] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [accentHex, setAccentHex] = useState('#E5A93B');

  const activeDoc = useMemo(
    () => documents.find((d) => d.id === selectedDocId) || documents[0] || null,
    [documents, selectedDocId]
  );

  const docSections = useMemo(
    () => (activeDoc ? ensureManuscriptSections(activeDoc) : []),
    [activeDoc]
  );

  const docEvents = useMemo(
    () => events.filter((e) => !activeDoc || e.docId === activeDoc.id),
    [activeDoc, events]
  );

  const allArcs = useMemo(() => {
    const set = new Set<string>();
    docEvents.forEach((ev) => {
      if (ev.arcLabel) set.add(ev.arcLabel);
      (ev.storyArcs || []).forEach((a) => set.add(a));
    });
    return Array.from(set);
  }, [docEvents]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return docEvents.filter((ev) => {
      const matchesQ =
        !q ||
        ev.title.toLowerCase().includes(q) ||
        ev.summary.toLowerCase().includes(q) ||
        ev.storyDate.toLowerCase().includes(q) ||
        (ev.locationName || '').toLowerCase().includes(q);
      const matchesChar =
        filterCharacterId === 'all' ||
        ev.involvedCardIds.includes(filterCharacterId) ||
        (ev.observerCardIds || []).includes(filterCharacterId);
      const evArcs = ev.storyArcs && ev.storyArcs.length > 0 ? ev.storyArcs : [ev.arcLabel];
      const matchesArc = filterArc === 'all' || evArcs.includes(filterArc);
      return matchesQ && matchesChar && matchesArc;
    });
  }, [docEvents, filterArc, filterCharacterId, searchQuery]);

  const chronoSorted = useMemo(
    () => [...filteredEvents].sort((a, b) => a.chronologicalOrder - b.chronologicalOrder),
    [filteredEvents]
  );

  const readerSorted = useMemo(
    () => [...filteredEvents].sort((a, b) => a.readerOrder - b.readerOrder),
    [filteredEvents]
  );

  const selectedEvent = useMemo(() => {
    if (selectedEventId) {
      const match = docEvents.find((e) => e.id === selectedEventId);
      if (match) return match;
    }
    return chronoSorted[0] || docEvents[0] || null;
  }, [chronoSorted, docEvents, selectedEventId]);

  const swapOrder = (
    list: TimelineEvent[],
    idx: number,
    delta: -1 | 1,
    field: 'chronologicalOrder' | 'readerOrder'
  ) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const a = list[idx];
    const b = list[targetIdx];
    const valA = a[field];
    const valB = b[field];
    onUpdateEvent({ ...a, [field]: valB });
    onUpdateEvent({ ...b, [field]: valA });
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !activeDoc) return;
    const nextOrder = docEvents.length + 1;
    const primaryArc = arcLabel.trim() || 'Main Arc';
    const created: TimelineEvent = {
      id: `tl-${Date.now()}`,
      docId: activeDoc.id,
      sectionId: sectionId || docSections[0]?.id,
      title: title.trim(),
      summary: summary.trim(),
      storyDate: storyDate.trim() || `Day ${nextOrder}`,
      endDate: endDate.trim() || storyDate.trim() || `Day ${nextOrder}`,
      durationLabel: durationLabel.trim() || (isSpanning ? '2 days' : 'Instant'),
      isSpanning,
      ongoing: false,
      locked: false,
      chronologicalOrder: nextOrder,
      readerOrder: nextOrder,
      arcLabel: primaryArc,
      storyArcs: [primaryArc],
      involvedCardIds: selectedCardIds,
      observerCardIds: [],
      locationName: locationName.trim() || undefined,
      accentHex,
      createdAt: Date.now(),
    };
    onAddEvent(created);
    setSelectedEventId(created.id);
    setTitle('');
    setStoryDate('');
    setEndDate('');
    setDurationLabel('');
    setIsSpanning(false);
    setSummary('');
    setLocationName('');
    setSelectedCardIds([]);
    setShowAddModal(false);
  };

  const getEventArcs = (ev: TimelineEvent) =>
    ev.storyArcs && ev.storyArcs.length > 0 ? ev.storyArcs : ev.arcLabel ? [ev.arcLabel] : [];

  const renderNarrativeColumn = (
    list: TimelineEvent[],
    field: 'chronologicalOrder' | 'readerOrder',
    heading: string,
    subtitle: string
  ) => (
    <div className="space-y-3 min-w-0">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
        <div>
          <h3 className="font-editorial text-base font-medium text-[var(--text-primary)]">
            {heading}
          </h3>
          <p className="text-[11px] text-[var(--text-muted)]">{subtitle}</p>
        </div>
        <span className="text-[11px] font-mono-nums text-[var(--text-muted)]">
          {list.length} events
        </span>
      </div>

      {list.length === 0 ? (
        <div className="py-10 text-center border border-dashed border-[var(--border-hairline)] rounded-lg text-xs text-[var(--text-muted)]">
          No events match your active filters.
        </div>
      ) : (
        <div className="space-y-2.5">
          {list.map((ev, idx) => {
            const linkedSection = docSections.find((s) => s.id === ev.sectionId);
            const involved = cards.filter((c) => ev.involvedCardIds.includes(c.id));
            const isSelected = selectedEvent?.id === ev.id;
            const orderShift =
              ev.chronologicalOrder !== ev.readerOrder
                ? field === 'chronologicalOrder'
                  ? `Revealed #${ev.readerOrder} to reader`
                  : `Occurred #${ev.chronologicalOrder} in world`
                : null;

            return (
              <div
                key={`${field}-${ev.id}`}
                onClick={() => {
                  setSelectedEventId(ev.id);
                  if (!compact) setShowInspector(true);
                }}
                className={`p-3.5 rounded-lg border cursor-pointer transition-colors space-y-2 ${
                  isSelected
                    ? 'border-[var(--ink-warm)] bg-[var(--bg-surface)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 hover:border-[var(--text-muted)]/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] flex-wrap">
                      <span
                        className="font-mono-nums font-semibold"
                        style={{ color: ev.accentHex }}
                      >
                        #{idx + 1}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ev.storyDate}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ev.arcLabel}</span>
                      {orderShift && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--ink-warm)]">{orderShift}</span>
                        </>
                      )}
                    </div>
                    <h4 className="font-editorial text-[15px] font-medium text-[var(--text-primary)] mt-1">
                      {ev.title}
                    </h4>
                  </div>

                  <div
                    className="flex items-center gap-0.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => swapOrder(list, idx, -1, field)}
                      title="Move earlier"
                      className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === list.length - 1}
                      onClick={() => swapOrder(list, idx, 1, field)}
                      title="Move later"
                      className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEvent(ev.id)}
                      title="Delete event"
                      className="p-1 rounded text-[var(--text-muted)] hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {ev.summary && (
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {ev.summary}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-hairline)]/60 text-[11px] text-[var(--text-muted)]">
                  <div className="flex flex-wrap items-center gap-3">
                    {ev.locationName && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {ev.locationName}
                      </span>
                    )}
                    {involved.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {involved.map((c) => c.title).join(', ')}
                      </span>
                    )}
                  </div>

                  {activeDoc && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenManuscriptSection(activeDoc.id, ev.sectionId);
                      }}
                      className="inline-flex items-center gap-1 text-[var(--ink-warm)] hover:underline font-medium whitespace-nowrap"
                    >
                      <BookOpen className="w-3 h-3" />
                      {linkedSection ? linkedSection.title : 'Open Manuscript'}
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

  return (
    <div className="flex-1 h-full flex flex-col overflow-hidden bg-[var(--bg-canvas)]">
      {/* Top Perspective Switcher Bar (Aeon-inspired multi-view navigation, October editorial polish) */}
      <header className="px-5 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-sidebar)]/90 backdrop-blur-md flex flex-wrap items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <h1 className="font-editorial text-xl font-medium tracking-tight text-[var(--text-primary)]">
              Story Timeline
            </h1>
            <span className="text-xs font-mono-nums text-[var(--text-muted)]">
              {filteredEvents.length} {filteredEvents.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            {(
              [
                { id: 'timeline', label: 'Timeline', icon: Calendar },
                { id: 'spreadsheet', label: 'Spreadsheet', icon: Table2 },
                { id: 'narrative', label: 'Narrative', icon: Columns },
                ...(!compact
                  ? [{ id: 'relationship', label: 'Relationships', icon: GitBranch }]
                  : []),
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = perspective === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPerspective(tab.id as TimelinePerspective)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[var(--ink-warm)]' : ''}`} />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!compact && documents.length > 0 && (
            <select
              value={activeDoc?.id || ''}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] focus:outline-none max-w-[200px] truncate"
            >
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-3.5 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Event
          </button>

          {!compact && (
            <button
              type="button"
              onClick={() => setShowInspector((v) => !v)}
              title={showInspector ? 'Hide Event Inspector' : 'Show Event Inspector'}
              className="p-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              {showInspector ? (
                <PanelRightClose className="w-4 h-4" />
              ) : (
                <PanelRightOpen className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </header>

      {/* Optional Search / Filter Bar */}
      {(showSearchBar || showFilters) && (
        <div className="px-5 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center gap-3 shrink-0">
          {showSearchBar && (
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search events, dates, locations..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--ink-warm)]"
              />
            </div>
          )}

          {showFilters && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={filterCharacterId}
                onChange={(e) => setFilterCharacterId(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none"
              >
                <option value="all">All Characters &amp; Places</option>
                {cards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>

              <select
                value={filterArc}
                onChange={(e) => setFilterArc(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none"
              >
                <option value="all">All Story Arcs</option>
                {allArcs.map((arc) => (
                  <option key={arc} value={arc}>
                    {arc}
                  </option>
                ))}
              </select>

              {(filterCharacterId !== 'all' || filterArc !== 'all' || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterCharacterId('all');
                    setFilterArc('all');
                    setSearchQuery('');
                  }}
                  className="text-[11px] font-medium text-[var(--ink-warm)] hover:underline"
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Main Body: Left Tool Rail + Central Workspace + Right Event Inspector */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Compact Vertical Tool Rail (Aeon Timeline inspired) */}
        {!compact && (
          <aside className="w-12 shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-sidebar)]/80 flex flex-col items-center py-3 gap-2">
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              title="Add new event"
              className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--ink-warm)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowSearchBar((v) => !v)}
              title="Search timeline"
              className={`p-2 rounded-lg transition-colors ${
                showSearchBar
                  ? 'bg-[var(--bg-elevated)] text-[var(--ink-warm)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              title="Filter by character or story arc"
              className={`p-2 rounded-lg transition-colors ${
                showFilters || filterCharacterId !== 'all' || filterArc !== 'all'
                  ? 'bg-[var(--bg-elevated)] text-[var(--ink-warm)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Filter className="w-4 h-4" />
            </button>

            <div className="w-6 h-px bg-[var(--border-hairline)] my-1" />

            <button
              type="button"
              onClick={() => setPerspective('timeline')}
              title="Chronological Timeline"
              className={`p-2 rounded-lg transition-colors ${
                perspective === 'timeline'
                  ? 'bg-[var(--bg-elevated)] text-[var(--ink-warm)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Clock className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPerspective('relationship')}
              title="Character & Arc Relationships"
              className={`p-2 rounded-lg transition-colors ${
                perspective === 'relationship'
                  ? 'bg-[var(--bg-elevated)] text-[var(--ink-warm)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <UserRound className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPerspective('spreadsheet')}
              title="Event Spreadsheet"
              className={`p-2 rounded-lg transition-colors ${
                perspective === 'spreadsheet'
                  ? 'bg-[var(--bg-elevated)] text-[var(--ink-warm)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Table2 className="w-4 h-4" />
            </button>
          </aside>
        )}

        {/* Central View Area */}
        <div className="flex-1 min-w-0 overflow-auto">
          {perspective === 'timeline' && (
            <div className="min-w-[780px] h-full flex flex-col">
              {/* Chronological Ruler Header */}
              <div className="sticky top-0 z-10 grid border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-sm"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(4, chronoSorted.length)}, minmax(220px, 1fr))`,
                }}
              >
                {chronoSorted.length === 0 ? (
                  <div className="px-5 py-3 text-xs text-[var(--text-muted)]">
                    Timeline Ruler
                  </div>
                ) : (
                  chronoSorted.map((ev, idx) => (
                    <div
                      key={`ruler-${ev.id}`}
                      className="px-4 py-2.5 border-r border-[var(--border-hairline)]/60 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                        {ev.storyDate}
                      </span>
                      <span className="text-[10px] font-mono-nums text-[var(--text-muted)] shrink-0">
                        Beat {idx + 1}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {/* Chronological Swimlane Tracks with Diamond Milestones & Duration Bars */}
              <div className="relative flex-1 p-5 space-y-4">
                {chronoSorted.length === 0 ? (
                  <div className="py-16 text-center space-y-2">
                    <p className="font-editorial text-lg text-[var(--text-primary)]">
                      No timeline events yet
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Add your first story beat, historical milestone, or flashback to map your narrative.
                    </p>
                  </div>
                ) : (
                  chronoSorted.map((ev, idx) => {
                    const isSelected = selectedEvent?.id === ev.id;
                    const involved = cards.filter((c) => ev.involvedCardIds.includes(c.id));
                    const arcs = getEventArcs(ev);
                    const linkedSection = docSections.find((s) => s.id === ev.sectionId);
                    const totalCols = Math.max(4, chronoSorted.length);
                    const leftPercent = Math.min(72, (idx / totalCols) * 100);

                    return (
                      <div
                        key={ev.id}
                        className="relative"
                        style={{ paddingLeft: `${leftPercent * 0.55}%` }}
                      >
                        <div
                          onClick={() => {
                            setSelectedEventId(ev.id);
                            if (!compact) setShowInspector(true);
                          }}
                          className={`max-w-lg rounded-xl border p-4 cursor-pointer transition-all space-y-2 ${
                            isSelected
                              ? 'border-[var(--ink-warm)] bg-[var(--bg-surface)] shadow-lg'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]/75 hover:border-[var(--text-muted)]/60'
                          }`}
                        >
                          {/* Diamond Milestone Marker OR Spanning Duration Bar (Aeon Signature) */}
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {ev.isSpanning ? (
                                <span
                                  className="h-2.5 w-14 rounded-sm shrink-0"
                                  style={{ backgroundColor: ev.accentHex }}
                                  title="Spanning duration event"
                                />
                              ) : (
                                <span
                                  className="w-3 h-3 rotate-45 rounded-[2px] shrink-0"
                                  style={{ backgroundColor: ev.accentHex }}
                                  title="Point milestone"
                                />
                              )}
                              <h3 className="font-editorial text-[15px] font-medium text-[var(--text-primary)] leading-snug truncate">
                                {ev.title}
                              </h3>
                            </div>

                            {ev.locked && (
                              <Lock className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                            )}
                          </div>

                          {/* Date, Duration & Narrative Shift */}
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono-nums text-[var(--text-muted)]">
                            <span>
                              {ev.storyDate}
                              {ev.endDate && ev.endDate !== ev.storyDate ? ` → ${ev.endDate}` : ''}
                            </span>
                            {ev.durationLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{ev.durationLabel}</span>
                              </>
                            )}
                            {ev.chronologicalOrder !== ev.readerOrder && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[var(--ink-warm)]">
                                  Reader reveal #{ev.readerOrder}
                                </span>
                              </>
                            )}
                          </div>

                          {/* Clean Unboxed Participants & Story Arcs Metadata */}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                            {involved.length > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <UserRound className="w-3 h-3 text-[var(--text-muted)]" />
                                {involved.map((c) => c.title).join(', ')}
                              </span>
                            )}
                            {arcs.length > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <Star className="w-3 h-3" style={{ color: ev.accentHex }} />
                                {arcs.join(' · ')}
                              </span>
                            )}
                            {ev.locationName && (
                              <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                                <MapPin className="w-3 h-3" />
                                {ev.locationName}
                              </span>
                            )}
                          </div>

                          {ev.summary && (
                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                              {ev.summary}
                            </p>
                          )}

                          {linkedSection && activeDoc && (
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenManuscriptSection(activeDoc.id, ev.sectionId);
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ink-warm)] hover:underline"
                              >
                                <BookOpen className="w-3 h-3" />
                                {linkedSection.title}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {perspective === 'spreadsheet' && (
            <div className="p-6">
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)]">
                      <th className="py-3 px-4 font-medium">Chrono</th>
                      <th className="py-3 px-4 font-medium">Reveal</th>
                      <th className="py-3 px-4 font-medium">Event</th>
                      <th className="py-3 px-4 font-medium">Start</th>
                      <th className="py-3 px-4 font-medium">Duration</th>
                      <th className="py-3 px-4 font-medium">Story Arc</th>
                      <th className="py-3 px-4 font-medium">Characters</th>
                      <th className="py-3 px-4 font-medium">Location</th>
                      <th className="py-3 px-4 font-medium text-right">Chapter</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]/60">
                    {chronoSorted.map((ev) => {
                      const involved = cards.filter((c) => ev.involvedCardIds.includes(c.id));
                      const linkedSection = docSections.find((s) => s.id === ev.sectionId);
                      const isSelected = selectedEvent?.id === ev.id;
                      return (
                        <tr
                          key={ev.id}
                          onClick={() => setSelectedEventId(ev.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[var(--bg-elevated)]/70'
                              : 'hover:bg-[var(--bg-elevated)]/35'
                          }`}
                        >
                          <td className="py-3 px-4 font-mono-nums font-semibold" style={{ color: ev.accentHex }}>
                            #{ev.chronologicalOrder}
                          </td>
                          <td className="py-3 px-4 font-mono-nums text-[var(--text-secondary)]">
                            #{ev.readerOrder}
                          </td>
                          <td className="py-3 px-4 font-medium text-[var(--text-primary)]">
                            {ev.title}
                          </td>
                          <td className="py-3 px-4 font-mono-nums text-[var(--text-secondary)] whitespace-nowrap">
                            {ev.storyDate}
                          </td>
                          <td className="py-3 px-4 font-mono-nums text-[var(--text-muted)] whitespace-nowrap">
                            {ev.durationLabel || 'Instant'}
                          </td>
                          <td className="py-3 px-4 text-[var(--text-secondary)]">
                            {getEventArcs(ev).join(', ')}
                          </td>
                          <td className="py-3 px-4 text-[var(--text-secondary)]">
                            {involved.map((c) => c.title).join(', ') || '—'}
                          </td>
                          <td className="py-3 px-4 text-[var(--text-muted)]">
                            {ev.locationName || '—'}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {activeDoc && linkedSection ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenManuscriptSection(activeDoc.id, ev.sectionId);
                                }}
                                className="text-[var(--ink-warm)] hover:underline font-medium"
                              >
                                {linkedSection.title}
                              </button>
                            ) : (
                              <span className="text-[var(--text-muted)]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {perspective === 'narrative' && (
            <div className="p-6">
              <div className={`grid grid-cols-1 ${compact ? '' : 'lg:grid-cols-2'} gap-6 items-start`}>
                {renderNarrativeColumn(
                  chronoSorted,
                  'chronologicalOrder',
                  'Chronological World Order',
                  'True sequence of history from earliest backstory to final scene'
                )}
                {renderNarrativeColumn(
                  readerSorted,
                  'readerOrder',
                  'Reader Discovery Order',
                  'How chapters reveal clues, flashbacks, and turning points to readers'
                )}
              </div>
            </div>
          )}

          {perspective === 'relationship' && (
            <div className="p-6 space-y-6">
              <div className="space-y-1">
                <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
                  Character &amp; Story Arc Relationships
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  See how characters, locations, and story threads intersect across your manuscript timeline.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {cards.map((card) => {
                  const participantEvents = docEvents.filter((ev) =>
                    ev.involvedCardIds.includes(card.id)
                  );
                  const observerEvents = docEvents.filter((ev) =>
                    (ev.observerCardIds || []).includes(card.id)
                  );
                  const linkedArcs = Array.from(
                    new Set(
                      [...participantEvents, ...observerEvents].flatMap((ev) => getEventArcs(ev))
                    )
                  );

                  return (
                    <div
                      key={card.id}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-editorial text-base font-medium text-[var(--text-primary)]">
                            {card.title}
                          </h3>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {card.subtitle || card.cardType}
                          </p>
                        </div>
                        <span className="text-[11px] font-mono-nums text-[var(--text-muted)]">
                          {participantEvents.length + observerEvents.length} beats
                        </span>
                      </div>

                      {linkedArcs.length > 0 && (
                        <p className="text-xs text-[var(--ink-warm)]">
                          Arcs: {linkedArcs.join(' · ')}
                        </p>
                      )}

                      <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]/60">
                        {participantEvents.length === 0 && observerEvents.length === 0 ? (
                          <p className="text-xs text-[var(--text-muted)]">
                            Not yet assigned to any timeline events.
                          </p>
                        ) : (
                          <>
                            {participantEvents.map((ev) => (
                              <button
                                key={`p-${ev.id}`}
                                type="button"
                                onClick={() => {
                                  setSelectedEventId(ev.id);
                                  setShowInspector(true);
                                }}
                                className="w-full flex items-center justify-between gap-2 text-left text-xs py-1 hover:text-[var(--ink-warm)] transition-colors"
                              >
                                <span className="truncate text-[var(--text-primary)]">
                                  ◆ {ev.title}
                                </span>
                                <span className="text-[11px] font-mono-nums text-[var(--text-muted)] shrink-0">
                                  Participant · {ev.storyDate}
                                </span>
                              </button>
                            ))}
                            {observerEvents.map((ev) => (
                              <button
                                key={`o-${ev.id}`}
                                type="button"
                                onClick={() => {
                                  setSelectedEventId(ev.id);
                                  setShowInspector(true);
                                }}
                                className="w-full flex items-center justify-between gap-2 text-left text-xs py-1 hover:text-[var(--ink-warm)] transition-colors"
                              >
                                <span className="truncate text-[var(--text-secondary)]">
                                  ◇ {ev.title}
                                </span>
                                <span className="text-[11px] font-mono-nums text-[var(--text-muted)] shrink-0">
                                  Observer · {ev.storyDate}
                                </span>
                              </button>
                            ))}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Event Inspector Panel (Aeon Timeline inspired, warm October styling) */}
        {!compact && showInspector && selectedEvent && (
          <aside className="w-[310px] shrink-0 border-l border-[var(--border-hairline)] bg-[var(--bg-sidebar)]/95 overflow-y-auto p-4 space-y-5">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-[11px] font-mono-nums text-[var(--ink-warm)]">
                  Event Inspector
                </p>
                <input
                  type="text"
                  value={selectedEvent.title}
                  onChange={(e) =>
                    onUpdateEvent({ ...selectedEvent, title: e.target.value })
                  }
                  className="w-full bg-transparent font-editorial text-base font-medium text-[var(--text-primary)] focus:outline-none border-b border-transparent focus:border-[var(--ink-warm)] pb-0.5"
                />
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onDeleteEvent(selectedEvent.id)}
                  title="Delete event"
                  className="p-1.5 rounded text-[var(--text-muted)] hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowInspector(false)}
                  title="Close inspector"
                  className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Timing & Dates */}
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                Date &amp; Duration
              </p>

              <div className="grid grid-cols-3 items-center gap-2 text-xs">
                <span className="text-[var(--text-muted)]">Start</span>
                <input
                  type="text"
                  value={selectedEvent.storyDate}
                  onChange={(e) =>
                    onUpdateEvent({ ...selectedEvent, storyDate: e.target.value })
                  }
                  className="col-span-2 px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--ink-warm)]"
                />
              </div>

              <div className="grid grid-cols-3 items-center gap-2 text-xs">
                <span className="text-[var(--text-muted)]">End</span>
                <input
                  type="text"
                  value={selectedEvent.endDate || ''}
                  onChange={(e) =>
                    onUpdateEvent({ ...selectedEvent, endDate: e.target.value })
                  }
                  placeholder="Same as start"
                  className="col-span-2 px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--ink-warm)]"
                />
              </div>

              <div className="grid grid-cols-3 items-center gap-2 text-xs">
                <span className="text-[var(--text-muted)]">Duration</span>
                <input
                  type="text"
                  value={selectedEvent.durationLabel || ''}
                  onChange={(e) =>
                    onUpdateEvent({ ...selectedEvent, durationLabel: e.target.value })
                  }
                  placeholder="e.g., 2 hours"
                  className="col-span-2 px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--ink-warm)]"
                />
              </div>

              <div className="flex items-center justify-between pt-1 text-xs text-[var(--text-secondary)]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedEvent.isSpanning)}
                    onChange={(e) =>
                      onUpdateEvent({ ...selectedEvent, isSpanning: e.target.checked })
                    }
                  />
                  <span>Spanning bar</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedEvent.ongoing)}
                    onChange={(e) =>
                      onUpdateEvent({ ...selectedEvent, ongoing: e.target.checked })
                    }
                  />
                  <span>Ongoing</span>
                </label>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateEvent({ ...selectedEvent, locked: !selectedEvent.locked })
                  }
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {selectedEvent.locked ? (
                    <>
                      <Lock className="w-3 h-3 text-[var(--ink-warm)]" /> Locked
                    </>
                  ) : (
                    <>
                      <Unlock className="w-3 h-3" /> Unlocked
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Narrative Link & Summary */}
            <div className="space-y-2.5 pt-3 border-t border-[var(--border-hairline)]">
              <p className="text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                Narrative &amp; Scene
              </p>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--text-muted)]">World Order #</span>
                  <input
                    type="number"
                    min={1}
                    value={selectedEvent.chronologicalOrder}
                    onChange={(e) =>
                      onUpdateEvent({
                        ...selectedEvent,
                        chronologicalOrder: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-nums text-xs text-[var(--text-primary)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--text-muted)]">Reader Order #</span>
                  <input
                    type="number"
                    min={1}
                    value={selectedEvent.readerOrder}
                    onChange={(e) =>
                      onUpdateEvent({
                        ...selectedEvent,
                        readerOrder: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-nums text-xs text-[var(--text-primary)]"
                  />
                </label>
              </div>

              <input
                type="text"
                value={selectedEvent.locationName || ''}
                onChange={(e) =>
                  onUpdateEvent({ ...selectedEvent, locationName: e.target.value })
                }
                placeholder="Location..."
                className="w-full px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none"
              />

              <select
                value={selectedEvent.sectionId || ''}
                onChange={(e) =>
                  onUpdateEvent({ ...selectedEvent, sectionId: e.target.value || undefined })
                }
                className="w-full px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none"
              >
                <option value="">Link to manuscript chapter...</option>
                {docSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>

              <textarea
                rows={3}
                value={selectedEvent.summary}
                onChange={(e) =>
                  onUpdateEvent({ ...selectedEvent, summary: e.target.value })
                }
                placeholder="Event summary & stakes..."
                className="w-full px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-secondary)] leading-relaxed resize-none focus:outline-none"
              />

              {activeDoc && selectedEvent.sectionId && (
                <button
                  type="button"
                  onClick={() => onOpenManuscriptSection(activeDoc.id, selectedEvent.sectionId)}
                  className="w-full py-1.5 rounded-lg border border-[var(--ink-warm)]/50 text-xs font-medium text-[var(--ink-warm)] hover:bg-[var(--ink-warm)]/10 transition-colors"
                >
                  Open Linked Chapter in Editor
                </button>
              )}
            </div>

            {/* Participants, Observers & Story Arcs (Aeon Signature Inspector) */}
            <div className="space-y-3.5 pt-3 border-t border-[var(--border-hairline)]">
              <p className="text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                {selectedEvent.involvedCardIds.length} Participants, {getEventArcs(selectedEvent).length} Arcs
              </p>

              {/* Participants */}
              <div className="space-y-1.5">
                <span className="text-[11px] text-[var(--text-muted)]">Participant</span>
                <div className="space-y-1">
                  {selectedEvent.involvedCardIds.map((cid) => {
                    const card = cards.find((c) => c.id === cid);
                    if (!card) return null;
                    return (
                      <div
                        key={cid}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)]/60 text-xs"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)] truncate">
                          <UserRound className="w-3 h-3" style={{ color: card.accentHex }} />
                          {card.title}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateEvent({
                              ...selectedEvent,
                              involvedCardIds: selectedEvent.involvedCardIds.filter(
                                (id) => id !== cid
                              ),
                            })
                          }
                          className="text-[var(--text-muted)] hover:text-red-400"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                  <select
                    value=""
                    onChange={(e) => {
                      const cid = e.target.value;
                      if (!cid || selectedEvent.involvedCardIds.includes(cid)) return;
                      onUpdateEvent({
                        ...selectedEvent,
                        involvedCardIds: [...selectedEvent.involvedCardIds, cid],
                      });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-md border border-dashed border-[var(--border-hairline)] bg-transparent text-[11px] text-[var(--text-muted)] focus:outline-none"
                  >
                    <option value="">+ Add Participant...</option>
                    {cards
                      .filter((c) => !selectedEvent.involvedCardIds.includes(c.id))
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Observers */}
              <div className="space-y-1.5">
                <span className="text-[11px] text-[var(--text-muted)]">Observer</span>
                <div className="space-y-1">
                  {(selectedEvent.observerCardIds || []).map((cid) => {
                    const card = cards.find((c) => c.id === cid);
                    if (!card) return null;
                    return (
                      <div
                        key={cid}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)]/60 text-xs"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] truncate">
                          <UserRound className="w-3 h-3 text-[var(--text-muted)]" />
                          {card.title}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateEvent({
                              ...selectedEvent,
                              observerCardIds: (selectedEvent.observerCardIds || []).filter(
                                (id) => id !== cid
                              ),
                            })
                          }
                          className="text-[var(--text-muted)] hover:text-red-400"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                  <select
                    value=""
                    onChange={(e) => {
                      const cid = e.target.value;
                      const current = selectedEvent.observerCardIds || [];
                      if (!cid || current.includes(cid)) return;
                      onUpdateEvent({
                        ...selectedEvent,
                        observerCardIds: [...current, cid],
                      });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-md border border-dashed border-[var(--border-hairline)] bg-transparent text-[11px] text-[var(--text-muted)] focus:outline-none"
                  >
                    <option value="">+ Add Observer...</option>
                    {cards
                      .filter((c) => !(selectedEvent.observerCardIds || []).includes(c.id))
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Story Arcs */}
              <div className="space-y-1.5">
                <span className="text-[11px] text-[var(--text-muted)]">Story Arc</span>
                <div className="space-y-1">
                  {getEventArcs(selectedEvent).map((arc) => (
                    <div
                      key={arc}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)]/60 text-xs"
                    >
                      <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)] truncate">
                        <Star className="w-3 h-3" style={{ color: selectedEvent.accentHex }} />
                        {arc}
                      </span>
                      {getEventArcs(selectedEvent).length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextArcs = getEventArcs(selectedEvent).filter((a) => a !== arc);
                            onUpdateEvent({
                              ...selectedEvent,
                              arcLabel: nextArcs[0] || 'Main Arc',
                              storyArcs: nextArcs,
                            });
                          }}
                          className="text-[var(--text-muted)] hover:text-red-400"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = newArcDraft.trim();
                      if (!clean) return;
                      const nextArcs = Array.from(new Set([...getEventArcs(selectedEvent), clean]));
                      onUpdateEvent({
                        ...selectedEvent,
                        arcLabel: nextArcs[0] || clean,
                        storyArcs: nextArcs,
                      });
                      setNewArcDraft('');
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={newArcDraft}
                      onChange={(e) => setNewArcDraft(e.target.value)}
                      placeholder="+ Add Story Arc..."
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md border border-dashed border-[var(--border-hairline)] bg-transparent text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                    />
                  </form>
                </div>
              </div>

              {/* Color Swatches */}
              <div className="flex items-center gap-2 pt-1">
                <span className="text-[11px] text-[var(--text-muted)]">Accent</span>
                {ARC_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onUpdateEvent({ ...selectedEvent, accentHex: hex })}
                    style={{ backgroundColor: hex }}
                    className={`w-4 h-4 rounded-full border-2 ${
                      selectedEvent.accentHex === hex
                        ? 'border-white scale-110'
                        : 'border-transparent opacity-70'
                    }`}
                  />
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Add Event Modal */}
      {showAddModal && (
        <div
          onClick={() => setShowAddModal(false)}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-lg font-medium">Add Timeline Event</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg hover:bg-[var(--bg-elevated)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Event title (e.g., Elias decodes the 1962 tape)"
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm focus:outline-none focus:border-[var(--ink-warm)]"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={storyDate}
                  onChange={(e) => setStoryDate(e.target.value)}
                  placeholder="Start date"
                  className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs focus:outline-none"
                />
                <input
                  type="text"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  placeholder="End date"
                  className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs focus:outline-none"
                />
                <input
                  type="text"
                  value={durationLabel}
                  onChange={(e) => setDurationLabel(e.target.value)}
                  placeholder="Duration"
                  className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={arcLabel}
                  onChange={(e) => setArcLabel(e.target.value)}
                  placeholder="Primary Story Arc"
                  className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs focus:outline-none"
                />
                <input
                  type="text"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  placeholder="Location"
                  className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <select
                  value={sectionId}
                  onChange={(e) => setSectionId(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs focus:outline-none"
                >
                  <option value="">Link to chapter / scene...</option>
                  {docSections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>

                <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={isSpanning}
                    onChange={(e) => setIsSpanning(e.target.checked)}
                  />
                  <span>Spanning event</span>
                </label>
              </div>

              <textarea
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="What happens and why does it matter?"
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs leading-relaxed resize-none focus:outline-none"
              />

              {cards.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Participants &amp; Wiki Entries
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {cards.map((c) => {
                      const picked = selectedCardIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            setSelectedCardIds((prev) =>
                              picked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                            )
                          }
                          className={`px-2.5 py-1 rounded-md border text-[11px] transition-colors ${
                            picked
                              ? 'border-[var(--ink-warm)] bg-[var(--ink-warm)]/15 text-[var(--text-primary)]'
                              : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {c.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <span className="text-[11px] text-[var(--text-muted)]">Thread accent:</span>
                {ARC_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAccentHex(hex)}
                    style={{ backgroundColor: hex }}
                    className={`w-5 h-5 rounded-full border-2 ${
                      accentHex === hex ? 'border-white scale-110' : 'border-transparent opacity-75'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-3 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium"
              >
                Add to Timeline
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
