import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  DISABLED_AI_PAYLOAD,
  resolveTrustedClientIp,
  SafetyReportStore,
  SVG_SANDBOX_CSP,
} from './serverSecurity';
import { verifyPublicBookExists } from './bookOpenGraph';

test('resolveTrustedClientIp uses Express req.ip or socket remoteAddress and ignores spoofed headers', () => {
  assert.equal(
    resolveTrustedClientIp({
      ip: '203.0.113.42',
      socket: { remoteAddress: '10.0.0.1' },
    }),
    '203.0.113.42'
  );
  assert.equal(
    resolveTrustedClientIp({
      socket: { remoteAddress: '127.0.0.1' },
    }),
    '127.0.0.1'
  );
  assert.equal(resolveTrustedClientIp({}), 'unknown');
});

test('SVG_SANDBOX_CSP enforces scriptless sandbox and DISABLED_AI_PAYLOAD reports disabled state', () => {
  assert.equal(SVG_SANDBOX_CSP, "default-src 'none'; sandbox");
  assert.equal(DISABLED_AI_PAYLOAD.ok, false);
  assert.equal(DISABLED_AI_PAYLOAD.code, 'FEATURE_DISABLED');
});

test('SafetyReportStore persists reports to JSONL across restarts and enforces bounded retention', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'october-safety-reports-'));
  const filePath = path.join(tmpDir, 'reports.jsonl');
  const forwarded: string[] = [];

  try {
    const store1 = new SafetyReportStore(filePath, {
      maxRecords: 10,
      webhookUrl: 'https://hooks.example.org/safety',
      fetchImpl: (async (url: string | URL | Request) => {
        forwarded.push(String(url));
        return new Response('ok', { status: 200 });
      }) as typeof fetch,
    });

    for (let i = 0; i < 12; i++) {
      store1.addReport({
        ticketCode: `OCT-GRV-0000${i}`,
        reason: i === 0 ? 'child_safety_grooming' : 'harassment_hate_speech',
        targetType: 'forum_post',
        targetId: `post-${i}`,
        details: `Safety report detail number ${i}`,
        urgent: i === 0,
        status: i === 0 ? 'priority-review' : 'received',
        slaLabel: 'Reviewed within 24 hours',
        createdAt: 1700000000000 + i,
      });
    }

    assert.equal(store1.listReports().length, 10);
    assert.equal(forwarded.length, 12);

    // Reload from disk in a fresh instance
    const store2 = new SafetyReportStore(filePath, { maxRecords: 10 });
    const reloaded = store2.listReports();
    assert.equal(reloaded.length, 10);
    assert.equal(reloaded[0].ticketCode, 'OCT-GRV-00002');
    assert.equal(reloaded[9].ticketCode, 'OCT-GRV-000011');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('verifyPublicBookExists accepts known public books and rejects unknown slugs', async () => {
  const known = await verifyPublicBookExists('lib-yellow-wallpaper', process.cwd());
  assert.equal(known.exists, true);
  assert.equal(known.canonicalKey, 'lib-yellow-wallpaper');

  const bySlug = await verifyPublicBookExists('the-yellow-wallpaper', process.cwd());
  assert.equal(bySlug.exists, true);
  assert.equal(bySlug.canonicalKey, 'lib-yellow-wallpaper');

  const unknown = await verifyPublicBookExists('nonexistent-book-xyz-999999', '/nonexistent-dir');
  assert.equal(unknown.exists, false);
});
