import {
  CritiqueExchangeItem,
  CuratedBookshelf,
  CustomSticker,
  DictionaryEntry,
  DocumentComment,
  DocumentDraft,
  DocumentVersion,
  ForumCommunity,
  ForumPost,
  GuestbookEntry,
  MoodboardItem,
  OutlineColumn,
  StoryCard,
  TimelineEvent,
  WriterCornerConfig,
  WritingDocument,
  WritingGroup,
} from '../types';

export const DEFAULT_COVERS = [
  {
    id: 'cover-letters',
    label: 'Midnight Letters',
    url: '/src/assets/images/cover_midnight_letters_1796713987489.jpg',
  },
  {
    id: 'cover-lighthouse',
    label: 'Misty Cliffs',
    url: '/src/assets/images/cover_paper_kingdom_1796713987196.jpg',
  },
  {
    id: 'cover-diary',
    label: 'Pressed Wildflowers',
    url: '/src/assets/images/cover_velvet_diary_1796713988585.jpg',
  },
  {
    id: 'cover-rain',
    label: 'Lantern Rain',
    url: '/src/assets/images/cover_neon_rain_1796713989687.jpg',
  },
];

export const HERO_DESK_IMAGE = '/src/assets/images/hero_october_desk_1796713989139.jpg';

export const BUILTIN_STICKERS: CustomSticker[] = [
  {
    id: 'stk-wax-seal',
    ownerId: 'builtin',
    name: 'Wax Seal',
    category: 'stamp',
    createdAt: 1730000000000,
    svgMarkup: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="40" r="32" fill="#9E2A2B"/><circle cx="40" cy="40" r="24" fill="none" stroke="#E09F3E" stroke-width="2" stroke-dasharray="4 3"/><path d="M40 24c-6 0-11 5-11 11 0 9 11 20 11 20s11-11 11-20c0-6-5-11-11-11z" fill="#F4F1EA" opacity="0.9"/></svg>`,
  },
  {
    id: 'stk-coffee',
    ownerId: 'builtin',
    name: 'Morning Mug',
    category: 'cozy',
    createdAt: 1730000000000,
    svgMarkup: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><path d="M22 32h30v22a14 14 0 0 1-14 14h-2a14 14 0 0 1-14-14V32z" fill="#E9E2D0" stroke="#2B2723" stroke-width="2.5"/><path d="M52 36h6a6 6 0 0 1 0 12h-6" fill="none" stroke="#2B2723" stroke-width="2.5"/><ellipse cx="37" cy="32" rx="15" ry="4" fill="#6F4E37" stroke="#2B2723" stroke-width="2"/><path d="M31 20c-2-4 2-7 0-10M41 21c-2-4 2-7 0-10" stroke="#A1A1AA" stroke-width="2" stroke-linecap="round" fill="none"/></svg>`,
  },
  {
    id: 'stk-daisy',
    ownerId: 'builtin',
    name: 'Pressed Daisy',
    category: 'botanical',
    createdAt: 1730000000000,
    svgMarkup: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><g transform="translate(40,40)"><ellipse rx="6" ry="18" cy="-16" fill="#FAF6EE" stroke="#2B2723" stroke-width="1.5"/><ellipse rx="6" ry="18" cy="16" fill="#FAF6EE" stroke="#2B2723" stroke-width="1.5"/><ellipse rx="18" ry="6" cx="-16" fill="#FAF6EE" stroke="#2B2723" stroke-width="1.5"/><ellipse rx="18" ry="6" cx="16" fill="#FAF6EE" stroke="#2B2723" stroke-width="1.5"/><ellipse rx="6" ry="18" cy="-16" transform="rotate(45)" fill="#FAF6EE" stroke="#2B2723" stroke-width="1.5"/><ellipse rx="6" ry="18" cy="-16" transform="rotate(135)" fill="#FAF6EE" stroke="#2B2723" stroke-width="1.5"/><ellipse rx="6" ry="18" cy="-16" transform="rotate(225)" fill="#FAF6EE" stroke="#2B2723" stroke-width="1.5"/><ellipse rx="6" ry="18" cy="-16" transform="rotate(315)" fill="#FAF6EE" stroke="#2B2723" stroke-width="1.5"/><circle r="9" fill="#E5A93B" stroke="#2B2723" stroke-width="1.5"/></g></svg>`,
  },
  {
    id: 'stk-cassette',
    ownerId: 'builtin',
    name: 'Mixtape Vol. 1',
    category: 'cozy',
    createdAt: 1730000000000,
    svgMarkup: `<svg viewBox="0 0 96 64" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="6" width="88" height="52" rx="6" fill="#27272A" stroke="#F4F1EA" stroke-width="2"/><rect x="12" y="14" width="72" height="24" rx="3" fill="#E8DFCA"/><circle cx="32" cy="26" r="6" fill="#18181B"/><circle cx="64" cy="26" r="6" fill="#18181B"/><rect x="40" y="22" width="16" height="8" fill="#52525B"/><path d="M22 58l6-10h40l6 10" fill="#18181B" stroke="#52525B" stroke-width="1.5"/></svg>`,
  },
  {
    id: 'stk-moon',
    ownerId: 'builtin',
    name: 'Night Owl Moon',
    category: 'cozy',
    createdAt: 1730000000000,
    svgMarkup: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><path d="M48 16a24 24 0 1 0 16 42 20 20 0 0 1-16-42z" fill="#E5A93B" stroke="#27272A" stroke-width="2"/><polygon points="56,22 58,27 63,29 58,31 56,36 54,31 49,29 54,27" fill="#FAF6EE"/><circle cx="62" cy="46" r="2.5" fill="#FAF6EE"/></svg>`,
  },
  {
    id: 'stk-maple',
    ownerId: 'builtin',
    name: 'October Leaf',
    category: 'botanical',
    createdAt: 1730000000000,
    svgMarkup: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><path d="M40 10l7 16 16-5-7 15 12 8-14 6 3 11-14-6v15h-6V55l-14 6 3-11-14-6 12-8-7-15 16 5z" fill="#C85A32" stroke="#2B2723" stroke-width="2" stroke-linejoin="round"/><path d="M40 20v36" stroke="#2B2723" stroke-width="1.5" opacity="0.5"/></svg>`,
  },
  {
    id: 'stk-stamp-airmail',
    ownerId: 'builtin',
    name: 'Par Avion Stamp',
    category: 'stamp',
    createdAt: 1730000000000,
    svgMarkup: `<svg viewBox="0 0 88 72" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="6" width="76" height="60" fill="#F4EFE6" stroke="#2B2723" stroke-width="2" stroke-dasharray="5 3"/><rect x="14" y="14" width="60" height="44" fill="none" stroke="#3B5B8C" stroke-width="2"/><path d="M24 38l40-12-16 24-6-9-18-3z" fill="#B84A39"/><text x="44" y="53" font-size="8" font-family="monospace" text-anchor="middle" fill="#3B5B8C" font-weight="bold">OCTOBER POST</text></svg>`,
  },
  {
    id: 'stk-quill',
    ownerId: 'builtin',
    name: 'Brass Nib',
    category: 'cozy',
    createdAt: 1730000000000,
    svgMarkup: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><path d="M40 12l16 26-8 24H32l-8-24 16-26z" fill="#E5A93B" stroke="#18181B" stroke-width="2"/><path d="M40 12v28" stroke="#18181B" stroke-width="2"/><circle cx="40" cy="42" r="3.5" fill="#18181B"/><rect x="30" y="62" width="20" height="7" rx="2" fill="#27272A"/></svg>`,
  },
  {
    id: 'stk-moth',
    ownerId: 'builtin',
    name: 'Luna Moth',
    category: 'botanical',
    createdAt: 1730000000000,
    svgMarkup: `<svg viewBox="0 0 88 72" xmlns="http://www.w3.org/2000/svg"><path d="M44 26C30 10 10 14 12 34c2 14 18 16 32 10 14 6 30 4 32-10 2-20-18-24-32-8z" fill="#8FB996" stroke="#27272A" stroke-width="2"/><ellipse cx="44" cy="36" rx="4" ry="14" fill="#27272A"/><circle cx="28" cy="31" r="4" fill="#FAF6EE" stroke="#27272A" stroke-width="1.5"/><circle cx="60" cy="31" r="4" fill="#FAF6EE" stroke="#27272A" stroke-width="1.5"/></svg>`,
  },
  {
    id: 'stk-draft-stamp',
    ownerId: 'builtin',
    name: 'First Draft',
    category: 'stamp',
    createdAt: 1730000000000,
    svgMarkup: `<svg viewBox="0 0 110 52" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="6" width="102" height="40" rx="6" fill="none" stroke="#D97706" stroke-width="3" transform="rotate(-4 55 26)"/><text x="55" y="31" font-size="13" font-family="monospace" font-weight="bold" text-anchor="middle" fill="#D97706" transform="rotate(-4 55 26)">FIRST DRAFT</text></svg>`,
  },
  {
    id: 'stk-open-book',
    ownerId: 'builtin',
    name: 'Open Folio',
    category: 'cozy',
    createdAt: 1730000000000,
    svgMarkup: `<svg viewBox="0 0 88 68" xmlns="http://www.w3.org/2000/svg"><path d="M10 16c14-4 26 0 34 6 8-6 20-10 34-6v38c-14-4-26 0-34 6-8-6-20-10-34-6V16z" fill="#F4EFE6" stroke="#27272A" stroke-width="2.5"/><path d="M44 22v38" stroke="#27272A" stroke-width="2"/><path d="M18 26h18M18 34h16M52 26h18M52 34h16" stroke="#A1A1AA" stroke-width="2" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'stk-spark',
    ownerId: 'builtin',
    name: 'Plot Twist',
    category: 'stamp',
    createdAt: 1730000000000,
    svgMarkup: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><path d="M40 8l7 21 21-7-12 18 16 14-22 2 2 20-16-14-16 14 2-20-22-2 16-14-12-18 21 7z" fill="#E5A93B" stroke="#18181B" stroke-width="2"/></svg>`,
  },
];

const now = Date.now();

export const SEED_DOCUMENTS: WritingDocument[] = [
  {
    id: 'doc-welcome-october',
    ownerId: 'local-writer',
    ownerName: 'You',
    title: 'Welcome to October',
    mood: 'novel',
    coverUrl: DEFAULT_COVERS[0].url,
    synopsis: 'A calm, offline-first studio built for everything from 2am diary entries to full manuscripts and shared reading circles.',
    wordCount: 164,
    wordGoal: 500,
    isPublic: true,
    readingCircleEnabled: true,
    collaboratorIds: [],
    tags: ['guide', 'editorial'],
    stickers: [],
    marginNotes: 'Try switching moods at the top — Diary gives ruled margins, Letter adds stationery framing, Novel shifts into book typography.',
    createdAt: now - 1000 * 60 * 60 * 24 * 3,
    updatedAt: now - 1000 * 60 * 27,
    contentHtml: `<h1>Welcome to October!</h1>
<p><strong>We’re so glad you’re here.</strong> October adapts to whatever you feel like writing today—whether that’s a messy late-night note, an unsent letter, a personal diary, or a multi-chapter novel.</p>
<h2>Switch Moods Anytime</h2>
<p>Use the mood bar above the page to shift instantly between <em>Casual</em>, <em>Diary</em>, <em>Letter</em>, <em>Novel</em>, and <em>Zine</em>. Your words stay intact while the paper, rhythm, and layout reshape around your intent.</p>
<blockquote>“Write freely first; turn it into a flipbook for your reading circle whenever you’re ready.”</blockquote>
<h2>Collaborate, Stick, &amp; Flip</h2>
<ul>
  <li>Highlight any line to drop a <strong>Google Docs–style comment</strong> or open the right inspector to browse and craft custom <strong>Stickers</strong>.</li>
  <li>Click <strong>Flipbook</strong> to turn your draft into a two-page book where friends in your Reading Circle can leave page annotations.</li>
  <li>Keep writing even without internet—everything saves locally first and syncs automatically when you reconnect.</li>
</ul>`,
  },
  {
    id: 'doc-midnight-letter',
    ownerId: 'local-writer',
    ownerName: 'You',
    title: 'Letters I Never Sent from Kyoto',
    mood: 'letter',
    coverUrl: DEFAULT_COVERS[3].url,
    coverDesign: {
      layout: 'torn-collage',
      bgHex: '#13161B',
      textHex: '#F4F1EA',
      accentHex: '#D4A359',
      stripHex: '#EBE6DB',
      titleFont: 'engraved',
      titleAlign: 'center',
      showTitleOverlay: true,
      authorLine: 'LETTERS BY YOU',
      artPlacement: 'bottom',
      photoFilter: 'noir',
      tornSplitPercent: 44,
    },
    synopsis: 'An epistolary collection of rainy evenings, missed trains, and warm vending-machine coffee.',
    wordCount: 142,
    wordGoal: 400,
    isPublic: true,
    readingCircleEnabled: true,
    collaboratorIds: [],
    tags: ['epistolary', 'travel'],
    stickers: [],
    marginNotes: 'Keep the tone quiet and observational. Mention the brass bell above the bookshop door.',
    letterMeta: {
      to: 'Mira, back home',
      from: 'Kamogawa Riverbank',
      date: 'December 7, 2026',
    },
    publication: {
      format: 'letter',
      paperTexture: 'linen',
      pageLayout: 'epistolary-letter',
      showIllustrations: true,
      illustrationUrls: [DEFAULT_COVERS[3].url],
      readingModeDefault: 'flipbook',
      visibility: 'public-library',
      shelfCategory: 'poetry-essays',
    },
    createdAt: now - 1000 * 60 * 60 * 48,
    updatedAt: now - 1000 * 60 * 140,
    contentHtml: `<p>The rain started right as the local train pulled out of Demachiyanagi, turning every lantern along the alley into a warm smear of amber on wet stone.</p>
<p>I ducked under the awning of a second-hand paperback shop that smelled faintly of cedarwood and old glue. On the bottom shelf I found a battered field guide with someone else’s pencil marginalia in the corners—tiny stars beside names of constellations I still haven’t learned.</p>
<p>I keep meaning to write you something grand about being away, <span class="october-spoiler" data-revealed="false">even though half the time I just sit at the counter watching steam rise off my teacup and wondering if you finished painting the studio</span>. Tell everyone the autumn leaves held on longer than promised.</p>`,
  },
  {
    id: 'doc-lighthouse-novel',
    ownerId: 'local-writer',
    ownerName: 'You',
    title: 'The Salt & Signal Keeper',
    mood: 'novel',
    coverUrl: DEFAULT_COVERS[1].url,
    synopsis: 'On a fogbound archipelago, a young archivist discovers radio transcripts recorded before the island was ever charted.',
    wordCount: 178,
    wordGoal: 1200,
    isPublic: true,
    readingCircleEnabled: true,
    collaboratorIds: [],
    tags: ['fiction', 'mystery'],
    stickers: [],
    marginNotes: 'Check tide timing in Chapter 2 before sharing with Beta Circle.',
    publication: {
      format: 'novel',
      paperTexture: 'parchment',
      pageLayout: 'classic-book',
      showIllustrations: false,
      readingModeDefault: 'flipbook',
      visibility: 'public-library',
      shelfCategory: 'ongoing-novels',
      isOngoing: true,
      chapterUpdateNote: 'Chapter 2 added · The Harbor Telegraph',
    },
    writingRoom: {
      paperTexture: 'parchment',
      lighting: 'rainy-dusk',
      typography: 'editorial',
      cursorStyle: 'ink-bar',
      fontSizePx: 18,
      lineHeight: 1.85,
      ambientSound: 'none',
      ambientVolume: 40,
    },
    cuttings: [
      {
        id: 'cut-seed-1',
        sectionId: 'sec-lighthouse-ch1',
        sectionTitle: 'Chapter 1: The Low Tide Ledger',
        text: 'Before the lighthouse was automated, keepers kept two books: one for the Harbor Board, and a narrow salt-stained pocket book for voices that arrived when the fog bell stopped ringing.',
        reason: 'Trimmed for tighter opening pace — may fit Chapter 3 flashback.',
        savedAt: now - 1000 * 60 * 60 * 14,
      },
    ],
    sections: [
      {
        id: 'sec-lighthouse-ch1',
        kind: 'chapter',
        title: 'Chapter 1: The Low Tide Ledger',
        summary: 'Elias discovers shorthand entries written thirty years before the lighthouse was built.',
        status: 'revising',
        wordCount: 118,
        createdAt: now - 1000 * 60 * 60 * 72,
        updatedAt: now - 1000 * 60 * 320,
        contentHtml: `<h1>Chapter One: The Low Tide Ledger</h1>
<p>By four in the afternoon the sea mist swallowed the lower stairs of Beacon Point, leaving only the copper roof lantern hanging like a muted planet above the basalt.</p>
<p>Elias Vance set his brass oil can beside the logbook. The ledger was supposed to record wind speed, barometer drops, and passing trawlers—not half-erased shorthand written in a hand thirty years dead.</p>
<h2>The Frequency at 02:14</h2>
<p>“If you’re hearing the second chime,” the margin note read, “do not answer on the marine band. Wait until the fog clears the headland.”</p>
<p>He looked out across the slate-gray swell, where the channel buoy tolled once, twice, and then fell eerily silent.</p>`,
      },
      {
        id: 'sec-lighthouse-ch2',
        kind: 'chapter',
        title: 'Chapter 2: The Harbor Telegraph',
        summary: 'Clara brings an uncatalogued brass tape reel from the mainland archives.',
        status: 'draft',
        wordCount: 96,
        createdAt: now - 1000 * 60 * 60 * 48,
        updatedAt: now - 1000 * 60 * 180,
        contentHtml: `<h1>Chapter Two: The Harbor Telegraph</h1>
<p>The morning ferry arrived twenty minutes late, trailing gulls and diesel smoke across the stone breakwater. Clara stepped onto the quay holding a tin canister wrapped in oilcloth.</p>
<p>“Your grandfather’s signature is on the customs receipt,” she told Elias Vance as they climbed back toward Beacon Point. “Only problem is the stamp is dated October 1962—four winters before the tower stones were even quarried.”</p>
<p>Inside the canister sat a coiled strip of paper tape punched with repeating constellations of pinholes.</p>`,
      },
      {
        id: 'sec-lighthouse-res1',
        kind: 'research',
        title: 'Research: 1960s Marine Radio Bands',
        summary: 'Reference frequencies, coastal foghorn intervals, and Fresnel lens weights.',
        status: 'complete',
        wordCount: 44,
        createdAt: now - 1000 * 60 * 60 * 60,
        updatedAt: now - 1000 * 60 * 60 * 24,
        contentHtml: `<h2>Coastal Signal Reference</h2>
<p><strong>2182 kHz</strong> was the international maritime distress frequency in mid-century coastal stations. Silence periods were observed for three minutes past the hour and half-hour so weak distress calls could be heard through static.</p>`,
      },
      {
        id: 'sec-lighthouse-note1',
        kind: 'note',
        title: 'Notes: Alternate Ending Threads',
        summary: 'Ideas for whether the signal comes from the past or a sunken survey vessel.',
        status: 'idea',
        wordCount: 36,
        createdAt: now - 1000 * 60 * 60 * 30,
        updatedAt: now - 1000 * 60 * 60 * 12,
        contentHtml: `<p>Consider two endings in Draft History: (A) The signal is an acoustic echo trapped in the submerged basalt cavern; (B) Elias leaves the very warning he first read in Chapter 1.</p>`,
      },
    ],
    createdAt: now - 1000 * 60 * 60 * 72,
    updatedAt: now - 1000 * 60 * 320,
    contentHtml: `<h1>Chapter One: The Low Tide Ledger</h1>
<p>By four in the afternoon the sea mist swallowed the lower stairs of Beacon Point, leaving only the copper roof lantern hanging like a muted planet above the basalt.</p>
<p>Elias Vance set his brass oil can beside the logbook. The ledger was supposed to record wind speed, barometer drops, and passing trawlers—not half-erased shorthand written in a hand thirty years dead.</p>
<h2>The Frequency at 02:14</h2>
<p>“If you’re hearing the second chime,” the margin note read, “do not answer on the marine band. Wait until the fog clears the headland.”</p>
<p>He looked out across the slate-gray swell, where the channel buoy tolled once, twice, and then fell eerily silent.</p>`,
  },
  {
    id: 'doc-velvet-diary',
    ownerId: 'local-writer',
    ownerName: 'You',
    title: 'Sunday Tape & Chamomile Notes',
    mood: 'diary',
    coverUrl: DEFAULT_COVERS[2].url,
    coverDesign: {
      layout: 'minimal-print',
      bgHex: '#EAE5D9',
      textHex: '#1D1B18',
      accentHex: '#B84A39',
      stripHex: '#EBE6DB',
      titleFont: 'typewriter',
      titleAlign: 'center',
      showTitleOverlay: true,
      authorLine: 'BY OCTOBER WRITER',
      artPlacement: 'top',
      photoFilter: 'original',
      tornSplitPercent: 45,
    },
    synopsis: 'Small fragments from winter mornings, vinyl crackle, and learning not to rush every chapter.',
    wordCount: 95,
    wordGoal: 250,
    isPublic: true,
    readingCircleEnabled: true,
    collaboratorIds: [],
    tags: ['diary', 'slices-of-life'],
    stickers: [],
    marginNotes: 'Paste pressed daisy sticker near the top right.',
    diaryMeta: {
      date: 'Sunday, Dec 7',
      weather: 'Crisp & Overcast',
      feeling: 'Grounded',
    },
    createdAt: now - 1000 * 60 * 60 * 12,
    updatedAt: now - 1000 * 60 * 50,
    publication: {
      format: 'chapbook',
      paperTexture: 'cream',
      pageLayout: 'poetry-centered',
      showIllustrations: false,
      readingModeDefault: 'accessible',
      visibility: 'public-library',
      shelfCategory: 'newly-published',
    },
    contentHtml: `<p>Woke up before the alarm for once. Made chamomile in the chipped ceramic mug and rewound Side A of the old cassette I found in the desk drawer.</p>
<p>Not every page needs to be a grand plot twist. Sometimes keeping track of how the afternoon light moved across the floorboards is enough to remind you that you were paying attention.</p>`,
  },
];

export const SEED_LIBRARY_DOCUMENTS: WritingDocument[] = [
  {
    id: 'lib-saltwater-cedar',
    ownerId: 'author-clara-sato',
    ownerName: 'Clara Sato',
    title: 'Saltwater & Cedar',
    mood: 'letter',
    coverUrl: DEFAULT_COVERS[2].url,
    coverDesign: {
      layout: 'minimal-print',
      bgHex: '#EAE4D7',
      textHex: '#1D1B18',
      accentHex: '#8C4A33',
      stripHex: '#E5DEC9',
      titleFont: 'editorial',
      titleAlign: 'center',
      showTitleOverlay: true,
      authorLine: 'CLARA SATO · CHAPBOOK',
      artPlacement: 'top',
      photoFilter: 'sepia',
      tornSplitPercent: 45,
    },
    synopsis: 'Twelve short coastal poems written on ferry tickets, exploring quiet departures, salt wind, and cedar eaves.',
    wordCount: 168,
    wordGoal: 300,
    isPublic: true,
    readingCircleEnabled: true,
    collaboratorIds: [],
    tags: ['poetry', 'chapbook', 'coastal'],
    stickers: [],
    marginNotes: '',
    publication: {
      format: 'chapbook',
      paperTexture: 'linen',
      pageLayout: 'poetry-centered',
      showIllustrations: true,
      illustrationUrls: [DEFAULT_COVERS[2].url],
      readingModeDefault: 'flipbook',
      visibility: 'public-library',
      shelfCategory: 'editorial-pick',
      editorialNote: 'Weekly Editorial Selection — Unhurried imagery and delicate white space that rewards reading aloud at dusk.',
    },
    createdAt: now - 1000 * 60 * 60 * 24 * 2,
    updatedAt: now - 1000 * 60 * 60 * 5,
    contentHtml: `<h1>I. Low Tide Ferry</h1>
<p>We folded the timetable into a paper gull<br/>and let the harbour breeze decide<br/>which island deserved our afternoon.</p>
<h2>II. Cedar Porch at 5 PM</h2>
<p>Rain collects along the copper gutter<br/>like small coins saved for winter.<br/>Inside, the kettle remembers everyone<br/>who ever warmed their hands here.</p>
<h2>III. Lantern on the Pier</h2>
<p>Nothing asks to be finished quickly—<br/>not the moss between dock planks,<br/>not the slow orange arc of October light<br/>sliding down the hull of the last boat home.</p>`,
  },
  {
    id: 'lib-midnight-riso',
    ownerId: 'author-milo-park',
    ownerName: 'Milo Park',
    title: 'Midnight Risograph · Issue #04',
    mood: 'zine',
    coverUrl: DEFAULT_COVERS[3].url,
    coverDesign: {
      layout: 'torn-collage',
      bgHex: '#17181D',
      textHex: '#F4F1EA',
      accentHex: '#E5A93B',
      stripHex: '#ECE6D8',
      titleFont: 'typewriter',
      titleAlign: 'left',
      showTitleOverlay: true,
      authorLine: 'MILO PARK · INDIE ZINE',
      artPlacement: 'bottom',
      photoFilter: 'noir',
      tornSplitPercent: 42,
    },
    synopsis: 'A pocket-sized indie zine pairing late-night diner sketches, analog street photos, and tiny essays on making things slowly.',
    wordCount: 184,
    wordGoal: 400,
    isPublic: true,
    readingCircleEnabled: true,
    collaboratorIds: [],
    tags: ['zine', 'analog', 'essays'],
    stickers: [],
    marginNotes: '',
    publication: {
      format: 'zine',
      paperTexture: 'newsprint',
      pageLayout: 'zine-collage',
      showIllustrations: true,
      illustrationUrls: [DEFAULT_COVERS[3].url, HERO_DESK_IMAGE],
      readingModeDefault: 'flipbook',
      visibility: 'public-library',
      shelfCategory: 'newly-published',
    },
    createdAt: now - 1000 * 60 * 60 * 24 * 1,
    updatedAt: now - 1000 * 60 * 60 * 3,
    contentHtml: `<h1>Issue #04: Print Things Your Friends Can Fold</h1>
<p>Every small zine begins with a crooked staple and a stack of scrap paper. This issue was written between 11 PM bus rides and fluorescent laundromat tables.</p>
<h2>Field Note: The 24-Hour Copy Shop</h2>
<p>There is a particular kindness in the hum of a warm copier at midnight. Strangers trade scissors, tape edges together, and ask whether soy ink smudges less on cream stock.</p>
<blockquote>“A booklet read by seven people who really cared is worth more than an algorithm showing a post to ten thousand who scrolled past.”</blockquote>
<h2>Back-Page Manifesto</h2>
<p>Keep your rough margins. Leave the pencil date in the corner. Hand-deliver a copy to someone you haven't texted since autumn.</p>`,
  },
  {
    id: 'lib-glassmaker',
    ownerId: 'author-wren-alverez',
    ownerName: 'Wren Alverez',
    title: "The Glassmaker's Apprentice",
    mood: 'novel',
    coverUrl: DEFAULT_COVERS[0].url,
    coverDesign: {
      layout: 'classic-jacket',
      bgHex: '#1F2530',
      textHex: '#F3EEE4',
      accentHex: '#D8A352',
      stripHex: '#EAE4D6',
      titleFont: 'engraved',
      titleAlign: 'center',
      showTitleOverlay: true,
      authorLine: 'WREN ALVEREZ · DEBUT',
      artPlacement: 'center',
      photoFilter: 'soft',
      tornSplitPercent: 45,
    },
    synopsis: 'In a cliffside town where lanterns trap memories of winter storms, an apprentice blows a lens that shows tomorrow morning.',
    wordCount: 192,
    wordGoal: 2000,
    isPublic: true,
    readingCircleEnabled: true,
    collaboratorIds: [],
    tags: ['fantasy', 'debut', 'serialized'],
    stickers: [],
    marginNotes: '',
    publication: {
      format: 'novel',
      paperTexture: 'parchment',
      pageLayout: 'classic-book',
      showIllustrations: false,
      readingModeDefault: 'flipbook',
      visibility: 'public-library',
      shelfCategory: 'undiscovered',
      isOngoing: true,
      chapterUpdateNote: 'Chapter 1 · Debut author first upload',
    },
    createdAt: now - 1000 * 60 * 60 * 20,
    updatedAt: now - 1000 * 60 * 60 * 2,
    contentHtml: `<h1>Chapter One: Annealing Heat</h1>
<p>Master Orlo always said glass remembers the hand that turned it. If you were impatient at the glory hole, the finished pane carried a thin, shivering seam all winter.</p>
<p>Tamsin lifted the blowpipe from the crucible, glowing apricot at its tip. Outside the workshop shutters, sleet rattled against the bell tower of High Kiln.</p>
<h2>The Lens Without a Reflection</h2>
<p>When the cooling kiln finally clicked open at dawn, the curved disc on the slate shelf did not reflect the rafters above it. Instead, through the clear dome, Tamsin saw sunlit cobbles—and a courier knocking twice on a door that had not yet been painted blue.</p>`,
  },
  {
    id: 'lib-rainy-bus',
    ownerId: 'author-dev-menon',
    ownerName: 'Dev Menon',
    title: 'Notes on Rainy Bus Rides',
    mood: 'casual',
    coverUrl: DEFAULT_COVERS[1].url,
    coverDesign: {
      layout: 'full-bleed',
      bgHex: '#1B2022',
      textHex: '#F6F3EC',
      accentHex: '#93B99C',
      stripHex: '#EFEAE0',
      titleFont: 'sans-tracked',
      titleAlign: 'left',
      showTitleOverlay: true,
      authorLine: 'DEV MENON · PERSONAL ESSAYS',
      artPlacement: 'full',
      photoFilter: 'soft',
      tornSplitPercent: 45,
    },
    synopsis: 'Three quiet personal essays written on the 7:15 cross-town bus about fogged windows, overheard kindness, and starting over.',
    wordCount: 174,
    wordGoal: 500,
    isPublic: true,
    readingCircleEnabled: true,
    collaboratorIds: [],
    tags: ['essay', 'slice-of-life', 'quiet'],
    stickers: [],
    marginNotes: '',
    publication: {
      format: 'chapbook',
      paperTexture: 'cream',
      pageLayout: 'classic-book',
      showIllustrations: false,
      readingModeDefault: 'accessible',
      visibility: 'public-library',
      shelfCategory: 'poetry-essays',
    },
    createdAt: now - 1000 * 60 * 60 * 30,
    updatedAt: now - 1000 * 60 * 60 * 6,
    contentHtml: `<h1>Route 14 in November</h1>
<p>Everyone on the 7:15 bus has a silent agreement with the condensation on the glass: nobody wipes more than a palm-sized circle, just enough to recognize the bakery corner before their stop.</p>
<h2>What You Overhear When Your Headphones Die</h2>
<p>Without a podcast filling the silence, I heard an elderly man teaching his granddaughter the names of street trees by the shape of their wet bark. By the bridge, half the back row was quietly looking out the window too.</p>
<p>I used to think commuting was wasted time between real hours. Now it is where almost all of my truest paragraphs begin.</p>`,
  },
];

export const SEED_CURATED_BOOKSHELVES: CuratedBookshelf[] = [
  {
    id: 'shelf-rainy-evenings',
    title: 'Rainy Evening Reads',
    curatorName: 'Clara Sato',
    curatorHandle: 'clara_verse',
    description: 'Slow, atmospheric chapters, letters, and poems best read beside a warm lamp.',
    docIds: ['lib-saltwater-cedar', 'doc-midnight-letter', 'lib-rainy-bus'],
    createdAt: now - 1000 * 60 * 60 * 36,
  },
  {
    id: 'shelf-undiscovered-voices',
    title: 'Fresh Undiscovered Voices',
    curatorName: 'Milo Park',
    curatorHandle: 'milo_riso',
    description: 'Debut serials, pocket zines, and first-time chapters from independent writers.',
    docIds: ['lib-glassmaker', 'lib-midnight-riso', 'doc-lighthouse-novel'],
    createdAt: now - 1000 * 60 * 60 * 24,
  },
  {
    id: 'shelf-pocket-print',
    title: 'Chapbooks, Zines & Letters',
    curatorName: 'Sora Takahashi',
    curatorHandle: 'sora_reads',
    description: 'Short-form editions crafted for flipping through or printing at home.',
    docIds: ['lib-midnight-riso', 'lib-saltwater-cedar', 'doc-velvet-diary'],
    createdAt: now - 1000 * 60 * 60 * 14,
  },
];

export const SEED_CRITIQUE_EXCHANGE: CritiqueExchangeItem[] = [
  {
    id: 'crit-1',
    title: 'Things We Leave Behind — Chapter 1 Opening',
    authorName: 'Hana Lin',
    authorHandle: 'hana_drafts',
    genre: 'Short Fiction',
    readTimeMin: 4,
    feedbackMode: 'interpretation',
    wordCount: 162,
    excerpt:
      'Every pendulum in the shop stopped at nine minutes past seven, except the brass ship’s chronometer that nobody remembered buying.\nMaeve pressed her palm against the mahogany case and felt a faint, steady warmth—like a sleeping cat curled inside the gears.\nOutside, the tram bell rang twice through the drizzle, and a man in a damp tweed coat paused beneath the gilt lettering on the window as if he had been waiting ten years for the chimes to fail.',
    feedbackWanted:
      'What mood or promise do you read in the opening image of the warm chronometer before the stranger appears?',
    highlightedLines: [
      {
        id: 'hl-1',
        lineText:
          'Maeve pressed her palm against the mahogany case and felt a faint, steady warmth—like a sleeping cat curled inside the gears.',
        readerName: 'Devon Hart',
        note: 'This simile immediately made the shop feel alive and intimate.',
        createdAt: now - 1000 * 60 * 95,
      },
    ],
    critiques: [
      {
        id: 'cr-rep-1',
        reviewerName: 'Devon Hart',
        quotedLine: 'like a sleeping cat curled inside the gears',
        body: 'The "sleeping cat curled inside the gears" simile immediately sets a warm, cozy mood! I actually loved the brief stillness before the man appears—it builds gentle tension.',
        createdAt: now - 1000 * 60 * 95,
      },
    ],
    createdAt: now - 1000 * 60 * 210,
  },
  {
    id: 'crit-2',
    title: 'Three Postcards Never Mailed',
    authorName: 'Nadia Okafor',
    authorHandle: 'nadia_lines',
    genre: 'Poetry',
    readTimeMin: 2,
    feedbackMode: 'encouragement',
    wordCount: 94,
    excerpt:
      'I bought the stamp with the red lighthouse\nbecause you always liked the sound of foghorns\nmore than the sea itself.\nOn the back I wrote the weather twice—\nonce as it looked from the station steps,\nand once the way I hoped it felt\nwherever your train had stopped for tea.',
    feedbackWanted:
      'Testing the quiet rhythm and line breaks. Highlight whichever line lingered with you longest.',
    highlightedLines: [
      {
        id: 'hl-2',
        lineText: 'On the back I wrote the weather twice—',
        readerName: 'Clara Sato',
        note: 'Such a tender way to capture wishing someone well from afar.',
        createdAt: now - 1000 * 60 * 62,
      },
    ],
    critiques: [],
    createdAt: now - 1000 * 60 * 140,
  },
  {
    id: 'crit-3',
    title: 'The Last Train Home — Salt Map Excerpt',
    authorName: 'Theo Marlowe',
    authorHandle: 'theo_maps',
    genre: 'Personal Essay & Fiction',
    readTimeMin: 5,
    feedbackMode: 'detailed-criticism',
    wordCount: 138,
    excerpt:
      'Because this manuscript is bound for traditional agent queries, I am keeping it private off the public Library—thank you for reading here!\nIn this scene, Soren unfolds the vellum chart only to find the coastline of Oakhaven shifted three leagues west since Tuesday.\nThe ink is dry, cracked with age, yet still smells faintly of woodsmoke from the harbor kilns.',
    feedbackWanted:
      'Checking pacing and sensory clarity. Would you keep turning the page after that last sentence?',
    highlightedLines: [],
    critiques: [],
    createdAt: now - 1000 * 60 * 55,
  },
];

export const SEED_DICTIONARY: DictionaryEntry[] = [
  {
    id: 'dict-1',
    word: 'Beacon Point',
    category: 'place',
    note: 'Fogbound basalt headland and lighthouse station.',
    createdAt: now - 1000 * 60 * 60 * 48,
  },
  {
    id: 'dict-2',
    word: 'Demachiyanagi',
    category: 'place',
    note: 'Kyoto riverside train terminus in Letters I Never Sent.',
    createdAt: now - 1000 * 60 * 60 * 36,
  },
  {
    id: 'dict-3',
    word: 'Kamogawa',
    category: 'place',
    note: 'Riverbank setting for Kyoto epistolary entries.',
    createdAt: now - 1000 * 60 * 60 * 24,
  },
  {
    id: 'dict-4',
    word: 'Vance',
    category: 'character',
    note: 'Surname of coastal archivist Elias Vance.',
    createdAt: now - 1000 * 60 * 60 * 12,
  },
];

export const DEFAULT_WRITER_CORNER: WriterCornerConfig = {
  tagline: 'A quiet little desk on the indie web for drafts, chapbooks, and unsent letters.',
  statusLine: 'Brewing chamomile tea & revising Chapter 2',
  currentlyReading: 'Saltwater & Cedar by Clara Sato',
  currentlyWriting: 'The Salt & Signal Keeper (Chapter 2)',
  themeStyle: 'parchment-study',
  favoriteLinks: [
    { id: 'lnk-1', label: 'The October Library Shelf', url: 'https://october.press' },
    { id: 'lnk-2', label: 'Indie Zine & Chapbook Club', url: 'https://neocities.org' },
  ],
  showGuestbook: true,
  cornerMode: 'visual',
  layoutPreset: 'classic-indie',
  backgroundPattern: 'dots',
  cornerFont: 'editorial',
  marqueeText: 'Welcome to my little desk on the quiet web · Now revising Chapter 2 · Sign the guestbook before you wander off',
  webringBadges: [
    { id: 'wb-1', label: 'HUMAN MADE', bgHex: '#2C221A', textHex: '#F4E8D1' },
    { id: 'wb-2', label: 'OCTOBER PRESS', bgHex: '#8C3F23', textHex: '#FFF6EB' },
    { id: 'wb-3', label: 'ZINE FRIENDLY', bgHex: '#233D32', textHex: '#E5F2E9' },
    { id: 'wb-4', label: 'SLOW WEB', bgHex: '#332F47', textHex: '#ECE8FA' },
  ],
  blocks: [
    {
      id: 'blk-welcome',
      kind: 'note',
      title: 'Welcome Note',
      column: 'left',
      body: 'Pull up a chair. This is my quiet little room on the internet for unfinished chapters, late-night tea notes, and small books made by hand.',
    },
    {
      id: 'blk-status',
      kind: 'status',
      title: 'On My Desk Right Now',
      column: 'left',
    },
    {
      id: 'blk-playlist',
      kind: 'playlist',
      title: 'Writing Room Tape',
      column: 'left',
      tracks: [
        '01. Rain on the Solarium Glass',
        '02. Late Autumn Nocturne (Solo Piano)',
        '03. Harbor Bell at Dusk',
      ],
    },
    {
      id: 'blk-links',
      kind: 'links',
      title: 'Bookmarks & Webring',
      column: 'left',
    },
    {
      id: 'blk-webring',
      kind: 'webring',
      title: '88×31 Stamp Drawer',
      column: 'left',
    },
    {
      id: 'blk-bookshelf',
      kind: 'bookshelf',
      title: 'Published Bookshelf',
      column: 'right',
    },
    {
      id: 'blk-quote',
      kind: 'quote',
      title: 'Pinned Margin Quote',
      column: 'right',
      body: 'A book is a quiet room you leave the door open to, hoping someone steps inside out of the rain.',
      attribution: 'Notebook marginalia, October',
    },
    {
      id: 'blk-guestbook',
      kind: 'guestbook',
      title: 'Visitor Guestbook',
      column: 'right',
    },
  ],
};

export const SEED_GUESTBOOK: GuestbookEntry[] = [
  {
    id: 'gb-1',
    authorName: 'Clara Sato',
    authorHandle: 'clara_verse',
    message: 'Stopped by after reading your Kyoto letters—the rain imagery felt like standing right beside the river!',
    stamp: 'Wax Seal',
    createdAt: now - 1000 * 60 * 60 * 19,
  },
  {
    id: 'gb-2',
    authorName: 'Milo Park',
    authorHandle: 'milo_riso',
    message: 'Cozy corner! Excited for Chapter 3 of The Salt & Signal Keeper whenever it lands.',
    stamp: 'Teacup',
    createdAt: now - 1000 * 60 * 60 * 7,
  },
];

export const SEED_DRAFTS: Record<string, DocumentDraft[]> = {
  'doc-welcome-october': [
    {
      id: 'draft-welcome-alt',
      docId: 'doc-welcome-october',
      authorId: 'local-writer',
      authorName: 'You',
      title: 'Alternate Intro (Casual Zine Tone)',
      contentHtml: `<h1>Hey, welcome to your quiet corner.</h1><p>This is an alternate branching draft. Use Drafts whenever you want to try a bolder opening without losing your main manuscript.</p>`,
      wordCount: 26,
      createdAt: now - 1000 * 60 * 90,
      updatedAt: now - 1000 * 60 * 35,
    },
  ],
};

export const SEED_COMMENTS: Record<string, DocumentComment[]> = {
  'doc-welcome-october': [
    {
      id: 'cmt-1',
      docId: 'doc-welcome-october',
      authorId: 'circle-reader-1',
      authorName: 'Sora',
      quoteText: 'October adapts to whatever you feel like writing today',
      body: 'Love how immediate the mood switcher feels—switching from Diary to Novel changes the headspace right away.',
      pageIndex: -1,
      resolved: false,
      replies: [
        {
          id: 'rep-1',
          authorName: 'You',
          body: 'Right! And we can also annotate specific pages in Flipbook mode.',
          createdAt: now - 1000 * 60 * 15,
        },
      ],
      createdAt: now - 1000 * 60 * 40,
      updatedAt: now - 1000 * 60 * 15,
    },
    {
      id: 'cmt-2',
      docId: 'doc-welcome-october',
      authorId: 'circle-reader-2',
      authorName: 'Nadia (Reading Circle)',
      quoteText: 'Write freely first; turn it into a flipbook',
      body: 'Pinning this note to Page 1 of our Sunday Reading Circle!',
      pageIndex: 0,
      resolved: false,
      replies: [],
      createdAt: now - 1000 * 60 * 18,
      updatedAt: now - 1000 * 60 * 18,
    },
  ],
};

export const SEED_VERSIONS: Record<string, DocumentVersion[]> = {
  'doc-welcome-october': [
    {
      id: 'ver-1',
      docId: 'doc-welcome-october',
      authorName: 'You',
      label: 'Initial outline',
      contentHtml: '<h1>Welcome to October!</h1><p>Draft created for offline & collaborative writing.</p>',
      wordCount: 11,
      createdAt: now - 1000 * 60 * 60 * 5,
    },
  ],
};

export const SEED_CARDS: StoryCard[] = [
  {
    id: 'card-elias',
    ownerId: 'local-writer',
    cardType: 'character',
    templateStyle: 'rpg',
    frameStyle: 'celestial',
    paperTone: 'sage-folio',
    cardFont: 'engraved',
    artLayout: 'framed',
    cardCode: 'ARCANA I',
    artMode: 'image',
    title: 'Elias Vance',
    subtitle: 'Archivist · Beacon Point',
    notes: 'Methodical, insomniac keeper of coastal tide ledgers. Carries a brass oil can and refuses to discard damaged radio tapes.',
    imageUrl: DEFAULT_COVERS[1].url,
    accentHex: '#E5D3A3',
    traits: ['Observant', 'Secretive', 'Maritime'],
    stats: [
      { label: 'Resolve', value: 84 },
      { label: 'Mystery', value: 92 },
      { label: 'Speed', value: 58 },
      { label: 'Charm', value: 45 },
      { label: 'Lore', value: 89 },
    ],
    showRadarChart: true,
    customFields: [
      { id: 'f-elias-1', label: 'Class', value: 'Coastal Archivist' },
      { id: 'f-elias-2', label: 'Pronouns', value: 'he / him' },
      { id: 'f-elias-3', label: 'Weakness', value: 'Sleeplessness' },
    ],
    backTitle: 'Archivist Ledger & Gear',
    backNotes: 'Kept the 1994 harbour key hidden inside the hollow barometer case. Suspected by the mainland board of falsifying fog reports.',
    backFields: [
      { id: 'bf-elias-1', label: 'Inventory', value: 'Brass oil can, TDK cassette #04, Tide key' },
      { id: 'bf-elias-2', label: 'Allies', value: 'Mira (Radio operator), Old Hal' },
    ],
    createdAt: now - 1000 * 60 * 60 * 24,
    updatedAt: now - 1000 * 60 * 60 * 4,
  },
  {
    id: 'card-beacon',
    ownerId: 'local-writer',
    cardType: 'scene',
    templateStyle: 'scene',
    frameStyle: 'archival',
    paperTone: 'aged-cream',
    cardFont: 'typewriter',
    artLayout: 'top-banner',
    cardCode: 'LOC · 02',
    artMode: 'image',
    title: 'Beacon Point Headland',
    subtitle: 'Act I Setting · Low Tide',
    notes: 'Basalt cliffs ringed by sea mist after 4pm. The copper lantern hums faintly whenever the 02:14 broadcast begins.',
    imageUrl: DEFAULT_COVERS[1].url,
    accentHex: '#9A4632',
    traits: ['Fogbound', 'Isolated', 'Acoustic'],
    stats: [
      { label: 'Atmosphere', value: 96 },
      { label: 'Tension', value: 78 },
    ],
    sensoryPrompts: [
      { sense: 'See', detail: 'Copper roof lantern glowing amber against slate sea fog' },
      { sense: 'Hear', detail: 'Channel buoy clanging twice before dead radio static' },
      { sense: 'Feel', detail: 'Cold salt spray stiffening wool coat cuffs' },
      { sense: 'Smell', detail: 'Kerosene wick, wet basalt, and kelp at low tide' },
      { sense: 'Taste', detail: 'Metallic brine on cracked lips' },
    ],
    backTitle: 'Scene Beats & Secrets',
    backNotes: 'Use this setting when Elias first decodes the second chime. Keep dialogue sparse so environmental sound leads.',
    backFields: [
      { id: 'bf-beacon-1', label: 'Time of Day', value: '02:14 AM · Fogbound' },
      { id: 'bf-beacon-2', label: 'Scene Goal', value: 'Discover the erased ledger entry' },
    ],
    createdAt: now - 1000 * 60 * 60 * 20,
    updatedAt: now - 1000 * 60 * 60 * 3,
  },
  {
    id: 'card-tape',
    ownerId: 'local-writer',
    cardType: 'item',
    templateStyle: 'trading',
    frameStyle: 'woodcut',
    paperTone: 'midnight-ink',
    cardFont: 'engraved',
    artLayout: 'framed',
    cardCode: 'RELIC · IV',
    artMode: 'image',
    title: 'TDK Field Cassette #04',
    subtitle: 'Relic · Unlabeled Side B',
    notes: 'Contains 14 minutes of harbour foghorn rhythms followed by a whispered list of coordinates.',
    imageUrl: DEFAULT_COVERS[0].url,
    accentHex: '#E09F3E',
    traits: ['Analog', 'Clue', 'Fragile'],
    stats: [
      { label: 'Lore Weight', value: 88 },
      { label: 'Signal Clarity', value: 60 },
    ],
    backTitle: 'Provenance & Playback Log',
    backNotes: 'Recovered from the lower stairwell locker wrapped in waxed sailcloth.',
    backFields: [
      { id: 'bf-tape-1', label: 'Origin', value: 'Station B · 1994' },
      { id: 'bf-tape-2', label: 'Condition', value: 'Spliced magnetic ribbon' },
    ],
    createdAt: now - 1000 * 60 * 60 * 15,
    updatedAt: now - 1000 * 60 * 60 * 2,
  },
  {
    id: 'card-chime-lore',
    ownerId: 'local-writer',
    cardType: 'lore',
    templateStyle: 'freeform',
    frameStyle: 'parchment',
    paperTone: 'aged-cream',
    cardFont: 'editorial',
    artLayout: 'framed',
    cardCode: 'FOLIO · IX',
    artMode: 'image',
    title: 'The Second Chime Protocol',
    subtitle: 'Maritime Lore · Uncharted',
    notes: 'An unwritten lighthouse rule passed between night keepers: never reply on the 02:14 marine band until mist leaves the headland.',
    imageUrl: DEFAULT_COVERS[2].url,
    accentHex: '#8C3B2B',
    traits: ['Folklore', 'Taboo', 'Archipelago'],
    stats: [
      { label: 'Secrecy', value: 94 },
      { label: 'Risk', value: 82 },
    ],
    customBlocks: [
      {
        id: 'cb-lore-1',
        kind: 'quote',
        label: 'Margin Warning',
        value: 'Do not answer on the marine band until the fog clears the headland.',
      },
      {
        id: 'cb-lore-2',
        kind: 'key-value',
        label: 'Known By',
        value: 'Station Keepers Only · Late 1990s',
      },
      {
        id: 'cb-lore-3',
        kind: 'paragraph',
        label: 'Field Note',
        value: 'Three torn pages in the Beacon Point ledger show tide marks right beside the double-chime timestamps.',
      },
    ],
    customFields: [
      { id: 'f-lore-1', label: 'Era', value: 'Late 1990s Archipelago' },
      { id: 'f-lore-2', label: 'Known By', value: 'Station Keepers Only' },
      { id: 'f-lore-3', label: 'Triggers', value: 'Double channel buoy toll' },
    ],
    backTitle: 'Primary Witnesses',
    backNotes: 'Mentioned in three torn pages of the Beacon Point logbook; ink fades near the sea-level waterline.',
    backFields: [
      { id: 'bf-lore-1', label: 'First Recorded', value: 'October 14' },
    ],
    createdAt: now - 1000 * 60 * 60 * 10,
    updatedAt: now - 1000 * 60 * 60 * 1,
  },
];

export const SEED_MOODBOARD: MoodboardItem[] = [
  {
    id: 'mb-1',
    ownerId: 'local-writer',
    itemType: 'image',
    title: 'Late-afternoon walnut desk light',
    content: 'Reference for opening scene framing and warm shadow contrast.',
    imageUrl: HERO_DESK_IMAGE,
    x: 64,
    y: 56,
    width: 280,
    rotation: -1.5,
    createdAt: now - 1000 * 60 * 60 * 36,
  },
  {
    id: 'mb-2',
    ownerId: 'local-writer',
    itemType: 'quote',
    title: 'Atmospheric Note',
    content: '“Write the weather before you write the argument; the room already knows what the characters are hiding.”',
    x: 392,
    y: 72,
    width: 250,
    rotation: 1.2,
    createdAt: now - 1000 * 60 * 60 * 24,
  },
  {
    id: 'mb-3',
    ownerId: 'local-writer',
    itemType: 'image',
    title: 'Lantern Reflections',
    content: 'Alleyway mood reference for Kyoto Letters.',
    imageUrl: DEFAULT_COVERS[3].url,
    x: 690,
    y: 54,
    width: 210,
    rotation: 2,
    createdAt: now - 1000 * 60 * 60 * 18,
  },
  {
    id: 'mb-4',
    ownerId: 'local-writer',
    itemType: 'note',
    title: 'Sensory Checklist',
    content: 'Cedarwood paper · Copper lantern hum · Wet slate · Chalk marginalia · Cold brass latch.',
    x: 110,
    y: 340,
    width: 260,
    rotation: 0.8,
    createdAt: now - 1000 * 60 * 60 * 10,
  },
  {
    id: 'mb-5',
    ownerId: 'local-writer',
    itemType: 'pinterest',
    title: 'Autumn Epistolary Aesthetic Board',
    content: 'Pinned visual reference: vintage stamps, twine-wrapped letters, muted indigo ink.',
    imageUrl: DEFAULT_COVERS[0].url,
    x: 430,
    y: 285,
    width: 220,
    rotation: -1,
    createdAt: now - 1000 * 60 * 60 * 6,
  },
];

export const SEED_COMMUNITIES: ForumCommunity[] = [
  {
    id: 'comm-craft',
    creatorId: 'system',
    slug: 'CraftAndPlot',
    name: 'Craft & Plot Doubts',
    description: 'Ask pacing questions, troubleshoot stubborn middle chapters, and untangle story structure.',
    memberCount: 148,
    createdAt: now - 1000 * 60 * 60 * 100,
  },
  {
    id: 'comm-circles',
    creatorId: 'system',
    slug: 'ReadingCircles',
    name: 'Book Clubs & Circles',
    description: 'Discuss books together, swap flipbook annotations, and find beta readers.',
    memberCount: 96,
    createdAt: now - 1000 * 60 * 60 * 90,
  },
  {
    id: 'comm-diaries',
    creatorId: 'system',
    slug: 'LettersAndDiaries',
    name: 'Letters, Zines & Diaries',
    description: 'For casual daily journalers, epistolary fiction, and analog stationery lovers.',
    memberCount: 112,
    createdAt: now - 1000 * 60 * 60 * 80,
  },
  {
    id: 'comm-world',
    creatorId: 'system',
    slug: 'Worldbuilding',
    name: 'Worldbuilding & Lore',
    description: 'Share character cards, magic rules, coastal towns, and sensory atmosphere tips.',
    memberCount: 84,
    createdAt: now - 1000 * 60 * 60 * 70,
  },
];

export const SEED_POSTS: ForumPost[] = [
  {
    id: 'post-1',
    communityId: 'comm-craft',
    communitySlug: 'CraftAndPlot',
    authorId: 'reader-maya',
    authorName: 'maya_writes',
    title: 'Doubt: How do you keep dual-timeline letters from spoiling the main mystery too early?',
    body: 'I am writing a story alternating between 1998 unsent letters and a 2026 narrator reading them. Every time the letters get interesting, I feel like they give away the ending of Chapter 8. Any pacing tricks?',
    postType: 'doubt',
    upvotes: 42,
    replyCount: 2,
    replies: [
      {
        id: 'fr-1',
        postId: 'post-1',
        authorId: 'reader-dev',
        authorName: 'devon_ink',
        body: 'Let the letter writer be mistaken about WHY something happened. Knowing the outcome isn’t a spoiler if the emotional motive is still hidden!',
        createdAt: now - 1000 * 60 * 85,
      },
      {
        id: 'fr-2',
        postId: 'post-1',
        authorId: 'reader-sora',
        authorName: 'sora_reads',
        body: 'Also try omitting dates on two or three letters so the present-day character misorders them in their head.',
        createdAt: now - 1000 * 60 * 40,
      },
    ],
    createdAt: now - 1000 * 60 * 180,
    updatedAt: now - 1000 * 60 * 40,
  },
  {
    id: 'post-2',
    communityId: 'comm-circles',
    communitySlug: 'ReadingCircles',
    authorId: 'reader-ari',
    authorName: 'ari_folio',
    title: 'What makes a Flipbook reading circle feel welcoming for shy first-time writers?',
    body: 'Our 5-person Sunday circle just moved our drafts into October Flipbook mode. We noticed margin annotations asking curious questions ("what did Elias see here?") work 10x better than harsh line edits.',
    postType: 'discussion',
    upvotes: 29,
    replyCount: 1,
    replies: [
      {
        id: 'fr-3',
        postId: 'post-2',
        authorId: 'reader-lin',
        authorName: 'linnea_zines',
        body: 'Yes! Agreeing beforehand on "reaction-only margin notes" for first drafts takes away so much anxiety.',
        createdAt: now - 1000 * 60 * 65,
      },
    ],
    createdAt: now - 1000 * 60 * 300,
    updatedAt: now - 1000 * 60 * 65,
  },
  {
    id: 'post-3',
    communityId: 'comm-diaries',
    communitySlug: 'LettersAndDiaries',
    authorId: 'reader-kai',
    authorName: 'kai_notebooks',
    title: 'Prompt: Write a 150-word diary entry from the perspective of an object on your desk',
    body: 'Started doing this in Diary mood whenever writer’s block hits. Today my chipped coffee mug had very strong opinions about 11pm deadlines.',
    postType: 'prompt',
    upvotes: 19,
    replyCount: 0,
    replies: [],
    createdAt: now - 1000 * 60 * 420,
    updatedAt: now - 1000 * 60 * 420,
  },
];

function dateKeyDaysAgo(daysAgo: number): string {
  const d = new Date(Date.now() - daysAgo * 86_400_000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const SEED_WRITING_GROUPS: WritingGroup[] = [
  {
    id: 'wg-midnight-novelists',
    name: 'Midnight Novelists',
    description: 'A daily 300-word consistency pact for draft-finishers and late-night storytellers.',
    inviteCode: 'OCT-NIGHT',
    dailyGoalWords: 300,
    createdAt: now - 1000 * 60 * 60 * 240,
    members: [
      {
        id: 'local-writer',
        name: 'Writer',
        handle: 'october_writer',
        avatarColor: '#D4A359',
        dailyGoalWords: 300,
        logs: {
          [dateKeyDaysAgo(1)]: 420,
          [dateKeyDaysAgo(2)]: 350,
          [dateKeyDaysAgo(3)]: 510,
          [dateKeyDaysAgo(5)]: 310,
          [dateKeyDaysAgo(6)]: 640,
          [dateKeyDaysAgo(8)]: 380,
          [dateKeyDaysAgo(9)]: 490,
          [dateKeyDaysAgo(10)]: 320,
        },
      },
      {
        id: 'reader-maya',
        name: 'Maya Chen',
        handle: 'maya_writes',
        avatarColor: '#8FB996',
        dailyGoalWords: 300,
        logs: {
          [dateKeyDaysAgo(0)]: 460,
          [dateKeyDaysAgo(1)]: 520,
          [dateKeyDaysAgo(2)]: 380,
          [dateKeyDaysAgo(3)]: 410,
          [dateKeyDaysAgo(4)]: 330,
          [dateKeyDaysAgo(5)]: 615,
          [dateKeyDaysAgo(6)]: 290,
          [dateKeyDaysAgo(7)]: 445,
          [dateKeyDaysAgo(8)]: 310,
          [dateKeyDaysAgo(10)]: 540,
          [dateKeyDaysAgo(11)]: 390,
          [dateKeyDaysAgo(12)]: 470,
        },
      },
      {
        id: 'reader-dev',
        name: 'Devon Hart',
        handle: 'devon_ink',
        avatarColor: '#60A5FA',
        dailyGoalWords: 300,
        logs: {
          [dateKeyDaysAgo(0)]: 340,
          [dateKeyDaysAgo(1)]: 305,
          [dateKeyDaysAgo(2)]: 490,
          [dateKeyDaysAgo(4)]: 620,
          [dateKeyDaysAgo(5)]: 380,
          [dateKeyDaysAgo(7)]: 415,
          [dateKeyDaysAgo(9)]: 350,
          [dateKeyDaysAgo(11)]: 520,
          [dateKeyDaysAgo(13)]: 400,
        },
      },
      {
        id: 'reader-sora',
        name: 'Sora Takahashi',
        handle: 'sora_reads',
        avatarColor: '#D99B66',
        dailyGoalWords: 300,
        logs: {
          [dateKeyDaysAgo(1)]: 680,
          [dateKeyDaysAgo(2)]: 710,
          [dateKeyDaysAgo(3)]: 420,
          [dateKeyDaysAgo(4)]: 310,
          [dateKeyDaysAgo(6)]: 540,
          [dateKeyDaysAgo(7)]: 490,
          [dateKeyDaysAgo(8)]: 360,
          [dateKeyDaysAgo(9)]: 305,
          [dateKeyDaysAgo(12)]: 450,
          [dateKeyDaysAgo(13)]: 510,
        },
      },
    ],
  },
  {
    id: 'wg-daily-letters',
    name: 'Daily Epistolary & Journal Club',
    description: 'Short, gentle 150-word check-ins every evening—no pressure, just showing up.',
    inviteCode: 'OCT-INK',
    dailyGoalWords: 150,
    createdAt: now - 1000 * 60 * 60 * 140,
    members: [
      {
        id: 'reader-ari',
        name: 'Ari Mercer',
        handle: 'ari_folio',
        avatarColor: '#A78BFA',
        dailyGoalWords: 150,
        logs: {
          [dateKeyDaysAgo(0)]: 230,
          [dateKeyDaysAgo(1)]: 190,
          [dateKeyDaysAgo(2)]: 210,
          [dateKeyDaysAgo(3)]: 175,
          [dateKeyDaysAgo(4)]: 260,
          [dateKeyDaysAgo(6)]: 180,
          [dateKeyDaysAgo(8)]: 205,
        },
      },
      {
        id: 'reader-kai',
        name: 'Kai Sato',
        handle: 'kai_notebooks',
        avatarColor: '#E11D48',
        dailyGoalWords: 150,
        logs: {
          [dateKeyDaysAgo(0)]: 185,
          [dateKeyDaysAgo(2)]: 240,
          [dateKeyDaysAgo(3)]: 310,
          [dateKeyDaysAgo(5)]: 160,
          [dateKeyDaysAgo(7)]: 220,
          [dateKeyDaysAgo(9)]: 195,
          [dateKeyDaysAgo(11)]: 250,
        },
      },
    ],
  },
];

export const SEED_TIMELINE_EVENTS: TimelineEvent[] = [
  {
    id: 'tl-1962-signal',
    docId: 'doc-lighthouse-novel',
    sectionId: 'sec-lighthouse-ch2',
    title: 'First Uncharted Broadcast Recorded',
    summary: 'An unknown archivist logs the 02:14 marine-band signal and stamps a customs canister four winters before Beacon Point is built.',
    storyDate: 'Oct 1962',
    endDate: 'Oct 1962',
    durationLabel: '14 minutes',
    isSpanning: false,
    ongoing: false,
    locked: true,
    chronologicalOrder: 1,
    readerOrder: 3,
    arcLabel: 'Hidden Backstory',
    storyArcs: ['Hidden Backstory', 'The 1962 Signal'],
    involvedCardIds: ['card-elias', 'card-beacon'],
    observerCardIds: [],
    locationName: 'Beacon Point Headland',
    accentHex: '#60A5FA',
    createdAt: now - 1000 * 60 * 60 * 40,
  },
  {
    id: 'tl-1994-ledger',
    docId: 'doc-lighthouse-novel',
    sectionId: 'sec-lighthouse-ch1',
    title: 'The Margin Warning Is Written',
    summary: 'A former keeper inks the warning about the second chime inside the brass-bound tide ledger and disappears during autumn fog.',
    storyDate: 'Autumn 1994',
    endDate: 'Nov 1994',
    durationLabel: '3 weeks',
    isSpanning: true,
    ongoing: false,
    locked: false,
    chronologicalOrder: 2,
    readerOrder: 2,
    arcLabel: 'Mystery Thread',
    storyArcs: ['Mystery Thread', 'Hidden Backstory'],
    involvedCardIds: ['card-beacon'],
    observerCardIds: ['card-elias'],
    locationName: 'Lantern Room',
    accentHex: '#C85A32',
    createdAt: now - 1000 * 60 * 60 * 35,
  },
  {
    id: 'tl-present-ch1',
    docId: 'doc-lighthouse-novel',
    sectionId: 'sec-lighthouse-ch1',
    title: 'Elias Finds the Low Tide Ledger',
    summary: 'As mist swallows the lower stairs at 4pm, Elias discovers the half-erased shorthand and hears the channel buoy fall silent.',
    storyDate: 'Day 1 · 16:00',
    endDate: 'Day 1 · 18:30',
    durationLabel: '2.5 hours',
    isSpanning: false,
    ongoing: false,
    locked: false,
    chronologicalOrder: 3,
    readerOrder: 1,
    arcLabel: 'Inciting Mystery',
    storyArcs: ['Inciting Mystery', 'Elias Arc'],
    involvedCardIds: ['card-elias', 'card-beacon'],
    observerCardIds: [],
    locationName: 'Beacon Point',
    accentHex: '#E5A93B',
    createdAt: now - 1000 * 60 * 60 * 30,
  },
  {
    id: 'tl-present-ch2',
    docId: 'doc-lighthouse-novel',
    sectionId: 'sec-lighthouse-ch2',
    title: 'Arrival of the 1962 Tape Canister',
    summary: 'Clara steps off the delayed morning ferry carrying a punched telegraph tape bearing Elias’s grandfather’s impossible 1962 signature.',
    storyDate: 'Day 2 · 08:20',
    endDate: 'Day 3 · Dusk',
    durationLabel: '2 days',
    isSpanning: true,
    ongoing: true,
    locked: false,
    chronologicalOrder: 4,
    readerOrder: 4,
    arcLabel: 'Rising Tension',
    storyArcs: ['Rising Tension', 'The 1962 Signal'],
    involvedCardIds: ['card-elias'],
    observerCardIds: ['card-beacon'],
    locationName: 'Harbor Breakwater',
    accentHex: '#8FB996',
    createdAt: now - 1000 * 60 * 60 * 20,
  },
];

export const SEED_OUTLINE_COLUMNS: OutlineColumn[] = [
  {
    id: 'col-1',
    title: '1. Elias arrives at Beacon Point',
    coverImageUrl: DEFAULT_COVERS[1].url,
    cards: [
      {
        id: 'oc-1',
        kind: 'note',
        heading: 'Elias begins his autumn watch at the lighthouse',
        bullets: [
          'Unpacks brass tide instruments and kettle',
          'Meets ferry courier Clara at the lower quay',
        ],
        highlights: [{ phrase: 'Clara', tone: 'rose' }],
        createdAt: now - 1000 * 60 * 60 * 24,
      },
      {
        id: 'oc-2',
        kind: 'note',
        heading: 'Explores the lantern room archives',
        bullets: [
          'Surprised that the 1994 margin note is written in his grandfather’s hand',
        ],
        highlights: [{ phrase: '1994 margin note', tone: 'amber' }],
        createdAt: now - 1000 * 60 * 60 * 22,
      },
      {
        id: 'oc-3',
        kind: 'draft',
        heading: 'Chapter 1 · Low Tide Ledger (draft)',
        linkedDocId: 'doc-lighthouse-novel',
        linkedSectionId: 'sec-lighthouse-ch1',
        wordCount: 184,
        createdAt: now - 1000 * 60 * 60 * 20,
      },
    ],
  },
  {
    id: 'col-2',
    title: '2. The silent channel buoy',
    coverImageUrl: DEFAULT_COVERS[3].url,
    cards: [
      {
        id: 'oc-4',
        kind: 'note',
        heading: 'Elias meets Clara at the harbor post office',
        bullets: [
          'Spots the brass customs canister from 1962',
          'Notices identical spiral chalk marks along the sea wall',
        ],
        highlights: [
          { phrase: 'Clara', tone: 'rose' },
          { phrase: 'brass customs canister from 1962', tone: 'amber' },
        ],
        comments: [
          {
            id: 'oc-cmt-1',
            authorName: 'Sora (Beta Reader)',
            avatarColor: '#8FB996',
            body: 'Would love to see the harbor master react nervously when Elias asks about the chalk marks!',
            dateLabel: '2 days ago',
          },
          {
            id: 'oc-cmt-2',
            authorName: 'You',
            avatarColor: '#D4A359',
            body: 'Great catch—I will weave that into the harbor post scene during revision.',
            dateLabel: 'Yesterday',
          },
        ],
        createdAt: now - 1000 * 60 * 60 * 18,
      },
      {
        id: 'oc-5',
        kind: 'todo',
        heading: 'Scene beats to weave in',
        todos: [
          { id: 'td-1', text: 'Establish the 4pm fog bank rolling over the breakwater', done: true },
          { id: 'td-2', text: 'Foreshadow the missing telegraph key in the lantern cupboard', done: false },
        ],
        createdAt: now - 1000 * 60 * 60 * 16,
      },
    ],
  },
  {
    id: 'col-3',
    title: '3. Why the signal stopped',
    coverImageUrl: DEFAULT_COVERS[0].url,
    cards: [
      {
        id: 'oc-6',
        kind: 'note',
        heading: 'Decodes the 02:14 marine-band tape overnight',
        bullets: [
          'Wonders why the Coast Guard log erased the 1962 frequency',
          'Discovers the sealed sea-cave stairwell beneath the headland',
        ],
        highlights: [
          { phrase: 'Coast Guard log erased the 1962 frequency', tone: 'amber' },
        ],
        createdAt: now - 1000 * 60 * 60 * 12,
      },
      {
        id: 'oc-7',
        kind: 'draft',
        heading: 'Chapter 2 · The 1962 Canister (draft)',
        linkedDocId: 'doc-lighthouse-novel',
        linkedSectionId: 'sec-lighthouse-ch2',
        wordCount: 152,
        createdAt: now - 1000 * 60 * 60 * 10,
      },
    ],
  },
  {
    id: 'col-4',
    title: '4. The Second Chime',
    coverImageUrl: DEFAULT_COVERS[2].url,
    cards: [
      {
        id: 'oc-8',
        kind: 'note',
        heading: 'Climax at the headland sea-cave',
        bullets: [
          'Clara and Elias answer the second chime before high tide seals the passage',
          'The missing keeper’s final ledger reveals why the lantern never went dark',
        ],
        highlights: [
          { phrase: 'Clara', tone: 'rose' },
          { phrase: 'answer the second chime', tone: 'amber' },
        ],
        createdAt: now - 1000 * 60 * 60 * 6,
      },
    ],
  },
];

// Explicitly mark built-in showcase/demo items so real user content is never confused with demo samples
SEED_DOCUMENTS.forEach((doc) => {
  doc.isPublic = false;
  doc.visibility = 'private';
  doc.readingCircleEnabled = false;
  doc.isDemoSample = true;
});

SEED_LIBRARY_DOCUMENTS.forEach((doc) => {
  doc.isDemoSample = true;
  doc.visibility = 'public-library';
  doc.slug = doc.id.replace(/^lib-/, '');
});

if (SEED_LIBRARY_DOCUMENTS[0]) {
  SEED_LIBRARY_DOCUMENTS[0].inspirations = [
    {
      id: 'insp-cedar-1',
      kind: 'quote',
      title: 'Ferry Timetable Fragment',
      note: 'Written on the back of the 17:40 island crossing stub during November fog.',
      createdAt: now - 1000 * 60 * 60 * 30,
    },
    {
      id: 'insp-cedar-2',
      kind: 'image',
      title: 'Pressed Wildflowers & Cedar Eaves',
      note: 'Color and light reference for the porch stanza.',
      imageUrl: DEFAULT_COVERS[2].url,
      createdAt: now - 1000 * 60 * 60 * 28,
    },
    {
      id: 'insp-cedar-3',
      kind: 'sound',
      title: 'Harbor Bell & Kettle Steam',
      note: 'Quiet acoustic rhythm that paced the line breaks.',
      createdAt: now - 1000 * 60 * 60 * 26,
    },
  ];
}

if (SEED_LIBRARY_DOCUMENTS[1]) {
  SEED_LIBRARY_DOCUMENTS[1].inspirations = [
    {
      id: 'insp-riso-1',
      kind: 'image',
      title: 'Midnight Copy Shop Glow',
      note: 'Fluorescent hum and warm cream paper stock.',
      imageUrl: DEFAULT_COVERS[3].url,
      createdAt: now - 1000 * 60 * 60 * 18,
    },
    {
      id: 'insp-riso-2',
      kind: 'note',
      title: 'Pocket Booklet Fold Ratio',
      note: 'Single A4 sheet folded into an 8-page saddle-stitched zine.',
      createdAt: now - 1000 * 60 * 60 * 16,
    },
  ];
}

if (SEED_LIBRARY_DOCUMENTS[2]) {
  SEED_LIBRARY_DOCUMENTS[2].inspirations = [
    {
      id: 'insp-glass-1',
      kind: 'image',
      title: 'Cliffside Lantern Workshop',
      note: 'Annealing kiln warmth against winter sleet.',
      imageUrl: DEFAULT_COVERS[0].url,
      createdAt: now - 1000 * 60 * 60 * 12,
    },
    {
      id: 'insp-glass-2',
      kind: 'quote',
      title: 'Craftsman Rule',
      note: 'Glass remembers the impatience of the hand that turned it.',
      createdAt: now - 1000 * 60 * 60 * 10,
    },
  ];
}

SEED_CURATED_BOOKSHELVES.forEach((shelf) => {
  shelf.isDemoSample = true;
});

SEED_CRITIQUE_EXCHANGE.forEach((item) => {
  item.isDemoSample = true;
});

SEED_COMMUNITIES.forEach((comm) => {
  comm.isDemoSample = true;
});

SEED_POSTS.forEach((post) => {
  post.isDemoSample = true;
});

SEED_WRITING_GROUPS.forEach((group) => {
  group.isDemoSample = true;
  group.ownerId = 'system';
  group.memberIds = group.members.map((m) => m.id);
});



