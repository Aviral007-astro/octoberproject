import {
  AmbientSoundTrack,
  ManuscriptSection,
  StoryCard,
  WritingDocument,
  WritingRoomConfig,
  WritingRoomLighting,
  WritingRoomTexture,
} from '../types';
import { countWordsFromHtml } from '../services/storageService';

export const DEFAULT_WRITING_ROOM: WritingRoomConfig = {
  paperTexture: 'default',
  lighting: 'studio',
  typography: 'editorial',
  cursorStyle: 'classic',
  fontSizePx: 18,
  lineHeight: 1.85,
  ambientSound: 'none',
  ambientVolume: 42,
};

/**
 * Ensures any WritingDocument has a valid multi-section manuscript structure.
 * Existing single-body docs smoothly map their primary body into Chapter 1.
 */
export function ensureManuscriptSections(doc: WritingDocument): ManuscriptSection[] {
  if (doc.sections && doc.sections.length > 0) {
    return doc.sections;
  }
  return [
    {
      id: `sec-${doc.id}-ch1`,
      kind: 'chapter',
      title: 'Chapter 1',
      summary: doc.synopsis || '',
      contentHtml: doc.contentHtml || '<p></p>',
      wordCount: doc.wordCount || countWordsFromHtml(doc.contentHtml || ''),
      status: 'draft',
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    },
  ];
}

/**
 * Compiles all story sections (chapters & scenes) into continuous HTML & total word count.
 */
export function compileManuscriptStats(sections: ManuscriptSection[]): {
  totalWords: number;
  compiledHtml: string;
  chapterCount: number;
} {
  const storySections = sections.filter((s) => s.kind === 'chapter' || s.kind === 'scene');
  const totalWords = storySections.reduce((sum, s) => sum + (s.wordCount || 0), 0);
  const compiledHtml = storySections
    .map((s) => {
      const hasHeading = /^<h[1-3][^>]*>/i.test(s.contentHtml.trim());
      return hasHeading ? s.contentHtml : `<h2>${escapeHtml(s.title)}</h2>\n${s.contentHtml}`;
    })
    .join('\n<hr />\n');
  return {
    totalWords,
    compiledHtml,
    chapterCount: storySections.length,
  };
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Splits rich HTML into clean human-readable paragraphs for non-technical diff & merge.
 */
export function htmlToParagraphs(html: string): string[] {
  if (!html) return [];
  const normalized = html
    .replace(/<\/(p|h1|h2|h3|blockquote|li|div)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');
  return normalized
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export interface ParagraphDiffBlock {
  id: string;
  status: 'same' | 'added' | 'removed' | 'changed';
  leftText: string;
  rightText: string;
}

/**
 * Human-friendly paragraph-level diff between an older/alternate draft (left)
 * and the current manuscript (right). No Git jargon—just clear creative choices.
 */
export function diffParagraphs(leftHtml: string, rightHtml: string): ParagraphDiffBlock[] {
  const left = htmlToParagraphs(leftHtml);
  const right = htmlToParagraphs(rightHtml);
  const blocks: ParagraphDiffBlock[] = [];

  const leftUsed = new Set<number>();
  const rightUsed = new Set<number>();

  // First pass: exact matches in relative order
  const rightMap = new Map<string, number[]>();
  right.forEach((p, idx) => {
    const arr = rightMap.get(p) || [];
    arr.push(idx);
    rightMap.set(p, arr);
  });

  const pairs: { l: number; r: number }[] = [];
  let lastR = -1;
  left.forEach((p, lIdx) => {
    const candidates = rightMap.get(p) || [];
    const match = candidates.find((rIdx) => rIdx > lastR && !rightUsed.has(rIdx));
    if (match !== undefined) {
      pairs.push({ l: lIdx, r: match });
      leftUsed.add(lIdx);
      rightUsed.add(match);
      lastR = match;
    }
  });

  let lCursor = 0;
  let rCursor = 0;

  const emitGap = (lEnd: number, rEnd: number) => {
    const lSlice = left.slice(lCursor, lEnd);
    const rSlice = right.slice(rCursor, rEnd);
    const maxLen = Math.max(lSlice.length, rSlice.length);
    for (let i = 0; i < maxLen; i++) {
      const lt = lSlice[i] || '';
      const rt = rSlice[i] || '';
      if (lt && rt) {
        blocks.push({
          id: `diff-${lCursor + i}-${rCursor + i}`,
          status: 'changed',
          leftText: lt,
          rightText: rt,
        });
      } else if (lt) {
        blocks.push({
          id: `diff-rem-${lCursor + i}`,
          status: 'removed',
          leftText: lt,
          rightText: '',
        });
      } else if (rt) {
        blocks.push({
          id: `diff-add-${rCursor + i}`,
          status: 'added',
          leftText: '',
          rightText: rt,
        });
      }
    }
    lCursor = lEnd;
    rCursor = rEnd;
  };

  for (const pair of pairs) {
    emitGap(pair.l, pair.r);
    blocks.push({
      id: `diff-same-${pair.l}-${pair.r}`,
      status: 'same',
      leftText: left[pair.l],
      rightText: right[pair.r],
    });
    lCursor = pair.l + 1;
    rCursor = pair.r + 1;
  }
  emitGap(left.length, right.length);

  return blocks;
}

/**
 * Finds all Story Wiki cards (characters, locations, objects, languages, events)
 * mentioned by full title, first name (3+ chars), or alias inside a manuscript HTML string.
 */
export function detectMentionedWikiCards(html: string, cards: StoryCard[]): {
  card: StoryCard;
  matchedTerm: string;
  count: number;
}[] {
  const plain = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  if (!plain.trim()) return [];
  const lower = plain.toLowerCase();
  const hits: { card: StoryCard; matchedTerm: string; count: number }[] = [];

  for (const card of cards) {
    const candidates = new Set<string>();
    const cleanTitle = card.title.trim();
    if (cleanTitle.length >= 3) candidates.add(cleanTitle);
    const firstWord = cleanTitle.split(/\s+/)[0];
    if (card.cardType === 'character' && firstWord && firstWord.length >= 4) {
      candidates.add(firstWord);
    }
    (card.aliases || []).forEach((al) => {
      if (al.trim().length >= 3) candidates.add(al.trim());
    });

    let total = 0;
    let bestTerm = cleanTitle;
    for (const term of candidates) {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
      const matches = lower.match(regex);
      if (matches && matches.length > 0) {
        total = Math.max(total, matches.length);
        bestTerm = term;
      }
    }
    if (total > 0) {
      hits.push({ card, matchedTerm: bestTerm, count: total });
    }
  }
  return hits.sort((a, b) => b.count - a.count);
}

export function getWritingRoomLightingStyle(lighting: WritingRoomLighting): {
  canvasBg?: string;
  paperBg?: string;
  paperInk?: string;
  accent?: string;
  label: string;
  swatch: string;
} {
  switch (lighting) {
    case 'candlelight':
      return {
        label: 'Candlelight',
        swatch: '#2C2117',
        canvasBg:
          'radial-gradient(ellipse at 50% 18%, rgba(232, 169, 78, 0.18), transparent 62%), #1C1611',
        paperBg: '#F6EEDF',
        paperInk: '#251D15',
        accent: '#C47D2B',
      };
    case 'rainy-dusk':
      return {
        label: 'Rainy Dusk',
        swatch: '#1A242D',
        canvasBg:
          'radial-gradient(ellipse at 35% 10%, rgba(114, 152, 178, 0.2), transparent 60%), #151B22',
        paperBg: '#1D252E',
        paperInk: '#E3E9F0',
        accent: '#7EA9C4',
      };
    case 'morning-study':
      return {
        label: 'Morning Study',
        swatch: '#F3EFE6',
        canvasBg:
          'radial-gradient(ellipse at 70% 10%, rgba(255, 248, 224, 0.7), transparent 55%), #ECE7DC',
        paperBg: '#FFFDF8',
        paperInk: '#1D1B18',
        accent: '#9A5B13',
      };
    case 'starlit-ink':
      return {
        label: 'Starlit Ink',
        swatch: '#11121A',
        canvasBg:
          'radial-gradient(ellipse at 65% 20%, rgba(164, 146, 224, 0.14), transparent 58%), #0E1017',
        paperBg: '#161822',
        paperInk: '#EBE8F2',
        accent: '#B49EE8',
      };
    case 'botanical':
      return {
        label: 'Botanical Room',
        swatch: '#18241C',
        canvasBg:
          'radial-gradient(ellipse at 30% 18%, rgba(124, 168, 134, 0.18), transparent 58%), #141D17',
        paperBg: '#EFF3EB',
        paperInk: '#1D2921',
        accent: '#4A7C59',
      };
    default:
      return {
        label: 'Studio Default',
        swatch: '#27272A',
      };
  }
}

export function getWritingRoomTextureStyle(texture: WritingRoomTexture): React.CSSProperties {
  switch (texture) {
    case 'linen':
      return {
        backgroundImage:
          'repeating-linear-gradient(0deg, rgba(128,128,128,0.03) 0px, rgba(128,128,128,0.03) 1px, transparent 1px, transparent 4px), repeating-linear-gradient(90deg, rgba(128,128,128,0.03) 0px, rgba(128,128,128,0.03) 1px, transparent 1px, transparent 4px)',
      };
    case 'parchment':
      return {
        backgroundImage:
          'radial-gradient(rgba(125, 92, 54, 0.09) 1px, transparent 0), linear-gradient(135deg, rgba(255,248,232,0.16) 0%, transparent 45%, rgba(130,96,58,0.08) 100%)',
        backgroundSize: '18px 18px, 100% 100%',
      };
    case 'grain':
      return {
        backgroundImage:
          'radial-gradient(rgba(128,128,128,0.11) 0.75px, transparent 0)',
        backgroundSize: '11px 11px',
      };
    case 'ruled':
      return {
        backgroundImage:
          'linear-gradient(transparent calc(100% - 1px), rgba(128,128,128,0.16) 100%)',
        backgroundSize: '100% 32px',
      };
    case 'dots':
      return {
        backgroundImage:
          'radial-gradient(rgba(128,128,128,0.22) 1px, transparent 0)',
        backgroundSize: '20px 20px',
      };
    case 'midnight':
      return {
        backgroundImage:
          'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.04), transparent 55%)',
      };
    default:
      return {};
  }
}

/**
 * Self-contained Web Audio API ambient soundscape synthesizer (zero external mp3 dependencies).
 */
export class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private nodes: AudioNode[] = [];
  private activeTrack: AmbientSoundTrack = 'none';

  public play(track: AmbientSoundTrack, volumePercent: number): void {
    if (track === 'none') {
      this.stop();
      return;
    }
    if (this.activeTrack === track && this.ctx && this.gain) {
      this.setVolume(volumePercent);
      return;
    }
    this.stop();
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const masterGain = ctx.createGain();
      const safeVol = Math.max(0, Math.min(1, volumePercent / 100)) * 0.24;
      masterGain.gain.setValueAtTime(safeVol, ctx.currentTime);
      masterGain.connect(ctx.destination);

      const bufferSize = ctx.sampleRate * 3;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);

      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        if (track === 'brown-noise' || track === 'fireplace' || track === 'cafe') {
          output[i] = (lastOut + 0.025 * white) / 1.025;
          lastOut = output[i];
          output[i] *= 2.8;
        } else {
          // Soft pink-ish noise for rain / wind
          output[i] = (lastOut + 0.14 * white) / 1.14;
          lastOut = output[i];
          output[i] *= 1.6;
        }
      }

      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      if (track === 'rain') {
        filter.type = 'bandpass';
        filter.frequency.value = 1250;
        filter.Q.value = 0.45;
      } else if (track === 'fireplace') {
        filter.type = 'lowpass';
        filter.frequency.value = 420;
      } else if (track === 'night-wind') {
        filter.type = 'bandpass';
        filter.frequency.value = 520;
        filter.Q.value = 1.6;
      } else if (track === 'cafe') {
        filter.type = 'lowpass';
        filter.frequency.value = 680;
      } else {
        filter.type = 'lowpass';
        filter.frequency.value = 340;
      }

      source.connect(filter);
      filter.connect(masterGain);

      // Add gentle LFO sway for night-wind or fireplace warmth
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = track === 'night-wind' ? 0.12 : track === 'fireplace' ? 0.45 : 0.08;
      lfoGain.gain.value = track === 'night-wind' ? 180 : 65;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      source.start();
      lfo.start();

      this.ctx = ctx;
      this.gain = masterGain;
      this.nodes = [source, filter, lfo, lfoGain, masterGain];
      this.activeTrack = track;
    } catch {
      // Ignore autoplay blocks until next user interaction
    }
  }

  public setVolume(volumePercent: number): void {
    if (!this.gain || !this.ctx) return;
    const safeVol = Math.max(0, Math.min(1, volumePercent / 100)) * 0.24;
    this.gain.gain.setTargetAtTime(safeVol, this.ctx.currentTime, 0.08);
  }

  public stop(): void {
    this.nodes.forEach((n) => {
      try {
        n.disconnect();
      } catch {
        // ignore
      }
    });
    this.nodes = [];
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.gain = null;
    this.activeTrack = 'none';
  }
}
