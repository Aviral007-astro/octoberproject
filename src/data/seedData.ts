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

export const DEFAULT_COVERS: { label: string; url: string }[] = [];

export const HERO_DESK_IMAGE = '';

export const BUILTIN_STICKERS: CustomSticker[] = [];

const NOW = Date.now();
const HOUR = 1000 * 60 * 60;
const DAY = HOUR * 24;

export const SEED_DOCUMENTS: WritingDocument[] = [
  {
    id: 'doc-welcome',
    slug: 'untitled-draft',
    ownerId: 'local-writer',
    ownerName: 'You',
    title: 'Untitled draft',
    synopsis: 'A blank draft to start writing.',
    mood: 'novel',
    coverUrl: '',
    coverDesign: {
      layout: 'minimal-print',
      bgHex: '#FAF9F7',
      textHex: '#171717',
      accentHex: '#B84A24',
      stripHex: '#171717',
      titleFont: 'editorial',
      titleAlign: 'left',
      showTitleOverlay: true,
      authorLine: 'You',
      artPlacement: 'full',
      photoFilter: 'original',
      tornSplitPercent: 44,
    },
    contentHtml: `<p>Write here. Changes save automatically on this device.</p><p>When a draft is ready, use Share to copy a reading link or export it as PDF, DOCX, EPUB, or Markdown.</p>`,
    wordCount: 28,
    wordGoal: 500,
    isPublic: false,
    readingCircleEnabled: true,
    tags: [],
    stickers: [],
    collaboratorIds: [],
    createdAt: NOW - HOUR * 2,
    updatedAt: NOW - 1000 * 60 * 15,
    marginNotes: '',
  },
];

export const SEED_LIBRARY_DOCUMENTS: WritingDocument[] = [
  {
    id: 'lib-yellow-wallpaper',
    slug: 'the-yellow-wallpaper',
    ownerId: 'public-domain-gilman',
    ownerName: 'Charlotte Perkins Gilman',
    title: 'The Yellow Wallpaper',
    synopsis: 'First published in 1892. Public domain.',
    mood: 'novel',
    coverUrl: '',
    coverDesign: {
      layout: 'classic-jacket',
      bgHex: '#B84A24',
      textHex: '#171717',
      accentHex: '#B84A24',
      stripHex: '#FFFFFF',
      titleFont: 'editorial',
      titleAlign: 'center',
      showTitleOverlay: true,
      authorLine: 'Charlotte Perkins Gilman',
      artPlacement: 'full',
      photoFilter: 'original',
      tornSplitPercent: 44,
    },
    publication: {
      format: 'novel',
      pageLayout: 'classic-book',
      paperTexture: 'cream',
      showIllustrations: false,
      visibility: 'public-library',
      shelfCategory: 'newly-published',
      isOngoing: false,
    },
    contentHtml: `<h2>The Yellow Wallpaper</h2><p>It is very seldom that mere ordinary people like John and myself secure ancestral halls for the summer.</p><p>A colonial mansion, a hereditary estate, I would say a haunted house, and reach the height of romantic felicity—but that would be asking too much of fate!</p><p>Still I will proudly declare that there is something queer about it. Else, why should it be let so cheaply? And why have stood so long untenanted?</p><p>John laughs at me, of course, but one expects that in marriage. John is practical in the extreme. He has no patience with faith, an intense horror of superstition, and he scoffs openly at any talk of things not to be felt and seen and put down in figures.</p><p>John is a physician, and perhaps—(I would not say it to a living soul, of course, but this is dead paper and a great relief to my mind)—perhaps that is one reason I do not get well faster.</p><p>You see he does not believe I am sick! And what can one do?</p><p>If a physician of high standing, and one's own husband, assures friends and relatives that there is really nothing the matter with one but temporary nervous depression—a slight hysterical tendency—what is one to do?</p><p>So I take phosphates or phosphites—whichever it is, and tonics, and journeys, and air, and exercise, and am absolutely forbidden to "work" until I am well again. Personally, I disagree with their ideas. Personally, I believe that congenial work, with excitement and change, would do me good.</p><p>But what is one to do? I did write for a while in spite of them; but it does exhaust me a good deal—having to be so sly about it, or else meet with heavy opposition.</p>`,
    wordCount: 312,
    wordGoal: 500,
    isPublic: true,
    readingCircleEnabled: true,
    tags: ['Public Domain', '1892'],
    stickers: [],
    isDemoSample: true,
    collaboratorIds: [],
    createdAt: NOW - DAY * 14,
    updatedAt: NOW - DAY * 2,
    marginNotes: '',
  },
  {
    id: 'lib-frankenstein',
    slug: 'frankenstein',
    ownerId: 'public-domain-shelley',
    ownerName: 'Mary Shelley',
    title: 'Frankenstein',
    synopsis: 'First published in 1818. Opening letters and Chapter 5. Public domain.',
    mood: 'novel',
    coverUrl: '',
    coverDesign: {
      layout: 'full-bleed',
      bgHex: '#243B32',
      textHex: '#F7F6F2',
      accentHex: '#D9D3C7',
      stripHex: '#171717',
      titleFont: 'editorial',
      titleAlign: 'left',
      showTitleOverlay: true,
      authorLine: 'Mary Shelley',
      artPlacement: 'full',
      photoFilter: 'original',
      tornSplitPercent: 44,
    },
    publication: {
      format: 'novel',
      pageLayout: 'classic-book',
      paperTexture: 'cream',
      showIllustrations: false,
      visibility: 'public-library',
      shelfCategory: 'ongoing-novels',
      isOngoing: false,
    },
    sections: [
      {
        id: 'sec-frank-1',
        kind: 'chapter',
        title: 'Letter I',
        contentHtml: `<h2>Letter I · St. Petersburgh, Dec. 11th, 17—</h2><p>You will rejoice to hear that no disaster has accompanied the commencement of an enterprise which you have regarded with such evil forebodings. I arrived here yesterday, and my first task is to assure my dear sister of my welfare and increasing confidence in the success of my undertaking.</p><p>I am already far north of London, and as I walk in the streets of Petersburgh, I feel a cold northern breeze play upon my cheeks, which braces my nerves and fills me with delight. Do you understand this feeling? This breeze, which has travelled from the regions towards which I am advancing, gives me a foretaste of those icy climes.</p>`,
        wordCount: 118,
        status: 'complete',
        createdAt: NOW - DAY * 10,
        updatedAt: NOW - DAY * 10,
      },
      {
        id: 'sec-frank-2',
        kind: 'chapter',
        title: 'Chapter 5',
        contentHtml: `<h2>Chapter 5</h2><p>It was on a dreary night of November that I beheld the accomplishment of my toils. With an anxiety that almost amounted to agony, I collected the instruments of life around me, that I might infuse a spark of being into the lifeless thing that lay at my feet.</p><p>It was already one in the morning; the rain pattered dismally against the panes, and my candle was nearly burnt out, when, by the glimmer of the half-extinguished light, I saw the dull yellow eye of the creature open; it breathed hard, and a convulsive motion agitated its limbs.</p><p>How can I describe my emotions at this catastrophe, or how delineate the wretch whom with such infinite pains and care I had endeavoured to form?</p>`,
        wordCount: 129,
        status: 'complete',
        createdAt: NOW - DAY * 9,
        updatedAt: NOW - DAY * 9,
      },
    ],
    contentHtml: `<h2>Letter I · St. Petersburgh, Dec. 11th, 17—</h2><p>You will rejoice to hear that no disaster has accompanied the commencement of an enterprise which you have regarded with such evil forebodings. I arrived here yesterday, and my first task is to assure my dear sister of my welfare and increasing confidence in the success of my undertaking.</p><p>I am already far north of London, and as I walk in the streets of Petersburgh, I feel a cold northern breeze play upon my cheeks, which braces my nerves and fills me with delight. Do you understand this feeling? This breeze, which has travelled from the regions towards which I am advancing, gives me a foretaste of those icy climes.</p><h2>Chapter 5</h2><p>It was on a dreary night of November that I beheld the accomplishment of my toils. With an anxiety that almost amounted to agony, I collected the instruments of life around me, that I might infuse a spark of being into the lifeless thing that lay at my feet.</p><p>It was already one in the morning; the rain pattered dismally against the panes, and my candle was nearly burnt out, when, by the glimmer of the half-extinguished light, I saw the dull yellow eye of the creature open; it breathed hard, and a convulsive motion agitated its limbs.</p><p>How can I describe my emotions at this catastrophe, or how delineate the wretch whom with such infinite pains and care I had endeavoured to form?</p>`,
    wordCount: 247,
    wordGoal: 500,
    isPublic: true,
    readingCircleEnabled: true,
    tags: ['Public Domain', '1818'],
    stickers: [],
    isDemoSample: true,
    collaboratorIds: [],
    createdAt: NOW - DAY * 10,
    updatedAt: NOW - DAY * 3,
    marginNotes: '',
  },
  {
    id: 'lib-young-poet',
    slug: 'letters-to-a-young-poet',
    ownerId: 'public-domain-rilke',
    ownerName: 'Rainer Maria Rilke',
    title: 'Letters to a Young Poet',
    synopsis: 'First letter, written in Paris on February 17, 1903. Public domain.',
    mood: 'letter',
    coverUrl: '',
    coverDesign: {
      layout: 'minimal-print',
      bgHex: '#F5F3EE',
      textHex: '#171717',
      accentHex: '#171717',
      stripHex: '#171717',
      titleFont: 'editorial',
      titleAlign: 'center',
      showTitleOverlay: true,
      authorLine: 'Rainer Maria Rilke',
      artPlacement: 'full',
      photoFilter: 'original',
      tornSplitPercent: 44,
    },
    publication: {
      format: 'letter',
      pageLayout: 'epistolary-letter',
      paperTexture: 'linen',
      showIllustrations: false,
      visibility: 'public-library',
      shelfCategory: 'poetry-essays',
      isOngoing: false,
    },
    contentHtml: `<h2>Paris, February 17, 1903</h2><p>My dear Sir,</p><p>Your letter only reached me a few days ago. I want to thank you for its great and kind confidence. I can hardly do more. I cannot go into the nature of your verses; for all critical intention is too far from me. With nothing can one touch a work of art so little as with critical words: they always come down to more or less happy misunderstandings.</p><p>Things are not all so comprehensible and expressible as one would mostly have us believe; most events are inexpressible, taking place in a realm which no word has ever entered, and more inexpressible than all else are works of art, mysterious existences, the life of which, while ours passes away, endures.</p><p>You ask whether your verses are good. You ask me. You have asked others before. You send them to magazines. You compare them with other poems, and you are disturbed when certain editors reject your efforts. Now, since you have permitted me to advise you, I beg you to give up all that.</p><p>You are looking outward, and that above all you should not do now. Nobody can counsel and help you, nobody. There is only one single way. Go into yourself. Search for the reason that bids you write; find out whether it is spreading out its roots in the deepest places of your heart, acknowledge to yourself whether you would have to die if it were denied you to write.</p>`,
    wordCount: 256,
    wordGoal: 500,
    isPublic: true,
    readingCircleEnabled: true,
    tags: ['Public Domain', '1903'],
    stickers: [],
    isDemoSample: true,
    collaboratorIds: [],
    createdAt: NOW - DAY * 7,
    updatedAt: NOW - DAY * 1,
    marginNotes: '',
  },
];

export const SEED_CURATED_BOOKSHELVES: CuratedBookshelf[] = [
  {
    id: 'shelf-public-domain',
    title: 'Public Domain Classics',
    description: 'Short works and excerpts from the public domain.',
    curatorName: 'October',
    curatorHandle: 'october',
    docIds: ['lib-yellow-wallpaper', 'lib-frankenstein', 'lib-young-poet'],
    createdAt: NOW - DAY * 7,
  },
];

export const SEED_CRITIQUE_EXCHANGE: CritiqueExchangeItem[] = [];

export const SEED_DICTIONARY: DictionaryEntry[] = [];

export const DEFAULT_WRITER_CORNER: WriterCornerConfig = {
  tagline: '',
  statusLine: '',
  currentlyReading: '',
  currentlyWriting: '',
  themeStyle: 'parchment-study',
  favoriteLinks: [],
  showGuestbook: true,
};

export const SEED_GUESTBOOK: GuestbookEntry[] = [];

export const SEED_DRAFTS: Record<string, DocumentDraft[]> = {};

export const SEED_COMMENTS: Record<string, DocumentComment[]> = {};

export const SEED_VERSIONS: Record<string, DocumentVersion[]> = {};

export const SEED_CARDS: StoryCard[] = [];

export const SEED_MOODBOARD: MoodboardItem[] = [];

export const SEED_COMMUNITIES: ForumCommunity[] = [];

export const SEED_POSTS: ForumPost[] = [];

export const SEED_WRITING_GROUPS: WritingGroup[] = [];

export const SEED_TIMELINE_EVENTS: TimelineEvent[] = [];

export const SEED_OUTLINE_COLUMNS: OutlineColumn[] = [];
