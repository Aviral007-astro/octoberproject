import type {
  BookCoverDesign,
  BookInspirationNode,
  ManuscriptSection,
  PublicationSettings,
  WritingDocument,
} from '../types';

/**
 * Chunk size kept safely below Firestore's 300,000-char string rule ceiling and
 * 1 MiB document size cap so arbitrarily large manuscripts, chapters, drafts,
 * and version snapshots sync losslessly without silent truncation.
 */
export const MANUSCRIPT_CHUNK_SIZE = 240_000;
export const MAX_MANUSCRIPT_SECTIONS = 50_000;
export const MAX_CHUNKS_PER_ITEM = 5_000;

export class ManuscriptLimitError extends Error {
  public readonly code: 'SECTION_LIMIT_EXCEEDED' | 'CHUNK_LIMIT_EXCEEDED';

  constructor(code: 'SECTION_LIMIT_EXCEEDED' | 'CHUNK_LIMIT_EXCEEDED', message: string) {
    super(message);
    this.name = 'ManuscriptLimitError';
    this.code = code;
  }
}

export interface IndexedChunk {
  chunkIndex: number;
  totalChunks?: number;
  contentChunk: string;
  contentHash?: string;
}

export type ChunkIntegrityErrorCode =
  | 'EMPTY_CHUNKS'
  | 'MISSING_CHUNK'
  | 'DUPLICATE_CHUNK'
  | 'OUT_OF_RANGE_INDEX'
  | 'TOTAL_MISMATCH'
  | 'HASH_MISMATCH'
  | 'CHAPTER_COUNT_MISMATCH';

export type ChunkReassemblyResult =
  | { ok: true; content: string; contentHash: string; chunkCount: number }
  | { ok: false; code: ChunkIntegrityErrorCode; error: string };

export type ChaptersReassemblyResult =
  | { ok: true; sections: ManuscriptSection[]; contentHash: string }
  | { ok: false; code: ChunkIntegrityErrorCode; error: string };

export interface ChapterChunkRecord {
  id: string;
  sectionId: string;
  kind: 'chapter' | 'scene';
  title: string;
  orderIndex: number;
  chunkIndex: number;
  totalChunks: number;
  contentHtml: string;
  contentHash: string;
  wordCount: number;
}

export interface PublicBookSnapshotPayload {
  id: string;
  docId: string;
  slug: string;
  ownerId: string;
  ownerName: string;
  ownerHandle: string;
  title: string;
  mood: WritingDocument['mood'];
  synopsis: string;
  coverUrl: string;
  coverDesignJson: string;
  contentPreviewHtml: string;
  wordCount: number;
  tags: string[];
  readingCircleEnabled: boolean;
  chapterCount: number;
  publishedRevision: number;
  contentHash: string;
  publication?: Omit<PublicationSettings, 'restrictedCode'>;
  inspirations?: BookInspirationNode[];
  chapters: ChapterChunkRecord[];
}

export type SyncConflictVerdict = 'no-conflict' | 'local-ahead' | 'remote-ahead' | 'conflict';

/**
 * Builds a Firestore-rule-safe (`^[a-zA-Z0-9_-]+$`) immutable revision / edition ID.
 */
export function buildRevisionId(prefix: string = 'rev'): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'rev';
  const ts = Date.now().toString(36);
  let rand = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    rand = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  } else {
    rand = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
  }
  return `${safePrefix}_${ts}_${rand}`.slice(0, 96);
}

/**
 * Splits any string into contiguous chunks of at most `chunkSize` characters.
 * Guarantees `splitContentIntoChunks(s).join('') === s` for all valid inputs,
 * and throws an explicit recoverable `ManuscriptLimitError` rather than ever
 * silently truncating content.
 */
export function splitContentIntoChunks(
  content: string,
  chunkSize: number = MANUSCRIPT_CHUNK_SIZE
): string[] {
  const safeSize = Math.max(1024, Math.floor(chunkSize));
  if (!content) return [''];
  if (content.length <= safeSize) return [content];
  const estimatedChunks = Math.ceil(content.length / safeSize);
  if (estimatedChunks > MAX_CHUNKS_PER_ITEM) {
    throw new ManuscriptLimitError(
      'CHUNK_LIMIT_EXCEEDED',
      `Content requires ${estimatedChunks} chunks, exceeding the ${MAX_CHUNKS_PER_ITEM}-chunk safety ceiling. Split into smaller chapters before syncing.`
    );
  }
  const chunks: string[] = [];
  for (let offset = 0; offset < content.length; offset += safeSize) {
    chunks.push(content.slice(offset, offset + safeSize));
  }
  return chunks;
}

/**
 * Validates chunk completeness, ordering, uniqueness, totalChunks consistency,
 * and optional contentHash integrity BEFORE returning reconstructed content.
 * Never silently returns incomplete or corrupted prose.
 */
export function reassembleAndValidateChunks(
  chunks: IndexedChunk[],
  options?: {
    expectedTotalChunks?: number;
    expectedHash?: string;
    label?: string;
  }
): ChunkReassemblyResult {
  const label = options?.label || 'manuscript';
  if (!Array.isArray(chunks) || chunks.length === 0) {
    if (options?.expectedTotalChunks === 0) {
      const emptyHash = computeContentHash('');
      if (options.expectedHash && options.expectedHash !== emptyHash) {
        return {
          ok: false,
          code: 'HASH_MISMATCH',
          error: `Integrity check failed for ${label}: expected content hash ${options.expectedHash}, got empty content.`,
        };
      }
      return { ok: true, content: '', contentHash: emptyHash, chunkCount: 0 };
    }
    return {
      ok: false,
      code: 'EMPTY_CHUNKS',
      error: `Missing content chunks for ${label}: expected ${options?.expectedTotalChunks ?? 'at least 1'} chunk(s), received 0.`,
    };
  }

  let declaredTotal: number | undefined =
    typeof options?.expectedTotalChunks === 'number' && options.expectedTotalChunks > 0
      ? options.expectedTotalChunks
      : undefined;

  const seen = new Map<number, string>();

  for (const chunk of chunks) {
    if (
      typeof chunk.chunkIndex !== 'number' ||
      !Number.isInteger(chunk.chunkIndex) ||
      chunk.chunkIndex < 0
    ) {
      return {
        ok: false,
        code: 'OUT_OF_RANGE_INDEX',
        error: `Corrupted chunk index (${String(chunk.chunkIndex)}) while reconstructing ${label}.`,
      };
    }

    if (typeof chunk.totalChunks === 'number') {
      if (!Number.isInteger(chunk.totalChunks) || chunk.totalChunks < 1) {
        return {
          ok: false,
          code: 'TOTAL_MISMATCH',
          error: `Invalid totalChunks metadata (${chunk.totalChunks}) while reconstructing ${label}.`,
        };
      }
      if (declaredTotal === undefined) {
        declaredTotal = chunk.totalChunks;
      } else if (declaredTotal !== chunk.totalChunks) {
        return {
          ok: false,
          code: 'TOTAL_MISMATCH',
          error: `Conflicting totalChunks metadata for ${label} (expected ${declaredTotal}, found ${chunk.totalChunks}).`,
        };
      }
    }

    if (seen.has(chunk.chunkIndex)) {
      return {
        ok: false,
        code: 'DUPLICATE_CHUNK',
        error: `Duplicate chunk #${chunk.chunkIndex} detected while reconstructing ${label}.`,
      };
    }

    seen.set(chunk.chunkIndex, typeof chunk.contentChunk === 'string' ? chunk.contentChunk : '');
  }

  const expectedCount = declaredTotal ?? chunks.length;
  if (seen.size !== expectedCount) {
    return {
      ok: false,
      code: 'MISSING_CHUNK',
      error: `Incomplete ${label}: received ${seen.size} of ${expectedCount} required chunks.`,
    };
  }

  const orderedParts: string[] = [];
  for (let i = 0; i < expectedCount; i += 1) {
    if (!seen.has(i)) {
      return {
        ok: false,
        code: 'MISSING_CHUNK',
        error: `Incomplete ${label}: chunk #${i} of ${expectedCount} is missing.`,
      };
    }
    orderedParts.push(seen.get(i)!);
  }

  // Ensure no stray chunk index >= expectedCount exists
  for (const idx of seen.keys()) {
    if (idx >= expectedCount) {
      return {
        ok: false,
        code: 'OUT_OF_RANGE_INDEX',
        error: `Chunk index #${idx} exceeds declared total ${expectedCount} for ${label}.`,
      };
    }
  }

  const content = orderedParts.join('');
  const contentHash = computeContentHash(content);
  if (options?.expectedHash && options.expectedHash !== contentHash) {
    return {
      ok: false,
      code: 'HASH_MISMATCH',
      error: `Integrity hash mismatch while reconstructing ${label} (expected ${options.expectedHash}, computed ${contentHash}).`,
    };
  }

  return {
    ok: true,
    content,
    contentHash,
    chunkCount: expectedCount,
  };
}

/**
 * Losslessly reassembles ordered chunks back into the exact original string.
 * Throws if chunk integrity validation fails so partial prose is never returned silently.
 */
export function reassembleChunks(
  chunks: IndexedChunk[],
  options?: { expectedTotalChunks?: number; expectedHash?: string; label?: string }
): string {
  if (!Array.isArray(chunks) || chunks.length === 0) return '';
  const result = reassembleAndValidateChunks(chunks, options);
  if (!result.ok) {
    throw new Error(result.error);
  }
  return result.content;
}

/**
 * Fast, deterministic dual-32-bit FNV-1a content fingerprint (16 hex chars)
 * suitable for browser and Node without async WebCrypto overhead.
 */
export function computeContentHash(
  contentHtml: string,
  sections?: Array<Pick<ManuscriptSection, 'id' | 'kind' | 'title' | 'contentHtml'>>,
  title?: string
): string {
  const parts: string[] = [title || '', contentHtml || ''];
  if (Array.isArray(sections) && sections.length > 0) {
    for (const s of sections) {
      parts.push(`|${s.id}:${s.kind}:${s.title}:${s.contentHtml || ''}`);
    }
  }
  const input = parts.join('\n');

  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= (c + i) & 0xffff;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${hex1}${hex2}`;
}

/**
 * Deterministic fingerprint across ordered publishable chapters/sections.
 */
export function computeChaptersContentHash(
  sections: Array<Pick<ManuscriptSection, 'id' | 'kind' | 'title' | 'contentHtml'>>
): string {
  return computeContentHash('', sections, '');
}

/**
 * Monotonic revision + content-hash conflict detection.
 */
export function detectSyncConflict(params: {
  localRevision?: number;
  localLastSyncedRevision?: number;
  localHash: string;
  localUpdatedAt: number;
  remoteRevision?: number;
  remoteHash?: string;
  remoteUpdatedAt?: number;
}): SyncConflictVerdict {
  const remoteRev = typeof params.remoteRevision === 'number' ? params.remoteRevision : 0;
  if (remoteRev <= 0) return 'local-ahead';

  if (params.remoteHash && params.remoteHash === params.localHash) {
    return 'no-conflict';
  }

  const baseRev =
    typeof params.localLastSyncedRevision === 'number'
      ? params.localLastSyncedRevision
      : typeof params.localRevision === 'number'
      ? params.localRevision
      : 0;

  if (remoteRev > baseRev) {
    return 'conflict';
  }

  return 'local-ahead';
}

/**
 * Generates a high-entropy, URL-safe restricted invite code (>= 24 chars,
 * matching firestore.rules `isValidInviteCode` >= 16 chars requirement) using
 * cryptographically secure random bytes.
 */
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateSecureInviteCode(): string {
  const bytes = new Uint8Array(20);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let token = '';
  for (let i = 0; i < bytes.length; i += 1) {
    token += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
  }
  return `OCT-${token.slice(0, 5)}-${token.slice(5, 10)}-${token.slice(10, 15)}-${token.slice(15, 20)}`;
}

/**
 * Clamps restricted invite lifetime strictly between 1 and 90 days (matching
 * firestore.rules `expiresAt <= request.time + duration.value(90, 'd')`).
 */
export function clampInviteExpiryDays(days?: number): number {
  if (typeof days !== 'number' || !Number.isFinite(days)) return 14;
  return Math.max(1, Math.min(90, Math.floor(days)));
}

/**
 * Splits publishable manuscript sections (`chapter` / `scene` only; NEVER
 * `research` or `note` working sheets) into lossless chunked records with
 * ZERO silent 250-chapter truncation. Throws an explicit recoverable
 * `ManuscriptLimitError` only if exceeding the 50,000-section hard ceiling.
 */
export function buildChunkedPublicChapters(
  bookId: string,
  docItem: Pick<WritingDocument, 'title' | 'contentHtml' | 'wordCount' | 'sections'>,
  chunkSize: number = MANUSCRIPT_CHUNK_SIZE
): ChapterChunkRecord[] {
  const rawSections = Array.isArray(docItem.sections)
    ? docItem.sections.filter((s) => s.kind === 'chapter' || s.kind === 'scene')
    : [];

  if (rawSections.length > MAX_MANUSCRIPT_SECTIONS) {
    throw new ManuscriptLimitError(
      'SECTION_LIMIT_EXCEEDED',
      `Manuscript has ${rawSections.length} publishable sections, exceeding the ${MAX_MANUSCRIPT_SECTIONS}-section limit.`
    );
  }

  const usedIds = new Set<string>();
  const sourceList: Array<{
    sectionId: string;
    kind: 'chapter' | 'scene';
    title: string;
    contentHtml: string;
    contentHash: string;
    wordCount: number;
  }> =
    rawSections.length > 0
      ? rawSections.map((s, idx) => {
          const baseId = s.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80) || `sec-${idx}`;
          let sectionId = baseId;
          if (usedIds.has(sectionId)) {
            sectionId = `${baseId.slice(0, 64)}_${idx}`;
          }
          usedIds.add(sectionId);
          const contentHtml = s.contentHtml || '';
          return {
            sectionId,
            kind: s.kind === 'scene' ? 'scene' : 'chapter',
            title: (s.title || `Chapter ${idx + 1}`).slice(0, 160),
            contentHtml,
            contentHash: computeContentHash(contentHtml),
            wordCount: Math.max(0, Math.min(5_000_000, Math.floor(s.wordCount || 0))),
          };
        })
      : [
          {
            sectionId: 'main',
            kind: 'chapter',
            title: (docItem.title || 'Chapter 1').slice(0, 160),
            contentHtml: docItem.contentHtml || '',
            contentHash: computeContentHash(docItem.contentHtml || ''),
            wordCount: Math.max(0, Math.min(5_000_000, Math.floor(docItem.wordCount || 0))),
          },
        ];

  const records: ChapterChunkRecord[] = [];
  sourceList.forEach((sec, orderIndex) => {
    const chunks = splitContentIntoChunks(sec.contentHtml, chunkSize);
    chunks.forEach((chunkHtml, chunkIndex) => {
      const id =
        chunks.length === 1
          ? `${sec.sectionId}`.slice(0, 120)
          : `${sec.sectionId}__c${chunkIndex}`.slice(0, 120);
      records.push({
        id,
        sectionId: sec.sectionId,
        kind: sec.kind,
        title: sec.title,
        orderIndex,
        chunkIndex,
        totalChunks: chunks.length,
        contentHtml: chunkHtml,
        contentHash: sec.contentHash,
        wordCount: chunkIndex === 0 ? sec.wordCount : 0,
      });
    });
  });

  return records;
}

/**
 * Strictly validates chunk completeness, ordering, chapter counts, and content
 * hashes before reconstructing public book or restricted invite chapters.
 * Never silently drops missing chunks or returns incomplete prose.
 */
export function reassembleAndValidateChapters(
  rows: Array<{
    sectionId: string;
    kind?: string;
    title?: string;
    orderIndex?: number;
    chunkIndex?: number;
    totalChunks?: number;
    contentHtml?: string;
    contentHash?: string;
    wordCount?: number;
    updatedAt?: number;
  }>,
  options?: {
    expectedChapterCount?: number;
    expectedContentHash?: string;
    label?: string;
  }
): ChaptersReassemblyResult {
  const label = options?.label || 'published book';
  if (!Array.isArray(rows) || rows.length === 0) {
    if (options?.expectedChapterCount === 0) {
      return { ok: true, sections: [], contentHash: computeChaptersContentHash([]) };
    }
    return {
      ok: false,
      code: 'EMPTY_CHUNKS',
      error: `No chapter chunks found for ${label} (expected ${options?.expectedChapterCount ?? 'at least 1'} chapter).`,
    };
  }

  const grouped = new Map<
    string,
    {
      sectionId: string;
      kind: 'chapter' | 'scene';
      title: string;
      orderIndex: number;
      wordCount: number;
      updatedAt: number;
      expectedSectionHash?: string;
      chunks: IndexedChunk[];
    }
  >();

  for (const row of rows) {
    const key = row.sectionId || 'main';
    const existing = grouped.get(key);
    const chunk: IndexedChunk = {
      chunkIndex: typeof row.chunkIndex === 'number' ? row.chunkIndex : 0,
      totalChunks: typeof row.totalChunks === 'number' ? row.totalChunks : undefined,
      contentChunk: row.contentHtml || '',
      contentHash: row.contentHash,
    };
    if (!existing) {
      grouped.set(key, {
        sectionId: key,
        kind: row.kind === 'scene' ? 'scene' : 'chapter',
        title: row.title || 'Chapter',
        orderIndex: typeof row.orderIndex === 'number' ? row.orderIndex : 0,
        wordCount: typeof row.wordCount === 'number' ? row.wordCount : 0,
        updatedAt: typeof row.updatedAt === 'number' ? row.updatedAt : Date.now(),
        expectedSectionHash: row.contentHash,
        chunks: [chunk],
      });
    } else {
      existing.chunks.push(chunk);
      if (typeof row.wordCount === 'number' && row.wordCount > existing.wordCount) {
        existing.wordCount = row.wordCount;
      }
      if (!existing.expectedSectionHash && row.contentHash) {
        existing.expectedSectionHash = row.contentHash;
      }
    }
  }

  const sortedEntries = Array.from(grouped.values()).sort((a, b) => a.orderIndex - b.orderIndex);

  if (
    typeof options?.expectedChapterCount === 'number' &&
    options.expectedChapterCount > 0 &&
    sortedEntries.length !== options.expectedChapterCount
  ) {
    return {
      ok: false,
      code: 'CHAPTER_COUNT_MISMATCH',
      error: `Incomplete ${label}: loaded ${sortedEntries.length} of ${options.expectedChapterCount} expected chapters.`,
    };
  }

  const sections: ManuscriptSection[] = [];
  for (const entry of sortedEntries) {
    const validated = reassembleAndValidateChunks(entry.chunks, {
      expectedHash: entry.expectedSectionHash,
      label: `${label} ("${entry.title}")`,
    });
    if (!validated.ok) {
      return validated;
    }
    sections.push({
      id: entry.sectionId,
      kind: entry.kind,
      title: entry.title,
      contentHtml: validated.content,
      contentHash: validated.contentHash,
      chunkCount: validated.chunkCount,
      wordCount: entry.wordCount,
      createdAt: entry.updatedAt,
      updatedAt: entry.updatedAt,
    });
  }

  const overallHash = computeChaptersContentHash(sections);
  if (options?.expectedContentHash && options.expectedContentHash !== overallHash) {
    return {
      ok: false,
      code: 'HASH_MISMATCH',
      error: `Edition integrity mismatch for ${label} (expected ${options.expectedContentHash}, computed ${overallHash}).`,
    };
  }

  return {
    ok: true,
    sections,
    contentHash: overallHash,
  };
}

/**
 * Reassembles chunked public chapters back into lossless `ManuscriptSection[]`,
 * throwing an explicit integrity error if any chunk is missing, duplicated, or corrupted.
 */
export function reassemblePublicChapters(
  rows: Array<{
    sectionId: string;
    kind?: string;
    title?: string;
    orderIndex?: number;
    chunkIndex?: number;
    totalChunks?: number;
    contentHtml?: string;
    contentHash?: string;
    wordCount?: number;
    updatedAt?: number;
  }>,
  options?: { expectedChapterCount?: number; expectedContentHash?: string; label?: string }
): ManuscriptSection[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const res = reassembleAndValidateChapters(rows, options);
  if (!res.ok) {
    throw new Error(res.error);
  }
  return res.sections;
}

/**
 * Builds a sanitized public book snapshot strictly stripped of ALL private
 * working fields (`marginNotes`, `betaInvites`, `cuttings`, `writingRoom`,
 * `collaboratorIds`, `publication.restrictedCode`, and `research`/`note` sections).
 */
export function buildSanitizedPublicBookSnapshot(params: {
  docItem: WritingDocument;
  uid: string;
  slug: string;
  safeCoverUrl: string;
  safeCoverDesign?: BookCoverDesign;
  ownerHandle: string;
}): PublicBookSnapshotPayload {
  const { docItem, uid, slug, safeCoverUrl, safeCoverDesign, ownerHandle } = params;
  const bookId = docItem.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  const chapters = buildChunkedPublicChapters(bookId, docItem);

  // Reconstruct logical sections purely to compute the canonical edition hash
  const validated = reassembleAndValidateChapters(chapters, {
    label: docItem.title || 'Public Edition',
  });
  if (!validated.ok) {
    throw new Error(validated.error);
  }

  const firstChapterHtml =
    validated.sections.length > 0 ? validated.sections[0].contentHtml : docItem.contentHtml || '';
  const contentPreviewHtml = firstChapterHtml.slice(0, 28_000);

  let sanitizedPublication: Omit<PublicationSettings, 'restrictedCode'> | undefined;
  if (docItem.publication) {
    const { restrictedCode: _omitCode, ...restPub } = docItem.publication;
    sanitizedPublication = {
      ...restPub,
      visibility: 'public-library',
    };
  }

  const coverDesignJson = safeCoverDesign
    ? JSON.stringify(safeCoverDesign).slice(0, 235_000)
    : '';

  return {
    id: bookId,
    docId: bookId,
    slug: slug.slice(0, 120),
    ownerId: uid,
    ownerName: (docItem.ownerName || 'Writer').slice(0, 80),
    ownerHandle: ownerHandle.slice(0, 40),
    title: (docItem.title || 'Untitled').slice(0, 160),
    mood: docItem.mood || 'casual',
    synopsis: (docItem.synopsis || '').slice(0, 600),
    coverUrl: safeCoverUrl.slice(0, 215_000),
    coverDesignJson,
    contentPreviewHtml,
    wordCount: Math.max(0, Math.min(5_000_000, Math.floor(docItem.wordCount || 0))),
    tags: (docItem.tags || []).slice(0, 10),
    readingCircleEnabled: Boolean(docItem.readingCircleEnabled),
    chapterCount: validated.sections.length,
    publishedRevision: Math.max(1, Math.floor(docItem.revision || 1)),
    contentHash: validated.contentHash,
    publication: sanitizedPublication,
    inspirations:
      Array.isArray(docItem.inspirations) && docItem.inspirations.length > 0
        ? docItem.inspirations.slice(0, 40)
        : undefined,
    chapters,
  };
}
