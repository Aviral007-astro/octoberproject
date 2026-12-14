import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  BookOpen,
  Camera,
  Check,
  Code2,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  Image as ImageIcon,
  Layout,
  Link2,
  Music,
  Palette,
  Plus,
  Quote,
  RefreshCw,
  Send,
  Sparkles,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { DEFAULT_WRITER_CORNER } from '../data/seedData';
import {
  CornerBlockKind,
  CornerFontChoice,
  CornerLayoutPreset,
  CornerPatternStyle,
  CornerWebringBadge,
  CornerWidgetBlock,
  GuestbookEntry,
  UserProfile,
  WriterCornerConfig,
  WriterCornerTheme,
  WritingDocument,
} from '../types';
import { sanitizeMediaUrl } from '../utils/notebookCustomizer';
import { SafetyVerdict, screenFieldsForSafety } from '../utils/safetyModeration';
import { LegalModalTab } from './LegalSafetyModal';
import { SafetyNoticeBanner } from './SafetyNoticeBanner';

interface NeocitiesCornerStudioProps {
  profile: UserProfile;
  documents: WritingDocument[];
  onSaveProfile: (profile: UserProfile) => void;
  onOpenFlipbook: (docId: string) => void;
  onOpenLegal?: (tab?: LegalModalTab) => void;
}

const CORNER_THEME_STYLES: Record<
  WriterCornerTheme,
  {
    label: string;
    desc: string;
    bg: string;
    cardBg: string;
    text: string;
    muted: string;
    accent: string;
    border: string;
  }
> = {
  'parchment-study': {
    label: 'Parchment Study',
    desc: 'Warm sunlit paper & serif ink',
    bg: '#F4EDE0',
    cardBg: '#FAF6EE',
    text: '#221C16',
    muted: '#6B5E50',
    accent: '#9C4D2B',
    border: 'rgba(62, 46, 30, 0.18)',
  },
  'zine-desk': {
    label: 'Zine Desk',
    desc: 'Newsprint & risograph contrast',
    bg: '#E8E4D8',
    cardBg: '#F4F1E8',
    text: '#161614',
    muted: '#57544C',
    accent: '#B5382A',
    border: 'rgba(22, 22, 20, 0.26)',
  },
  'midnight-garden': {
    label: 'Midnight Garden',
    desc: 'Botanical dark ink & gold',
    bg: '#131A16',
    cardBg: '#1B2520',
    text: '#EFF2EC',
    muted: '#9AA89F',
    accent: '#D9A84E',
    border: 'rgba(217, 168, 78, 0.26)',
  },
  'typewriter-club': {
    label: 'Typewriter Club',
    desc: 'Archival slate & amber ribbon',
    bg: '#181A1F',
    cardBg: '#22252C',
    text: '#F2F0EB',
    muted: '#A3A5AD',
    accent: '#E2A856',
    border: 'rgba(255, 255, 255, 0.14)',
  },
};

const GUESTBOOK_STAMPS = ['Wax Seal', 'Teacup', 'Star', 'Autumn Leaf', 'Paper Crane'];

function sanitizeExternalHref(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function escapeHtmlText(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripDangerousHtml(rawHtml: string): string {
  return rawHtml
    .replace(/<\s*(script|iframe|object|embed|applet|meta|base|link|form|svg|math)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|iframe|object|embed|applet|meta|base|link|form|svg|math)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(
      /\b(href|src|xlink:href|formaction)\s*=\s*(?:"\s*(?:javascript|vbscript|data\s*:\s*(?:text\/html|image\/svg))[^"]*"|'\s*(?:javascript|vbscript|data\s*:\s*(?:text\/html|image\/svg))[^']*'|(?:javascript|vbscript|data\s*:\s*(?:text\/html|image\/svg))[^\s>]*)/gi,
      '$1="#"'
    );
}

function stripDangerousCss(rawCss: string): string {
  return rawCss
    .replace(/<\/?style\b[^>]*>/gi, '')
    .replace(/[<>]/g, '')
    .replace(/@import\b[^;]*;?/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/url\(\s*['"]?\s*(?:javascript|vbscript|data\s*:\s*(?:text\/html|image\/svg)):[^)]*\)/gi, '');
}

function buildSafeCornerSrcDoc(html: string, css: string): string {
  const safeHtml = stripDangerousHtml(html);
  const safeCss = stripDangerousCss(css);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https: data:; font-src https: data:;" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; padding: 28px; line-height: 1.65; }
    img { max-width: 100%; height: auto; }
    ${safeCss}
  </style>
</head>
<body>
${safeHtml}
</body>
</html>`;
}

function generateStarterHtmlFromVisual(
  profile: UserProfile,
  corner: WriterCornerConfig,
  publishedBooks: WritingDocument[]
): { html: string; css: string } {
  const base = CORNER_THEME_STYLES[corner.themeStyle] || CORNER_THEME_STYLES['parchment-study'];
  const palette = corner.customPalette?.enabled
    ? corner.customPalette
    : { bg: base.bg, cardBg: base.cardBg, text: base.text, accent: base.accent };
  const fontStack =
    corner.cornerFont === 'typewriter'
      ? "'Courier New', Courier, monospace"
      : corner.cornerFont === 'sans'
        ? "system-ui, -apple-system, sans-serif"
        : "Georgia, 'Times New Roman', serif";

  const blocks = corner.blocks || DEFAULT_WRITER_CORNER.blocks || [];
  const leftBlocks = blocks.filter((b) => b.column === 'left');
  const rightBlocks = blocks.filter((b) => b.column === 'right');

  const renderBlockHtml = (blk: CornerWidgetBlock) => {
    if (blk.kind === 'status') {
      return `    <section class="box">
      <h3>${escapeHtmlText(blk.title)}</h3>
      <p><strong>Writing:</strong> ${escapeHtmlText(corner.currentlyWriting || 'A new draft')}</p>
      <p><strong>Reading:</strong> ${escapeHtmlText(corner.currentlyReading || 'The October Library')}</p>
    </section>`;
    }
    if (blk.kind === 'quote') {
      return `    <section class="box quote">
      <blockquote>“${escapeHtmlText(blk.body || '')}”</blockquote>
      <cite>— ${escapeHtmlText(blk.attribution || profile.displayName)}</cite>
    </section>`;
    }
    if (blk.kind === 'playlist') {
      const items = (blk.tracks || []).map((t) => `        <li>${escapeHtmlText(t)}</li>`).join('\n');
      return `    <section class="box">
      <h3>${escapeHtmlText(blk.title)}</h3>
      <ul class="tracks">\n${items}\n      </ul>
    </section>`;
    }
    if (blk.kind === 'bookshelf') {
      const booksHtml =
        publishedBooks.length > 0
          ? publishedBooks
              .map(
                (d) =>
                  `        <li><strong>${escapeHtmlText(d.title)}</strong> — ${d.wordCount} words</li>`
              )
              .join('\n')
          : '        <li>Drafting quietly behind the scenes...</li>';
      return `    <section class="box">
      <h3>${escapeHtmlText(blk.title)}</h3>
      <ul>\n${booksHtml}\n      </ul>
    </section>`;
    }
    if (blk.kind === 'webring') {
      const stamps = (corner.webringBadges || [])
        .map(
          (w) =>
            `<span class="stamp" style="background:${escapeHtmlText(w.bgHex)};color:${escapeHtmlText(w.textHex)}">${escapeHtmlText(w.label)}</span>`
        )
        .join(' ');
      return `    <section class="box">
      <h3>${escapeHtmlText(blk.title)}</h3>
      <div class="stamps">${stamps}</div>
    </section>`;
    }
    if (blk.kind === 'links') {
      const links = (corner.favoriteLinks || [])
        .map((l) => `        <li><a href="${escapeHtmlText(sanitizeExternalHref(l.url) || '#')}">${escapeHtmlText(l.label)}</a></li>`)
        .join('\n');
      return `    <section class="box">
      <h3>${escapeHtmlText(blk.title)}</h3>
      <ul>\n${links}\n      </ul>
    </section>`;
    }
    if (blk.kind === 'guestbook') {
      const entries = (profile.guestbook || [])
        .slice(0, 4)
        .map(
          (g) =>
            `        <li>“${escapeHtmlText(g.message)}” <em>— ${escapeHtmlText(g.authorName)}</em></li>`
        )
        .join('\n');
      return `    <section class="box">
      <h3>${escapeHtmlText(blk.title)}</h3>
      <ul>\n${entries || '        <li>Leave a note on my corner soon!</li>'}\n      </ul>
    </section>`;
    }
    return `    <section class="box">
      <h3>${escapeHtmlText(blk.title)}</h3>
      <p>${escapeHtmlText(blk.body || corner.tagline)}</p>
    </section>`;
  };

  const html = `<main class="corner-shell">
  <header class="masthead">
    <p class="url">october.press/~${escapeHtmlText(profile.handle || 'writer')}</p>
    <h1>${escapeHtmlText(profile.displayName || 'My Corner')}</h1>
    <p class="subtitle">${escapeHtmlText(corner.statusLine || corner.tagline)}</p>
  </header>

  <div class="grid">
    <aside class="col-left">
${leftBlocks.map(renderBlockHtml).join('\n')}
    </aside>
    <div class="col-right">
${rightBlocks.map(renderBlockHtml).join('\n')}
    </div>
  </div>
</main>`;

  const css = `body {
  background-color: ${palette.bg};
  color: ${palette.text};
  font-family: ${fontStack};
  background-image: radial-gradient(${palette.accent}24 1px, transparent 1px);
  background-size: 20px 20px;
}
.corner-shell {
  max-width: 880px;
  margin: 0 auto;
}
.masthead {
  border-bottom: 1px dashed ${palette.accent}66;
  padding-bottom: 18px;
  margin-bottom: 24px;
}
.url {
  font-family: monospace;
  font-size: 12px;
  letter-spacing: 0.08em;
  color: ${palette.accent};
  margin: 0 0 6px;
}
.masthead h1 {
  font-size: 34px;
  margin: 0 0 6px;
  font-weight: 600;
}
.subtitle {
  margin: 0;
  opacity: 0.78;
  font-size: 14px;
}
.grid {
  display: grid;
  grid-template-columns: 1fr 1.6fr;
  gap: 20px;
}
@media (max-width: 680px) {
  .grid { grid-template-columns: 1fr; }
}
.box {
  background: ${palette.cardBg};
  border: 1px solid ${palette.accent}33;
  border-radius: 10px;
  padding: 16px 18px;
  margin-bottom: 16px;
}
.box h3 {
  margin: 0 0 10px;
  font-size: 13px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: ${palette.accent};
}
.box p, .box li { font-size: 14px; margin: 6px 0; }
.box ul { padding-left: 18px; margin: 0; }
.box a { color: ${palette.accent}; text-decoration: underline; }
.quote blockquote { font-style: italic; font-size: 16px; margin: 0 0 8px; }
.quote cite { font-size: 12px; opacity: 0.72; }
.stamps { display: flex; flex-wrap: wrap; gap: 6px; }
.stamp {
  display: inline-block;
  padding: 4px 8px;
  font-family: monospace;
  font-size: 10px;
  letter-spacing: 0.08em;
  border: 1px solid rgba(255,255,255,0.2);
}`;

  return { html, css };
}

const NEOCITIES_CODE_TEMPLATES: { id: string; name: string; html: string; css: string }[] = [
  {
    id: 'retro-zine',
    name: 'Retro Zine Club',
    html: `<main class="zine-page">
  <header class="zine-header">
    <div class="badge">ISSUE NO. 04 · HAND-CODED</div>
    <h1>Welcome to My Little Corner</h1>
    <p>Collecting unfinished stories, coffee-ring notebooks, and quiet corners of the web.</p>
  </header>
  <div class="columns">
    <aside class="card">
      <h2>Now Playing</h2>
      <p>Side A — Rain against the train window</p>
      <h2>Currently</h2>
      <ul>
        <li>Writing: Late-night short fiction</li>
        <li>Reading: Small-press poetry chapbooks</li>
        <li>Drinking: Roasted barley tea</li>
      </ul>
    </aside>
    <article class="card">
      <h2>Desk Notes</h2>
      <p>I built this page by hand so it feels like a bedroom wall covered in postcards and clippings. Edit the HTML and CSS on the left to make every pixel yours.</p>
      <div class="stamps">
        <span>HAND CODED</span>
        <span>NO ALGORITHMS</span>
        <span>OCTOBER PRESS</span>
      </div>
    </article>
  </div>
</main>`,
    css: `body {
  background: #EFE9DC;
  color: #1B1917;
  font-family: 'Courier New', monospace;
  background-image: linear-gradient(rgba(27,25,23,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(27,25,23,0.06) 1px, transparent 1px);
  background-size: 24px 24px;
}
.zine-page { max-width: 820px; margin: 0 auto; }
.zine-header {
  border: 2px solid #1B1917;
  background: #FAF7F0;
  padding: 20px;
  box-shadow: 5px 5px 0 #1B1917;
  margin-bottom: 22px;
}
.badge {
  display: inline-block;
  background: #B5382A;
  color: #fff;
  font-size: 11px;
  padding: 3px 8px;
  margin-bottom: 10px;
}
h1 { margin: 0 0 8px; font-size: 28px; }
.columns { display: grid; grid-template-columns: 1fr 1.5fr; gap: 18px; }
.card {
  border: 2px solid #1B1917;
  background: #FAF7F0;
  padding: 18px;
  box-shadow: 4px 4px 0 #1B1917;
}
h2 { font-size: 14px; text-transform: uppercase; border-bottom: 1px dashed #1B1917; padding-bottom: 6px; margin-top: 0; }
.stamps { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 14px; }
.stamps span {
  background: #1B1917;
  color: #EFE9DC;
  padding: 4px 8px;
  font-size: 10px;
  letter-spacing: 0.08em;
}`,
  },
  {
    id: 'midnight-shrine',
    name: 'Midnight Poet Shrine',
    html: `<main class="shrine">
  <p class="kicker">✦ a quiet midnight room ✦</p>
  <h1>Notes from the Lamp Desk</h1>
  <p class="lead">If you wandered in from the Reading Circle, stay as long as you like. The kettle is always on.</p>
  <section class="panel">
    <h2>Pinned Lines</h2>
    <blockquote>“Every unfinished draft is just a lantern waiting for someone to strike a match.”</blockquote>
  </section>
  <section class="panel">
    <h2>Small Joys This Week</h2>
    <ul>
      <li>Finding a half-filled fountain pen in an old coat pocket</li>
      <li>Reading three chapters while rain tapped the windowsill</li>
      <li>Hand-sewing a six-page poetry chapbook</li>
    </ul>
  </section>
</main>`,
    css: `body {
  background: #11151B;
  color: #EAE6DC;
  font-family: Georgia, serif;
  background-image: radial-gradient(rgba(217,168,78,0.22) 1px, transparent 1px);
  background-size: 30px 30px;
}
.shrine { max-width: 660px; margin: 12px auto; text-align: center; }
.kicker { color: #D9A84E; font-size: 12px; letter-spacing: 0.16em; text-transform: uppercase; }
h1 { font-size: 36px; font-weight: 400; margin: 10px 0; }
.lead { color: #A8AFBC; max-width: 520px; margin: 0 auto 28px; }
.panel {
  text-align: left;
  background: rgba(255,255,255,0.03);
  border: 1px solid rgba(217,168,78,0.28);
  border-radius: 12px;
  padding: 20px 24px;
  margin-bottom: 18px;
}
h2 { color: #D9A84E; font-size: 13px; letter-spacing: 0.08em; text-transform: uppercase; margin: 0 0 10px; }
blockquote { margin: 0; font-style: italic; font-size: 17px; color: #F7F1E3; }`,
  },
];

async function compressImageFile(file: File, maxSize = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const raw = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const ratio = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(raw);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => resolve(raw);
      img.src = raw;
    };
    reader.readAsDataURL(file);
  });
}

function getPatternStyle(pattern: CornerPatternStyle | undefined, accentHex: string): React.CSSProperties {
  if (!pattern || pattern === 'none') return {};
  if (pattern === 'dots') {
    return {
      backgroundImage: `radial-gradient(${accentHex}29 1.1px, transparent 1.1px)`,
      backgroundSize: '20px 20px',
    };
  }
  if (pattern === 'ruled') {
    return {
      backgroundImage: `linear-gradient(to bottom, transparent 27px, ${accentHex}1F 28px)`,
      backgroundSize: '100% 28px',
    };
  }
  if (pattern === 'grid') {
    return {
      backgroundImage: `linear-gradient(${accentHex}1A 1px, transparent 1px), linear-gradient(90deg, ${accentHex}1A 1px, transparent 1px)`,
      backgroundSize: '24px 24px',
    };
  }
  if (pattern === 'stars') {
    return {
      backgroundImage: `radial-gradient(${accentHex}50 1.2px, transparent 1.2px), radial-gradient(${accentHex}30 1px, transparent 1px)`,
      backgroundSize: '42px 42px',
      backgroundPosition: '0 0, 21px 21px',
    };
  }
  return {};
}

export const NeocitiesCornerStudio: React.FC<NeocitiesCornerStudioProps> = ({
  profile,
  documents,
  onSaveProfile,
  onOpenFlipbook,
  onOpenLegal,
}) => {
  const [studioTab, setStudioTab] = useState<'live' | 'visual' | 'code'>('live');
  const [safetyBlock, setSafetyBlock] = useState<SafetyVerdict | null>(null);
  const [codeFileTab, setCodeFileTab] = useState<'html' | 'css'>('html');
  const [savedToast, setSavedToast] = useState(false);

  const hydrateProfile = (src: UserProfile): UserProfile => {
    const mergedCorner: WriterCornerConfig = {
      ...DEFAULT_WRITER_CORNER,
      ...(src.corner || {}),
      blocks:
        src.corner?.blocks && src.corner.blocks.length > 0
          ? src.corner.blocks
          : DEFAULT_WRITER_CORNER.blocks,
      webringBadges:
        src.corner?.webringBadges && src.corner.webringBadges.length > 0
          ? src.corner.webringBadges
          : DEFAULT_WRITER_CORNER.webringBadges,
    };
    return {
      ...src,
      corner: mergedCorner,
      guestbook: src.guestbook || [],
    };
  };

  const [draft, setDraft] = useState<UserProfile>(() => hydrateProfile(profile));
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [gbAuthor, setGbAuthor] = useState('');
  const [gbMessage, setGbMessage] = useState('');
  const [gbStamp, setGbStamp] = useState(GUESTBOOK_STAMPS[0]);
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newStampLabel, setNewStampLabel] = useState('');
  const [newStampBg, setNewStampBg] = useState('#2C221A');
  const [newStampText, setNewStampText] = useState('#F4E8D1');
  const [newTrackByBlock, setNewTrackByBlock] = useState<Record<string, string>>({});

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const blockImageInputRef = useRef<HTMLInputElement | null>(null);
  const [imageTargetBlockId, setImageTargetBlockId] = useState<string | null>(null);

  useEffect(() => {
    setDraft(hydrateProfile(profile));
  }, [profile]);

  const corner: WriterCornerConfig = draft.corner || DEFAULT_WRITER_CORNER;
  const blocks: CornerWidgetBlock[] = corner.blocks || DEFAULT_WRITER_CORNER.blocks || [];
  const guestbookEntries: GuestbookEntry[] = draft.guestbook || [];

  const publishedBooks = useMemo(
    () =>
      documents.filter(
        (d) =>
          (d.ownerId === profile.uid || d.ownerId === 'local-writer') &&
          d.isPublic &&
          d.publication?.visibility !== 'private' &&
          d.publication?.visibility !== 'restricted-link'
      ),
    [documents, profile.uid]
  );

  const baseTheme =
    CORNER_THEME_STYLES[corner.themeStyle] || CORNER_THEME_STYLES['parchment-study'];
  const palette = corner.customPalette?.enabled
    ? {
        bg: corner.customPalette.bg,
        cardBg: corner.customPalette.cardBg,
        text: corner.customPalette.text,
        muted: baseTheme.muted,
        accent: corner.customPalette.accent,
        border: `${corner.customPalette.accent}38`,
      }
    : baseTheme;

  const fontClass =
    corner.cornerFont === 'typewriter'
      ? 'font-mono-nums'
      : corner.cornerFont === 'sans'
        ? 'font-sans'
        : 'font-editorial';

  const layoutPreset: CornerLayoutPreset = corner.layoutPreset || 'classic-indie';

  // Ensure code tab always has starter HTML/CSS populated
  const activeHtml = useMemo(() => {
    if (corner.customHtml && corner.customHtml.trim().length > 0) return corner.customHtml;
    return generateStarterHtmlFromVisual(draft, corner, publishedBooks).html;
  }, [corner, draft, publishedBooks]);

  const activeCss = useMemo(() => {
    if (corner.customCss && corner.customCss.trim().length > 0) return corner.customCss;
    return generateStarterHtmlFromVisual(draft, corner, publishedBooks).css;
  }, [corner, draft, publishedBooks]);

  const safePreviewSrcDoc = useMemo(
    () => buildSafeCornerSrcDoc(activeHtml, activeCss),
    [activeHtml, activeCss]
  );

  const persistProfile = (next: UserProfile, showToast = false) => {
    const c = next.corner;
    const blockTexts = (c?.blocks || []).flatMap((b) => [
      b.title,
      b.body,
      b.attribution,
      b.imageCaption,
      ...(b.tracks || []),
    ]);
    const badgeTexts = (c?.webringBadges || []).map((b) => b.label);
    const linkTexts = (c?.favoriteLinks || []).map((l) => l.label);
    const verdict = screenFieldsForSafety(
      [
        next.displayName,
        next.bio,
        c?.tagline,
        c?.statusLine,
        c?.marqueeText,
        c?.currentlyReading,
        c?.currentlyWriting,
        c?.customHtml,
        ...blockTexts,
        ...badgeTexts,
        ...linkTexts,
      ],
      c?.cornerMode === 'code' ? 'corner_html' : 'corner_profile'
    );
    if (!verdict.allowed) {
      setSafetyBlock(verdict);
      return;
    }
    setSafetyBlock(null);
    setDraft(next);
    onSaveProfile(next);
    if (showToast) {
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 1800);
    }
  };

  const updateCorner = (patch: Partial<WriterCornerConfig>, immediateSave = false) => {
    const next: UserProfile = {
      ...draft,
      corner: { ...corner, ...patch },
    };
    if (immediateSave) {
      persistProfile(next);
    } else {
      setDraft(next);
    }
  };

  const updateBlock = (blockId: string, patch: Partial<CornerWidgetBlock>) => {
    updateCorner({
      blocks: blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
    });
  };

  const handleAddBlock = (kind: CornerBlockKind) => {
    const id = `blk-${Date.now()}`;
    const defaults: Record<CornerBlockKind, CornerWidgetBlock> = {
      note: {
        id,
        kind: 'note',
        title: 'Desk Note',
        column: 'right',
        body: 'Write a short update, manifesto, or field note here...',
      },
      quote: {
        id,
        kind: 'quote',
        title: 'Favorite Passage',
        column: 'right',
        body: 'A line you want visitors to carry home with them.',
        attribution: 'From my notebook',
      },
      image: {
        id,
        kind: 'image',
        title: 'Pinned Photograph',
        column: 'right',
        imageCaption: 'Click upload to pin a photo, sketch, or collage.',
      },
      playlist: {
        id,
        kind: 'playlist',
        title: 'Writing Room Tape',
        column: 'left',
        tracks: ['01. Morning Kettle & Rain', '02. Acoustic Study Loop'],
      },
      status: {
        id,
        kind: 'status',
        title: 'On My Desk Right Now',
        column: 'left',
      },
      webring: {
        id,
        kind: 'webring',
        title: '88×31 Stamp Drawer',
        column: 'left',
      },
      links: {
        id,
        kind: 'links',
        title: 'Bookmarks & Webring',
        column: 'left',
      },
      bookshelf: {
        id,
        kind: 'bookshelf',
        title: 'Published Bookshelf',
        column: 'right',
      },
      guestbook: {
        id,
        kind: 'guestbook',
        title: 'Visitor Guestbook',
        column: 'right',
      },
    };
    const nextBlock = defaults[kind];
    updateCorner({ blocks: [...blocks, nextBlock] });
    setEditingBlockId(id);
  };

  const handleMoveBlock = (blockId: string, delta: -1 | 1) => {
    const target = blocks.find((b) => b.id === blockId);
    if (!target) return;
    const sameColIndices = blocks
      .map((b, idx) => (b.column === target.column ? idx : -1))
      .filter((i) => i !== -1);
    const pos = sameColIndices.findIndex((idx) => blocks[idx].id === blockId);
    const swapPos = pos + delta;
    if (pos === -1 || swapPos < 0 || swapPos >= sameColIndices.length) return;
    const idxA = sameColIndices[pos];
    const idxB = sameColIndices[swapPos];
    const next = [...blocks];
    [next[idxA], next[idxB]] = [next[idxB], next[idxA]];
    updateCorner({ blocks: next });
  };

  const handleSwapColumn = (blockId: string) => {
    updateCorner({
      blocks: blocks.map((b) =>
        b.id === blockId ? { ...b, column: b.column === 'left' ? 'right' : 'left' } : b
      ),
    });
  };

  const handleDeleteBlock = (blockId: string) => {
    updateCorner({ blocks: blocks.filter((b) => b.id !== blockId) });
    if (editingBlockId === blockId) setEditingBlockId(null);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const encoded = await compressImageFile(file, 256);
      persistProfile({ ...draft, avatarUrl: encoded });
    } finally {
      e.target.value = '';
    }
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const encoded = await compressImageFile(file, 1080);
      updateCorner({ bannerImageUrl: encoded }, true);
    } finally {
      e.target.value = '';
    }
  };

  const handleBlockImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !imageTargetBlockId) return;
    try {
      const encoded = await compressImageFile(file, 720);
      updateBlock(imageTargetBlockId, { imageUrl: encoded });
    } finally {
      setImageTargetBlockId(null);
      e.target.value = '';
    }
  };

  const handleSignGuestbook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gbMessage.trim()) return;
    const verdict = screenFieldsForSafety([gbAuthor, gbMessage], 'guestbook');
    if (!verdict.allowed) {
      setSafetyBlock(verdict);
      return;
    }
    setSafetyBlock(null);
    const entry: GuestbookEntry = {
      id: `gb-${Date.now()}`,
      authorName: gbAuthor.trim() || draft.displayName || 'Passing Reader',
      message: gbMessage.trim(),
      stamp: gbStamp,
      createdAt: Date.now(),
    };
    persistProfile({
      ...draft,
      guestbook: [entry, ...guestbookEntries],
    });
    setGbAuthor('');
    setGbMessage('');
  };

  const handleDeleteGuestbookEntry = (id: string) => {
    persistProfile({
      ...draft,
      guestbook: guestbookEntries.filter((g) => g.id !== id),
    });
  };

  const handleAddLink = () => {
    const cleanUrl = sanitizeExternalHref(newLinkUrl);
    if (!newLinkLabel.trim() || !cleanUrl) return;
    updateCorner({
      favoriteLinks: [
        ...(corner.favoriteLinks || []),
        { id: `lnk-${Date.now()}`, label: newLinkLabel.trim(), url: cleanUrl },
      ],
    });
    setNewLinkLabel('');
    setNewLinkUrl('');
  };

  const handleAddStamp = () => {
    if (!newStampLabel.trim()) return;
    const stamp: CornerWebringBadge = {
      id: `wb-${Date.now()}`,
      label: newStampLabel.trim().toUpperCase().slice(0, 18),
      bgHex: newStampBg,
      textHex: newStampText,
    };
    updateCorner({
      webringBadges: [...(corner.webringBadges || []), stamp],
    });
    setNewStampLabel('');
  };

  const handleSyncVisualToCode = () => {
    const generated = generateStarterHtmlFromVisual(draft, corner, publishedBooks);
    updateCorner({
      customHtml: generated.html,
      customCss: generated.css,
    });
  };

  const handleDownloadStandaloneHtml = () => {
    const docHtml =
      corner.cornerMode === 'code' || studioTab === 'code'
        ? buildSafeCornerSrcDoc(activeHtml, activeCss)
        : (() => {
            const gen = generateStarterHtmlFromVisual(draft, corner, publishedBooks);
            return buildSafeCornerSrcDoc(gen.html, gen.css);
          })();
    const blob = new Blob([docHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(draft.handle || 'my-corner').replace(/[^a-z0-9_-]/gi, '')}-index.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderVisualBlock = (blk: CornerWidgetBlock, isEditable: boolean) => {
    const isEditingThis = isEditable && editingBlockId === blk.id;
    const cardRadiusClass = layoutPreset === 'zine-scrapbook' ? 'rounded-md' : 'rounded-[6px]';
    const cardShadowStyle =
      layoutPreset === 'zine-scrapbook'
        ? { boxShadow: `4px 4px 0 ${palette.accent}55` }
        : undefined;

    return (
      <section
        key={blk.id}
        style={{
          backgroundColor: palette.cardBg,
          borderColor: isEditingThis ? palette.accent : palette.border,
          ...cardShadowStyle,
        }}
        className={`${cardRadiusClass} border p-4 sm:p-5 space-y-3 transition-colors`}
      >
        {/* Block Header + Direct Edit Controls */}
        <div className="flex items-center justify-between gap-2">
          {isEditingThis ? (
            <input
              type="text"
              value={blk.title}
              onChange={(e) => updateBlock(blk.id, { title: e.target.value })}
              style={{ color: palette.accent, borderColor: palette.border }}
              className="flex-1 min-w-0 bg-transparent border-b text-xs font-semibold uppercase tracking-wider focus:outline-none pb-0.5"
            />
          ) : (
            <h3
              style={{ color: palette.accent }}
              className="text-[11px] font-semibold uppercase tracking-wider truncate"
            >
              {blk.title}
            </h3>
          )}

          {isEditable && (
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setEditingBlockId(isEditingThis ? null : blk.id)}
                style={{ color: isEditingThis ? palette.accent : palette.muted }}
                className="px-2 py-0.5 rounded text-[11px] font-medium hover:opacity-100"
              >
                {isEditingThis ? 'Done' : 'Edit'}
              </button>
              <button
                type="button"
                onClick={() => handleMoveBlock(blk.id, -1)}
                title="Move up"
                style={{ color: palette.muted }}
                className="p-1 rounded hover:opacity-100"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => handleMoveBlock(blk.id, 1)}
                title="Move down"
                style={{ color: palette.muted }}
                className="p-1 rounded hover:opacity-100"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              {layoutPreset !== 'monograph' && (
                <button
                  type="button"
                  onClick={() => handleSwapColumn(blk.id)}
                  title="Move to other column"
                  style={{ color: palette.muted }}
                  className="p-1 rounded hover:opacity-100"
                >
                  <ArrowLeftRight className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => handleDeleteBlock(blk.id)}
                title="Remove block"
                style={{ color: palette.muted }}
                className="p-1 rounded hover:text-red-400"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        {/* Block Body by Kind */}
        {blk.kind === 'note' &&
          (isEditingThis ? (
            <textarea
              rows={4}
              value={blk.body || ''}
              onChange={(e) => updateBlock(blk.id, { body: e.target.value })}
              style={{
                backgroundColor: palette.bg,
                borderColor: palette.border,
                color: palette.text,
              }}
              className="w-full p-2.5 rounded-lg border text-xs leading-relaxed focus:outline-none"
            />
          ) : (
            <p className="text-sm leading-relaxed whitespace-pre-wrap">
              {blk.body || corner.tagline}
            </p>
          ))}

        {blk.kind === 'quote' &&
          (isEditingThis ? (
            <div className="space-y-2">
              <textarea
                rows={3}
                value={blk.body || ''}
                onChange={(e) => updateBlock(blk.id, { body: e.target.value })}
                placeholder="Quote text..."
                style={{
                  backgroundColor: palette.bg,
                  borderColor: palette.border,
                  color: palette.text,
                }}
                className="w-full p-2.5 rounded-lg border text-xs italic focus:outline-none"
              />
              <input
                type="text"
                value={blk.attribution || ''}
                onChange={(e) => updateBlock(blk.id, { attribution: e.target.value })}
                placeholder="Attribution or source..."
                style={{
                  backgroundColor: palette.bg,
                  borderColor: palette.border,
                  color: palette.text,
                }}
                className="w-full px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none"
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <p className={`${fontClass} italic text-base leading-relaxed`}>
                “{blk.body}”
              </p>
              {blk.attribution && (
                <p style={{ color: palette.muted }} className="text-xs">
                  — {blk.attribution}
                </p>
              )}
            </div>
          ))}

        {blk.kind === 'status' &&
          (isEditingThis ? (
            <div className="space-y-2.5 text-xs">
              <label className="block space-y-1">
                <span style={{ color: palette.muted }}>Currently Writing</span>
                <input
                  value={corner.currentlyWriting}
                  onChange={(e) => updateCorner({ currentlyWriting: e.target.value })}
                  style={{
                    backgroundColor: palette.bg,
                    borderColor: palette.border,
                    color: palette.text,
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span style={{ color: palette.muted }}>Currently Reading</span>
                <input
                  value={corner.currentlyReading}
                  onChange={(e) => updateCorner({ currentlyReading: e.target.value })}
                  style={{
                    backgroundColor: palette.bg,
                    borderColor: palette.border,
                    color: palette.text,
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border focus:outline-none"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-2.5 text-xs">
              <div>
                <p style={{ color: palette.muted }} className="text-[11px]">
                  Currently Writing
                </p>
                <p className="font-medium mt-0.5">{corner.currentlyWriting || 'A new draft'}</p>
              </div>
              <div>
                <p style={{ color: palette.muted }} className="text-[11px]">
                  Currently Reading
                </p>
                <p className="font-medium mt-0.5">
                  {corner.currentlyReading || 'The October Library'}
                </p>
              </div>
            </div>
          ))}

        {blk.kind === 'image' && (
          <div className="space-y-2.5">
            {blk.imageUrl && sanitizeMediaUrl(blk.imageUrl) ? (
              <img
                src={sanitizeMediaUrl(blk.imageUrl)}
                alt={blk.imageCaption || blk.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-64 object-cover rounded-lg border"
                style={{ borderColor: palette.border }}
              />
            ) : (
              <div
                style={{ borderColor: palette.border, color: palette.muted }}
                className="py-10 rounded-lg border border-dashed text-center text-xs"
              >
                No photo pinned yet
              </div>
            )}

            {isEditingThis ? (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setImageTargetBlockId(blk.id);
                      blockImageInputRef.current?.click();
                    }}
                    style={{ borderColor: palette.border, color: palette.text }}
                    className="px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    Upload Photo
                  </button>
                  <input
                    type="url"
                    value={blk.imageUrl && !blk.imageUrl.startsWith('data:') ? blk.imageUrl : ''}
                    onChange={(e) => updateBlock(blk.id, { imageUrl: e.target.value })}
                    placeholder="Or paste https:// image URL..."
                    style={{
                      backgroundColor: palette.bg,
                      borderColor: palette.border,
                      color: palette.text,
                    }}
                    className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={blk.imageCaption || ''}
                  onChange={(e) => updateBlock(blk.id, { imageCaption: e.target.value })}
                  placeholder="Caption..."
                  style={{
                    backgroundColor: palette.bg,
                    borderColor: palette.border,
                    color: palette.text,
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none"
                />
              </div>
            ) : (
              blk.imageCaption && (
                <p style={{ color: palette.muted }} className="text-xs italic">
                  {blk.imageCaption}
                </p>
              )
            )}
          </div>
        )}

        {blk.kind === 'playlist' && (
          <div className="space-y-2 text-xs">
            <ul className="space-y-1.5">
              {(blk.tracks || []).map((track, idx) => (
                <li
                  key={`${blk.id}-t-${idx}`}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="truncate font-mono-nums">{track}</span>
                  {isEditingThis && (
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock(blk.id, {
                          tracks: (blk.tracks || []).filter((_, i) => i !== idx),
                        })
                      }
                      className="text-red-400 shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {isEditingThis && (
              <div className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  value={newTrackByBlock[blk.id] || ''}
                  onChange={(e) =>
                    setNewTrackByBlock((prev) => ({ ...prev, [blk.id]: e.target.value }))
                  }
                  placeholder="Add track title..."
                  style={{
                    backgroundColor: palette.bg,
                    borderColor: palette.border,
                    color: palette.text,
                  }}
                  className="flex-1 px-2.5 py-1 rounded-md border text-xs focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const txt = (newTrackByBlock[blk.id] || '').trim();
                    if (!txt) return;
                    updateBlock(blk.id, { tracks: [...(blk.tracks || []), txt] });
                    setNewTrackByBlock((prev) => ({ ...prev, [blk.id]: '' }));
                  }}
                  style={{ backgroundColor: palette.accent, color: '#ffffff' }}
                  className="px-2.5 py-1 rounded-md text-xs font-medium"
                >
                  Add
                </button>
              </div>
            )}
          </div>
        )}

        {blk.kind === 'webring' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {(corner.webringBadges || []).map((stamp) => (
                <span
                  key={stamp.id}
                  style={{ backgroundColor: stamp.bgHex, color: stamp.textHex }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-mono-nums tracking-wider border border-white/15 rounded-sm select-none"
                >
                  {stamp.label}
                  {isEditingThis && (
                    <button
                      type="button"
                      onClick={() =>
                        updateCorner({
                          webringBadges: (corner.webringBadges || []).filter(
                            (w) => w.id !== stamp.id
                          ),
                        })
                      }
                      aria-label="Remove stamp"
                      className="opacity-70 hover:opacity-100"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </span>
              ))}
            </div>
            {isEditingThis && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <input
                  type="text"
                  value={newStampLabel}
                  onChange={(e) => setNewStampLabel(e.target.value)}
                  placeholder="Stamp text (e.g. INDIE WEB)"
                  style={{
                    backgroundColor: palette.bg,
                    borderColor: palette.border,
                    color: palette.text,
                  }}
                  className="flex-1 min-w-[120px] px-2.5 py-1 rounded-md border text-xs focus:outline-none"
                />
                <input
                  type="color"
                  value={newStampBg}
                  onChange={(e) => setNewStampBg(e.target.value)}
                  title="Stamp background"
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                />
                <input
                  type="color"
                  value={newStampText}
                  onChange={(e) => setNewStampText(e.target.value)}
                  title="Stamp ink"
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                />
                <button
                  type="button"
                  onClick={handleAddStamp}
                  style={{ backgroundColor: palette.accent, color: '#ffffff' }}
                  className="px-2.5 py-1 rounded-md text-xs font-medium"
                >
                  + Stamp
                </button>
              </div>
            )}
          </div>
        )}

        {blk.kind === 'links' && (
          <div className="space-y-2.5 text-xs">
            <ul className="space-y-2">
              {(corner.favoriteLinks || []).map((lnk) => {
                const safeHref = sanitizeExternalHref(lnk.url);
                return (
                  <li key={lnk.id} className="flex items-center justify-between gap-2">
                    {safeHref && !isEditable ? (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="truncate font-medium hover:underline inline-flex items-center gap-1.5"
                      >
                        <span className="truncate">{lnk.label}</span>
                        <ExternalLink className="w-3 h-3 shrink-0 opacity-65" />
                      </a>
                    ) : (
                      <span className="truncate font-medium">{lnk.label}</span>
                    )}
                    {isEditingThis && (
                      <button
                        type="button"
                        onClick={() =>
                          updateCorner({
                            favoriteLinks: (corner.favoriteLinks || []).filter(
                              (l) => l.id !== lnk.id
                            ),
                          })
                        }
                        className="text-red-400 shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            {isEditingThis && (
              <div className="space-y-1.5 pt-1">
                <input
                  value={newLinkLabel}
                  onChange={(e) => setNewLinkLabel(e.target.value)}
                  placeholder="Bookmark label..."
                  style={{
                    backgroundColor: palette.bg,
                    borderColor: palette.border,
                    color: palette.text,
                  }}
                  className="w-full px-2.5 py-1.5 rounded-md border text-xs focus:outline-none"
                />
                <div className="flex gap-1.5">
                  <input
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    placeholder="https://..."
                    style={{
                      backgroundColor: palette.bg,
                      borderColor: palette.border,
                      color: palette.text,
                    }}
                    className="flex-1 px-2.5 py-1.5 rounded-md border text-xs focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddLink}
                    style={{ backgroundColor: palette.accent, color: '#ffffff' }}
                    className="px-2.5 py-1.5 rounded-md text-xs font-medium shrink-0"
                  >
                    Add
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {blk.kind === 'bookshelf' && (
          <div className="space-y-3">
            {publishedBooks.length === 0 ? (
              <p style={{ color: palette.muted }} className="text-xs leading-relaxed">
                No works published publicly yet. Private drafts stay hidden to protect first-publication rights.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {publishedBooks.map((book) => (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => onOpenFlipbook(book.id)}
                    style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                    className="p-3.5 rounded-lg border text-left flex items-start gap-2.5 hover:opacity-90 transition-opacity"
                  >
                    <BookOpen
                      style={{ color: palette.accent }}
                      className="w-4 h-4 shrink-0 mt-0.5"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <p className={`${fontClass} text-sm font-medium truncate`}>
                        {book.title}
                      </p>
                      <p style={{ color: palette.muted }} className="text-[11px] font-mono-nums capitalize">
                        {book.publication?.format || book.mood} · {book.wordCount} words
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {blk.kind === 'guestbook' && (
          <div className="space-y-4">
            <form onSubmit={handleSignGuestbook} className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  value={gbAuthor}
                  onChange={(e) => setGbAuthor(e.target.value)}
                  placeholder="Your name or pen name..."
                  style={{
                    backgroundColor: palette.bg,
                    borderColor: palette.border,
                    color: palette.text,
                  }}
                  className="px-3 py-1.5 rounded-lg border text-xs focus:outline-none"
                />
                <select
                  value={gbStamp}
                  onChange={(e) => setGbStamp(e.target.value)}
                  style={{
                    backgroundColor: palette.bg,
                    borderColor: palette.border,
                    color: palette.text,
                  }}
                  className="px-3 py-1.5 rounded-lg border text-xs focus:outline-none"
                >
                  {GUESTBOOK_STAMPS.map((s) => (
                    <option key={s} value={s}>
                      Stamp: {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  required
                  value={gbMessage}
                  onChange={(e) => setGbMessage(e.target.value)}
                  placeholder="Sign the visitor guestbook..."
                  style={{
                    backgroundColor: palette.bg,
                    borderColor: palette.border,
                    color: palette.text,
                  }}
                  className="flex-1 px-3 py-1.5 rounded-lg border text-xs focus:outline-none"
                />
                <button
                  type="submit"
                  style={{ backgroundColor: palette.accent, color: '#ffffff' }}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium hover:opacity-90 flex items-center gap-1.5 shrink-0"
                >
                  <Send className="w-3 h-3" />
                  Sign
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {guestbookEntries.map((entry) => (
                <div
                  key={entry.id}
                  style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                  className="p-3 rounded-lg border text-xs space-y-1"
                >
                  <p className="leading-relaxed">{entry.message}</p>
                  <div
                    style={{ color: palette.muted }}
                    className="flex items-center justify-between text-[11px]"
                  >
                    <span>
                      — {entry.authorName}
                      {entry.stamp ? ` · ${entry.stamp}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteGuestbookEntry(entry.id)}
                      aria-label="Remove guestbook entry"
                      className="opacity-60 hover:opacity-100"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  };

  const renderVisualSiteSurface = (isEditable: boolean) => {
    const leftBlocks = blocks.filter((b) => b.column === 'left');
    const rightBlocks = blocks.filter((b) => b.column === 'right');

    return (
      <div
        style={{
          backgroundColor: palette.bg,
          color: palette.text,
          borderColor: palette.border,
          ...getPatternStyle(corner.backgroundPattern, palette.accent),
        }}
        className="rounded-[6px] border overflow-hidden shadow-lg"
      >
        {/* Optional Corner Header Banner */}
        {corner.bannerImageUrl && sanitizeMediaUrl(corner.bannerImageUrl) && (
          <div className="relative h-40 sm:h-48 w-full overflow-hidden border-b" style={{ borderColor: palette.border }}>
            <img
              src={sanitizeMediaUrl(corner.bannerImageUrl)}
              alt="Corner banner"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            {isEditable && (
              <button
                type="button"
                onClick={() => updateCorner({ bannerImageUrl: '' })}
                className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-black/70 text-white text-[11px] hover:bg-black/85"
              >
                Remove Banner
              </button>
            )}
          </div>
        )}

        {/* Optional Indie Marquee Strip */}
        {corner.marqueeText && corner.marqueeText.trim() && (
          <div
            style={{
              backgroundColor: palette.cardBg,
              borderColor: palette.border,
              color: palette.accent,
            }}
            className="px-5 py-2 border-b text-[11.5px] font-mono-nums tracking-wide truncate"
          >
            ✦ {corner.marqueeText}
          </div>
        )}

        <div className="p-6 md:p-9 space-y-7">
          {/* Masthead */}
          <header
            style={{ borderColor: palette.border }}
            className={`flex flex-col md:flex-row md:items-center justify-between gap-5 pb-6 border-b ${
              layoutPreset === 'monograph' ? 'text-center md:flex-col' : ''
            }`}
          >
            <div
              className={`flex items-center gap-4 min-w-0 ${
                layoutPreset === 'monograph' ? 'flex-col text-center' : ''
              }`}
            >
              <div className="relative shrink-0">
                {draft.avatarUrl ? (
                  <img
                    src={draft.avatarUrl}
                    alt={draft.displayName}
                    referrerPolicy="no-referrer"
                    style={{ borderColor: palette.border }}
                    className="w-18 h-18 rounded-full object-cover border"
                  />
                ) : (
                  <div
                    className="w-18 h-18 rounded-full flex items-center justify-center font-editorial text-2xl font-medium text-[#141416]"
                    style={{ backgroundColor: draft.avatarColor || '#D4A359' }}
                  >
                    {(draft.displayName || 'W').charAt(0).toUpperCase()}
                  </div>
                )}
                {isEditable && (
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    title="Upload avatar"
                    style={{ backgroundColor: palette.accent, color: '#ffffff' }}
                    className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full flex items-center justify-center shadow"
                  >
                    <Camera className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="min-w-0 space-y-1">
                <p
                  style={{ color: palette.accent }}
                  className="text-[11px] font-mono-nums tracking-wider"
                >
                  october.press/~{draft.handle || 'writer'}
                </p>

                {isEditable ? (
                  <input
                    type="text"
                    value={draft.displayName}
                    onChange={(e) => setDraft((p) => ({ ...p, displayName: e.target.value }))}
                    className={`${fontClass} text-2xl sm:text-3xl font-medium bg-transparent border-b border-dashed border-current/30 focus:outline-none w-full`}
                  />
                ) : (
                  <h2 className={`${fontClass} text-2xl sm:text-3xl font-medium tracking-tight`}>
                    {draft.displayName}
                  </h2>
                )}

                {isEditable ? (
                  <input
                    type="text"
                    value={corner.statusLine}
                    onChange={(e) => updateCorner({ statusLine: e.target.value })}
                    placeholder="What's on your desk today?"
                    style={{ color: palette.muted }}
                    className="text-xs bg-transparent border-b border-dashed border-current/25 focus:outline-none w-full max-w-md"
                  />
                ) : (
                  <p style={{ color: palette.muted }} className="text-xs">
                    @{draft.handle}
                    {draft.pronouns ? ` · ${draft.pronouns}` : ''}
                    {corner.statusLine ? ` · ${corner.statusLine}` : ''}
                  </p>
                )}
              </div>
            </div>

            {!isEditable && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setStudioTab('visual')}
                  style={{ borderColor: palette.border, color: palette.text }}
                  className="px-3.5 py-2 rounded-lg border text-xs font-medium hover:opacity-80 whitespace-nowrap"
                >
                  Edit Page
                </button>
                <button
                  type="button"
                  onClick={() => setStudioTab('code')}
                  style={{ borderColor: palette.border, color: palette.accent }}
                  className="px-3.5 py-2 rounded-lg border text-xs font-medium hover:opacity-80 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  HTML / CSS
                </button>
              </div>
            )}
          </header>

          {/* Blocks Layout */}
          {layoutPreset === 'monograph' ? (
            <div className="max-w-2xl mx-auto space-y-5">
              {blocks.map((blk) => renderVisualBlock(blk, isEditable))}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-5">
                {leftBlocks.map((blk) => renderVisualBlock(blk, isEditable))}
              </div>
              <div className="lg:col-span-7 space-y-5">
                {rightBlocks.map((blk) => renderVisualBlock(blk, isEditable))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 h-full overflow-y-auto px-6 md:px-12 py-10">
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleAvatarUpload(e)}
        className="hidden"
      />
      <input
        ref={bannerInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleBannerUpload(e)}
        className="hidden"
      />
      <input
        ref={blockImageInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleBlockImageUpload(e)}
        className="hidden"
      />

      <div className="max-w-6xl mx-auto space-y-7">
        {/* Top Masthead & Mode Switcher */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[var(--border-hairline)]/70">
          <div className="space-y-1">
            <h1 className="font-editorial text-2xl md:text-3xl font-medium tracking-tight text-[var(--text-primary)]">
              My Corner
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Your own editable corner of the indie web — build visually with modular blocks or hand-code HTML &amp; CSS like Neocities.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
              <button
                type="button"
                onClick={() => setStudioTab('live')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  studioTab === 'live'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Live Corner
              </button>
              <button
                type="button"
                onClick={() => setStudioTab('visual')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  studioTab === 'visual'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Layout className="w-3.5 h-3.5" />
                Visual Builder
              </button>
              <button
                type="button"
                onClick={() => setStudioTab('code')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  studioTab === 'code'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                HTML / CSS
              </button>
              <button
                type="button"
                onClick={() => {
                  const cleanHandle = (draft.handle || 'writer').replace(/^@+/, '');
                  const url = `${window.location.origin}/@${encodeURIComponent(cleanHandle)}`;
                  void navigator.clipboard?.writeText(url);
                  setSavedToast(true);
                  window.setTimeout(() => setSavedToast(false), 1800);
                }}
                title="Copy your permanent public corner URL"
                className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Link2 className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                /@{draft.handle || 'writer'}
              </button>
            </div>

            {studioTab !== 'live' && (
              <button
                type="button"
                onClick={() => persistProfile(draft, true)}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                {savedToast ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                {savedToast ? 'Saved!' : 'Save Corner'}
              </button>
            )}
          </div>
        </div>

        <SafetyNoticeBanner
          verdict={safetyBlock}
          onDismiss={() => setSafetyBlock(null)}
          onOpenLegal={onOpenLegal}
        />

        {/* 1. LIVE CORNER VIEW */}
        {studioTab === 'live' && (
          <div className="space-y-4">
            {corner.cornerMode === 'code' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
                  <span>
                    Showing your hand-coded HTML &amp; CSS site (sandboxed preview) ·{' '}
                    <span className="font-mono-nums text-[var(--ink-warm)]">
                      october.press/~{draft.handle}
                    </span>
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => updateCorner({ cornerMode: 'visual' }, true)}
                      className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline"
                    >
                      Switch to Visual Blocks
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudioTab('code')}
                      className="text-[var(--ink-warm)] font-medium hover:underline"
                    >
                      Edit Code →
                    </button>
                  </div>
                </div>
                <div className="rounded-[6px] border border-[var(--border-hairline)] overflow-hidden bg-white shadow-lg">
                  <iframe
                    title="My Corner Live Preview"
                    sandbox=""
                    srcDoc={safePreviewSrcDoc}
                    className="w-full min-h-[680px] border-0 block"
                  />
                </div>
              </div>
            ) : (
              renderVisualSiteSurface(false)
            )}
          </div>
        )}

        {/* 2. VISUAL NEOCITIES BUILDER */}
        {studioTab === 'visual' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 items-start">
            {/* Left Builder Palette */}
            <aside className="xl:col-span-4 space-y-5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              {/* Identity Fields */}
              <div className="space-y-3 pb-4 border-b border-[var(--border-hairline)]/70">
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  Site Identity
                </p>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[var(--text-muted)]">Handle (~url)</span>
                    <input
                      value={draft.handle}
                      onChange={(e) => setDraft((p) => ({ ...p, handle: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[var(--text-muted)]">Pronouns</span>
                    <input
                      value={draft.pronouns}
                      onChange={(e) => setDraft((p) => ({ ...p, pronouns: e.target.value }))}
                      placeholder="they/them"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                    />
                  </label>
                </div>
                <label className="block space-y-1 text-xs">
                  <span className="text-[11px] text-[var(--text-muted)]">Top Ticker Banner (optional)</span>
                  <input
                    value={corner.marqueeText || ''}
                    onChange={(e) => updateCorner({ marqueeText: e.target.value })}
                    placeholder="Welcome to my desk on the quiet web..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  />
                </label>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => bannerInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                    {corner.bannerImageUrl ? 'Replace Header Banner' : 'Add Header Banner'}
                  </button>
                </div>
              </div>

              {/* Theme, Layout, Pattern & Custom Colors */}
              <div className="space-y-3.5 pb-4 border-b border-[var(--border-hairline)]/70">
                <p className="text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                  Atmosphere &amp; Layout
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(CORNER_THEME_STYLES) as WriterCornerTheme[]).map((key) => {
                    const style = CORNER_THEME_STYLES[key];
                    const active = corner.themeStyle === key && !corner.customPalette?.enabled;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          updateCorner({
                            themeStyle: key,
                            customPalette: {
                              enabled: false,
                              bg: style.bg,
                              cardBg: style.cardBg,
                              text: style.text,
                              accent: style.accent,
                            },
                          })
                        }
                        className={`p-2.5 rounded-lg border text-left space-y-1 transition-colors ${
                          active
                            ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            style={{ backgroundColor: style.bg, borderColor: style.accent }}
                            className="w-3.5 h-3.5 rounded-full border-2 shrink-0"
                          />
                          <span className="text-[11px] font-medium text-[var(--text-primary)] truncate">
                            {style.label}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Color Override */}
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(corner.customPalette?.enabled)}
                      onChange={(e) =>
                        updateCorner({
                          customPalette: {
                            enabled: e.target.checked,
                            bg: corner.customPalette?.bg || baseTheme.bg,
                            cardBg: corner.customPalette?.cardBg || baseTheme.cardBg,
                            text: corner.customPalette?.text || baseTheme.text,
                            accent: corner.customPalette?.accent || baseTheme.accent,
                          },
                        })
                      }
                      className="accent-[var(--ink-warm)]"
                    />
                    <span>Custom palette colors</span>
                  </label>

                  {corner.customPalette?.enabled && (
                    <div className="grid grid-cols-4 gap-2 pt-1">
                      {(
                        [
                          ['bg', 'Page'],
                          ['cardBg', 'Card'],
                          ['text', 'Ink'],
                          ['accent', 'Accent'],
                        ] as const
                      ).map(([field, label]) => (
                        <label key={field} className="flex flex-col items-center gap-1 text-[10px] text-[var(--text-muted)]">
                          <input
                            type="color"
                            value={corner.customPalette?.[field] || '#141416'}
                            onChange={(e) =>
                              updateCorner({
                                customPalette: {
                                  ...(corner.customPalette || {
                                    enabled: true,
                                    bg: baseTheme.bg,
                                    cardBg: baseTheme.cardBg,
                                    text: baseTheme.text,
                                    accent: baseTheme.accent,
                                  }),
                                  [field]: e.target.value,
                                },
                              })
                            }
                            className="w-8 h-7 rounded cursor-pointer border border-[var(--border-hairline)] bg-transparent"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                {/* Layout Preset */}
                <div className="space-y-1.5">
                  <span className="text-[11px] text-[var(--text-muted)]">Page Layout</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['classic-indie', '2-Column'],
                        ['zine-scrapbook', 'Zine Box'],
                        ['monograph', 'Centered'],
                      ] as [CornerLayoutPreset, string][]
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => updateCorner({ layoutPreset: id })}
                        className={`py-1.5 px-2 rounded-md text-[11px] font-medium border transition-colors ${
                          layoutPreset === id
                            ? 'border-[var(--ink-warm)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Background Pattern & Typography */}
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[var(--text-muted)]">Backdrop Pattern</span>
                    <select
                      value={corner.backgroundPattern || 'dots'}
                      onChange={(e) =>
                        updateCorner({ backgroundPattern: e.target.value as CornerPatternStyle })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                    >
                      <option value="none">Plain Paper</option>
                      <option value="dots">Dot Matrix</option>
                      <option value="ruled">Notebook Ruled</option>
                      <option value="grid">Graph Grid</option>
                      <option value="stars">Starfield</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[var(--text-muted)]">Typography</span>
                    <select
                      value={corner.cornerFont || 'editorial'}
                      onChange={(e) =>
                        updateCorner({ cornerFont: e.target.value as CornerFontChoice })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                    >
                      <option value="editorial">Editorial Serif</option>
                      <option value="typewriter">Typewriter Mono</option>
                      <option value="sans">Clean Sans</option>
                    </select>
                  </label>
                </div>
              </div>

              {/* Add Neocities Modules */}
              <div className="space-y-2.5">
                <p className="text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                  Add Block to Page
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { kind: 'note', label: 'Text Note', icon: StickyNote },
                      { kind: 'quote', label: 'Quote Card', icon: Quote },
                      { kind: 'image', label: 'Photo Pin', icon: ImageIcon },
                      { kind: 'playlist', label: 'Mixtape', icon: Music },
                      { kind: 'webring', label: '88×31 Stamps', icon: Sparkles },
                      { kind: 'links', label: 'Webring Links', icon: Link2 },
                      { kind: 'bookshelf', label: 'Bookshelf', icon: BookOpen },
                      { kind: 'guestbook', label: 'Guestbook', icon: Send },
                    ] as { kind: CornerBlockKind; label: string; icon: React.ComponentType<{ className?: string }> }[]
                  ).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.kind}
                        type="button"
                        onClick={() => handleAddBlock(item.kind)}
                        className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--ink-warm)] text-left text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 transition-colors"
                      >
                        <Icon className="w-3.5 h-3.5 text-[var(--ink-warm)] shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--border-hairline)]/60 flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={handleDownloadStandaloneHtml}
                  className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export index.html
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleSyncVisualToCode();
                    setStudioTab('code');
                  }}
                  className="text-[var(--ink-warm)] font-medium hover:underline"
                >
                  Open in HTML/CSS →
                </button>
              </div>
            </aside>

            {/* Right Live Editable Canvas */}
            <div className="xl:col-span-8 space-y-3 min-w-0">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)] px-1">
                <span>Click “Edit” on any card below to edit text, reorder, or swap columns.</span>
                <button
                  type="button"
                  onClick={() => {
                    updateCorner({ cornerMode: 'visual' });
                    persistProfile({ ...draft, corner: { ...corner, cornerMode: 'visual' } }, true);
                  }}
                  className="text-[var(--ink-warm)] font-medium hover:underline whitespace-nowrap"
                >
                  Publish Visual Corner
                </button>
              </div>
              {renderVisualSiteSurface(true)}
            </div>
          </div>
        )}

        {/* 3. NEOCITIES HTML & CSS CODE STUDIO */}
        {studioTab === 'code' && (
          <div className="space-y-4">
            {/* Code Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-0.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                  <button
                    type="button"
                    onClick={() => setCodeFileTab('html')}
                    className={`px-3 py-1 rounded-md text-xs font-mono-nums transition-colors ${
                      codeFileTab === 'html'
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    index.html
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodeFileTab('css')}
                    className={`px-3 py-1 rounded-md text-xs font-mono-nums transition-colors ${
                      codeFileTab === 'css'
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    style.css
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSyncVisualToCode}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                  Generate from Visual
                </button>

                {NEOCITIES_CODE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() =>
                      updateCorner({
                        customHtml: tpl.html,
                        customCss: tpl.css,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60 transition-colors whitespace-nowrap"
                  >
                    Starter: {tpl.name}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadStandaloneHtml}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next: UserProfile = {
                      ...draft,
                      corner: {
                        ...corner,
                        cornerMode: 'code',
                        customHtml: activeHtml,
                        customCss: activeCss,
                      },
                    };
                    persistProfile(next, true);
                    setStudioTab('live');
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  Publish Code as Live Corner
                </button>
              </div>
            </div>

            {/* Split Code Editor + Live Sandboxed Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
              <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden flex flex-col min-h-[560px]">
                <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between text-[11px] font-mono-nums text-[var(--text-muted)]">
                  <span>{codeFileTab === 'html' ? 'index.html' : 'style.css'}</span>
                  <span>Sandboxed HTML/CSS · Scripts disabled for safety</span>
                </div>
                <textarea
                  value={codeFileTab === 'html' ? activeHtml : activeCss}
                  onChange={(e) =>
                    updateCorner(
                      codeFileTab === 'html'
                        ? { customHtml: e.target.value }
                        : { customCss: e.target.value }
                    )
                  }
                  spellCheck={false}
                  className="flex-1 w-full p-4 bg-[var(--bg-canvas)] text-[var(--text-primary)] font-mono text-xs leading-relaxed focus:outline-none resize-none"
                />
              </div>

              <div className="rounded-[6px] border border-[var(--border-hairline)] bg-white overflow-hidden flex flex-col min-h-[560px]">
                <div className="px-4 py-2.5 border-b border-black/10 bg-[#F5F4F0] text-[#4A4741] flex items-center justify-between text-[11px] font-mono-nums">
                  <span>october.press/~{draft.handle || 'writer'}</span>
                  <span>Live Preview</span>
                </div>
                <iframe
                  title="Neocities HTML/CSS Live Preview"
                  sandbox=""
                  srcDoc={safePreviewSrcDoc}
                  className="flex-1 w-full border-0 block"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
