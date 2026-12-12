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

const BOOK_KEY_RE = /^[a-z0-9][a-z0-9_-]{1,120}$/i;
const MAX_NOTES_PER_BOOK = 200;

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
 * Lightweight, persistent server-side store for zero-friction guest highlights
 * and margin notes on shared /book/:slug pages.
 */
export class GuestBookNoteStore {
  private readonly filePath: string | null;
  private notesByBook: Record<string, GuestBookNoteRecord[]> = {};

  constructor(filePath?: string | null) {
    this.filePath = filePath || null;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!this.filePath) return;
    try {
      if (!fs.existsSync(this.filePath)) return;
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        this.notesByBook = parsed as Record<string, GuestBookNoteRecord[]>;
      }
    } catch {
      this.notesByBook = {};
    }
  }

  private saveToDisk(): void {
    if (!this.filePath) return;
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.notesByBook, null, 2), 'utf-8');
    } catch {
      // Ignore disk write failure in read-only environments; memory store remains active.
    }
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
    this.notesByBook[key] = [note, ...existing].slice(0, MAX_NOTES_PER_BOOK);
    this.saveToDisk();

    return { ok: true, status: 201, note };
  }
}
