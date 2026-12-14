import { stripHtmlToProse } from './editorialHelpers';

export interface BookParagraphBlock {
  index: number;
  tag: string;
  html: string;
  plainText: string;
}

export interface MarginNoteAnchorInput {
  id: string;
  anchorTop: number;
  estimatedHeight: number;
}

export interface MarginNotePlacedItem {
  id: string;
  top: number;
  anchorTop: number;
}

/**
 * Splits sanitized book HTML into top-level paragraph/heading/blockquote blocks
 * so each block can carry a stable DOM ref for anchored margin annotations.
 */
export function splitHtmlIntoParagraphBlocks(html: string): BookParagraphBlock[] {
  if (!html || !html.trim()) return [];
  const trimmed = html.trim();

  // Match top-level block elements cleanly
  const blockRegex = /<(p|h1|h2|h3|h4|blockquote|ul|ol|hr|div)(?:\s[^>]*)?>[\s\S]*?<\/\1>|<hr\s*\/?>/gi;
  const matches = trimmed.match(blockRegex);

  if (!matches || matches.length === 0) {
    const plain = stripHtmlToProse(trimmed);
    if (!plain) return [];
    return [{ index: 0, tag: 'p', html: `<p>${trimmed}</p>`, plainText: plain }];
  }

  const blocks: BookParagraphBlock[] = [];
  for (const rawBlock of matches) {
    const tagMatch = /^<([a-z0-9]+)/i.exec(rawBlock);
    const tag = (tagMatch?.[1] || 'p').toLowerCase();
    const plain = stripHtmlToProse(rawBlock);
    if (tag !== 'hr' && !plain && !/<img\b/i.test(rawBlock)) {
      continue;
    }
    blocks.push({
      index: blocks.length,
      tag,
      html: rawBlock,
      plainText: plain,
    });
  }

  return blocks;
}

/**
 * Finds the best-matching paragraph block index for a reader's highlighted quote.
 */
export function findQuoteParagraphIndex(
  blocks: BookParagraphBlock[],
  quoteText?: string | null
): number {
  if (!quoteText || !quoteText.trim() || blocks.length === 0) return -1;
  const needle = normalizeSearchText(quoteText);
  if (needle.length < 3) return -1;

  for (const block of blocks) {
    if (normalizeSearchText(block.plainText).includes(needle)) {
      return block.index;
    }
  }

  // Fallback: match the first 36 normalized characters if selection spanned punctuation or line break
  const shortNeedle = needle.slice(0, 36).trim();
  if (shortNeedle.length >= 10) {
    for (const block of blocks) {
      if (normalizeSearchText(block.plainText).includes(shortNeedle)) {
        return block.index;
      }
    }
  }

  return -1;
}

function normalizeSearchText(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapeAttr(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Applies warm translucent ink highlight <mark> spans inside a single paragraph's HTML
 * without corrupting HTML tags or attributes.
 */
export function applyInkHighlightsToBlockHtml(
  blockHtml: string,
  highlights: Array<{ id: string; quoteText: string; isActive?: boolean; isDraft?: boolean }>
): string {
  if (!blockHtml || highlights.length === 0) return blockHtml;

  // Split HTML into tags and text segments so we only ever replace inside text nodes
  const tokens = blockHtml.split(/(<[^>]+>)/g);
  const appliedIds = new Set<string>();

  for (const hl of highlights) {
    const rawQuote = (hl.quoteText || '').trim();
    if (rawQuote.length < 3 || appliedIds.has(hl.id)) continue;

    // Build flexible whitespace regex for the quote text
    const pattern = rawQuote
      .split(/\s+/)
      .map((part) => escapeRegExp(part))
      .join('\\s+');
    let re: RegExp;
    try {
      re = new RegExp(pattern, 'i');
    } catch {
      continue;
    }

    let insideMark = false;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.startsWith('<')) {
        if (/^<mark\b/i.test(tok)) insideMark = true;
        if (/^<\/mark>/i.test(tok)) insideMark = false;
        continue;
      }
      if (insideMark || !tok) continue;

      const match = re.exec(tok);
      if (match) {
        const before = tok.slice(0, match.index);
        const matchedText = match[0];
        const after = tok.slice(match.index + matchedText.length);
        const cls = [
          'october-ink-stroke',
          hl.isActive ? 'october-ink-stroke-active' : '',
          hl.isDraft ? 'october-ink-stroke-draft' : '',
        ]
          .filter(Boolean)
          .join(' ');
        tokens[i] = `${before}<mark class="${cls}" data-note-id="${escapeAttr(hl.id)}">${matchedText}</mark>${after}`;
        appliedIds.add(hl.id);
        break;
      }
    }
  }

  return tokens.join('');
}

/**
 * Stacks anchored right-margin annotations cleanly beside their paragraphs,
 * preventing vertical collisions while preserving reading order.
 */
export function computeMarginNotePositions(
  items: MarginNoteAnchorInput[],
  minGap = 14
): MarginNotePlacedItem[] {
  if (items.length === 0) return [];
  const safeGap = Math.max(4, minGap);
  const sorted = [...items].sort((a, b) => a.anchorTop - b.anchorTop);

  const placed: MarginNotePlacedItem[] = [];
  let cursorBottom = 0;

  for (const item of sorted) {
    const safeAnchor = Math.max(0, Math.round(item.anchorTop));
    const safeHeight = Math.max(44, Math.round(item.estimatedHeight || 88));
    const top = placed.length === 0 ? safeAnchor : Math.max(safeAnchor, cursorBottom + safeGap);
    placed.push({
      id: item.id,
      top,
      anchorTop: safeAnchor,
    });
    cursorBottom = top + safeHeight;
  }

  return placed;
}
