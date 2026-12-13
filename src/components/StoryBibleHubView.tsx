import React, { useEffect, useState } from 'react';
import { BookOpen, Clock, Columns, LayoutGrid } from 'lucide-react';
import {
  CustomSticker,
  MoodboardConnection,
  MoodboardItem,
  StoryCard,
  TimelineEvent,
  WritingDocument,
} from '../types';
import { CardsView } from './CardsView';
import { MoodboardView } from './MoodboardView';
import { TimelineView } from './TimelineView';
import { StoryBibleTab } from './StoryBibleDrawer';

interface StoryBibleHubViewProps {
  initialSubTab?: StoryBibleTab;
  extrasEnabled?: boolean;
  documents: WritingDocument[];
  cards: StoryCard[];
  moodboardItems: MoodboardItem[];
  moodboardConnections: MoodboardConnection[];
  palette: string[];
  stickers: CustomSticker[];
  timelineEvents: TimelineEvent[];
  ownerId: string;
  currentUserName: string;
  pendingWikiCardId: string | null;
  onConsumeFocusedCardId: () => void;
  onAddCard: (card: StoryCard) => void;
  onUpdateCard: (card: StoryCard) => void;
  onDeleteCard: (cardId: string) => void;
  onAddMoodboardItem: (item: MoodboardItem) => void;
  onUpdateMoodboardItem: (item: MoodboardItem) => void;
  onDeleteMoodboardItem: (id: string) => void;
  onAddMoodboardConnection: (conn: MoodboardConnection) => void;
  onDeleteMoodboardConnection: (id: string) => void;
  onUpdatePalette: (palette: string[]) => void;
  onAddTimelineEvent: (ev: TimelineEvent) => void;
  onUpdateTimelineEvent: (ev: TimelineEvent) => void;
  onDeleteTimelineEvent: (id: string) => void;
  onOpenManuscriptSection: (docId: string, sectionId?: string) => void;
}

type HubSection = 'wiki' | 'moodboard' | 'outline' | 'timeline';

export const StoryBibleHubView: React.FC<StoryBibleHubViewProps> = ({
  initialSubTab = 'wiki',
  documents,
  cards,
  moodboardItems,
  moodboardConnections,
  palette,
  stickers,
  timelineEvents,
  ownerId,
  currentUserName,
  pendingWikiCardId,
  onConsumeFocusedCardId,
  onAddCard,
  onUpdateCard,
  onDeleteCard,
  onAddMoodboardItem,
  onUpdateMoodboardItem,
  onDeleteMoodboardItem,
  onAddMoodboardConnection,
  onDeleteMoodboardConnection,
  onUpdatePalette,
  onAddTimelineEvent,
  onUpdateTimelineEvent,
  onDeleteTimelineEvent,
  onOpenManuscriptSection,
}) => {
  const resolveSection = (tab: StoryBibleTab): HubSection => {
    if (tab === 'timeline') return 'timeline';
    if (tab === 'moodboard') return 'moodboard';
    if (tab === 'outline') return 'outline';
    return 'wiki';
  };

  const [section, setSection] = useState<HubSection>(() => resolveSection(initialSubTab));
  const [focusedCardId, setFocusedCardId] = useState<string | null>(pendingWikiCardId);

  useEffect(() => {
    setSection(resolveSection(initialSubTab));
  }, [initialSubTab]);

  useEffect(() => {
    if (pendingWikiCardId) {
      setFocusedCardId(pendingWikiCardId);
      setSection('wiki');
    }
  }, [pendingWikiCardId]);

  const tabs: {
    id: HubSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { id: 'wiki', label: 'Story Wiki & Cards', icon: BookOpen, count: cards.length },
    { id: 'moodboard', label: 'Moodboard', icon: LayoutGrid, count: moodboardItems.length },
    { id: 'outline', label: 'Outline Board', icon: Columns },
    { id: 'timeline', label: 'Timeline', icon: Clock, count: timelineEvents.length },
  ];

  return (
    <div className="flex-1 h-full min-w-0 flex flex-col overflow-hidden bg-[var(--bg-canvas)]">
      <div className="shrink-0 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
        <div className="max-w-7xl mx-auto px-5 md:px-8 h-12 flex items-center justify-between gap-4">
          <nav
            aria-label="Story Bible sections"
            role="tablist"
            className="flex items-center gap-6 h-full overflow-x-auto"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSection(tab.id)}
                  className={`h-full inline-flex items-center gap-2 text-xs md:text-sm whitespace-nowrap transition-colors border-b-2 ${
                    active
                      ? 'border-[var(--accent-primary)] text-[var(--text-primary)] font-medium'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {typeof tab.count === 'number' && (
                    <span className="text-[11px] font-mono-nums opacity-65">{tab.count}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {section === 'wiki' && (
          <CardsView
            cards={cards}
            ownerId={ownerId}
            initialFocusedCardId={focusedCardId}
            onConsumeFocusedCardId={() => {
              setFocusedCardId(null);
              onConsumeFocusedCardId();
            }}
            onAddCard={onAddCard}
            onUpdateCard={onUpdateCard}
            onDeleteCard={onDeleteCard}
          />
        )}

        {section === 'timeline' && (
          <TimelineView
            documents={documents}
            cards={cards}
            events={timelineEvents}
            onAddEvent={onAddTimelineEvent}
            onUpdateEvent={onUpdateTimelineEvent}
            onDeleteEvent={onDeleteTimelineEvent}
            onOpenManuscriptSection={onOpenManuscriptSection}
          />
        )}

        {(section === 'moodboard' || section === 'outline') && (
          <MoodboardView
            initialBoardMode={section === 'moodboard' ? 'canvas' : 'outline'}
            hideInternalModeToggle
            items={moodboardItems}
            connections={moodboardConnections}
            palette={palette}
            stickers={stickers}
            ownerId={ownerId}
            currentUserName={currentUserName}
            documents={documents}
            cards={cards}
            onAddItem={onAddMoodboardItem}
            onUpdateItem={onUpdateMoodboardItem}
            onDeleteItem={onDeleteMoodboardItem}
            onAddConnection={onAddMoodboardConnection}
            onDeleteConnection={onDeleteMoodboardConnection}
            onUpdatePalette={onUpdatePalette}
            onOpenManuscriptSection={onOpenManuscriptSection}
            onOpenWikiCard={(cardId) => {
              setFocusedCardId(cardId);
              setSection('wiki');
            }}
          />
        )}
      </div>
    </div>
  );
};
