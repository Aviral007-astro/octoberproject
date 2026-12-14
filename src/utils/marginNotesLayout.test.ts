import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyInkHighlightsToBlockHtml,
  computeMarginNotePositions,
  findQuoteParagraphIndex,
  splitHtmlIntoParagraphBlocks,
} from './marginNotesLayout';

describe('marginNotesLayout paragraph parsing & matching', () => {
  it('splits sanitized HTML into indexed blocks and skips empty paragraphs', () => {
    const html = '<p>First lantern lit by the sea.</p><p>   </p><blockquote>Quiet cedar wind.</blockquote><p>Second line.</p>';
    const blocks = splitHtmlIntoParagraphBlocks(html);
    assert.equal(blocks.length, 3);
    assert.equal(blocks[0].plainText, 'First lantern lit by the sea.');
    assert.equal(blocks[1].tag, 'blockquote');
    assert.equal(blocks[2].index, 2);
  });

  it('matches reader quotes to the exact paragraph index even with curly quotes or extra whitespace', () => {
    const blocks = splitHtmlIntoParagraphBlocks(
      '<p>The harbour fog rolled in before dusk.</p><p>She whispered, “Keep the ink warm.”</p>'
    );
    assert.equal(findQuoteParagraphIndex(blocks, 'Keep the ink warm'), 1);
    assert.equal(findQuoteParagraphIndex(blocks, 'harbour   fog'), 0);
    assert.equal(findQuoteParagraphIndex(blocks, 'not in text'), -1);
  });

  it('wraps matched prose in an ink stroke mark without corrupting surrounding HTML tags', () => {
    const html = '<p>The <em>harbour fog</em> rolled in before dusk.</p>';
    const marked = applyInkHighlightsToBlockHtml(html, [
      { id: 'note-1', quoteText: 'rolled in before dusk', isActive: true },
    ]);
    assert.ok(marked.includes('<mark class="october-ink-stroke october-ink-stroke-active" data-note-id="note-1">rolled in before dusk</mark>'));
    assert.ok(marked.includes('<em>harbour fog</em>'));
  });
});

describe('computeMarginNotePositions collision avoidance', () => {
  it('anchors non-overlapping notes at their exact paragraph vertical offset', () => {
    const placed = computeMarginNotePositions([
      { id: 'a', anchorTop: 20, estimatedHeight: 80 },
      { id: 'b', anchorTop: 220, estimatedHeight: 80 },
    ]);
    assert.deepEqual(placed, [
      { id: 'a', top: 20, anchorTop: 20 },
      { id: 'b', top: 220, anchorTop: 220 },
    ]);
  });

  it('pushes colliding margin notes downward cleanly while preserving order', () => {
    const placed = computeMarginNotePositions(
      [
        { id: 'second', anchorTop: 120, estimatedHeight: 90 },
        { id: 'first', anchorTop: 100, estimatedHeight: 90 },
      ],
      16
    );
    assert.equal(placed[0].id, 'first');
    assert.equal(placed[0].top, 100);
    assert.equal(placed[1].id, 'second');
    assert.equal(placed[1].top, 206); // 100 + 90 + 16
  });
});
