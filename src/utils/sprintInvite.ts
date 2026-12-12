import type { IslandSprintLocation } from './islandBridge';

export interface SprintInviteParams {
  location: IslandSprintLocation;
  roomCode: string;
  hostName: string;
  durationMinutes: number;
}

const VALID_LOCATIONS = new Set<IslandSprintLocation>(['bonfire', 'library', 'cider-mill']);
const ROOM_CODE_RE = /^[a-z0-9][a-z0-9-]{2,31}$/i;

export function generateSprintRoomCode(seed?: string): string {
  const words = ['ember', 'maple', 'hearth', 'cedar', 'lantern', 'acorn', 'quill', 'folio'];
  if (seed && ROOM_CODE_RE.test(seed.trim())) {
    return seed.trim().toLowerCase();
  }
  const word = words[Math.floor(Math.random() * words.length)];
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${word}-${suffix}`;
}

export function sanitizeSprintHostName(raw?: string | null): string {
  if (!raw) return '';
  const cleaned = raw.replace(/[\r\n\t<>]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.slice(0, 32);
}

export function normalizeSprintLocation(raw?: string | null): IslandSprintLocation {
  const candidate = (raw || '').trim().toLowerCase() as IslandSprintLocation;
  return VALID_LOCATIONS.has(candidate) ? candidate : 'bonfire';
}

export function clampSprintDuration(raw?: number | string | null): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return 25;
  return Math.max(5, Math.min(90, Math.round(num)));
}

export function getSprintLocationLabel(location: IslandSprintLocation): string {
  if (location === 'library') return 'Grand October Library';
  if (location === 'cider-mill') return 'Cider Mill & Pumpkin Bakery';
  return 'October Bonfire Ring';
}

/**
 * Builds a direct 1-click co-writing invite URL that drops a friend
 * straight into October Island at the Bonfire timer.
 */
export function buildBonfireSprintInviteUrl(
  origin: string,
  options?: {
    location?: IslandSprintLocation;
    roomCode?: string;
    hostName?: string;
    durationMinutes?: number;
  }
): string {
  const safeOrigin = (origin || 'https://october.app').replace(/\/+$/, '');
  const location = normalizeSprintLocation(options?.location);
  const roomCode = generateSprintRoomCode(options?.roomCode);
  const hostName = sanitizeSprintHostName(options?.hostName);
  const durationMinutes = clampSprintDuration(options?.durationMinutes ?? 25);

  const params = new URLSearchParams();
  params.set('sprint', location);
  params.set('room', roomCode);
  if (hostName && hostName.toLowerCase() !== 'writer' && hostName.toLowerCase() !== 'you') {
    params.set('host', hostName);
  }
  if (durationMinutes !== 25) {
    params.set('mins', String(durationMinutes));
  }
  return `${safeOrigin}/?${params.toString()}`;
}

/**
 * Parses an incoming Bonfire Sprint invite from URL search parameters or `/sprint/:roomCode`.
 */
export function parseSprintInviteFromLocation(
  search: string,
  pathname = '/'
): SprintInviteParams | null {
  const params = new URLSearchParams(search || '');
  const rawSprint = params.get('sprint');
  const pathMatch = (pathname || '/').replace(/\/+$/, '').match(/^\/sprint\/([^/]+)$/);

  if (!rawSprint && !pathMatch) {
    return null;
  }

  const location = normalizeSprintLocation(rawSprint || 'bonfire');
  const rawRoom = pathMatch ? decodeURIComponent(pathMatch[1]) : params.get('room') || '';
  const roomCode = ROOM_CODE_RE.test(rawRoom.trim())
    ? rawRoom.trim().toLowerCase()
    : 'bonfire-hearth';
  const hostName = sanitizeSprintHostName(params.get('host'));
  const durationMinutes = clampSprintDuration(params.get('mins') || 25);

  return {
    location,
    roomCode,
    hostName,
    durationMinutes,
  };
}

/**
 * Copies text to clipboard gracefully without throwing unhandled rejections in
 * permission-restricted preview iframes.
 */
export async function copyTextSafely(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy fallback
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(ta);
      return copied;
    } catch {
      return false;
    }
  }
  return false;
}
