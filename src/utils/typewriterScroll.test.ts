import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeTypewriterScrollTop } from './typewriterScroll';

describe('computeTypewriterScrollTop', () => {
  it('returns null when the active line is already inside the deadzone around 44% viewport height', () => {
    const next = computeTypewriterScrollTop({
      currentScrollTop: 200,
      activeRectTop: 440,
      activeRectHeight: 32,
      containerRectTop: 60,
      containerHeight: 900,
    });
    // activeMidY = 396, targetY = 396 -> delta = 0
    assert.equal(next, null);
  });

  it('scrolls down smoothly when the active line drops below the center band', () => {
    const next = computeTypewriterScrollTop({
      currentScrollTop: 200,
      activeRectTop: 640,
      activeRectHeight: 32,
      containerRectTop: 60,
      containerHeight: 900,
    });
    // activeMidY = 596, targetY = 396 -> delta = +200 -> scrollTop = 400
    assert.equal(next, 400);
  });

  it('clamps scrollTop to 0 when the active line is near the top of the document', () => {
    const next = computeTypewriterScrollTop({
      currentScrollTop: 40,
      activeRectTop: 100,
      activeRectHeight: 28,
      containerRectTop: 60,
      containerHeight: 900,
    });
    assert.equal(next, 0);
  });

  it('ignores non-finite or zero-height containers gracefully', () => {
    assert.equal(
      computeTypewriterScrollTop({
        currentScrollTop: 0,
        activeRectTop: 100,
        activeRectHeight: 24,
        containerRectTop: 0,
        containerHeight: 0,
      }),
      null
    );
  });
});
