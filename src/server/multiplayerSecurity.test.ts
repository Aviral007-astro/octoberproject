import test from 'node:test';
import assert from 'node:assert/strict';
import { MultiplayerHub } from '../../october-island/src/multiplayer_hub';
test('admission floods are rejected without evicting existing HTTP sessions', () => {
  const hub = new MultiplayerHub();
  try {
    const original = hub.handleHttpSync({});
    assert.equal(original.ok, true);
    for (let i = 0; i < 59; i++) assert.equal(hub.handleHttpSync({}).ok, true);
    assert.equal(hub.handleHttpSync({}).ok, false);
    const retained = hub.handleHttpSync({sessionId: original.sessionId});
    assert.equal(retained.ok, true);
    assert.equal(retained.sessionId, original.sessionId);
  } finally { hub.dispose(); }
});
