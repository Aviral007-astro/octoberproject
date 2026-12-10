import { SaveSyncStatus } from '../types';

const IDB_NAME = 'october_db_v2';
const IDB_VERSION = 1;
const IDB_STORE = 'kv_store';
const PENDING_SYNC_QUEUE_KEY = 'pending_doc_sync_queue_v1';

let activeScope = 'guest';
let dbPromise: Promise<IDBDatabase | null> | null = null;
const memoryMirror = new Map<string, string>();
let pendingLocalWrites = 0;

export interface SyncStatusSnapshot {
  status: SaveSyncStatus;
  lastSavedAt: number | null;
  lastSyncedAt: number | null;
  lastError: string | null;
  storageWarning: string | null;
  pendingCount: number;
  offlineQueueCount: number;
}

let currentSyncState: SyncStatusSnapshot = {
  status: 'saved-local',
  lastSavedAt: null,
  lastSyncedAt: null,
  lastError: null,
  storageWarning: null,
  pendingCount: 0,
  offlineQueueCount: 0,
};

type SyncListener = (snapshot: SyncStatusSnapshot) => void;
const syncListeners = new Set<SyncListener>();

function emitSyncState(): void {
  const copy = { ...currentSyncState };
  syncListeners.forEach((fn) => {
    try {
      fn(copy);
    } catch {
      // ignore subscriber errors
    }
  });
}

export function subscribeSyncStatus(listener: SyncListener): () => void {
  syncListeners.add(listener);
  listener({ ...currentSyncState });
  return () => {
    syncListeners.delete(listener);
  };
}

export function getSyncStatusSnapshot(): SyncStatusSnapshot {
  return { ...currentSyncState };
}

export function updateSyncStatus(partial: Partial<SyncStatusSnapshot>): void {
  currentSyncState = {
    ...currentSyncState,
    ...partial,
  };
  emitSyncState();
}

export function markSyncStart(): void {
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  currentSyncState = {
    ...currentSyncState,
    pendingCount: currentSyncState.pendingCount + 1,
    status: isOffline ? 'offline' : 'saving',
    lastError: isOffline ? currentSyncState.lastError : null,
  };
  emitSyncState();
}

export function markSyncSuccess(cloudSynced: boolean): void {
  const nextPending = Math.max(0, currentSyncState.pendingCount - 1);
  const now = Date.now();
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  currentSyncState = {
    ...currentSyncState,
    pendingCount: nextPending,
    lastSavedAt: now,
    lastSyncedAt: cloudSynced ? now : currentSyncState.lastSyncedAt,
    lastError: null,
    status: isOffline
      ? 'offline'
      : nextPending > 0 || pendingLocalWrites > 0
      ? 'saving'
      : cloudSynced
      ? 'synced'
      : 'saved-local',
  };
  emitSyncState();
}

export function markSyncFailure(errorMessage: string): void {
  const nextPending = Math.max(0, currentSyncState.pendingCount - 1);
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  currentSyncState = {
    ...currentSyncState,
    pendingCount: nextPending,
    lastError: errorMessage,
    status: isOffline ? 'offline' : 'sync-failed',
  };
  emitSyncState();
}

export function setStorageWarning(message: string | null): void {
  if (currentSyncState.storageWarning === message) return;
  currentSyncState = {
    ...currentSyncState,
    storageWarning: message,
  };
  emitSyncState();
}

/**
 * Collision-safe identifier generator using Web Crypto UUIDs when available.
 */
export function makeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'id';
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${cleanPrefix}-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  const rand = Math.random().toString(36).slice(2, 10);
  const rand2 = Math.random().toString(36).slice(2, 8);
  return `${cleanPrefix}-${Date.now().toString(36)}${rand}${rand2}`.slice(0, 48);
}

/**
 * Account-scoping so two accounts on the same browser never read or overwrite
 * each other's local manuscripts, drafts, wiki cards, or preferences.
 */
export function setActiveStorageScope(uid: string | null | undefined): string {
  const next =
    uid && uid !== 'local-writer'
      ? `acct_${uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64)}`
      : 'guest';
  activeScope = next;
  const queued = getPendingDocSyncIds();
  if (queued.length !== currentSyncState.offlineQueueCount) {
    currentSyncState = {
      ...currentSyncState,
      offlineQueueCount: queued.length,
    };
    emitSyncState();
  }
  return activeScope;
}

export function getActiveStorageScope(): string {
  return activeScope;
}

export function scopedKey(baseKey: string, scopeOverride?: string): string {
  const scope = scopeOverride || activeScope;
  return `october::${scope}::${baseKey}`;
}

function hasLocalStorage(): boolean {
  return typeof localStorage !== 'undefined' && localStorage !== null;
}

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(IDB_STORE)) {
          database.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

async function idbSet(fullKey: string, serialized: string): Promise<boolean> {
  const database = await openIdb();
  if (!database) return false;
  await new Promise<void>((resolve, reject) => {
    try {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(serialized, fullKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
      tx.onabort = () => reject(tx.error || new Error('IndexedDB write aborted'));
    } catch (err) {
      reject(err);
    }
  });
  return true;
}

async function idbGet(fullKey: string): Promise<string | null> {
  const database = await openIdb();
  if (!database) return null;
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(fullKey);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbDeletePrefix(prefix: string): Promise<void> {
  const database = await openIdb();
  if (!database) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve();
          return;
        }
        if (typeof cursor.key === 'string' && cursor.key.startsWith(prefix)) {
          cursor.delete();
        }
        cursor.continue();
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Hydrates all keys for the active (or specified) account scope from IndexedDB
 * into the synchronous memory mirror.
 */
export async function hydrateScopeFromIndexedDB(
  baseKeys: string[],
  scopeOverride?: string
): Promise<void> {
  const scope = scopeOverride || activeScope;
  const allKeys = Array.from(new Set([...baseKeys, PENDING_SYNC_QUEUE_KEY]));
  await Promise.all(
    allKeys.map(async (baseKey) => {
      const fullKey = scopedKey(baseKey, scope);
      const val = await idbGet(fullKey);
      if (val !== null) {
        memoryMirror.set(fullKey, val);
      }
    })
  );
  if (!scopeOverride || scopeOverride === activeScope) {
    const queued = getPendingDocSyncIds();
    updateSyncStatus({ offlineQueueCount: queued.length });
  }
}

/**
 * Reads an explicitly targeted scope (e.g. `'guest'`) without switching the
 * active scope — used exclusively for explicit user-approved guest-to-account
 * manuscript migration.
 */
export function readFromSpecificScope<T>(scope: string, baseKey: string, fallback: T): T {
  const fullKey = scopedKey(baseKey, scope);
  try {
    const inMem = memoryMirror.get(fullKey);
    if (inMem !== undefined) {
      return JSON.parse(inMem) as T;
    }
    if (hasLocalStorage()) {
      const raw = localStorage.getItem(fullKey);
      if (raw !== null) {
        memoryMirror.set(fullKey, raw);
        return JSON.parse(raw) as T;
      }
    }
    return fallback;
  } catch {
    return fallback;
  }
}

/**
 * Writes directly into a specific scope and awaits durable persistence.
 */
export async function writeToSpecificScopeConfirmed<T>(
  scope: string,
  baseKey: string,
  value: T
): Promise<boolean> {
  const fullKey = scopedKey(baseKey, scope);
  let serialized = '';
  try {
    serialized = JSON.stringify(value);
  } catch {
    return false;
  }
  memoryMirror.set(fullKey, serialized);
  let lsOk = false;
  if (hasLocalStorage()) {
    try {
      localStorage.setItem(fullKey, serialized);
      lsOk = true;
    } catch {
      lsOk = false;
    }
  }
  try {
    const idbOk = await idbSet(fullKey, serialized);
    return idbOk || lsOk || (!hasLocalStorage() && typeof indexedDB === 'undefined');
  } catch {
    return lsOk;
  }
}

/**
 * Reads an account-scoped value from memory mirror -> scoped localStorage ->
 * one-time legacy guest migration (strictly for guest scope only, never leaking
 * guest manuscripts into a signed-in account's isolated store).
 */
export function readScopedJson<T>(
  baseKey: string,
  fallback: T,
  legacyUnscopedKey?: string
): T {
  const fullKey = scopedKey(baseKey);
  try {
    const inMem = memoryMirror.get(fullKey);
    if (inMem !== undefined) {
      return JSON.parse(inMem) as T;
    }
    if (hasLocalStorage()) {
      const raw = localStorage.getItem(fullKey);
      if (raw !== null) {
        memoryMirror.set(fullKey, raw);
        return JSON.parse(raw) as T;
      }
      // Only migrate legacy unscoped keys into the 'guest' scope so signed-in accounts stay strictly isolated
      if (activeScope === 'guest' && legacyUnscopedKey) {
        const legacyRaw = localStorage.getItem(legacyUnscopedKey);
        if (legacyRaw !== null) {
          memoryMirror.set(fullKey, legacyRaw);
          void idbSet(fullKey, legacyRaw).catch(() => {});
          try {
            localStorage.setItem(fullKey, legacyRaw);
          } catch {
            // IndexedDB holds the copy
          }
          return JSON.parse(legacyRaw) as T;
        }
      }
    }
    return fallback;
  } catch {
    return fallback;
  }
}

/**
 * Writes an account-scoped value and returns a Promise that resolves ONLY AFTER
 * persistent storage (IndexedDB `tx.oncomplete` or localStorage fallback when
 * IndexedDB is unavailable) confirms the write.
 */
export async function writeScopedJsonConfirmed<T>(baseKey: string, value: T): Promise<boolean> {
  const fullKey = scopedKey(baseKey);
  let serialized = '';
  try {
    serialized = JSON.stringify(value);
  } catch (err) {
    setStorageWarning('Could not serialize local workspace snapshot. Please download a backup.');
    console.error('Serialize error:', err);
    return false;
  }

  memoryMirror.set(fullKey, serialized);
  pendingLocalWrites += 1;

  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  updateSyncStatus({
    status: isOffline ? 'offline' : 'saving',
  });

  // Best-effort synchronous localStorage cache
  let localStorageSaved = false;
  if (hasLocalStorage()) {
    try {
      localStorage.setItem(fullKey, serialized);
      localStorageSaved = true;
      if (currentSyncState.storageWarning?.includes('local cache')) {
        setStorageWarning(null);
      }
    } catch {
      localStorageSaved = false;
    }
  }

  // Primary persistent write: IndexedDB (confirmed ONLY on tx.oncomplete)
  let persisted = false;
  try {
    if (typeof indexedDB !== 'undefined') {
      persisted = await idbSet(fullKey, serialized);
      if (persisted && currentSyncState.storageWarning?.includes('IndexedDB')) {
        setStorageWarning(null);
      }
    } else {
      // Non-browser / Node test environment or IndexedDB disabled
      persisted = localStorageSaved || !hasLocalStorage();
    }
  } catch (err) {
    console.error('IndexedDB write failure:', err);
    persisted = localStorageSaved;
    if (!persisted) {
      setStorageWarning(
        'Browser storage is nearly full (IndexedDB write failed). Export a complete backup in Settings so you do not lose work.'
      );
    }
  } finally {
    pendingLocalWrites = Math.max(0, pendingLocalWrites - 1);
  }

  const nowOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (persisted) {
    updateSyncStatus({
      lastSavedAt: Date.now(),
      status: nowOffline
        ? 'offline'
        : currentSyncState.pendingCount > 0 || pendingLocalWrites > 0
        ? 'saving'
        : currentSyncState.status === 'synced'
        ? 'synced'
        : 'saved-local',
    });
    return true;
  }

  if (typeof indexedDB === 'undefined' && !localStorageSaved && hasLocalStorage()) {
    setStorageWarning(
      'Browser local storage is full and IndexedDB is unavailable. Download a full backup in Settings right away.'
    );
  }
  updateSyncStatus({
    status: nowOffline ? 'offline' : 'sync-failed',
    lastError: 'Local persistent storage failed to confirm write.',
  });
  return false;
}

/**
 * Synchronous fire-and-persist wrapper. Updates memory mirror immediately for
 * responsive UI, but NEVER marks `lastSavedAt` / `'saved-local'` until
 * `writeScopedJsonConfirmed` completes persistent storage confirmation!
 */
export function writeScopedJson<T>(baseKey: string, value: T): boolean {
  const fullKey = scopedKey(baseKey);
  try {
    const serialized = JSON.stringify(value);
    memoryMirror.set(fullKey, serialized);
  } catch (err) {
    setStorageWarning('Could not serialize local workspace snapshot. Please download a backup.');
    console.error('Serialize error:', err);
    return false;
  }

  void writeScopedJsonConfirmed(baseKey, value);
  return true;
}

// ============================================================================
// Persistent Offline Sync Queue (Account-Scoped)
// ============================================================================

export function getPendingDocSyncIds(): string[] {
  const list = readScopedJson<string[]>(PENDING_SYNC_QUEUE_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function enqueuePendingDocSync(docId: string): string[] {
  const current = getPendingDocSyncIds();
  const next = Array.from(new Set([...current, docId])).slice(0, 200);
  writeScopedJson(PENDING_SYNC_QUEUE_KEY, next);
  updateSyncStatus({ offlineQueueCount: next.length });
  return next;
}

export function dequeuePendingDocSync(docId: string): string[] {
  const current = getPendingDocSyncIds();
  const next = current.filter((id) => id !== docId);
  writeScopedJson(PENDING_SYNC_QUEUE_KEY, next);
  updateSyncStatus({ offlineQueueCount: next.length });
  return next;
}

export async function clearScopedStorage(scopeOverride?: string): Promise<void> {
  const scope = scopeOverride || activeScope;
  const prefix = `october::${scope}::`;
  Array.from(memoryMirror.keys()).forEach((k) => {
    if (k.startsWith(prefix)) memoryMirror.delete(k);
  });
  if (hasLocalStorage()) {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k && k.startsWith(prefix)) keysToRemove.push(k);
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore
    }
  }
  await idbDeletePrefix(prefix);
  if (scope === activeScope) {
    updateSyncStatus({ offlineQueueCount: 0 });
  }
}

export async function estimateStorageUsage(): Promise<{
  usedMb: number;
  quotaMb: number;
  percentUsed: number;
} | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const est = await navigator.storage.estimate();
    const used = est.usage || 0;
    const quota = est.quota || 0;
    if (!quota) return null;
    return {
      usedMb: Number((used / (1024 * 1024)).toFixed(2)),
      quotaMb: Number((quota / (1024 * 1024)).toFixed(1)),
      percentUsed: Math.min(100, Math.round((used / quota) * 100)),
    };
  } catch {
    return null;
  }
}
