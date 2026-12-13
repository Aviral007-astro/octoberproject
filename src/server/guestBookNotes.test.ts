import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { GuestBookNoteStore, sanitizeGuestReaderName } from './guestBookNotes';

test('GuestBookNoteStore saves guest highlights with optional first name and persists atomically to disk', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'october-guest-notes-'));
  const filePath = path.join(tmpDir, 'notes.json');

  try {
    const store1 = new GuestBookNoteStore(filePath);
    const created1 = store1.addNote({
      bookKey: 'lib-saltwater-cedar',
      authorName: 'Elena',
      quoteText: 'The fog held the smell of salt and damp cedar.',
      body: 'This line stayed with me.',
      pageIndex: 0,
    });
    assert.equal(created1.ok, true);
    assert.equal(created1.note?.authorName, 'Elena');
    assert.equal(created1.note?.quoteText, 'The fog held the smell of salt and damp cedar.');

    const created2 = store1.addNote({
      bookKey: 'lib-saltwater-cedar',
      authorName: '   ',
      quoteText: 'A lantern on the pier.',
      body: '',
      pageIndex: 1,
    });
    assert.equal(created2.ok, true);
    assert.equal(created2.note?.authorName, 'A reader');
    assert.equal(created2.note?.body, '♥ Loved this line');

    // Reload from disk in a fresh store instance
    const store2 = new GuestBookNoteStore(filePath);
    const notes = store2.listNotes('lib-saltwater-cedar');
    assert.equal(notes.length, 2);
    assert.equal(notes[0].authorName, 'A reader');
    assert.equal(notes[1].authorName, 'Elena');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('GuestBookNoteStore enforces maxBooks cap and maxNotesPerBook cap to prevent unbounded disk growth', () => {
  const store = new GuestBookNoteStore(null, { maxBooks: 2, maxNotesPerBook: 2 });

  store.addNote({ bookKey: 'book-alpha', body: 'Note 1' });
  store.addNote({ bookKey: 'book-alpha', body: 'Note 2' });
  store.addNote({ bookKey: 'book-alpha', body: 'Note 3' });
  assert.equal(store.listNotes('book-alpha').length, 2);

  store.addNote({ bookKey: 'book-beta', body: 'Beta note' });
  store.addNote({ bookKey: 'book-gamma', body: 'Gamma note' });

  assert.equal(store.bookCount(), 2);
});

test('GuestBookNoteStore rejects empty submissions and sanitizes guest names', () => {
  const store = new GuestBookNoteStore(null);
  const bad = store.addNote({
    bookKey: 'lib-saltwater-cedar',
    body: '   ',
    quoteText: '',
  });
  assert.equal(bad.ok, false);
  assert.equal(bad.status, 400);
  assert.equal(sanitizeGuestReaderName('<b>  Nadia\n </b>'), 'b Nadia /b');
});
