import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { WritingDocument } from '../types';
import {
  buildBookShareUrl,
  buildHighlightNotificationTitle,
  extractLastSentencePreview,
  isExtrasEnabled,
  resolveInitialLandingView,
  stripHtmlToProse,
} from './editorialHelpers';

describe('editorialHelpers prose & sentence extraction', () => {
  it('strips HTML tags, entities, and whitespace into clean prose', () => {
    const raw = '<p>Rain tapped&nbsp;against &ldquo;the lantern&rdquo; &amp; faded.</p><p>She smiled.</p>';
    assert.equal(stripHtmlToProse(raw), 'Rain tapped against “the lantern” & faded. She smiled.');
  });

  it('extracts the last sentence from multi-chapter manuscripts and pairs short trailing lines', () => {
    const doc = {
      id: 'd1',
      contentHtml: '<p>Ignored fallback.</p>',
      sections: [
        {
          id: 'ch1',
          kind: 'chapter',
          title: 'Chapter 1',
          contentHtml: '<p>First chapter line.</p>',
          wordCount: 3,
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: 'ch2',
          kind: 'chapter',
          title: 'Chapter 2',
          contentHtml: '<p>The harbour bells rang twice before midnight. Then silence fell.</p>',
          wordCount: 10,
          createdAt: 2,
          updatedAt: 2,
        },
      ],
    } as WritingDocument;

    assert.equal(
      extractLastSentencePreview(doc),
      'The harbour bells rang twice before midnight. Then silence fell.'
    );
  });

  it('falls back gracefully when a manuscript has no prose yet and truncates overly long lines', () => {
    const emptyDoc = { id: 'd2', contentHtml: '<p>   </p>', synopsis: 'A quiet winter almanac.' } as WritingDocument;
    assert.equal(extractLastSentencePreview(emptyDoc), 'A quiet winter almanac.');

    const longSentence = `<p>${'Autumn light drifted across the cedar table '.repeat(8)}</p>`;
    const preview = extractLastSentencePreview({ id: 'd3', contentHtml: longSentence } as WritingDocument, 80);
    assert.ok(preview.length <= 80);
    assert.ok(preview.endsWith('…'));
  });
});

describe('editorialHelpers share URLs & highlight notifications', () => {
  it('builds clean public /book/:slug URLs and appends restricted codes when applicable', () => {
    const publicDoc = { id: 'doc-1', slug: 'lanterns-of-october' } as WritingDocument;
    assert.equal(
      buildBookShareUrl(publicDoc, 'https://october.ink/'),
      'https://october.ink/book/lanterns-of-october'
    );

    const restrictedDoc = {
      id: 'doc-2',
      slug: 'secret-draft',
      publication: { visibility: 'restricted-link', restrictedCode: 'OCT-77' },
    } as WritingDocument;
    assert.equal(
      buildBookShareUrl(restrictedDoc, 'https://october.ink'),
      'https://october.ink/book/secret-draft?code=OCT-77'
    );
  });

  it('formats author inbox notification titles for hearted reader lines', () => {
    assert.equal(
      buildHighlightNotificationTitle('Alex', 'Lanterns of October', 'Chapter 2'),
      'Alex highlighted your line in Chapter 2 of “Lanterns of October”'
    );
    assert.equal(
      buildHighlightNotificationTitle('', 'Lanterns of October'),
      'A reader highlighted your line in “Lanterns of October”'
    );
  });
});

describe('resolveInitialLandingView & isExtrasEnabled', () => {
  const sampleDocs = [
    { id: 'doc-welcome-october', updatedAt: 100, isDemoSample: false },
    { id: 'doc-latest', updatedAt: 200, isDemoSample: false },
    { id: 'demo-library', updatedAt: 999, isDemoSample: true },
  ];

  it('lands first-time visitors straight on their most recent editable page (including starter page)', () => {
    const decision = resolveInitialLandingView({
      hasPublicRoute: false,
      hasSprintInvite: false,
      search: '',
      hasVisitedBefore: false,
      documents: sampleDocs,
    });
    assert.deepEqual(decision, { initialTab: 'notebook', initialEditorDocId: 'doc-latest' });

    const starterOnly = resolveInitialLandingView({
      hasPublicRoute: false,
      hasSprintInvite: false,
      search: '',
      hasVisitedBefore: false,
      documents: [{ id: 'doc-welcome-october', updatedAt: 100, isDemoSample: true }],
    });
    assert.deepEqual(starterOnly, {
      initialTab: 'notebook',
      initialEditorDocId: 'doc-welcome-october',
    });
  });

  it('lands returning visitors or ?view=desk on the Desk', () => {
    const returning = resolveInitialLandingView({
      hasPublicRoute: false,
      hasSprintInvite: false,
      search: '',
      hasVisitedBefore: true,
      documents: sampleDocs,
    });
    assert.deepEqual(returning, { initialTab: 'notebook', initialEditorDocId: null });

    const explicitDesk = resolveInitialLandingView({
      hasPublicRoute: false,
      hasSprintInvite: false,
      search: '?view=desk',
      hasVisitedBefore: false,
      documents: sampleDocs,
    });
    assert.deepEqual(explicitDesk, { initialTab: 'notebook', initialEditorDocId: null });
  });

  it('drops sprint invite links straight onto October Island', () => {
    const decision = resolveInitialLandingView({
      hasPublicRoute: false,
      hasSprintInvite: true,
      search: '?sprint=bonfire&room=autumn-42',
      hasVisitedBefore: false,
      documents: sampleDocs,
    });
    assert.deepEqual(decision, { initialTab: 'island', initialEditorDocId: null });
  });

  it('keeps side-quest Extras disabled by default until toggled on', () => {
    assert.equal(isExtrasEnabled(undefined), false);
    assert.equal(isExtrasEnabled({}), false);
    assert.equal(isExtrasEnabled({ extrasEnabled: false }), false);
    assert.equal(isExtrasEnabled({ extrasEnabled: true }), true);
  });
});

