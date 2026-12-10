import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  Check,
  Download,
  Flag,
  LogIn,
  LogOut,
  Phone,
  Plus,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  AppTheme,
  CustomFontAsset,
  DictionaryEntry,
  SafetyReportItem,
  StoryCard,
  UserProfile,
  WritingDocument,
  WritingMood,
} from '../types';
import { inferFontFormat, sanitizeFontFamilyName } from '../utils/fontAndDictionary';
import { CURRENT_TERMS_VERSION, INDIAN_HELPLINES } from '../utils/safetyModeration';
import { SketchFlutteringNotes } from './HandIllustrations';
import { LegalModalTab } from './LegalSafetyModal';
import { NeocitiesCornerStudio } from './NeocitiesCornerStudio';
import { PWAInstallButton } from './PWAControls';

interface ProfileViewProps {
  profile: UserProfile;
  documents: WritingDocument[];
  onSaveProfile: (profile: UserProfile) => void;
  onOpenFlipbook: (docId: string) => void;
  onOpenLegal?: (tab?: LegalModalTab) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  documents,
  onSaveProfile,
  onOpenFlipbook,
  onOpenLegal,
}) => (
  <NeocitiesCornerStudio
    profile={profile}
    documents={documents}
    onSaveProfile={onSaveProfile}
    onOpenFlipbook={onOpenFlipbook}
    onOpenLegal={onOpenLegal}
  />
);

interface SettingsViewProps {
  profile: UserProfile;
  isSignedIn: boolean;
  customFonts?: CustomFontAsset[];
  dictionary?: DictionaryEntry[];
  storyCards?: StoryCard[];
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveProfile: (profile: UserProfile) => void;
  onAddCustomFont?: (font: CustomFontAsset) => void;
  onDeleteCustomFont?: (fontId: string) => void;
  onAddDictionaryEntry?: (entry: Omit<DictionaryEntry, 'id' | 'createdAt'>) => void;
  onDeleteDictionaryEntry?: (entryId: string) => void;
  onImportWikiToDictionary?: () => number;
  onExportData: () => void;
  onRestoreBackup?: (jsonText: string) => { ok: boolean; message: string };
  onClearCache: () => void;
  onOpenIndieStudio: () => void;
  onResetCustomization: () => void;
  onReplayOnboarding?: () => void;
  onOpenLegal?: (tab?: LegalModalTab) => void;
  safetyReports?: SafetyReportItem[];
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  isSignedIn,
  customFonts = [],
  dictionary = [],
  storyCards = [],
  onSignIn,
  onSignOut,
  onSaveProfile,
  onAddCustomFont,
  onDeleteCustomFont,
  onAddDictionaryEntry,
  onDeleteDictionaryEntry,
  onImportWikiToDictionary,
  onExportData,
  onRestoreBackup,
  onClearCache,
  onOpenIndieStudio,
  onResetCustomization,
  onReplayOnboarding,
  onOpenLegal,
  safetyReports = [],
}) => {
  const [section, setSection] = useState<
    'account' | 'appearance' | 'fonts' | 'dictionary' | 'defaults' | 'editor' | 'safety'
  >('account');
  const [confirmClear, setConfirmClear] = useState(false);
  const [backupNotice, setBackupNotice] = useState('');

  // Custom Fonts state
  const [fontError, setFontError] = useState('');
  const [specimenText, setSpecimenText] = useState(
    'The quick brown fox wrote three chapters by candlelight before October rain began.'
  );

  // Custom Dictionary state
  const [dictWord, setDictWord] = useState('');
  const [dictCategory, setDictCategory] = useState<DictionaryEntry['category']>('character');
  const [dictNote, setDictNote] = useState('');
  const [dictSearch, setDictSearch] = useState('');
  const [importToast, setImportToast] = useState('');

  const filteredDictionary = useMemo(() => {
    const q = dictSearch.trim().toLowerCase();
    return dictionary.filter(
      (entry) =>
        !q ||
        entry.word.toLowerCase().includes(q) ||
        (entry.note || '').toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q)
    );
  }, [dictionary, dictSearch]);

  const handleFontFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFontError('');
    const file = e.target.files?.[0];
    if (!file || !onAddCustomFont) return;
    if (file.size > 2 * 1024 * 1024) {
      setFontError('Font file must be under 2 MB for reliable offline browser storage.');
      e.target.value = '';
      return;
    }
    const format = inferFontFormat(file.name);
    if (!format) {
      setFontError('Please upload a .woff2, .woff, .ttf, or .otf font file.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      const familyName = sanitizeFontFamilyName(file.name);
      const newFont: CustomFontAsset = {
        id: `font-${Date.now()}`,
        familyName,
        fileName: file.name,
        dataUrl,
        format,
        createdAt: Date.now(),
      };
      onAddCustomFont(newFont);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddWordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dictWord.trim() || !onAddDictionaryEntry) return;
    onAddDictionaryEntry({
      word: dictWord.trim(),
      category: dictCategory,
      note: dictNote.trim() || undefined,
    });
    setDictWord('');
    setDictNote('');
  };

  const themes: { id: AppTheme; name: string; desc: string; swatch: string; accent: string }[] = [
    { id: 'obsidian', name: 'Obsidian Night', desc: 'Deep charcoal studio with warm gold ink', swatch: '#141416', accent: '#D4A359' },
    { id: 'espresso', name: 'Espresso Roast', desc: 'Dark roasted walnut with warm caramel accents', swatch: '#221A16', accent: '#E0A96D' },
    { id: 'velvet', name: 'Burgundy Velvet', desc: 'Moody oxblood plum with rose-brass highlights', swatch: '#21171C', accent: '#E29CA7' },
    { id: 'matcha', name: 'Matcha Ink', desc: 'Botanical deep moss for calm longform drafts', swatch: '#151B17', accent: '#8FB996' },
    { id: 'twilight', name: 'Twilight Folio', desc: 'Midnight indigo slate with soft copper', swatch: '#161822', accent: '#D99B66' },
    { id: 'paper', name: 'Warm Linen Paper', desc: 'High-contrast daylight stationery canvas', swatch: '#F8F6F1', accent: '#9A5B13' },
    { id: 'sepia', name: 'Sepia Archive', desc: 'Vintage library parchment with deep umber ink', swatch: '#F3EAD6', accent: '#7C3F1D' },
    { id: 'nordic', name: 'Nordic Frost', desc: 'Crisp cool architectural daylight & cobalt ink', swatch: '#F2F5F8', accent: '#214E82' },
  ];

  return (
    <div className="flex-1 h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <h1 className="font-editorial text-2xl md:text-3xl font-medium tracking-tight text-[var(--text-primary)]">
          Settings
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Left Settings Tabs */}
          <nav className="md:col-span-3 space-y-1">
            {(
              [
                { id: 'account', label: 'User account' },
                { id: 'appearance', label: 'Appearance' },
                { id: 'fonts', label: `Custom Fonts (${customFonts.length})` },
                { id: 'dictionary', label: `Custom Dictionary (${dictionary.length})` },
                { id: 'defaults', label: 'Document defaults' },
                { id: 'editor', label: 'Editor & Offline' },
                { id: 'safety', label: 'Safety & Indian Law' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  section === item.id
                    ? 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right Settings Content */}
          <div className="md:col-span-9 space-y-6">
            {section === 'account' && (
              <div className="space-y-6">
                <div className="indie-surface border p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {profile.avatarUrl ? (
                      <img
                        src={profile.avatarUrl}
                        alt={profile.displayName || 'Profile avatar'}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full object-cover border border-[var(--border-hairline)] shrink-0"
                      />
                    ) : (
                      <div
                        className="w-11 h-11 rounded-full flex items-center justify-center font-editorial text-lg font-medium text-[#141416] shrink-0"
                        style={{ backgroundColor: profile.avatarColor || '#D4A359' }}
                      >
                        {profile.displayName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-editorial text-base font-medium text-[var(--text-primary)] truncate">
                        {profile.displayName}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        {isSignedIn ? profile.email || 'Connected via Google' : 'Offline local mode'}
                      </p>
                    </div>
                  </div>

                  {isSignedIn ? (
                    <button
                      onClick={onSignOut}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Log out
                    </button>
                  ) : (
                    <button
                      onClick={onSignIn}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      Sign in with Google
                    </button>
                  )}
                </div>

                <div className="indie-surface border p-4 space-y-3">
                  <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    Complete Backup, Restore &amp; Offline Storage
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Backups include all manuscripts, chapters, drafts, versions, wiki cards,
                    moodboards, timelines, custom dictionary, and bookshelves.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={onExportData}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Complete Backup (.json)
                    </button>

                    {onRestoreBackup && (
                      <label className="cursor-pointer flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--ink-warm)]">
                        <Upload className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                        <span>Restore Backup (.json)</span>
                        <input
                          type="file"
                          accept=".json,application/json"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const text = await file.text();
                            const res = onRestoreBackup(text);
                            setBackupNotice(res.message);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    )}

                    {onReplayOnboarding && (
                      <button
                        type="button"
                        onClick={onReplayOnboarding}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--ink-warm)]"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                        Replay Welcome Setup
                      </button>
                    )}

                    {!confirmClear ? (
                      <button
                        onClick={() => setConfirmClear(true)}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-red-500/30 text-xs font-medium text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Reset local cache
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          onClearCache();
                          setConfirmClear(false);
                        }}
                        className="px-4 py-2.5 rounded-lg bg-red-600 text-xs font-medium text-white"
                      >
                        Confirm Reset
                      </button>
                    )}
                  </div>
                  {backupNotice && (
                    <p className="text-xs text-[var(--ink-warm)] bg-[var(--ink-warm)]/10 border border-[var(--ink-warm)]/30 rounded-lg px-3 py-2">
                      {backupNotice}
                    </p>
                  )}
                </div>

                {/* Workspace Preferences: Simple vs Studio, Demo Samples, Opt-In AI */}
                <div className="indie-surface border p-4 space-y-4">
                  <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    Workspace &amp; Human-First Preferences
                  </h3>

                  <div className="flex items-center justify-between gap-4 py-2 border-b border-[var(--border-hairline)]/50">
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        Workspace Mode
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Simple shows core writing &amp; reading rooms; Studio reveals Outlines, Story Wiki, and Timeline.
                      </p>
                    </div>
                    <div className="flex items-center gap-1 p-0.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] shrink-0">
                      <button
                        type="button"
                        onClick={() => onSaveProfile({ ...profile, workspaceMode: 'simple' })}
                        className={`px-3 py-1 rounded text-xs font-medium ${
                          (profile.workspaceMode || 'simple') === 'simple'
                            ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        Simple
                      </button>
                      <button
                        type="button"
                        onClick={() => onSaveProfile({ ...profile, workspaceMode: 'advanced' })}
                        className={`px-3 py-1 rounded text-xs font-medium ${
                          profile.workspaceMode === 'advanced'
                            ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        Studio
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-2 border-b border-[var(--border-hairline)]/50">
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        Show Sample Books &amp; Community Demos
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Built-in examples are always labeled &ldquo;Sample&rdquo;. Turn this off to see only real writer activity.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveProfile({
                          ...profile,
                          showDemoSamples: profile.showDemoSamples === false ? true : false,
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 ${
                        profile.showDemoSamples !== false
                          ? 'border-[var(--ink-warm)] text-[var(--ink-warm)] bg-[var(--ink-warm)]/10'
                          : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                      }`}
                    >
                      {profile.showDemoSamples !== false ? 'Shown (Labeled)' : 'Hidden'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-2">
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        Optional AI Writing Helper (Off by Default)
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Disabled by default for a strictly human writing space. When enabled, requires explicit consent before sharing any excerpt—never ghostwrites or generates AI art.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveProfile({
                          ...profile,
                          aiHelperEnabled: !profile.aiHelperEnabled,
                          aiConsentGranted: profile.aiHelperEnabled ? false : profile.aiConsentGranted,
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 ${
                        profile.aiHelperEnabled
                          ? 'border-[var(--ink-warm)] text-[var(--ink-warm)] bg-[var(--ink-warm)]/10'
                          : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                      }`}
                    >
                      {profile.aiHelperEnabled ? 'Enabled (Opt-In)' : 'Off (Human-Only)'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {section === 'appearance' && (
              <div className="space-y-6">
                <div className="indie-surface border p-4 space-y-4">
                  <h2 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                    Writing Themes
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {themes.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => onSaveProfile({ ...profile, theme: t.id })}
                        className={`p-4 rounded-xl border text-left flex items-center gap-3 transition-colors ${
                          profile.theme === t.id
                            ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                            : 'border-[var(--border-hairline)]/60 bg-transparent hover:bg-[var(--bg-surface)]'
                        }`}
                      >
                        <span
                          className="w-9 h-9 rounded-full border border-[var(--border-hairline)] shrink-0 flex items-center justify-center"
                          style={{ backgroundColor: t.swatch }}
                        >
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: t.accent }}
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--text-primary)]">{t.name}</p>
                          <p className="text-xs text-[var(--text-muted)]">{t.desc}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  data-protected-shell="true"
                  className="indie-surface border p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <h3 className="font-editorial text-base font-medium text-[var(--text-primary)]">
                      Indie-Web Layout &amp; Custom CSS Studio
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Customize writing canvas, typography, surface texture, safe scoped CSS, or import JSON skins.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onResetCustomization}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset Layout
                    </button>
                    <button
                      type="button"
                      onClick={onOpenIndieStudio}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      Open Indie Studio
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* UPLOAD CUSTOM FONTS */}
            {section === 'fonts' && (
              <div className="space-y-5">
                <div className="indie-surface border p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)] flex items-center gap-2">
                        <Type className="w-5 h-5 text-[var(--ink-warm)]" />
                        Upload Custom Fonts
                      </h2>
                      <p className="text-xs text-[var(--text-secondary)] max-w-xl">
                        Bring your own serif, typewriter, handwriting, or display fonts (.woff2, .woff, .ttf, .otf). Uploaded fonts stay stored offline and can be used in both the writing editor and Creative Publishing Studio.
                      </p>
                    </div>

                    <label className="cursor-pointer px-4 py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap">
                      <Upload className="w-3.5 h-3.5" />
                      Upload Font File
                      <input
                        type="file"
                        accept=".ttf,.otf,.woff,.woff2"
                        onChange={handleFontFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {fontError && (
                    <p className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
                      {fontError}
                    </p>
                  )}

                  <div className="space-y-1.5">
                    <label className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      Live Type Specimen Preview Text
                    </label>
                    <input
                      value={specimenText}
                      onChange={(e) => setSpecimenText(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                    />
                  </div>
                </div>

                {customFonts.length === 0 ? (
                  <div className="indie-surface border p-8 text-center space-y-2">
                    <p className="font-editorial text-lg text-[var(--text-primary)]">
                      No custom fonts uploaded yet
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Upload any .ttf, .otf, .woff, or .woff2 font to write and publish in your personal typeface.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {customFonts.map((font) => {
                      const isActive = profile.activeCustomFontId === font.id;
                      return (
                        <div
                          key={font.id}
                          className={`indie-surface border rounded-xl p-4 space-y-3 ${
                            isActive ? 'border-[var(--ink-warm)]' : ''
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-medium text-[var(--text-primary)]">
                                {font.familyName}
                              </p>
                              <p className="text-[11px] font-mono-nums text-[var(--text-muted)]">
                                {font.fileName} · {font.format}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  onSaveProfile({
                                    ...profile,
                                    activeCustomFontId: isActive ? undefined : font.id,
                                  })
                                }
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                  isActive
                                    ? 'bg-[var(--ink-warm)] text-[#141416]'
                                    : 'border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                                }`}
                              >
                                {isActive ? 'Active in Editor' : 'Use in Editor'}
                              </button>
                              {onDeleteCustomFont && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteCustomFont(font.id)}
                                  aria-label={`Delete ${font.familyName}`}
                                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          <p
                            style={{ fontFamily: `'${font.familyName}', var(--font-editorial)` }}
                            className="text-lg text-[var(--text-primary)] leading-relaxed p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                          >
                            {specimenText}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* CUSTOM DICTIONARY */}
            {section === 'dictionary' && (
              <div className="space-y-5">
                <div className="indie-surface border p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)] flex items-center gap-2">
                        <BookMarked className="w-5 h-5 text-[var(--ink-warm)]" />
                        Custom Dictionary
                      </h2>
                      <p className="text-xs text-[var(--text-secondary)] max-w-xl">
                        Teach October&apos;s Spell Check your character names, fictional languages, places, and invented terms so they are recognized instead of flagged.
                      </p>
                    </div>

                    {onImportWikiToDictionary && storyCards.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const added = onImportWikiToDictionary();
                          setImportToast(
                            added > 0
                              ? `Imported ${added} name${added === 1 ? '' : 's'} from your Story Wiki.`
                              : 'All Story Wiki names are already in your Custom Dictionary.'
                          );
                          setTimeout(() => setImportToast(''), 2600);
                        }}
                        className="px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--ink-warm)] flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                        Import from Story Wiki
                      </button>
                    )}
                  </div>

                  {importToast && (
                    <p className="text-xs text-[var(--ink-warm)] bg-[var(--ink-warm)]/10 border border-[var(--ink-warm)]/30 rounded-lg px-3 py-2">
                      {importToast}
                    </p>
                  )}

                  <form onSubmit={handleAddWordSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <input
                      required
                      value={dictWord}
                      onChange={(e) => setDictWord(e.target.value)}
                      placeholder="Word, name, or phrase..."
                      className="sm:col-span-4 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                    />
                    <select
                      value={dictCategory}
                      onChange={(e) =>
                        setDictCategory(e.target.value as DictionaryEntry['category'])
                      }
                      className="sm:col-span-3 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                    >
                      <option value="character">Character</option>
                      <option value="place">Place</option>
                      <option value="language">Fictional Language</option>
                      <option value="term">Term / Lore</option>
                    </select>
                    <input
                      value={dictNote}
                      onChange={(e) => setDictNote(e.target.value)}
                      placeholder="Optional note or pronunciation..."
                      className="sm:col-span-3 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                    />
                    <button
                      type="submit"
                      className="sm:col-span-2 px-3 py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90 flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </form>
                </div>

                <div className="indie-surface border p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[var(--text-primary)]">
                      Saved Words ({filteredDictionary.length})
                    </p>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        value={dictSearch}
                        onChange={(e) => setDictSearch(e.target.value)}
                        placeholder="Filter dictionary..."
                        className="pl-8 pr-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
                      />
                    </div>
                  </div>

                  {filteredDictionary.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                      No matching words in your Custom Dictionary yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--border-hairline)]/60">
                      {filteredDictionary.map((entry) => (
                        <div
                          key={entry.id}
                          className="py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--text-primary)]">
                              {entry.word}{' '}
                              <span className="font-normal text-[var(--text-muted)] capitalize">
                                · {entry.category}
                              </span>
                            </p>
                            {entry.note && (
                              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                                {entry.note}
                              </p>
                            )}
                          </div>
                          {onDeleteDictionaryEntry && (
                            <button
                              type="button"
                              onClick={() => onDeleteDictionaryEntry(entry.id)}
                              aria-label={`Remove ${entry.word}`}
                              className="p-1 text-[var(--text-muted)] hover:text-red-400 shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {section === 'defaults' && (
              <div className="indie-surface border p-4 space-y-4">
                <h2 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                  Default Writing Mood
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Choose the mood new quick-notes open into by default.
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {(['casual', 'diary', 'letter', 'novel', 'zine'] as WritingMood[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => onSaveProfile({ ...profile, defaultMood: m })}
                      className={`py-2.5 rounded-lg border text-xs font-medium capitalize ${
                        profile.defaultMood === m
                          ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {section === 'editor' && (
              <div className="indie-surface border p-4 flex items-center justify-between gap-6">
                <div className="space-y-4">
                  <h2 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                    Offline App &amp; Installability
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-md">
                    October caches your notebooks, story wiki cards, custom fonts, custom dictionary, moodboards, and reading-circle drafts locally so you can write anywhere without a connection.
                  </p>
                  <div className="max-w-xs">
                    <PWAInstallButton />
                  </div>
                </div>
                <SketchFlutteringNotes className="w-24 h-20 text-[var(--text-muted)] hidden sm:block shrink-0" />
              </div>
            )}

            {section === 'safety' && (
              <div className="space-y-5">
                <div className="indie-surface border p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)] flex items-center gap-2">
                        <ShieldCheck className="w-5 h-5 text-[var(--ink-warm)]" />
                        <span>Community Safety Tools &amp; Terms (India)</span>
                      </h2>
                      <p className="text-xs text-[var(--text-secondary)] max-w-xl leading-relaxed">
                        October provides automated safety screening and grievance reporting designed around India&apos;s IT Rules 2021, POCSO Act 2012, BNS 2023, and DPDP Act 2023, with zero-tolerance anti-grooming protections.
                      </p>
                    </div>
                    {onOpenLegal && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenLegal('terms')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                        >
                          <Scale className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                          <span>Terms (India)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenLegal('child-safety')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                          <span>Child Safety</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenLegal('grievance')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium hover:opacity-90"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          <span>Report / Grievance</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-hairline)]/60 text-xs">
                    <div className="p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
                      <p className="font-medium text-[var(--text-primary)]">
                        Terms &amp; Age Confirmation
                      </p>
                      <p className="text-[var(--text-secondary)]">
                        {profile.termsAcceptance
                          ? `Accepted v${profile.termsAcceptance.version} on ${new Date(
                              profile.termsAcceptance.acceptedAt
                            ).toLocaleDateString()} (${
                              profile.termsAcceptance.ageConfirmed === '18-plus'
                                ? '18+'
                                : 'Under 18 with guardian consent'
                            })`
                          : `Current policy version: v${CURRENT_TERMS_VERSION} (not yet confirmed in onboarding)`}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
                      <p className="font-medium text-[var(--text-primary)]">
                        Grievance Officer (IT Rules 2021)
                      </p>
                      <p className="text-[var(--text-secondary)]">
                        grievance@octoberstudio.in · 24h acknowledgement · 24h urgent POCSO/§66E escalation
                      </p>
                    </div>
                  </div>
                </div>

                {safetyReports.length > 0 && (
                  <div className="indie-surface border p-5 space-y-3">
                    <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                      Submitted Safety &amp; Grievance Tickets ({safetyReports.length})
                    </h3>
                    <div className="divide-y divide-[var(--border-hairline)]/60">
                      {safetyReports.map((rep) => (
                        <div
                          key={rep.id}
                          className="py-2.5 flex items-center justify-between gap-4 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-mono font-medium text-[var(--text-primary)]">
                              {rep.ticketCode}{' '}
                              <span className="font-sans font-normal text-[var(--text-muted)]">
                                · {rep.targetTitle || rep.reason.replace(/_/g, ' ')}
                              </span>
                            </p>
                            <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                              {rep.slaLabel}
                            </p>
                          </div>
                          <span className="text-[11px] font-medium text-[var(--ink-warm)] shrink-0">
                            {rep.status === 'priority-review' ? 'Urgent Review' : 'Received'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="indie-surface border p-5 space-y-3">
                  <h3 className="font-editorial text-base font-medium text-[var(--text-primary)]">
                    Indian Child Safety &amp; Crisis Helplines
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {INDIAN_HELPLINES.map((help) => (
                      <div
                        key={help.name}
                        className="p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1 text-xs"
                      >
                        <p className="font-medium text-[var(--text-primary)]">{help.name}</p>
                        <p className="font-semibold text-[var(--ink-warm)] inline-flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5" />
                          <span>{help.number}</span>
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">{help.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
