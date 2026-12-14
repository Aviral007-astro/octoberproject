import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveRuntimeEnv } from '../../october-island/src/env_types';
import { WorldStore } from '../../october-island/src/world_store';

test('a leftover Gemini deployment key cannot enable island AI or outgoing calls', async () => {
  const oldKey = process.env.GEMINI_API_KEY;
  const oldFetch = globalThis.fetch;
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'october-human-only-'));
  let calls = 0;
  try {
    process.env.GEMINI_API_KEY = 'fake-test-key-not-a-real-credential';
    globalThis.fetch = async () => { calls++; throw new Error('Paid transport must not run'); };
    assert.equal(resolveRuntimeEnv().GEMINI_API_KEY, undefined);
    const world = new WorldStore({getEnv: () => resolveRuntimeEnv(), onBroadcast: () => {}, persistPath: path.join(temp, 'world.json')});
    assert.match((await world.runCronWeaver()).note, /AI generation is disabled/);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = oldKey;
    fs.rmSync(temp, {recursive: true, force: true});
  }
});
