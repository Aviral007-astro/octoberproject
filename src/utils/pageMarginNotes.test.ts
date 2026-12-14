import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addNoteToPage,
  deleteNoteFromPage,
  getNotesForPage,
  parsePageMarginNotes,
  updateNoteOnPage,
} from './pageMarginNotes';

test('parses legacy plain-text margin notes onto the fallback page', () => {
  const parsed = parsePageMarginNotes('Check lighthouse date in chapter 1.', 'sec-1');
  assert.equal(parsed['sec-1']?.length, 1);
  assert.equal(parsed['sec-1']?.[0].text, 'Check lighthouse date in chapter 1.');
});

test('adds, updates, and deletes margin notes independently per page', () => {
  let raw = addNoteToPage('', 'sec-1', 'sec-1', 'Page 1 opening note');
  raw = addNoteToPage(raw, 'sec-2', 'sec-1', 'Page 2 pacing reminder');

  const p1 = getNotesForPage(raw, 'sec-1', 'sec-1');
  const p2 = getNotesForPage(raw, 'sec-2', 'sec-1');
  assert.equal(p1.length, 1);
  assert.equal(p2.length, 1);
  assert.equal(p1[0].text, 'Page 1 opening note');
  assert.equal(p2[0].text, 'Page 2 pacing reminder');

  raw = updateNoteOnPage(raw, 'sec-1', 'sec-1', p1[0].id, 'Updated Page 1 note');
  assert.equal(getNotesForPage(raw, 'sec-1', 'sec-1')[0].text, 'Updated Page 1 note');
  assert.equal(getNotesForPage(raw, 'sec-2', 'sec-1')[0].text, 'Page 2 pacing reminder');

  raw = deleteNoteFromPage(raw, 'sec-1', 'sec-1', p1[0].id);
  assert.equal(getNotesForPage(raw, 'sec-1', 'sec-1').length, 0);
  assert.equal(getNotesForPage(raw, 'sec-2', 'sec-1').length, 1);
});
