import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOKCLOTH_PALETTE,
  buildClothCoverDesign,
  isLegacyAiAssetUrl,
  pickBookclothForBook,
} from './bookclothPalette';

test('BOOKCLOTH_PALETTE contains 6 curated literary cloth swatches', () => {
  assert.equal(BOOKCLOTH_PALETTE.length, 6);
  const bgColors = new Set(BOOKCLOTH_PALETTE.map((s) => s.bgHex));
  assert.equal(bgColors.size, 6);
  assert.ok(bgColors.has('#EAE1D1'));
  assert.ok(bgColors.has('#6D2B26'));
  assert.ok(bgColors.has('#294235'));
});

test('pickBookclothForBook is deterministic for the same title', () => {
  const first = pickBookclothForBook('The Yellow Wallpaper');
  const second = pickBookclothForBook('the yellow wallpaper');
  assert.equal(first.id, second.id);
  assert.equal(first.bgHex, second.bgHex);
});

test('isLegacyAiAssetUrl catches old bundled AI cover and hero JPGs while allowing user uploads', () => {
  assert.equal(isLegacyAiAssetUrl('/src/assets/images/cover_midnight_letters_1796713987489.jpg'), true);
  assert.equal(isLegacyAiAssetUrl('/src/assets/images/october_desk_hero_1796757093539.jpg'), true);
  assert.equal(isLegacyAiAssetUrl('https://images.example.com/my-custom-cover.jpg'), false);
  assert.equal(isLegacyAiAssetUrl('data:image/jpeg;base64,/9j/4AAQ'), false);
  assert.equal(isLegacyAiAssetUrl(''), false);
});

test('buildClothCoverDesign builds a classic clothbound jacket config', () => {
  const oxblood = BOOKCLOTH_PALETTE[1];
  const design = buildClothCoverDesign(oxblood);
  assert.equal(design.layout, 'classic-jacket');
  assert.equal(design.bgHex, oxblood.bgHex);
  assert.equal(design.textHex, oxblood.textHex);
  assert.equal(design.titleFont, 'editorial');
});
