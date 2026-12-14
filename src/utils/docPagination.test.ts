import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DOC_PAGE_HEIGHT_PX,
  DOC_PAGE_MARGIN_TOP_PX,
  DOC_PAGE_STRIDE_PX,
  computeBlockPageBreaks,
  getTotalPagesHeight,
  getVisualPageForY,
  getVisualPageTopY,
} from './docPagination';

test('single short page stays on 1 page with no spacers', () => {
  const res = computeBlockPageBreaks(
    [
      { height: 60, marginTop: 0, marginBottom: 16, isManualBreak: false },
      { height: 80, marginTop: 0, marginBottom: 16, isManualBreak: false },
    ],
    180
  );
  assert.equal(res.pageCount, 1);
  assert.deepEqual(res.spacerTopByIndex, {});
  assert.deepEqual(res.pageIndexByBlock, [0, 0]);
});

test('overflowing paragraphs automatically break onto Page 2 and Page 3', () => {
  // 12 paragraphs of 100px + 16px margin = 1392px starting at y=180 -> spans 2 pages cleanly
  const blocks = Array.from({ length: 12 }, () => ({
    height: 100,
    marginTop: 0,
    marginBottom: 16,
    isManualBreak: false,
  }));
  const res = computeBlockPageBreaks(blocks, 180);
  assert.equal(res.pageCount, 2);
  // First block pushed to page 2 should target page 2 top margin (1084 + 72 = 1156)
  const firstPage2Idx = res.pageIndexByBlock.findIndex((p) => p === 1);
  assert.ok(firstPage2Idx > 0);
  assert.equal(res.spacerTopByIndex[firstPage2Idx], DOC_PAGE_STRIDE_PX + DOC_PAGE_MARGIN_TOP_PX);
});

test('manual page break pushes the next block directly onto the next sheet without heading', () => {
  const res = computeBlockPageBreaks(
    [
      { height: 50, marginTop: 0, marginBottom: 16, isManualBreak: false },
      { height: 1, marginTop: 0, marginBottom: 0, isManualBreak: true },
      { height: 50, marginTop: 0, marginBottom: 16, isManualBreak: false },
    ],
    180
  );
  assert.equal(res.pageCount, 2);
  assert.equal(res.pageIndexByBlock[0], 0);
  assert.equal(res.pageIndexByBlock[2], 1);
  assert.equal(res.spacerTopByIndex[2], DOC_PAGE_STRIDE_PX + DOC_PAGE_MARGIN_TOP_PX);
});

test('page coordinate helpers map Y positions and totals accurately', () => {
  assert.equal(getTotalPagesHeight(1), DOC_PAGE_HEIGHT_PX);
  assert.equal(getTotalPagesHeight(3), 3 * DOC_PAGE_HEIGHT_PX + 2 * 28);
  assert.equal(getVisualPageTopY(1), 0);
  assert.equal(getVisualPageTopY(2), DOC_PAGE_STRIDE_PX);
  assert.equal(getVisualPageForY(0, 3), 1);
  assert.equal(getVisualPageForY(1120, 3), 2);
  assert.equal(getVisualPageForY(2500, 3), 3);
});
