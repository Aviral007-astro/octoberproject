import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export const SVG_SANDBOX_CSP = "default-src 'none'; sandbox";

export const DISABLED_AI_PAYLOAD = {
  ok: false,
  code: 'FEATURE_DISABLED',
  error: 'October is a 100% human-made writing studio. AI endpoints are disabled.',
} as const;

export interface TrustedIpRequestLike {
  ip?: string;
  socket?: { remoteAddress?: string };
}

/**
 * Resolves the client IP from Express's `req.ip` (which respects `app.set('trust proxy', 1)`)
 * or falls back to the raw socket address. Never reads spoofable raw `x-forwarded-for` directly.
 */
export function resolveTrustedClientIp(req: TrustedIpRequestLike): string {
  const fromExpress = typeof req.ip === 'string' ? req.ip.trim() : '';
  if (fromExpress) return fromExpress;
  const fromSocket = typeof req.socket?.remoteAddress === 'string' ? req.socket.remoteAddress.trim() : '';
  return fromSocket || 'unknown';
}

export interface SafetyReportRecord {
  ticketCode: string;
  reason: string;
  targetType: string;
  targetId: string;
  targetTitle?: string;
  details: string;
  urgent: boolean;
  status: 'received' | 'priority-review';
  slaLabel: string;
  createdAt: number;
}

export interface SafetyReportStoreOptions {
  maxRecords?: number;
  webhookUrl?: string;
  validateWebhookUrl?: (raw: string) => string;
  fetchImpl?: typeof fetch;
}

/**
 * Durable append-only JSONL store for safety & grievance reports with bounded retention
 * and optional non-blocking webhook escalation so reports survive server restarts.
 */
export class SafetyReportStore {
  private readonly filePath: string | null;
  private readonly maxRecords: number;
  private readonly webhookUrl: string;
  private readonly fetchImpl: typeof fetch;
  private records: SafetyReportRecord[] = [];

  constructor(filePath?: string | null, options?: SafetyReportStoreOptions) {
    this.filePath = filePath || null;
    this.maxRecords = Math.max(10, Math.min(10_000, options?.maxRecords ?? 2000));
    const rawWebhook = (options?.webhookUrl || '').trim();
    this.webhookUrl =
      rawWebhook && options?.validateWebhookUrl
        ? options.validateWebhookUrl(rawWebhook)
        : rawWebhook && /^https?:\/\//i.test(rawWebhook)
          ? rawWebhook
          : '';
    this.fetchImpl = options?.fetchImpl || fetch;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!this.filePath) return;
    try {
      if (!fs.existsSync(this.filePath)) return;
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed: SafetyReportRecord[] = [];
      for (const line of raw.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const item = JSON.parse(trimmed) as SafetyReportRecord;
          if (item && typeof item.ticketCode === 'string' && typeof item.createdAt === 'number') {
            parsed.push(item);
          }
        } catch {
          // Skip corrupted line without losing the rest of the log
        }
      }
      this.records = parsed.slice(-this.maxRecords);
    } catch {
      this.records = [];
    }
  }

  private persistCompact(): void {
    if (!this.filePath) return;
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmpPath = `${this.filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      const payload = this.records.map((r) => JSON.stringify(r)).join('\n') + (this.records.length ? '\n' : '');
      fs.writeFileSync(tmpPath, payload, { encoding: 'utf-8', mode: 0o600 });
      fs.renameSync(tmpPath, this.filePath);
    } catch {
      // Fall back to in-memory log if filesystem is read-only
    }
  }

  private appendSingle(record: SafetyReportRecord): void {
    if (!this.filePath) return;
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      fs.appendFileSync(this.filePath, `${JSON.stringify(record)}\n`, {
        encoding: 'utf-8',
        mode: 0o600,
      });
    } catch {
      // Fall back to in-memory log if filesystem is read-only
    }
  }

  addReport(record: SafetyReportRecord): SafetyReportRecord {
    this.records.push(record);
    if (this.records.length > this.maxRecords) {
      this.records = this.records.slice(-this.maxRecords);
      this.persistCompact();
    } else {
      this.appendSingle(record);
    }

    if (this.webhookUrl) {
      void this.forwardWebhook(record);
    }
    return record;
  }

  listReports(): SafetyReportRecord[] {
    return [...this.records];
  }

  private async forwardWebhook(record: SafetyReportRecord): Promise<void> {
    if (!this.webhookUrl) return;
    try {
      await this.fetchImpl(this.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'october.safety_report',
          ticketCode: record.ticketCode,
          reason: record.reason,
          urgent: record.urgent,
          targetType: record.targetType,
          targetId: record.targetId,
          targetTitle: record.targetTitle || '',
          details: record.details,
          createdAt: record.createdAt,
        }),
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      // Never fail user ticket issuance on webhook timeout
    }
  }
}
