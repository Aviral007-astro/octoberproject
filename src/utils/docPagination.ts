/**
 * Pure Google Docs-style US Letter pagination engine.
 * Standard US Letter at 96 DPI: 8.5in x 11in = 816px x 1056px.
 */

export const DOC_PAGE_WIDTH_PX = 816;
export const DOC_PAGE_HEIGHT_PX = 1056;
export const DOC_PAGE_GAP_PX = 28;
export const DOC_PAGE_STRIDE_PX = DOC_PAGE_HEIGHT_PX + DOC_PAGE_GAP_PX; // 1084px
export const DOC_PAGE_MARGIN_TOP_PX = 72;
export const DOC_PAGE_MARGIN_BOTTOM_PX = 76;

export interface PaginationBlockMetric {
  /** Measured height of the block (px), excluding transient pagination push */
  height: number;
  /** Natural top margin of the block (px) */
  marginTop: number;
  /** Natural bottom margin of the block (px) */
  marginBottom: number;
  /** True when the block is an explicit manual page break (<hr data-page-break="true">) */
  isManualBreak: boolean;
}

export interface PaginationResult {
  pageCount: number;
  /** Extra top margin (px) to push a block onto the start of the next visual page */
  spacerTopByIndex: Record<number, number>;
  /** 0-based page index where each block begins */
  pageIndexByBlock: number[];
}

/**
 * Computes Google Docs-style page breaks for top-level editor blocks so:
 * - No block is clipped inside the 28px gap between paper sheets.
 * - Explicit manual page breaks (<hr data-page-break="true">) push the next block cleanly onto the next sheet.
 * - Subsequent pages continue prose directly from the top margin without repeating a chapter heading.
 */
export function computeBlockPageBreaks(
  blocks: PaginationBlockMetric[],
  editorOffsetTopPx: number
): PaginationResult {
  const spacerTopByIndex: Record<number, number> = {};
  const pageIndexByBlock: number[] = [];

  let cursorY = Math.max(DOC_PAGE_MARGIN_TOP_PX, editorOffsetTopPx);
  let currentPage = Math.max(0, Math.floor(cursorY / DOC_PAGE_STRIDE_PX));
  let maxPage = currentPage;
  let pendingBreak = false;

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];

    if (b.isManualBreak) {
      // Mark that the very next content block must start at the top of the next page
      pageIndexByBlock.push(currentPage);
      pendingBreak = true;
      currentPage += 1;
      maxPage = Math.max(maxPage, currentPage);
      cursorY = currentPage * DOC_PAGE_STRIDE_PX + DOC_PAGE_MARGIN_TOP_PX;
      continue;
    }

    const blockHeight = Math.max(0, b.height);
    const naturalTop = Math.max(0, b.marginTop);
    const naturalBottom = Math.max(0, b.marginBottom);

    if (pendingBreak) {
      // Push this block down from where the <hr> sat to the top margin of the new page
      // Note: actual push is computed against previous element bottom in DOM pass;
      // here we store the exact target Y on the new page so DOM can apply exact delta,
      // OR when using pure virtual cursorY we track cumulative layout cleanly.
      pendingBreak = false;
      const targetY = currentPage * DOC_PAGE_STRIDE_PX + DOC_PAGE_MARGIN_TOP_PX;
      spacerTopByIndex[i] = targetY;
      cursorY = targetY + blockHeight + naturalBottom;
      pageIndexByBlock.push(currentPage);
      const endPage = Math.max(currentPage, Math.floor(Math.max(0, cursorY - 1) / DOC_PAGE_STRIDE_PX));
      maxPage = Math.max(maxPage, endPage);
      currentPage = endPage;
      continue;
    }

    const pageTopUsable = currentPage * DOC_PAGE_STRIDE_PX + DOC_PAGE_MARGIN_TOP_PX;
    const pageBottomUsable = currentPage * DOC_PAGE_STRIDE_PX + DOC_PAGE_HEIGHT_PX - DOC_PAGE_MARGIN_BOTTOM_PX;
    const blockStart = cursorY + naturalTop;
    const blockEnd = blockStart + blockHeight;
    const isAtVeryTopOfPage = blockStart <= pageTopUsable + 4;

    if (blockEnd > pageBottomUsable && !isAtVeryTopOfPage) {
      // Flow cleanly onto the next page's top margin
      currentPage += 1;
      maxPage = Math.max(maxPage, currentPage);
      const nextTop = currentPage * DOC_PAGE_STRIDE_PX + DOC_PAGE_MARGIN_TOP_PX;
      spacerTopByIndex[i] = nextTop;
      cursorY = nextTop + blockHeight + naturalBottom;
      pageIndexByBlock.push(currentPage);
      const endPage = Math.max(currentPage, Math.floor(Math.max(0, cursorY - 1) / DOC_PAGE_STRIDE_PX));
      maxPage = Math.max(maxPage, endPage);
      currentPage = endPage;
    } else {
      pageIndexByBlock.push(currentPage);
      cursorY = blockEnd + naturalBottom;
      const endPage = Math.max(currentPage, Math.floor(Math.max(0, cursorY - 1) / DOC_PAGE_STRIDE_PX));
      maxPage = Math.max(maxPage, endPage);
      currentPage = endPage;
    }
  }

  // If the very last element in the editor was a manual break (e.g. before a new paragraph is typed),
  // ensure that new page already exists visually.
  const pageCount = Math.max(1, maxPage + 1);

  return {
    pageCount,
    spacerTopByIndex,
    pageIndexByBlock,
  };
}

/**
 * Returns the 1-based visual page number for a given Y coordinate inside the page stack.
 */
export function getVisualPageForY(yPx: number, pageCount: number): number {
  const safeCount = Math.max(1, pageCount);
  if (!Number.isFinite(yPx) || yPx <= 0) return 1;
  const idx = Math.floor(yPx / DOC_PAGE_STRIDE_PX);
  return Math.max(1, Math.min(safeCount, idx + 1));
}

/**
 * Returns the top Y offset (px) of a 1-based visual page inside the page stack.
 */
export function getVisualPageTopY(pageNumber: number): number {
  return Math.max(0, (Math.max(1, pageNumber) - 1) * DOC_PAGE_STRIDE_PX);
}

/**
 * Returns the total stack height (px) for `pageCount` US Letter pages separated by gaps.
 */
export function getTotalPagesHeight(pageCount: number): number {
  const safeCount = Math.max(1, pageCount);
  return safeCount * DOC_PAGE_HEIGHT_PX + (safeCount - 1) * DOC_PAGE_GAP_PX;
}
