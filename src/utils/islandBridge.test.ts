import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { StoryCard, WritingDocument } from '../types';
import {
  ISLAND_BRIDGE_CHANNEL,
  buildPlaceStoryCottageMessage,
  buildSyncStateMessage,
  computeWritingProgress,
  extractMentionQuery,
  filterMentionCards,
  isLightTheme,
  isSameOriginEvent,
  islandAtmosphereToTheme,
  normalizeAppTheme,
  parseIslandToParentMessage,
  summarizeBookForIsland,
  themeToIslandAtmosphere,
} from './islandBridge';

describe('islandBridge theme & atmosphere mapping', () => {
  it('migrates all legacy 8 themes into Autumn Folio or Hearth Dusk', () => {
    assert.equal(normalizeAppTheme('paper'), 'autumn-folio');
    assert.equal(normalizeAppTheme('sepia'), 'autumn-folio');
    assert.equal(normalizeAppTheme('nordic'), 'autumn-folio');
    assert.equal(normalizeAppTheme('autumn-folio'), 'autumn-folio');

    assert.equal(normalizeAppTheme('obsidian'), 'hearth-dusk');
    assert.equal(normalizeAppTheme('espresso'), 'hearth-dusk');
    assert.equal(normalizeAppTheme('velvet'), 'hearth-dusk');
    assert.equal(normalizeAppTheme('matcha'), 'hearth-dusk');
    assert.equal(normalizeAppTheme('twilight'), 'hearth-dusk');
    assert.equal(normalizeAppTheme('hearth-dusk'), 'hearth-dusk');

    assert.equal(normalizeAppTheme('unknown-theme'), 'autumn-folio');
    assert.equal(normalizeAppTheme(undefined, 'hearth-dusk'), 'hearth-dusk');
  });

  it('maps themes bidirectionally to Island Golden Day / Harvest Dusk', () => {
    assert.equal(isLightTheme('autumn-folio'), true);
    assert.equal(isLightTheme('hearth-dusk'), false);
    assert.equal(themeToIslandAtmosphere('autumn-folio'), 'day');
    assert.equal(themeToIslandAtmosphere('hearth-dusk'), 'dusk');
    assert.equal(islandAtmosphereToTheme('day'), 'autumn-folio');
    assert.equal(islandAtmosphereToTheme('dusk'), 'hearth-dusk');
  });
});

describe('islandBridge postMessage validation & builders', () => {
  it('enforces same-origin validation', () => {
    assert.equal(isSameOriginEvent('http://localhost:3000', 'http://localhost:3000'), true);
    assert.equal(isSameOriginEvent('https://evil.example', 'http://localhost:3000'), false);
    assert.equal(isSameOriginEvent('', 'http://localhost:3000'), false);
  });

  it('rejects malformed or wrong-channel messages', () => {
    assert.equal(parseIslandToParentMessage(null), null);
    assert.equal(parseIslandToParentMessage({ channel: 'wrong', source: 'october-island', type: 'october:island-ready' }), null);
    assert.equal(parseIslandToParentMessage({ channel: ISLAND_BRIDGE_CHANNEL, source: 'october-studio', type: 'october:island-ready' }), null);
    assert.equal(parseIslandToParentMessage({ channel: ISLAND_BRIDGE_CHANNEL, source: 'october-island', type: 'october:open-book', payload: {} }), null);
  });

  it('parses valid Island messages and clamps numeric fields', () => {
    const ready = parseIslandToParentMessage({
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type: 'october:island-ready',
      payload: { atmosphere: 'dusk', onlineCount: 7 },
    });
    assert.deepEqual(ready, {
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type: 'october:island-ready',
      payload: { atmosphere: 'dusk', onlineCount: 7 },
    });

    const sprint = parseIslandToParentMessage({
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type: 'october:start-sprint',
      payload: { location: 'cider-mill', onlineCount: 4, durationMinutes: 25 },
    });
    assert.equal(sprint?.type, 'october:start-sprint');
    if (sprint?.type === 'october:start-sprint') {
      assert.equal(sprint.payload.location, 'cider-mill');
      assert.equal(sprint.payload.locationName, 'Cider Mill & Pumpkin Bakery');
      assert.equal(sprint.payload.durationMinutes, 25);
    }

    const openBook = parseIslandToParentMessage({
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type: 'october:open-book',
      payload: { bookId: 'doc-42', title: 'Lanterns of October' },
    });
    assert.deepEqual(openBook, {
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type: 'october:open-book',
      payload: { bookId: 'doc-42', title: 'Lanterns of October' },
    });
  });

  it('builds parent-to-island envelopes cleanly', () => {
    const summary = summarizeBookForIsland({
      id: 'b-1',
      title: 'Harvest Almanac',
      ownerName: 'Clara',
      mood: 'novel',
      wordCount: 1240,
      synopsis: 'Autumn letters by candlelight.',
    } as WritingDocument);

    const cottageMsg = buildPlaceStoryCottageMessage(summary);
    assert.equal(cottageMsg.channel, ISLAND_BRIDGE_CHANNEL);
    assert.equal(cottageMsg.source, 'october-studio');
    assert.equal(cottageMsg.type, 'october:place-story-cottage');

    const syncMsg = buildSyncStateMessage({
      theme: 'autumn-folio',
      atmosphere: 'day',
      profile: { displayName: 'Clara', handle: 'clara', avatarColor: '#C25224' },
      writingProgress: {
        todayWords: 600,
        dailyWordGoal: 500,
        goalMet: true,
        progressPercent: 100,
        streakDays: 3,
        totalWords: 1240,
      },
      publishedBooks: [summary],
      featuredBooks: [summary],
    });
    assert.equal(syncMsg.type, 'october:sync-state');
    assert.equal(syncMsg.payload.writingProgress.goalMet, true);
  });
});

describe('writing progress & @mention quick-peek helpers', () => {
  it('computes today words, goal status, and consecutive streak days', () => {
    const now = new Date('2026-10-18T14:00:00Z').getTime();
    const dayMs = 24 * 60 * 60 * 1000;
    const docs = [
      { id: '1', wordCount: 320, updatedAt: now },
      { id: '2', wordCount: 250, updatedAt: now - 3600 * 1000 },
      { id: '3', wordCount: 800, updatedAt: now - dayMs },
      { id: '4', wordCount: 410, updatedAt: now - 2 * dayMs },
    ] as WritingDocument[];

    const progress = computeWritingProgress(docs, 500, now);
    assert.equal(progress.todayWords, 570);
    assert.equal(progress.goalMet, true);
    assert.equal(progress.progressPercent, 100);
    assert.equal(progress.streakDays, 3);
    assert.equal(progress.totalWords, 1780);
  });

  it('extracts @mention queries before the caret and ranks Story Bible cards', () => {
    assert.deepEqual(extractMentionQuery('She walked toward @Lantern'), {
      query: 'Lantern',
      startIndex: 18,
    });
    assert.deepEqual(extractMentionQuery('@'), { query: '', startIndex: 0 });
    assert.equal(extractMentionQuery('writer@october.app'), null);

    const cards = [
      { id: 'c1', ownerId: 'u1', cardType: 'character', title: 'Clara Vance', subtitle: 'Archivist', notes: '', accentHex: '#C25224', traits: [], stats: [], createdAt: 0, updatedAt: 0 },
      { id: 'c2', ownerId: 'u1', cardType: 'scene', wikiCategory: 'location', title: 'Lantern Quay', subtitle: 'Harbour pier', notes: '', accentHex: '#C25224', traits: ['sea'], stats: [], createdAt: 0, updatedAt: 0 },
      { id: 'c3', ownerId: 'u1', cardType: 'lore', title: 'Clarity Ink', subtitle: 'Old recipe', notes: '', accentHex: '#C25224', traits: [], stats: [], createdAt: 0, updatedAt: 0 },
    ] as StoryCard[];

    const matches = filterMentionCards(cards, 'Cla');
    assert.equal(matches[0]?.id, 'c1');
    assert.equal(matches[1]?.id, 'c3');
  });
});
