import test from 'node:test';
import assert from 'node:assert/strict';
import { BoundedLookupCache } from './boundedLookupCache';

test('metadata cache coalesces requests, caches misses, expires, and bounds upstream concurrency', async () => {
  let now = 100; let calls = 0;
  const cache = new BoundedLookupCache<string>({maxEntries: 2, maxConcurrent: 1, ttlMs: 20, missTtlMs: 5, now: () => now});
  let release!: (value: string) => void;
  const load = () => { calls++; return new Promise<string>((done) => { release = done; }); };
  const first = cache.get('book', load);
  const shared = cache.get('book', load);
  assert.equal(await cache.get('other', async () => { throw new Error('Concurrency guard failed'); }), null);
  await Promise.resolve();
  release('Title');
  assert.deepEqual(await Promise.all([first, shared]), ['Title', 'Title']);
  assert.equal(calls, 1);
  assert.equal(await cache.get('book', async () => 'Wrong'), 'Title');
  let misses = 0;
  assert.equal(await cache.get('missing', async () => { misses++; return null; }), null);
  assert.equal(await cache.get('missing', async () => { misses++; return 'Wrong'; }), null);
  assert.equal(misses, 1);
  now += 6;
  assert.equal(await cache.get('missing', async () => 'Published now'), 'Published now');
  now += 21;
  assert.equal(await cache.get('book', async () => 'Updated title'), 'Updated title');
  await cache.get('third', async () => 'Third');
  assert.equal(await cache.get('missing', async () => 'Reloaded'), 'Reloaded');
});

test('failed lookups release slots and do not poison the cache', async () => {
  const cache = new BoundedLookupCache<string>({maxEntries: 2, maxConcurrent: 1, ttlMs: 20, missTtlMs: 5});
  await assert.rejects(cache.get('a', async () => { throw new Error('offline'); }));
  assert.equal(await cache.get('a', async () => 'Recovered'), 'Recovered');
});
