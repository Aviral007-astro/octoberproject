import test from 'node:test';
import assert from 'node:assert/strict';
import { isSafePhotoStickerDataUrl } from '../utils/photoStickerData';
test('photo stickers accept only bounded embedded PNGs', () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAA';
  assert.equal(isSafePhotoStickerDataUrl(png), true);
  for(const value of ['https://example.com/a.png','javascript:alert(1)','data:image/svg+xml;base64,PHN2Zz4=', png+' onload=alert(1)',png+'A'.repeat(28000)]) {
    assert.equal(isSafePhotoStickerDataUrl(value), false);
  }
});
