import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const GOOGLE_SECURETOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  authTime: number;
  exp: number;
}

export interface TokenVerificationResult {
  ok: boolean;
  user?: VerifiedFirebaseUser;
  code?: 'AUTH_REQUIRED' | 'INVALID_TOKEN' | 'TOKEN_EXPIRED' | 'EMAIL_UNVERIFIED' | 'CERTS_UNAVAILABLE';
  error?: string;
}

export interface CertProvider {
  getCerts(): Promise<Record<string, string>>;
}

let cachedProjectId: string | null = null;

export function getFirebaseProjectId(): string {
  if (process.env.FIREBASE_PROJECT_ID?.trim()) {
    return process.env.FIREBASE_PROJECT_ID.trim();
  }
  if (cachedProjectId) return cachedProjectId;
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as { projectId?: string };
      if (parsed.projectId) {
        cachedProjectId = parsed.projectId;
        return parsed.projectId;
      }
    }
  } catch {
    // fallback below
  }
  return 'gen-lang-client-0301567102';
}

class GoogleX509CertCache implements CertProvider {
  private certs: Record<string, string> | null = null;
  private expiresAt = 0;

  async getCerts(): Promise<Record<string, string>> {
    const now = Date.now();
    if (this.certs && now < this.expiresAt) {
      return this.certs;
    }
    const resp = await fetch(GOOGLE_SECURETOKEN_CERTS_URL, {
      signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) {
      throw new Error(`Cert fetch failed with status ${resp.status}`);
    }
    const cacheControl = resp.headers.get('cache-control') || '';
    const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
    const ttlMs = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) * 1000 : 3600_000;
    const data = (await resp.json()) as Record<string, string>;
    this.certs = data;
    this.expiresAt = now + ttlMs;
    return data;
  }
}

const defaultCertProvider = new GoogleX509CertCache();

function base64UrlDecodeToBuffer(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

function parseJsonSegment<T>(segment: string): T | null {
  try {
    return JSON.parse(base64UrlDecodeToBuffer(segment).toString('utf-8')) as T;
  } catch {
    return null;
  }
}

/**
 * Cryptographically verifies a Firebase Auth ID token (RS256 JWT) against
 * Google's public SecureToken X.509 certificates (zero IAM / firebase-admin
 * service account required).
 */
export async function verifyFirebaseIdToken(
  authorizationHeader: string | undefined,
  options?: {
    projectId?: string;
    certProvider?: CertProvider;
    nowSec?: number;
    requireEmailVerified?: boolean;
  }
): Promise<TokenVerificationResult> {
  if (!authorizationHeader || !authorizationHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      code: 'AUTH_REQUIRED',
      error: 'Sign in with a verified October account to use October AI.',
    };
  }

  const rawToken = authorizationHeader.slice('Bearer '.length).trim();
  const parts = rawToken.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    return {
      ok: false,
      code: 'INVALID_TOKEN',
      error: 'Malformed authentication token.',
    };
  }

  const [headerSeg, payloadSeg, sigSeg] = parts;
  const header = parseJsonSegment<{ alg?: string; kid?: string }>(headerSeg);
  const payload = parseJsonSegment<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
  }>(payloadSeg);

  if (!header || !payload || header.alg !== 'RS256' || !header.kid) {
    return {
      ok: false,
      code: 'INVALID_TOKEN',
      error: 'Unsupported or invalid authentication token header.',
    };
  }

  const projectId = options?.projectId || getFirebaseProjectId();
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  const nowSec = typeof options?.nowSec === 'number' ? options.nowSec : Math.floor(Date.now() / 1000);

  if (payload.aud !== projectId || payload.iss !== expectedIssuer) {
    return {
      ok: false,
      code: 'INVALID_TOKEN',
      error: 'Token audience or issuer does not match this October project.',
    };
  }

  if (typeof payload.sub !== 'string' || payload.sub.length < 1 || payload.sub.length > 128) {
    return {
      ok: false,
      code: 'INVALID_TOKEN',
      error: 'Token subject is missing.',
    };
  }

  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    return {
      ok: false,
      code: 'TOKEN_EXPIRED',
      error: 'Your session expired. Refresh or sign in again to continue.',
    };
  }

  // Allow 60s clock skew on iat
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 60) {
    return {
      ok: false,
      code: 'INVALID_TOKEN',
      error: 'Token issued-at timestamp is invalid.',
    };
  }

  let certs: Record<string, string>;
  try {
    certs = await (options?.certProvider || defaultCertProvider).getCerts();
  } catch {
    return {
      ok: false,
      code: 'CERTS_UNAVAILABLE',
      error: 'Unable to verify authentication signature right now. Please retry shortly.',
    };
  }

  const pem = certs[header.kid];
  if (!pem) {
    return {
      ok: false,
      code: 'INVALID_TOKEN',
      error: 'Unknown signing key identifier on authentication token.',
    };
  }

  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerSeg}.${payloadSeg}`);
    verifier.end();
    const signatureBytes = base64UrlDecodeToBuffer(sigSeg);
    const validSig = verifier.verify(pem, signatureBytes);
    if (!validSig) {
      return {
        ok: false,
        code: 'INVALID_TOKEN',
        error: 'Authentication token signature verification failed.',
      };
    }
  } catch {
    return {
      ok: false,
      code: 'INVALID_TOKEN',
      error: 'Could not verify token cryptographic signature.',
    };
  }

  const requireVerified = options?.requireEmailVerified !== false;
  if (requireVerified && payload.email_verified !== true) {
    return {
      ok: false,
      code: 'EMAIL_UNVERIFIED',
      error: 'Verify your account email address before using October AI.',
    };
  }

  return {
    ok: true,
    user: {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : '',
      emailVerified: Boolean(payload.email_verified),
      authTime: typeof payload.auth_time === 'number' ? payload.auth_time : payload.iat,
      exp: payload.exp,
    },
  };
}

/**
 * Per-UID burst + rolling 24h AI usage quota limiter so one verified user cannot
 * exhaust shared API budgets.
 */
export interface UserQuotaCheck {
  allowed: boolean;
  dailyRemaining: number;
  dailyLimit: number;
  retryAfterSec?: number;
  reason?: 'BURST_LIMIT' | 'DAILY_QUOTA_EXCEEDED';
}

export class PerUserAiQuotaLimiter {
  private readonly burstLimit: number;
  private readonly burstWindowMs: number;
  private readonly dailyLimit: number;
  private readonly dailyWindowMs: number;
  private readonly burstBuckets = new Map<string, number[]>();
  private readonly dailyBuckets = new Map<string, number[]>();

  constructor(options?: {
    burstLimit?: number;
    burstWindowMs?: number;
    dailyLimit?: number;
    dailyWindowMs?: number;
  }) {
    this.burstLimit = options?.burstLimit ?? 6;
    this.burstWindowMs = options?.burstWindowMs ?? 60_000;
    this.dailyLimit = options?.dailyLimit ?? 30;
    this.dailyWindowMs = options?.dailyWindowMs ?? 86_400_000;
  }

  consume(uid: string, nowMs: number = Date.now()): UserQuotaCheck {
    const burstTimestamps = (this.burstBuckets.get(uid) || []).filter(
      (ts) => nowMs - ts < this.burstWindowMs
    );
    const dailyTimestamps = (this.dailyBuckets.get(uid) || []).filter(
      (ts) => nowMs - ts < this.dailyWindowMs
    );

    if (dailyTimestamps.length >= this.dailyLimit) {
      const oldest = dailyTimestamps[0] || nowMs;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.dailyWindowMs - nowMs) / 1000));
      this.dailyBuckets.set(uid, dailyTimestamps);
      return {
        allowed: false,
        dailyRemaining: 0,
        dailyLimit: this.dailyLimit,
        retryAfterSec,
        reason: 'DAILY_QUOTA_EXCEEDED',
      };
    }

    if (burstTimestamps.length >= this.burstLimit) {
      const oldest = burstTimestamps[0] || nowMs;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.burstWindowMs - nowMs) / 1000));
      this.burstBuckets.set(uid, burstTimestamps);
      return {
        allowed: false,
        dailyRemaining: Math.max(0, this.dailyLimit - dailyTimestamps.length),
        dailyLimit: this.dailyLimit,
        retryAfterSec,
        reason: 'BURST_LIMIT',
      };
    }

    burstTimestamps.push(nowMs);
    dailyTimestamps.push(nowMs);
    this.burstBuckets.set(uid, burstTimestamps);
    this.dailyBuckets.set(uid, dailyTimestamps);

    if (this.dailyBuckets.size > 5000) {
      for (const [k, list] of this.dailyBuckets.entries()) {
        if (list.every((ts) => nowMs - ts >= this.dailyWindowMs)) {
          this.dailyBuckets.delete(k);
          this.burstBuckets.delete(k);
        }
      }
    }

    return {
      allowed: true,
      dailyRemaining: Math.max(0, this.dailyLimit - dailyTimestamps.length),
      dailyLimit: this.dailyLimit,
    };
  }
}
