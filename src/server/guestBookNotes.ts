import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { screenContentForSafety } from '../utils/safetyModeration.ts';

export interface GuestBookNoteRecord {
  id: string;
  docId: string;
  authorId: string;
  authorName: string;
  pageIndex: number;
  quoteText: string;
  body: string;
  commentKind: 'feedback';
  isPrivate: false;
  resolved: false;
  replies: [];
  createdAt: number;
  updatedAt: number;
}

export interface CreateGuestNoteInput {
  bookKey: string;
  authorName?: string;
  quoteText?: string;
  body: string;
  pageIndex?: number;
}

export interface CreateGuestNoteResult {
  ok: boolean;
  note?: GuestBookNoteRecord;
  error?: string;
  status?: number;
}

export interface GuestBookNoteStoreOptions {
  maxBooks?: number;
  maxNotesPerBook?: number;
}

const BOOK_KEY_RE = /^[a-z0-9][a-z0-9_-]{1,120}$/i;
const DEFAULT_MAX_BOOKS = 300;
const DEFAULT_MAX_NOTES_PER_BOOK = 100;

export function normalizeBookKey(raw: string): string {
  const cleaned = String(raw || '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 120);
  return BOOK_KEY_RE.test(cleaned) ? cleaned : '';
}

export function sanitizeGuestReaderName(raw?: string): string {
  const cleaned = String(raw || '')
    .replace(/[\r\n\t<>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
  return cleaned || 'A reader';
}

/**
 * Bounded, atomic server-side store for zero-friction guest highlights
 * and margin notes on verified public /book/:slug pages.
 */
export class GuestBookNoteStore {
  private readonly filePath: string | null;
  private readonly maxBooks: number;
  private readonly maxNotesPerBook: number;
  private notesByBook: Record<string, GuestBookNoteRecord[]> = {};

  constructor(filePath?: string | null, options?: GuestBookNoteStoreOptions) {
    this.filePath = filePath || null;
    this.maxBooks = Math.max(1, Math.min(2000, options?.maxBooks ?? DEFAULT_MAX_BOOKS));
    this.maxNotesPerBook = Math.max(
      1,
      Math.min(500, options?.maxNotesPerBook ?? DEFAULT_MAX_NOTES_PER_BOOK)
    );
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!this.filePath) return;
    try {
      if (!fs.existsSync(this.filePath)) return;
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const sanitized: Record<string, GuestBookNoteRecord[]> = {};
        for (const [rawKey, value] of Object.entries(parsed as Record<string, unknown>)) {
          const key = normalizeBookKey(rawKey);
          if (!key || !Array.isArray(value)) continue;
          sanitized[key] = (value as GuestBookNoteRecord[]).slice(0, this.maxNotesPerBook);
        }
        this.notesByBook = sanitized;
        this.enforceBookCap();
      }
    } catch {
      this.notesByBook = {};
    }
  }

  private enforceBookCap(): void {
    const keys = Object.keys(this.notesByBook);
    if (keys.length <= this.maxBooks) return;

    const sortedByLatestActivity = keys
      .map((key) => {
        const list = this.notesByBook[key];
        const latestAt = list.reduce((max, item) => Math.max(max, item.createdAt || 0), 0);
        return { key, latestAt };
      })
      .sort((a, b) => b.latestAt - a.latestAt);

    const keep = new Set(sortedByLatestActivity.slice(0, this.maxBooks).map((entry) => entry.key));
    for (const key of keys) {
      if (!keep.has(key)) {
        delete this.notesByBook[key];
      }
    }
  }

  private saveToDisk(): void {
    if (!this.filePath) return;
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmpPath = `${this.filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.notesByBook, null, 2), {
        encoding: 'utf-8',
        mode: 0o600,
      });
      fs.renameSync(tmpPath, this.filePath);
    } catch {
      // Ignore disk write failure in read-only environments; memory store remains active.
    }
  }

  bookCount(): number {
    return Object.keys(this.notesByBook).length;
  }

  listNotes(bookKey: string): GuestBookNoteRecord[] {
    const key = normalizeBookKey(bookKey);
    if (!key) return [];
    const list = this.notesByBook[key];
    return Array.isArray(list) ? [...list] : [];
  }

  addNote(input: CreateGuestNoteInput): CreateGuestNoteResult {
    const key = normalizeBookKey(input.bookKey);
    if (!key) {
      return { ok: false, status: 400, error: 'Invalid book identifier.' };
    }

    const body = String(input.body || '').replace(/\r\n/g, '\n').trim().slice(0, 1000);
    const quoteText = String(input.quoteText || '').replace(/\s+/g, ' ').trim().slice(0, 260);
    if (!body && !quoteText) {
      return { ok: false, status: 400, error: 'Please write a short note or select a line.' };
    }

    const authorName = sanitizeGuestReaderName(input.authorName);
    const safetyCheckText = [authorName, quoteText, body].filter(Boolean).join('\n');
    const verdict = screenContentForSafety(safetyCheckText, 'comment_or_chat');
    if (!verdict.allowed) {
      return {
        ok: false,
        status: 400,
        error: verdict.message || 'This note could not be posted by October Safety Check.',
      };
    }

    const now = Date.now();
    const pageIndex =
      typeof input.pageIndex === 'number' && Number.isFinite(input.pageIndex)
        ? Math.max(0, Math.min(500, Math.trunc(input.pageIndex)))
        : 0;

    const note: GuestBookNoteRecord = {
      id: `gnt-${crypto.randomUUID().slice(0, 12)}`,
      docId: key,
      authorId: 'guest-reader',
      authorName,
      pageIndex,
      quoteText,
      body: body || '♥ Loved this line',
      commentKind: 'feedback',
      isPrivate: false,
      resolved: false,
      replies: [],
      createdAt: now,
      updatedAt: now,
    };

    const existing = this.notesByBook[key] || [];
    this.notesByBook[key] = [note, ...existing].slice(0, this.maxNotesPerBook);
    this.enforceBookCap();
    this.saveToDisk();

    return { ok: true, status: 201, note };
  }
}
