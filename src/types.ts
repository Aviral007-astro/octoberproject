export type WritingMood = 'casual' | 'diary' | 'letter' | 'novel' | 'zine';
export type AppTheme = 'obsidian' | 'paper' | 'matcha' | 'twilight';
export type AppTab =
  | 'notebook'
  | 'shared'
  | 'feed'
  | 'forum'
  | 'moodboard'
  | 'cards'
  | 'profile'
  | 'settings';

export interface StickerPlacement {
  id: string;
  stickerId: string;
  name: string;
  svgMarkup: string;
  xPercent: number;
  yPx: number;
  scale: number;
  rotation: number;
}

export type BookCoverLayout =
  | 'classic-jacket'
  | 'minimal-print'
  | 'torn-collage'
  | 'full-bleed';
export type BookCoverFont = 'editorial' | 'typewriter' | 'engraved' | 'sans-tracked';
export type BookCoverPhotoFilter = 'original' | 'noir' | 'sepia' | 'soft';

export interface BookCoverDesign {
  layout: BookCoverLayout;
  bgHex: string;
  textHex: string;
  accentHex: string;
  stripHex: string;
  titleFont: BookCoverFont;
  titleAlign: 'left' | 'center';
  showTitleOverlay: boolean;
  authorLine: string;
  artPlacement: 'top' | 'center' | 'bottom' | 'full';
  photoFilter: BookCoverPhotoFilter;
  tornSplitPercent: number;
  drawingDataUrl?: string;
}

export interface WritingDocument {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  mood: WritingMood;
  contentHtml: string;
  synopsis: string;
  coverUrl: string;
  coverDesign?: BookCoverDesign;
  wordCount: number;
  wordGoal: number;
  isPublic: boolean;
  readingCircleEnabled: boolean;
  collaboratorIds: string[];
  tags: string[];
  stickers: StickerPlacement[];
  marginNotes: string;
  letterMeta?: {
    to: string;
    from: string;
    date: string;
  };
  diaryMeta?: {
    date: string;
    weather: string;
    feeling: string;
  };
  createdAt: number;
  updatedAt: number;
}

export interface DocumentDraft {
  id: string;
  docId: string;
  authorId: string;
  authorName: string;
  title: string;
  contentHtml: string;
  wordCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface DocumentComment {
  id: string;
  docId: string;
  authorId: string;
  authorName: string;
  quoteText: string;
  body: string;
  pageIndex: number;
  resolved: boolean;
  replies: {
    id: string;
    authorName: string;
    body: string;
    createdAt: number;
  }[];
  createdAt: number;
  updatedAt: number;
}

export interface DocumentVersion {
  id: string;
  docId: string;
  authorName: string;
  label: string;
  contentHtml: string;
  wordCount: number;
  createdAt: number;
}

export interface DocumentChatMessage {
  id: string;
  docId: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: number;
}

export type CardTemplateStyle = 'trading' | 'rpg' | 'profile' | 'scene' | 'freeform';
export type CardFrameStyle = 'woodcut' | 'celestial' | 'archival' | 'parchment' | 'minimal';
export type CardPaperTone =
  | 'theme'
  | 'aged-cream'
  | 'midnight-ink'
  | 'sage-folio'
  | 'charcoal-press'
  | 'custom';
export type CardArtLayout = 'framed' | 'full-bleed' | 'top-banner' | 'none';
export type CardFontStyle = 'editorial' | 'typewriter' | 'engraved';

export interface CardCustomField {
  id: string;
  label: string;
  value: string;
}

export interface CardSensoryItem {
  sense: string;
  detail: string;
}

export interface CardFreeformBlock {
  id: string;
  kind: 'key-value' | 'paragraph' | 'quote' | 'stat';
  label: string;
  value: string;
  numValue?: number;
}

export interface StoryCard {
  id: string;
  ownerId: string;
  cardType: 'character' | 'scene' | 'item' | 'lore';
  templateStyle?: CardTemplateStyle;
  frameStyle?: CardFrameStyle;
  paperTone?: CardPaperTone;
  paperHex?: string;
  inkHex?: string;
  cardFont?: CardFontStyle;
  artLayout?: CardArtLayout;
  cardCode?: string;
  showTraitsRow?: boolean;
  showHeaderBadge?: boolean;
  artMode?: 'image' | 'drawing';
  title: string;
  subtitle: string;
  notes: string;
  imageUrl?: string;
  drawingDataUrl?: string;
  accentHex: string;
  traits: string[];
  stats: { label: string; value: number }[];
  customFields?: CardCustomField[];
  customBlocks?: CardFreeformBlock[];
  sensoryPrompts?: CardSensoryItem[];
  showRadarChart?: boolean;
  backTitle?: string;
  backNotes?: string;
  backFields?: CardCustomField[];
  createdAt: number;
  updatedAt: number;
}

export interface MoodboardItem {
  id: string;
  ownerId: string;
  itemType: 'image' | 'note' | 'pinterest' | 'quote' | 'color' | 'sticker';
  title: string;
  content: string;
  imageUrl?: string;
  sourceUrl?: string;
  svgMarkup?: string;
  x: number;
  y: number;
  width: number;
  rotation?: number;
  createdAt: number;
}

export interface MoodboardConnection {
  id: string;
  fromId: string;
  toId: string;
}

export interface CustomSticker {
  id: string;
  ownerId: string;
  name: string;
  category: 'cozy' | 'botanical' | 'stamp' | 'custom';
  svgMarkup: string;
  createdAt: number;
}

export interface ForumCommunity {
  id: string;
  creatorId: string;
  slug: string;
  name: string;
  description: string;
  createdAt: number;
}

export interface ForumReply {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: number;
}

export interface ForumPost {
  id: string;
  communityId: string;
  communitySlug: string;
  authorId: string;
  authorName: string;
  title: string;
  body: string;
  postType: 'doubt' | 'discussion' | 'review' | 'prompt';
  upvotes: number;
  replyCount: number;
  replies?: ForumReply[];
  createdAt: number;
  updatedAt: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  handle: string;
  bio: string;
  pronouns: string;
  avatarColor: string;
  email?: string;
  theme: AppTheme;
  defaultMood: WritingMood;
}

export type CanvasLayoutMode = 'stream' | 'sheet' | 'folio';
export type SurfaceChromeStyle = 'borderless' | 'hairline' | 'classic';
export type SidebarPosition = 'left' | 'right';
export type ToolbarDockPosition = 'bottom' | 'top' | 'minimal';
export type NotebookTypography = 'editorial' | 'sans' | 'typewriter';
export type MeasureWidth = 'narrow' | 'balanced' | 'wide';
export type SurfacePattern = 'none' | 'dots' | 'grain' | 'ruled';
export type CornerStyle = 'sharp' | 'soft' | 'pill';

export interface NotebookCustomization {
  skinName: string;
  author?: string;
  layoutMode: CanvasLayoutMode;
  surfaceChrome: SurfaceChromeStyle;
  sidebarPosition: SidebarPosition;
  toolbarDock: ToolbarDockPosition;
  typography: NotebookTypography;
  measureWidth: MeasureWidth;
  surfacePattern: SurfacePattern;
  cornerStyle: CornerStyle;
  customColors: {
    enabled: boolean;
    canvasHex: string;
    surfaceHex: string;
    textHex: string;
    accentHex: string;
  };
  customCss: string;
}

export interface PublishedOctoberSkin {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  title: string;
  description: string;
  tags: string[];
  likes: number;
  clones: number;
  customization: NotebookCustomization;
  isBuiltinShowcase?: boolean;
  createdAt: number;
  updatedAt: number;
}
