import React, { useEffect, useState } from 'react';
import { BookOpen, Calendar, LayoutGrid, UserRound } from 'lucide-react';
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

export const StoryBibleHubView: React.FC<StoryBibleHubViewProps> = ({
  initialSubTab = 'wiki',
  extrasEnabled = false,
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
  const safeInitialTab: StoryBibleTab =
    !extrasEnabled && initialSubTab === 'outline' ? 'wiki' : initialSubTab;
  const [subTab, setSubTab] = useState<StoryBibleTab>(safeInitialTab);

  useEffect(() => {
    setSubTab(!extrasEnabled && initialSubTab === 'outline' ? 'wiki' : initialSubTab);
  }, [initialSubTab, extrasEnabled]);

  const tabs: { id: StoryBibleTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    ...(extrasEnabled ? [{ id: 'outline' as const, label: 'Moodboard', icon: LayoutGrid }] : []),
    { id: 'wiki', label: 'Story Wiki', icon: BookOpen },
    { id: 'characters', label: 'Character Sheets', icon: UserRound },
    { id: 'timeline', label: 'Timeline', icon: Calendar },
  ];

  const visibleCards =
    subTab === 'characters' ? cards.filter((c) => c.cardType === 'character') : cards;

  return (
    <div className="flex-1 h-full min-w-0 flex flex-col overflow-hidden">
      <header className="shrink-0 px-5 md:px-8 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/85 backdrop-blur-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <h1 className="font-editorial text-lg font-medium tracking-tight text-[var(--text-primary)]">
            Story Bible
          </h1>
          <nav
            aria-label="Story Bible sections"
            role="tablist"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]/80"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSubTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[var(--accent-primary)]' : ''}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <span className="text-xs text-[var(--text-muted)]">
          Also available as a slide-over drawer with <span className="font-mono-nums text-[var(--accent-primary)]">@mentions</span> inside any manuscript
        </span>
      </header>

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {subTab === 'outline' && (
          <MoodboardView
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
            onOpenWikiCard={() => setSubTab('wiki')}
          />
        )}

        {(subTab === 'wiki' || subTab === 'characters') && (
          <CardsView
            cards={visibleCards}
            ownerId={ownerId}
            initialFocusedCardId={pendingWikiCardId}
            onConsumeFocusedCardId={onConsumeFocusedCardId}
            onAddCard={onAddCard}
            onUpdateCard={onUpdateCard}
            onDeleteCard={onDeleteCard}
          />
        )}

        {subTab === 'timeline' && (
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
      </div>
    </div>
  );
};
