export type WritingMood = 'casual' | 'diary' | 'letter' | 'novel' | 'zine';
export type AppTheme = 'autumn-folio' | 'hearth-dusk';
export type AppTab =
  | 'notebook'
  | 'story-bible'
  | 'commons'
  | 'shared'
  | 'feed'
  | 'island'
  | 'forum'
  | 'moodboard'
  | 'cards'
  | 'timeline'
  | 'profile'
  | 'settings';

export type WorkspaceMode = 'simple' | 'advanced';
export type SaveSyncStatus = 'saving' | 'saved-local' | 'synced' | 'offline' | 'sync-failed';

export type ManuscriptSectionKind = 'chapter' | 'scene' | 'research' | 'note';

export interface ServiceResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
}

export interface ManuscriptSection {
  id: string;
  kind: ManuscriptSectionKind;
  title: string;
  summary?: string;
  contentHtml: string;
  wordCount: number;
  status?: 'idea' | 'draft' | 'revising' | 'complete';
  contentHash?: string;
  chunkCount?: number;
  createdAt: number;
  updatedAt: number;
}

export interface CutParagraphItem {
  id: string;
  sectionId?: string;
  sectionTitle?: string;
  text: string;
  reason?: string;
  savedAt: number;
}

export type WritingRoomTexture =
  | 'default'
  | 'linen'
  | 'parchment'
  | 'grain'
  | 'ruled'
  | 'dots'
  | 'midnight';

export type WritingRoomLighting =
  | 'studio'
  | 'candlelight'
  | 'rainy-dusk'
  | 'morning-study'
  | 'starlit-ink'
  | 'botanical';

export type WritingRoomFont = 'editorial' | 'garamond' | 'typewriter' | 'sans';
export type WritingRoomCursor = 'classic' | 'ink-bar' | 'block' | 'soft-pulse';
export type AmbientSoundTrack =
  | 'none'
  | 'rain'
  | 'fireplace'
  | 'cafe'
  | 'night-wind'
  | 'brown-noise';

export interface WritingRoomConfig {
  paperTexture: WritingRoomTexture;
  lighting: WritingRoomLighting;
  typography: WritingRoomFont;
  cursorStyle: WritingRoomCursor;
  fontSizePx: number;
  lineHeight: number;
  ambientSound: AmbientSoundTrack;
  ambientVolume: number;
}

export interface BetaReaderInvite {
  id: string;
  name: string;
  label?: string;
  role: 'beta-reader' | 'editor' | 'friend';
  targetSectionId?: string;
  targetDraftId?: string;
  inviteCode: string;
  accessCode?: string;
  expiresAt?: number;
  revoked?: boolean;
  createdAt: number;
}

export interface TimelineEvent {
  id: string;
  docId: string;
  sectionId?: string;
  title: string;
  summary: string;
  storyDate: string;
  endDate?: string;
  durationLabel?: string;
  isSpanning?: boolean;
  ongoing?: boolean;
  locked?: boolean;
  chronologicalOrder: number;
  readerOrder: number;
  arcLabel: string;
  storyArcs?: string[];
  involvedCardIds: string[];
  observerCardIds?: string[];
  locationName?: string;
  accentHex: string;
  createdAt: number;
}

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

export type PublicationFormat = 'novel' | 'chapbook' | 'zine' | 'letter';
export type PublicationVisibility = 'private' | 'restricted-link' | 'public-library';
export type PublicationPaperTexture = 'cream' | 'linen' | 'newsprint' | 'parchment' | 'charcoal';
export type PublicationPageLayout =
  | 'classic-book'
  | 'poetry-centered'
  | 'zine-collage'
  | 'epistolary-letter';
export type LibraryShelfCategory =
  | 'newly-published'
  | 'undiscovered'
  | 'poetry-essays'
  | 'ongoing-novels'
  | 'editorial-pick';

export interface PublicationSettings {
  format: PublicationFormat;
  paperTexture: PublicationPaperTexture;
  pageLayout: PublicationPageLayout;
  showIllustrations: boolean;
  illustrationUrls?: string[];
  customFontId?: string;
  readingModeDefault?: 'flipbook' | 'accessible';
  visibility: PublicationVisibility;
  restrictedCode?: string;
  shelfCategory?: LibraryShelfCategory;
  editorialNote?: string;
  chapterUpdateNote?: string;
  isOngoing?: boolean;
}

export interface CustomFontAsset {
  id: string;
  familyName: string;
  fileName: string;
  dataUrl: string;
  format: 'woff2' | 'woff' | 'truetype' | 'opentype';
  createdAt: number;
}

export interface DictionaryEntry {
  id: string;
  word: string;
  note?: string;
  category: 'character' | 'place' | 'language' | 'term';
  createdAt: number;
}

export interface GuestbookEntry {
  id: string;
  authorId?: string;
  authorName: string;
  authorHandle?: string;
  message: string;
  stamp?: string;
  createdAt: number;
}

export interface PublicCornerRecord {
  handle: string;
  uid: string;
  displayName: string;
  bio: string;
  pronouns: string;
  avatarColor: string;
  avatarUrl?: string;
  corner?: WriterCornerConfig;
  cornerConfig: WriterCornerConfig;
  followerCount: number;
  createdAt?: number;
  updatedAt: number;
}

export interface BookInspirationNode {
  id: string;
  kind: 'quote' | 'image' | 'note' | 'link' | 'sound' | 'book' | 'music' | 'film' | 'art' | 'place';
  title: string;
  creator?: string;
  note?: string;
  url?: string;
  sourceUrl?: string;
  imageUrl?: string;
  addedAt?: number;
  createdAt?: number;
}

export interface ActivityInboxItem {
  id: string;
  recipientId: string;
  actorId?: string;
  kind: 'highlight' | 'bookshelf' | 'published' | 'guestbook' | 'critique' | 'reply' | 'comment' | 'unfinished';
  sourceId?: string;
  sourceHandle?: string;
  title: string;
  subtitle: string;
  actorName?: string;
  targetId?: string;
  targetType?: 'book' | 'corner' | 'critique' | 'post';
  read: boolean;
  createdAt: number;
}

export interface DocumentShareInvite {
  code: string;
  docId: string;
  ownerId: string;
  ownerName: string;
  title: string;
  synopsis: string;
  mood: WritingMood;
  coverUrl: string;
  coverDesign?: BookCoverDesign;
  contentHtml: string;
  contentPreviewHtml?: string;
  chapterCount?: number;
  sections?: ManuscriptSection[];
  publication?: PublicationSettings;
  inspirations?: BookInspirationNode[];
  wordCount: number;
  label?: string;
  role?: 'beta-reader' | 'editor' | 'friend';
  revoked?: boolean;
  expiresAt?: number;
  activeRevisionId?: string;
  contentHash?: string;
  createdAt: number;
  updatedAt: number;
}

export interface SyncConflictRecord {
  docId: string;
  title: string;
  localDoc: WritingDocument;
  remoteDoc: WritingDocument;
  detectedAt: number;
}

export type IslandAtmosphere =
  | 'golden-hour'
  | 'morning-mist'
  | 'autumn-dusk'
  | 'starlit-night';

export type IslandBiome =
  | 'auto'
  | 'sand'
  | 'meadow'
  | 'autumn-leaves'
  | 'moss'
  | 'cobble';

export type IslandPropKind =
  | 'grand-library'
  | 'writers-cottage'
  | 'lighthouse'
  | 'bookshop-pavilion'
  | 'reading-bench'
  | 'harbour-pier'
  | 'maple-tree'
  | 'pine-tree'
  | 'stone-cairn'
  | 'story-signpost';

export type IslandTemplateId =
  | 'october-harbour'
  | 'fogbound-lighthouse'
  | 'kyoto-autumn-garden'
  | 'blank-atoll';

export interface IslandPlacedItem {
  id: string;
  kind: IslandPropKind;
  x: number;
  z: number;
  rotationY: number;
  scale: number;
  label?: string;
  inscription?: string;
  linkedDocId?: string;
  createdAt: number;
}

export interface OctoberIslandData {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerHandle?: string;
  title: string;
  description: string;
  atmosphere: IslandAtmosphere;
  gridSize: number;
  /** Quantized integer heights (height * 100) for compact, lossless storage */
  heightsQ: number[];
  /** Biome paint code per vertex: 0=auto, 1=sand, 2=meadow, 3=autumn-leaves, 4=moss, 5=cobble */
  paintBiomes: number[];
  items: IslandPlacedItem[];
  isPublic: boolean;
  likes: number;
  remixes: number;
  templateId?: IslandTemplateId;
  isDemoSample?: boolean;
  createdAt: number;
  updatedAt: number;
}


export interface GuestMigrationCandidate {
  id: string;
  title: string;
  wordCount: number;
  updatedAt: number;
}

export type WriterCornerTheme =
  | 'zine-desk'
  | 'parchment-study'
  | 'midnight-garden'
  | 'typewriter-club';

export type CornerLayoutPreset = 'classic-indie' | 'zine-scrapbook' | 'monograph';
export type CornerPatternStyle = 'none' | 'dots' | 'ruled' | 'grid' | 'stars';
export type CornerFontChoice = 'editorial' | 'typewriter' | 'sans';

export type CornerBlockKind =
  | 'note'
  | 'status'
  | 'quote'
  | 'image'
  | 'playlist'
  | 'webring'
  | 'links'
  | 'bookshelf'
  | 'guestbook';

export interface CornerWidgetBlock {
  id: string;
  kind: CornerBlockKind;
  title: string;
  column: 'left' | 'right';
  body?: string;
  attribution?: string;
  imageUrl?: string;
  imageCaption?: string;
  tracks?: string[];
  accentHex?: string;
}

export interface CornerWebringBadge {
  id: string;
  label: string;
  bgHex: string;
  textHex: string;
  url?: string;
}

export interface WriterCornerConfig {
  tagline: string;
  statusLine: string;
  currentlyReading: string;
  currentlyWriting: string;
  themeStyle: WriterCornerTheme;
  favoriteLinks: { id: string; label: string; url: string }[];
  showGuestbook: boolean;
  cornerMode?: 'visual' | 'code';
  layoutPreset?: CornerLayoutPreset;
  backgroundPattern?: CornerPatternStyle;
  cornerFont?: CornerFontChoice;
  customPalette?: {
    enabled: boolean;
    bg: string;
    cardBg: string;
    text: string;
    accent: string;
  };
  bannerImageUrl?: string;
  marqueeText?: string;
  webringBadges?: CornerWebringBadge[];
  blocks?: CornerWidgetBlock[];
  customHtml?: string;
  customCss?: string;
}

export interface CuratedBookshelf {
  id: string;
  curatorId?: string;
  title: string;
  curatorName: string;
  curatorHandle: string;
  description: string;
  docIds: string[];
  isDemoSample?: boolean;
  createdAt: number;
}

export type ReadingFeedbackMode = 'encouragement' | 'interpretation' | 'detailed-criticism';

export interface CritiqueHighlight {
  id: string;
  lineText: string;
  readerName: string;
  readerId?: string;
  note?: string;
  createdAt: number;
}

export interface CritiqueResponse {
  id: string;
  reviewerName: string;
  reviewerId?: string;
  body: string;
  quotedLine?: string;
  createdAt: number;
}

export interface CritiqueExchangeItem {
  id: string;
  docId?: string;
  authorId?: string;
  title: string;
  authorName: string;
  authorHandle: string;
  genre: string;
  readTimeMin?: number;
  feedbackMode?: ReadingFeedbackMode;
  wordCount: number;
  excerpt: string;
  feedbackWanted: string;
  isDemoSample?: boolean;
  highlightedLines?: CritiqueHighlight[];
  critiques: CritiqueResponse[];
  createdAt: number;
}

export interface WritingDocument {
  id: string;
  slug?: string;
  ownerId: string;
  ownerName: string;
  ownerHandle?: string;
  title: string;
  mood: WritingMood;
  contentHtml: string;
  synopsis: string;
  coverUrl: string;
  coverDesign?: BookCoverDesign;
  wordCount: number;
  wordGoal: number;
  isPublic: boolean;
  visibility?: PublicationVisibility;
  readingCircleEnabled: boolean;
  collaboratorIds: string[];
  tags: string[];
  stickers: StickerPlacement[];
  marginNotes: string;
  sections?: ManuscriptSection[];
  writingRoom?: WritingRoomConfig;
  cuttings?: CutParagraphItem[];
  betaInvites?: BetaReaderInvite[];
  publication?: PublicationSettings;
  inspirations?: BookInspirationNode[];
  isDemoSample?: boolean;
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
  revision?: number;
  lastSyncedRevision?: number;
  activeRevisionId?: string;
  sectionCount?: number;
  contentHash?: string;
  publishedRevision?: number;
  publishedEditionId?: string;
  publishedContentHash?: string;
  publishedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface DocumentDraft {
  id: string;
  docId: string;
  sectionId?: string;
  authorId: string;
  authorName: string;
  title: string;
  note?: string;
  contentHtml: string;
  wordCount: number;
  contentHash?: string;
  chunkCount?: number;
  createdAt: number;
  updatedAt: number;
}

export interface DocumentComment {
  id: string;
  docId: string;
  sectionId?: string;
  sectionTitle?: string;
  authorId: string;
  authorName: string;
  quoteText: string;
  body: string;
  commentKind?: 'feedback' | 'suggestion' | 'private-note';
  suggestedText?: string;
  suggestionStatus?: 'open' | 'accepted' | 'dismissed';
  isPrivate?: boolean;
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
  sectionId?: string;
  authorName: string;
  label: string;
  contentHtml: string;
  wordCount: number;
  contentHash?: string;
  chunkCount?: number;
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
export type CardFontStyle = 'editorial' | 'typewriter' | 'engraved' | 'sans';
export type CardTexture = 'none' | 'dots' | 'grain' | 'ruled' | 'grid';
export type CardCornerRadius = 'sharp' | 'soft' | 'rounded' | 'pill';
export type CardArtShape = 'rounded' | 'circle' | 'arch' | 'polaroid';
export type CardArtHeight = 'compact' | 'standard' | 'tall';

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
  kind:
    | 'key-value'
    | 'paragraph'
    | 'quote'
    | 'stat'
    | 'rating'
    | 'checklist'
    | 'tags'
    | 'divider';
  label: string;
  value: string;
  numValue?: number;
}

export type CharacterSheetTheme = 'parchment' | 'obsidian' | 'linen' | 'velvet' | 'herbarium';
export type CharacterSheetBackdrop = 'misty-keep' | 'sea-fog' | 'candlelit-study' | 'ink-wash' | 'custom';
export type CharacterPanelKind =
  | 'attributes'
  | 'image'
  | 'lists'
  | 'sections'
  | 'relationships'
  | 'meters';

export interface CharacterAttributeField {
  id: string;
  label: string;
  fieldType: 'text' | 'tags';
  value: string;
  tags?: string[];
}

export interface CharacterListGroup {
  id: string;
  heading: string;
  items: string[];
}

export interface CharacterTextSection {
  id: string;
  heading: string;
  body: string;
}

export interface CharacterRelationItem {
  id: string;
  name: string;
  relation: string;
  note: string;
  linkedCardId?: string;
}

export interface CharacterMeterItem {
  id: string;
  label: string;
  value: number;
}

export interface CharacterSheetPanel {
  id: string;
  kind: CharacterPanelKind;
  title: string;
  column: 0 | 1 | 2;
  height?: 'compact' | 'standard' | 'tall';
  attributes?: CharacterAttributeField[];
  imageUrl?: string;
  imageCaption?: string;
  listGroups?: CharacterListGroup[];
  textSections?: CharacterTextSection[];
  relationships?: CharacterRelationItem[];
  meters?: CharacterMeterItem[];
}

export interface CharacterSheetData {
  theme: CharacterSheetTheme;
  backdrop: CharacterSheetBackdrop;
  customBackdropUrl?: string;
  pinned?: boolean;
  panels: CharacterSheetPanel[];
}

export type WikiCategory =
  | 'character'
  | 'location'
  | 'language'
  | 'object'
  | 'event'
  | 'scene'
  | 'lore';

export interface StoryCard {
  id: string;
  ownerId: string;
  cardType: 'character' | 'scene' | 'item' | 'lore';
  wikiCategory?: WikiCategory;
  aliases?: string[];
  linkedDocIds?: string[];
  customTypeLabel?: string;
  templateStyle?: CardTemplateStyle;
  frameStyle?: CardFrameStyle;
  paperTone?: CardPaperTone;
  paperHex?: string;
  inkHex?: string;
  bgMode?: 'solid' | 'gradient';
  gradientEndHex?: string;
  gradientAngle?: number;
  cardTexture?: CardTexture;
  cornerRadius?: CardCornerRadius;
  borderStyle?: 'solid' | 'double' | 'dashed' | 'none';
  textAlign?: 'left' | 'center' | 'right';
  outerRimEnabled?: boolean;
  cardFont?: CardFontStyle;
  artLayout?: CardArtLayout;
  artShape?: CardArtShape;
  artHeight?: CardArtHeight;
  cardCode?: string;
  showTraitsRow?: boolean;
  showHeaderBadge?: boolean;
  showSummaryNotes?: boolean;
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
  characterSheet?: CharacterSheetData;
  createdAt: number;
  updatedAt: number;
}

export interface MoodboardItem {
  id: string;
  ownerId: string;
  itemType: 'image' | 'note' | 'pinterest' | 'quote' | 'color' | 'sticker' | 'sketch';
  title: string;
  content: string;
  imageUrl?: string;
  drawingDataUrl?: string;
  sourceUrl?: string;
  svgMarkup?: string;
  linkedDocId?: string;
  linkedSectionId?: string;
  linkedCardId?: string;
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
  label?: string;
}

export interface OutlineCardHighlight {
  phrase: string;
  tone: 'amber' | 'rose' | 'sage' | 'sky';
}

export interface OutlineCommentReply {
  id: string;
  authorName: string;
  avatarColor: string;
  body: string;
  dateLabel: string;
}

export interface OutlineCard {
  id: string;
  kind: 'note' | 'todo' | 'draft' | 'image' | 'link';
  heading: string;
  bullets?: string[];
  todos?: { id: string; text: string; done: boolean }[];
  highlights?: OutlineCardHighlight[];
  imageUrl?: string;
  sourceUrl?: string;
  linkedDocId?: string;
  linkedSectionId?: string;
  wordCount?: number;
  comments?: OutlineCommentReply[];
  createdAt: number;
}

export interface OutlineColumn {
  id: string;
  title: string;
  coverImageUrl?: string;
  cards: OutlineCard[];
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
  memberCount?: number;
  memberIds?: string[];
  revokedMemberIds?: string[];
  isDemoSample?: boolean;
  createdAt: number;
}

export interface WritingGroupMember {
  id: string;
  name: string;
  handle: string;
  avatarColor: string;
  avatarUrl?: string;
  dailyGoalWords: number;
  logs: Record<string, number>;
}

export interface WritingGroup {
  id: string;
  ownerId?: string;
  creatorId?: string;
  name: string;
  description: string;
  inviteCode: string;
  dailyGoalWords: number;
  createdAt: number;
  members: WritingGroupMember[];
  memberIds?: string[];
  isDemoSample?: boolean;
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
  isDemoSample?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface TermsAcceptanceRecord {
  version: string;
  acceptedAt: number;
  ageConfirmed: '18-plus' | 'minor-with-guardian-consent';
}

export type SafetyReportReason =
  | 'child_safety_grooming'
  | 'harassment_hate_speech'
  | 'non_consensual_obscene'
  | 'doxxing_privacy'
  | 'self_harm'
  | 'copyright_impersonation'
  | 'unlawful_india_it_rules'
  | 'other';

export interface SafetyReportItem {
  id: string;
  ticketCode: string;
  targetType: 'forum_post' | 'critique_piece' | 'corner' | 'document' | 'user' | 'general_grievance';
  targetId?: string;
  targetTitle?: string;
  targetAuthor?: string;
  reason: SafetyReportReason;
  details: string;
  reporterName: string;
  status: 'received' | 'priority-review' | 'resolved';
  slaLabel: string;
  createdAt: number;
}

export type SafetyReport = SafetyReportItem;

export interface UserProfile {
  uid: string;
  displayName: string;
  handle: string;
  bio: string;
  pronouns: string;
  avatarColor: string;
  avatarUrl?: string;
  email?: string;
  theme: AppTheme;
  defaultMood: WritingMood;
  activeCustomFontId?: string;
  critiqueKarma?: number;
  corner?: WriterCornerConfig;
  guestbook?: GuestbookEntry[];
  joinedCommunityIds?: string[];
  termsAcceptance?: TermsAcceptanceRecord;
  workspaceMode?: WorkspaceMode;
  extrasEnabled?: boolean;
  aiHelperEnabled?: boolean;
  aiConsentGranted?: boolean;
  showDemoSamples?: boolean;
  followedHandles?: string[];
}

export type CanvasLayoutMode = 'stream' | 'sheet' | 'folio';
export type SurfaceChromeStyle = 'borderless' | 'hairline' | 'classic';
export type SidebarPosition = 'left' | 'right';
export type ToolbarDockPosition = 'bottom' | 'top' | 'minimal';
export type NotebookTypography = 'editorial' | 'sans' | 'typewriter';
export type HeadingFontStyle = 'editorial' | 'engraved' | 'sans' | 'typewriter';
export type MeasureWidth = 'narrow' | 'balanced' | 'wide';
export type SurfacePattern = 'none' | 'dots' | 'grain' | 'ruled' | 'grid' | 'crosshatch';
export type CornerStyle = 'sharp' | 'soft' | 'pill';
export type CanvasGlowStyle = 'none' | 'warm-lamp' | 'cool-dusk' | 'sage-mist' | 'rose-quartz';
export type PaperElevationStyle = 'flat' | 'soft' | 'lifted';

export interface NotebookCustomization {
  skinName: string;
  author?: string;
  layoutMode: CanvasLayoutMode;
  surfaceChrome: SurfaceChromeStyle;
  sidebarPosition: SidebarPosition;
  toolbarDock: ToolbarDockPosition;
  typography: NotebookTypography;
  headingFont?: HeadingFontStyle;
  fontSizePx?: number;
  lineHeight?: number;
  paragraphIndent?: boolean;
  dropCaps?: boolean;
  measureWidth: MeasureWidth;
  surfacePattern: SurfacePattern;
  backgroundGlow?: CanvasGlowStyle;
  paperElevation?: PaperElevationStyle;
  cornerStyle: CornerStyle;
  customColors: {
    enabled: boolean;
    canvasHex: string;
    surfaceHex: string;
    paperHex?: string;
    textHex: string;
    mutedHex?: string;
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
