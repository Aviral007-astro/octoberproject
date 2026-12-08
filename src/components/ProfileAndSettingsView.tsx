import React, { useState } from 'react';
import { BookOpen, Check, Download, LogIn, LogOut, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react';
import { AppTheme, UserProfile, WritingDocument, WritingMood } from '../types';
import { SketchFlutteringNotes, SketchQuillStamp } from './HandIllustrations';
import { PWAInstallButton } from './PWAControls';

interface ProfileViewProps {
  profile: UserProfile;
  documents: WritingDocument[];
  onSaveProfile: (profile: UserProfile) => void;
  onOpenFlipbook: (docId: string) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  documents,
  onSaveProfile,
  onOpenFlipbook,
}) => {
  const [draft, setDraft] = useState(profile);
  const [savedToast, setSavedToast] = useState(false);

  const publishedBooks = documents.filter((d) => d.isPublic);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(draft);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  return (
    <div className="flex-1 h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-2xl md:text-3xl font-medium tracking-tight text-[var(--text-primary)]">
              Public Author Profile
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">
              Customize how readers and reading-circle collaborators see you across October.
            </p>
          </div>
          <SketchQuillStamp className="w-14 h-14 text-[var(--ink-warm)] hidden sm:block shrink-0 opacity-85" />
        </div>

        <form
          onSubmit={handleSave}
          className="indie-surface border p-2 sm:p-4 space-y-5"
        >
          <div className="flex items-center gap-4">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center font-editorial text-2xl font-medium text-[#141416] shrink-0"
              style={{ backgroundColor: draft.avatarColor || '#D4A359' }}
            >
              {(draft.displayName || 'W').charAt(0).toUpperCase()}
            </div>
            <div className="space-y-1.5">
              <p className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                {draft.displayName}
              </p>
              <div className="flex gap-2">
                {['#D4A359', '#8FB996', '#60A5FA', '#D99B66', '#E11D48'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, avatarColor: hex }))}
                    className={`w-5 h-5 rounded-full border-2 ${
                      draft.avatarColor === hex ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-secondary)]">Display Name</label>
              <input
                type="text"
                value={draft.displayName}
                onChange={(e) => setDraft((p) => ({ ...p, displayName: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-secondary)]">Handle</label>
              <input
                type="text"
                value={draft.handle}
                onChange={(e) => setDraft((p) => ({ ...p, handle: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-secondary)]">Pronouns</label>
            <input
              type="text"
              value={draft.pronouns}
              onChange={(e) => setDraft((p) => ({ ...p, pronouns: e.target.value }))}
              placeholder="e.g., they/them, she/her, he/him"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-secondary)]">Bio</label>
            <textarea
              rows={3}
              value={draft.bio}
              onChange={(e) => setDraft((p) => ({ ...p, bio: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90"
            >
              {savedToast ? <Check className="w-4 h-4" /> : null}
              {savedToast ? 'Profile Saved' : 'Save Profile'}
            </button>
          </div>
        </form>

        {/* Featured Public Reader Links */}
        <div className="space-y-3">
          <h2 className="font-editorial text-xl font-medium text-[var(--text-primary)]">
            Published Works ({publishedBooks.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {publishedBooks.map((book) => (
              <button
                key={book.id}
                onClick={() => onOpenFlipbook(book.id)}
                className="p-4 indie-surface border text-left flex items-center gap-3 hover:border-[var(--ink-warm)]/60 transition-colors"
              >
                <BookOpen className="w-5 h-5 text-[var(--ink-warm)] shrink-0" />
                <div className="min-w-0">
                  <p className="font-editorial text-base font-medium text-[var(--text-primary)] truncate">
                    {book.title}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] capitalize">
                    {book.mood} · {book.wordCount} words
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

interface SettingsViewProps {
  profile: UserProfile;
  isSignedIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveProfile: (profile: UserProfile) => void;
  onExportData: () => void;
  onClearCache: () => void;
  onOpenIndieStudio: () => void;
  onResetCustomization: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  isSignedIn,
  onSignIn,
  onSignOut,
  onSaveProfile,
  onExportData,
  onClearCache,
  onOpenIndieStudio,
  onResetCustomization,
}) => {
  const [section, setSection] = useState<'account' | 'appearance' | 'defaults' | 'editor'>('account');
  const [confirmClear, setConfirmClear] = useState(false);

  const themes: { id: AppTheme; name: string; desc: string; swatch: string }[] = [
    { id: 'obsidian', name: 'Obsidian Night', desc: 'Deep charcoal studio with warm ink accents', swatch: '#141416' },
    { id: 'paper', name: 'Warm Linen Paper', desc: 'High-contrast daylight stationery canvas', swatch: '#F8F6F1' },
    { id: 'matcha', name: 'Matcha Ink', desc: 'Botanical deep moss for calm longform drafts', swatch: '#151B17' },
    { id: 'twilight', name: 'Twilight Folio', desc: 'Midnight indigo slate with soft copper', swatch: '#161822' },
  ];

  return (
    <div className="flex-1 h-full overflow-y-auto px-6 md:px-10 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <h1 className="font-editorial text-2xl md:text-3xl font-medium tracking-tight text-[var(--text-primary)]">
          Settings
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Left Settings Tabs matching Sketch 7 & Ellipsus */}
          <nav className="md:col-span-3 space-y-1">
            {(
              [
                { id: 'account', label: 'User account' },
                { id: 'appearance', label: 'Appearance' },
                { id: 'defaults', label: 'Document defaults' },
                { id: 'editor', label: 'Editor & Offline' },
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
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center font-editorial text-lg font-medium text-[#141416]"
                      style={{ backgroundColor: profile.avatarColor || '#D4A359' }}
                    >
                      {profile.displayName.charAt(0).toUpperCase()}
                    </div>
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
                    Your Data & Offline Storage
                  </h3>
                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={onExportData}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download stored data (.json)
                    </button>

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
                          className="w-8 h-8 rounded-full border border-[var(--border-hairline)] shrink-0"
                          style={{ backgroundColor: t.swatch }}
                        />
                        <div>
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
                      Indie-Web Layout & Custom CSS Studio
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
                    Offline App & Installability
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-md">
                    October caches your notebooks, story cards, dot-grid moodboards, custom stickers, and reading-circle drafts locally so you can write anywhere without a connection.
                  </p>
                  <div className="max-w-xs">
                    <PWAInstallButton />
                  </div>
                </div>
                <SketchFlutteringNotes className="w-24 h-20 text-[var(--text-muted)] hidden sm:block shrink-0" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
