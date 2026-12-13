import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { StoryCard, WritingDocument } from '../types';
import {
  ISLAND_BRIDGE_CHANNEL,
  buildPingMessage,
  buildPlaceStoryCottageMessage,
  buildSetPausedMessage,
  buildSprintActionMessage,
  buildSyncStateMessage,
  computeBonfireSeatPosition,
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
import { buildPrintReadyBookHtml } from './importExportEngine';
import { MultiplayerHub } from '../../october-island/src/multiplayer_hub';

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

    const librarySprint = parseIslandToParentMessage({
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type: 'october:start-sprint',
      payload: { location: 'library', onlineCount: 3, durationMinutes: 25 },
    });
    assert.equal(librarySprint?.type, 'october:start-sprint');
    if (librarySprint?.type === 'october:start-sprint') {
      assert.equal(librarySprint.payload.location, 'library');
      assert.equal(librarySprint.payload.locationName, 'Grand October Library');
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

    const islandError = parseIslandToParentMessage({
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type: 'october:island-error',
      payload: { message: 'WebGL context lost' },
    });
    assert.deepEqual(islandError, {
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type: 'october:island-error',
      payload: { message: 'WebGL context lost' },
    });
  });

  it('builds parent-to-island envelopes cleanly including pause & sprint actions', () => {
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

    const pauseMsg = buildSetPausedMessage(true);
    assert.deepEqual(pauseMsg, {
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-studio',
      type: 'october:set-paused',
      payload: { paused: true },
    });

    const resumeMsg = buildSetPausedMessage(false);
    assert.equal(resumeMsg.type, 'october:set-paused');
    if (resumeMsg.type === 'october:set-paused') {
      assert.equal(resumeMsg.payload.paused, false);
    }

    const pingMsg = buildPingMessage();
    assert.deepEqual(pingMsg, {
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-studio',
      type: 'october:ping',
      payload: {},
    });

    const joinSprintMsg = buildSprintActionMessage({
      action: 'join',
      location: 'bonfire',
      durationMinutes: 25,
      displayName: 'Clara',
      avatarColor: '#C25224',
    });
    assert.equal(joinSprintMsg.type, 'october:sprint-action');
    if (joinSprintMsg.type === 'october:sprint-action') {
      assert.equal(joinSprintMsg.payload.action, 'join');
      assert.equal(joinSprintMsg.payload.location, 'bonfire');
      assert.equal(joinSprintMsg.payload.durationMinutes, 25);
    }
  });

  it('parses october:sprint-state messages with participant sanitization and null sprint handling', () => {
    const active = parseIslandToParentMessage({
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type: 'october:sprint-state',
      payload: {
        onlineCount: 5,
        selfId: 'p-abc123',
        sprint: {
          id: 'sprint-01',
          location: 'bonfire',
          startedAtMs: 1_700_000_000_000,
          endsAtMs: 1_700_001_500_000,
          durationMinutes: 250, // should clamp to 90
          participants: [
            { id: 'p-abc123', name: 'Clara', color: '#C25224', seatIndex: 0 },
            { id: 'p-xyz999', name: 'Rowan', color: 'invalid-color', seatIndex: 1 },
          ],
        },
      },
    });
    assert.equal(active?.type, 'october:sprint-state');
    if (active?.type === 'october:sprint-state') {
      assert.equal(active.payload.onlineCount, 5);
      assert.equal(active.payload.selfId, 'p-abc123');
      assert.equal(active.payload.sprint?.durationMinutes, 90);
      assert.equal(active.payload.sprint?.participants.length, 2);
      assert.equal(active.payload.sprint?.participants[1]?.color, '#C25224');
    }

    const cleared = parseIslandToParentMessage({
      channel: ISLAND_BRIDGE_CHANNEL,
      source: 'october-island',
      type: 'october:sprint-state',
      payload: { onlineCount: 1, selfId: null, sprint: null },
    });
    assert.equal(cleared?.type, 'october:sprint-state');
    if (cleared?.type === 'october:sprint-state') {
      assert.equal(cleared.payload.sprint, null);
    }
  });
});

describe('bonfire ring seating & MultiplayerHub shared sprints', () => {
  it('places avatars evenly along the ring radius facing inward toward the center', () => {
    const cx = 10;
    const cz = -4;
    const radius = 3.8;
    const seat0 = computeBonfireSeatPosition(cx, cz, 0, 8, radius);
    const seat8 = computeBonfireSeatPosition(cx, cz, 8, 8, radius);
    const dist = Math.hypot(seat0.x - cx, seat0.z - cz);
    assert.ok(Math.abs(dist - radius) < 0.01);
    assert.deepEqual(seat0, seat8);

    // Facing vector (sin(yaw), cos(yaw)) must point from seat toward center
    const toCenterX = cx - seat0.x;
    const toCenterZ = cz - seat0.z;
    const dot = Math.sin(seat0.yaw) * toCenterX + Math.cos(seat0.yaw) * toCenterZ;
    assert.ok(dot > 0);
  });

  it('syncs authoritative shared sprints across multiple HTTP sessions and cleans up on leave/disconnect', () => {
    const hub = new MultiplayerHub();
    try {
      const resA = hub.handleHttpSync({
        events: [
          { t: 'hello', name: 'Clara', appearance: { topColor: '#C25224' } },
          { t: 'sprint_join', location: 'bonfire', durationMinutes: 25, name: 'Clara', color: '#C25224' },
        ],
      });
      assert.ok(resA.sessionId);
      const sprintAfterA = hub.getActiveSprintSnapshot();
      assert.ok(sprintAfterA);
      assert.equal(sprintAfterA.location, 'bonfire');
      assert.equal(sprintAfterA.participants.length, 1);
      assert.equal(sprintAfterA.participants[0]?.name, 'Clara');

      const resB = hub.handleHttpSync({
        events: [
          { t: 'hello', name: 'Rowan', appearance: { topColor: '#3F5D47' } },
          { t: 'sprint_join', location: 'bonfire', durationMinutes: 25, name: 'Rowan', color: '#3F5D47' },
        ],
      });
      const sprintAfterB = hub.getActiveSprintSnapshot();
      assert.ok(sprintAfterB);
      assert.equal(sprintAfterB.id, sprintAfterA.id);
      assert.equal(sprintAfterB.endsAtMs, sprintAfterA.endsAtMs);
      assert.equal(sprintAfterB.participants.length, 2);

      // Session A polls and receives authoritative mp_sprint broadcast with both writers
      const pollA = hub.handleHttpSync({ sessionId: resA.sessionId, events: [] });
      const mpSprintMsg = pollA.messages.find(
        (m): m is { type: string; sprint: { participants: unknown[] } | null } =>
          typeof m === 'object' && m !== null && (m as { type?: string }).type === 'mp_sprint'
      );
      assert.ok(mpSprintMsg);
      assert.equal(mpSprintMsg.sprint?.participants.length, 2);

      // Session A leaves sprint; Rowan remains
      hub.handleHttpSync({ sessionId: resA.sessionId, events: [{ t: 'sprint_leave' }] });
      const sprintAfterLeaveA = hub.getActiveSprintSnapshot();
      assert.equal(sprintAfterLeaveA?.participants.length, 1);
      assert.equal(sprintAfterLeaveA?.participants[0]?.name, 'Rowan');

      // Session B disconnects; sprint clears completely
      hub.handleHttpSync({ sessionId: resB.sessionId, disconnect: true });
      assert.equal(hub.getActiveSprintSnapshot(), null);
    } finally {
      hub.dispose();
    }
  });
});

describe('print-ready book-typeset PDF HTML builder', () => {
  it('generates 6x9 trade book @page typography, multi-chapter page breaks, and sanitizes HTML', () => {
    const html = buildPrintReadyBookHtml(
      {
        id: 'doc-print-1',
        ownerId: 'u1',
        ownerName: 'Clara <Vance>',
        title: 'Lanterns & Leaves',
        synopsis: 'Essays from an October harbor.',
        contentHtml: '',
        wordCount: 420,
        sections: [
          {
            id: 'ch-1',
            kind: 'chapter',
            title: 'The Wharf at Dusk',
            contentHtml: '<p>First paragraph.</p><script>alert("xss")</script><p>Second paragraph.</p>',
            wordCount: 200,
            createdAt: 1,
            updatedAt: 1,
          },
          {
            id: 'ch-2',
            kind: 'chapter',
            title: 'Letters in Cedar Ink',
            contentHtml: '<p>Another quiet evening by the hearth.</p>',
            wordCount: 220,
            createdAt: 2,
            updatedAt: 2,
          },
        ],
      } as WritingDocument,
      { trimSize: 'trade-6x9' }
    );

    assert.ok(html.includes('@page'));
    assert.ok(html.includes('size: 6in 9in;'));
    assert.ok(html.includes('Fraunces'));
    assert.ok(html.includes('Newsreader'));
    assert.ok(html.includes('break-before: page;'));
    assert.ok(html.includes('Lanterns &amp; Leaves'));
    assert.ok(html.includes('Clara &lt;Vance&gt;'));
    assert.ok(html.includes('Chapter 1'));
    assert.ok(html.includes('Chapter 2'));
    assert.ok(!html.includes('<script>'));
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
