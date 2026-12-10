import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import {
  PerUserAiQuotaLimiter,
  verifyFirebaseIdToken,
  type CertProvider,
} from './firebaseAuthGuard';

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

const TEST_PROJECT_ID = 'october-test-project';
const TEST_KID = 'test-key-1';

const mockCertProvider: CertProvider = {
  async getCerts() {
    return { [TEST_KID]: publicKey };
  },
};

function b64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function signTestJwt(
  payload: Record<string, unknown>,
  headerOverrides?: Record<string, unknown>
): string {
  const header = { alg: 'RS256', typ: 'JWT', kid: TEST_KID, ...(headerOverrides || {}) };
  const hSeg = b64url(JSON.stringify(header));
  const pSeg = b64url(JSON.stringify(payload));
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${hSeg}.${pSeg}`);
  signer.end();
  const sig = signer.sign(privateKey);
  return `${hSeg}.${pSeg}.${b64url(sig)}`;
}

test('verifyFirebaseIdToken validates RS256 signature, claims, expiry, and email verification', async () => {
  const nowSec = 1_800_000_000;

  // Missing Authorization header
  const missing = await verifyFirebaseIdToken(undefined, {
    projectId: TEST_PROJECT_ID,
    certProvider: mockCertProvider,
    nowSec,
  });
  assert.equal(missing.ok, false);
  assert.equal(missing.code, 'AUTH_REQUIRED');

  // Valid RS256 token with verified email
  const validToken = signTestJwt({
    aud: TEST_PROJECT_ID,
    iss: `https://securetoken.google.com/${TEST_PROJECT_ID}`,
    sub: 'uid-alice',
    email: 'alice@example.com',
    email_verified: true,
    iat: nowSec - 60,
    auth_time: nowSec - 60,
    exp: nowSec + 3600,
  });
  const validRes = await verifyFirebaseIdToken(`Bearer ${validToken}`, {
    projectId: TEST_PROJECT_ID,
    certProvider: mockCertProvider,
    nowSec,
  });
  assert.equal(validRes.ok, true);
  assert.equal(validRes.user?.uid, 'uid-alice');
  assert.equal(validRes.user?.emailVerified, true);

  // Tampered payload fails cryptographic signature verification
  const [h, , s] = validToken.split('.');
  const tamperedPayload = b64url(
    JSON.stringify({
      aud: TEST_PROJECT_ID,
      iss: `https://securetoken.google.com/${TEST_PROJECT_ID}`,
      sub: 'uid-attacker',
      email: 'attacker@example.com',
      email_verified: true,
      iat: nowSec - 60,
      exp: nowSec + 3600,
    })
  );
  const tamperedRes = await verifyFirebaseIdToken(`Bearer ${h}.${tamperedPayload}.${s}`, {
    projectId: TEST_PROJECT_ID,
    certProvider: mockCertProvider,
    nowSec,
  });
  assert.equal(tamperedRes.ok, false);
  assert.equal(tamperedRes.code, 'INVALID_TOKEN');

  // Expired token rejected
  const expiredToken = signTestJwt({
    aud: TEST_PROJECT_ID,
    iss: `https://securetoken.google.com/${TEST_PROJECT_ID}`,
    sub: 'uid-alice',
    email_verified: true,
    iat: nowSec - 7200,
    exp: nowSec - 10,
  });
  const expiredRes = await verifyFirebaseIdToken(`Bearer ${expiredToken}`, {
    projectId: TEST_PROJECT_ID,
    certProvider: mockCertProvider,
    nowSec,
  });
  assert.equal(expiredRes.ok, false);
  assert.equal(expiredRes.code, 'TOKEN_EXPIRED');

  // Wrong audience rejected
  const wrongAud = signTestJwt({
    aud: 'other-firebase-project',
    iss: `https://securetoken.google.com/${TEST_PROJECT_ID}`,
    sub: 'uid-alice',
    email_verified: true,
    iat: nowSec - 30,
    exp: nowSec + 3600,
  });
  const wrongAudRes = await verifyFirebaseIdToken(`Bearer ${wrongAud}`, {
    projectId: TEST_PROJECT_ID,
    certProvider: mockCertProvider,
    nowSec,
  });
  assert.equal(wrongAudRes.ok, false);
  assert.equal(wrongAudRes.code, 'INVALID_TOKEN');

  // Unverified email rejected
  const unverified = signTestJwt({
    aud: TEST_PROJECT_ID,
    iss: `https://securetoken.google.com/${TEST_PROJECT_ID}`,
    sub: 'uid-alice',
    email_verified: false,
    iat: nowSec - 30,
    exp: nowSec + 3600,
  });
  const unverifiedRes = await verifyFirebaseIdToken(`Bearer ${unverified}`, {
    projectId: TEST_PROJECT_ID,
    certProvider: mockCertProvider,
    nowSec,
  });
  assert.equal(unverifiedRes.ok, false);
  assert.equal(unverifiedRes.code, 'EMAIL_UNVERIFIED');
});

test('PerUserAiQuotaLimiter enforces per-UID burst & daily quotas independently and resets after window', () => {
  const limiter = new PerUserAiQuotaLimiter({
    burstLimit: 2,
    burstWindowMs: 60_000,
    dailyLimit: 3,
    dailyWindowMs: 86_400_000,
  });

  const t0 = 1_800_000_000_000;
  // User A uses burst allowance (2 requests)
  assert.equal(limiter.consume('uid-a', t0).allowed, true);
  assert.equal(limiter.consume('uid-a', t0 + 1000).allowed, true);
  const burstBlocked = limiter.consume('uid-a', t0 + 2000);
  assert.equal(burstBlocked.allowed, false);
  assert.equal(burstBlocked.reason, 'BURST_LIMIT');

  // User B is unaffected by User A's burst limit
  assert.equal(limiter.consume('uid-b', t0 + 2000).allowed, true);

  // After burst window passes (61s), User A gets 3rd request, then hits daily limit (3)
  assert.equal(limiter.consume('uid-a', t0 + 61_000).allowed, true);
  const dailyBlocked = limiter.consume('uid-a', t0 + 122_000);
  assert.equal(dailyBlocked.allowed, false);
  assert.equal(dailyBlocked.reason, 'DAILY_QUOTA_EXCEEDED');
  assert.equal(dailyBlocked.dailyRemaining, 0);

  // After 24h rolling window elapses past all 3 requests, User A's quota resets cleanly
  const afterDay = limiter.consume('uid-a', t0 + 86_400_000 + 62_000);
  assert.equal(afterDay.allowed, true);
  assert.equal(afterDay.dailyRemaining, 2);
});
