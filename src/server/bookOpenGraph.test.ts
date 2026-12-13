import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRequestOrigin,
  injectBookOpenGraphHtml,
  renderBookCoverOgSvg,
  resolvePublicBookForOg,
  type BookOgMetadata,
} from './bookOpenGraph';

const SAMPLE_HTML = `<!doctype html>
<html lang="en">
  <head>
    <title>October: Writing Studio &amp; Reading Circles</title>
    <meta name="description" content="Default description" />
    <meta property="og:title" content="October" />
    <meta property="og:description" content="Default og description" />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
  </head>
  <body><div id="root"></div></body>
</html>`;

test('injectBookOpenGraphHtml replaces title/meta tags, injects OG/Twitter/JSON-LD, and escapes HTML/XSS payloads', () => {
  const meta: BookOgMetadata = {
    slug: 'the-yellow-wallpaper',
    title: 'The Yellow & "Wallpaper" </script><script>alert(1)</script>',
    authorName: 'Charlotte Perkins Gilman',
    synopsis: 'First published in 1892. Public domain.',
    coverUrl: '',
    clothBgHex: '#B84A24',
    clothTextHex: '#171717',
    clothAccentHex: '#B84A24',
    wordCount: 312,
  };

  const out = injectBookOpenGraphHtml(
    SAMPLE_HTML,
    meta,
    'https://october.press/book/the-yellow-wallpaper',
    'https://october.press/api/og/book/the-yellow-wallpaper.svg'
  );

  assert.match(out, /<meta property="og:type" content="book" \/>/);
  assert.match(out, /<meta property="og:url" content="https:\/\/october\.press\/book\/the-yellow-wallpaper" \/>/);
  assert.match(out, /<meta property="og:image" content="https:\/\/october\.press\/api\/og\/book\/the-yellow-wallpaper\.svg" \/>/);
  assert.match(out, /<meta name="twitter:image" content="https:\/\/october\.press\/api\/og\/book\/the-yellow-wallpaper\.svg" \/>/);
  assert.match(out, /<script type="application\/ld\+json">/);
  // Ensure raw closing script tag cannot break out of JSON-LD or HTML attributes
  assert.equal(out.includes('</script><script>alert(1)'), false);
});

test('renderBookCoverOgSvg outputs valid 1200x630 SVG with escaped XML entities', () => {
  const svg = renderBookCoverOgSvg({
    slug: 'the-yellow-wallpaper',
    title: 'The Yellow & Wallpaper',
    authorName: 'Charlotte Perkins Gilman',
    synopsis: 'First published in 1892. Public domain.',
    coverUrl: '',
    clothBgHex: '#B84A24',
    clothTextHex: '#171717',
    clothAccentHex: '#B84A24',
    wordCount: 312,
  });

  assert.ok(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.match(svg, /width="1200" height="630"/);
  assert.match(svg, /The Yellow &amp; Wallpaper/);
  assert.match(svg, /CHARLOTTE PERKINS GILMAN/);
  assert.match(svg, /#B84A24/);
});

test('resolvePublicBookForOg resolves seed public library books by slug or id', async () => {
  const byId = await resolvePublicBookForOg('lib-yellow-wallpaper', process.cwd());
  assert.equal(byId.title, 'The Yellow Wallpaper');
  assert.equal(byId.authorName, 'Charlotte Perkins Gilman');
  assert.equal(byId.coverUrl, '');
  assert.equal(byId.clothBgHex, '#B84A24');

  const bySlug = await resolvePublicBookForOg('the-yellow-wallpaper', process.cwd());
  assert.equal(bySlug.title, 'The Yellow Wallpaper');
});

test('buildRequestOrigin honors APP_URL and forwarded headers', () => {
  assert.equal(
    buildRequestOrigin({ host: 'localhost:3000' }, 'https://october.example.com/subpath'),
    'https://october.example.com'
  );
  assert.equal(
    buildRequestOrigin({ 'x-forwarded-proto': 'https', 'x-forwarded-host': 'books.example.com' }),
    'https://books.example.com'
  );
});
