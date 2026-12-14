import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Bell,
  Check,
  Cloud,
  CloudOff,
  HelpCircle,
  Loader2,
  LogIn,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Sun,
  User,
  Users,
} from 'lucide-react';
import { AppTab, AppTheme, UserProfile, WorkspaceMode } from '../types';
import { SyncStatusSnapshot } from '../services/localFirstStore';
import { LegalModalTab } from './LegalSafetyModal';

interface SidebarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  theme: AppTheme;
  onChangeTheme: (theme: AppTheme) => void;
  profile: UserProfile;
  isSignedIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  isOnline: boolean;
  sidebarPosition?: 'left' | 'right';
  onOpenIndieStudio?: () => void;
  onOpenLegal?: (tab?: LegalModalTab) => void;
  onQuickCreatePage?: () => void;
  workspaceMode?: WorkspaceMode;
  onChangeWorkspaceMode?: (mode: WorkspaceMode) => void;
  syncStatus?: SyncStatusSnapshot;
  onRetrySync?: () => void;
  unreadInboxCount?: number;
  onOpenInbox?: () => void;
}

const EDITORIAL_NAV_ITEMS: {
  id: AppTab;
  label: string;
  matchTabs: AppTab[];
}[] = [
  {
    id: 'notebook',
    label: 'Desk',
    matchTabs: ['notebook', 'shared'],
  },
  {
    id: 'story-bible',
    label: 'World',
    matchTabs: ['story-bible', 'moodboard', 'cards', 'timeline'],
  },
  {
    id: 'feed',
    label: 'Library',
    matchTabs: ['feed', 'commons', 'forum'],
  },
  {
    id: 'island',
    label: 'Island',
    matchTabs: ['island'],
  },
];

/**
 * Sleek 56px Editorial Top Bar — replaces the old 236px SaaS sidebar.
 * Three clean zones: Serif Wordmark · Quiet Underlined Nav · Day/Dusk + Write + Avatar.
 */
export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  theme,
  onChangeTheme,
  profile,
  isSignedIn,
  onSignIn,
  onSignOut,
  isOnline,
  onOpenIndieStudio,
  onOpenLegal,
  onQuickCreatePage,
  syncStatus,
  onRetrySync,
  unreadInboxCount = 0,
  onOpenInbox,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const isLight = theme === 'autumn-folio';

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setShowGuide(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setShowGuide(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const renderSaveLine = () => {
    const st = syncStatus?.status || (isOnline ? (isSignedIn ? 'synced' : 'saved-local') : 'offline');
    if (st === 'saving') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <Loader2 className="w-3 h-3 animate-spin text-[var(--accent-primary)]" />
          Saving…
        </span>
      );
    }
    if (st === 'sync-failed') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] text-rose-500">
          <AlertTriangle className="w-3 h-3" />
          Sync failed
          {onRetrySync && (
            <button
              type="button"
              onClick={onRetrySync}
              className="underline ml-1 hover:opacity-80 inline-flex items-center gap-0.5"
            >
              <RefreshCw className="w-2.5 h-2.5" />
              Retry
            </button>
          )}
        </span>
      );
    }
    if (st === 'offline' || !isOnline) {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--accent-highlight)]">
          <CloudOff className="w-3 h-3" />
          Offline · Saved locally
        </span>
      );
    }
    if (isSignedIn && st === 'synced') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--accent-saved)]">
          <Cloud className="w-3 h-3" />
          Synced to cloud
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
        <Check className="w-3 h-3 text-[var(--accent-saved)]" />
        Saved locally
      </span>
    );
  };

  return (
    <>
      <header
        data-protected-shell="true"
        className="h-15 shrink-0 w-full bg-[var(--bg-canvas)] px-3 sm:px-5 md:px-10 flex items-center justify-between gap-2 md:gap-8 z-40 select-none"
      >
        {/* Zone 1: Clean Serif Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('notebook')}
          className="font-editorial text-[22px] font-medium tracking-[-0.025em] text-[var(--text-primary)] hover:opacity-80 transition-opacity whitespace-nowrap shrink-0"
        >
          October
        </button>

        {/* Zone 2: Soft Rounded Lite Nav Pills */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-1.5"
        >
          {EDITORIAL_NAV_ITEMS.map((item) => {
            const active = item.matchTabs.includes(activeTab);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative px-4 py-1.5 rounded-full inline-flex items-center text-[13.5px] tracking-[-0.005em] transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] font-medium'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60 font-normal'
                }`}
              >
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Day/Dusk Icon · + Write · Avatar Menu */}
        <div className="flex items-center gap-1 md:gap-2.5 shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => onChangeTheme(isLight ? 'hearth-dusk' : 'autumn-folio')}
            title={isLight ? 'Dark mode' : 'Light mode'}
            aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
            className="w-9 h-9 rounded-full inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors shrink-0"
          >
            {isLight ? <Moon className="w-[15px] h-[15px]" /> : <Sun className="w-[15px] h-[15px]" />}
          </button>

          <a
            href="https://mail.google.com/mail/?view=cm&amp;fs=1&amp;to=theoct.berproject%40gmail.com&amp;su=October%20app%20review&amp;body=Hi%20October%2C%0A%0AHere%20is%20my%20review%20of%20the%20app%3A%0A%0A"
            target="_blank"
            rel="noopener noreferrer"
            title="Email your review to theoct.berproject@gmail.com"
            aria-label="Review October by email"
            className="inline-flex items-center justify-center px-2.5 md:px-3.5 py-2 rounded-full border border-[var(--border-hairline)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            Review
          </a>

          {onQuickCreatePage && (
            <button
              type="button"
              onClick={onQuickCreatePage}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[var(--accent-primary)]/13 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Write</span>
            </button>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setMenuOpen((v) => !v);
                setShowGuide(false);
              }}
              aria-label="Writer account and menu"
              aria-expanded={menuOpen}
              className="relative w-8 h-8 rounded-full flex items-center justify-center ring-1 ring-[var(--border-hairline)] hover:ring-[var(--accent-primary)]/60 transition-all overflow-hidden shrink-0"
            >
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.displayName || 'Writer avatar'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span
                  className="w-full h-full flex items-center justify-center text-xs font-semibold text-[#FFFDF9]"
                  style={{ backgroundColor: profile.avatarColor || '#C25224' }}
                >
                  {(profile.displayName || 'W').charAt(0).toUpperCase()}
                </span>
              )}
              {unreadInboxCount > 0 && (
                <span
                  aria-label={`${unreadInboxCount} unread notifications`}
                  className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[var(--accent-primary)] ring-2 ring-[var(--bg-canvas)]"
                />
              )}
            </button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.14 }}
                  className="absolute right-0 top-11 z-50 w-64 rounded-2xl bg-[var(--bg-surface)] shadow-2xl ring-1 ring-[var(--border-hairline)] p-2 text-[13px]"
                >
                  {/* Profile & Quiet Sync Status */}
                  <div className="px-3 py-2.5 space-y-1">
                    <p className="font-editorial text-[15px] font-medium text-[var(--text-primary)] truncate">
                      {profile.displayName || 'Writer'}
                    </p>
                    <div>{renderSaveLine()}</div>
                    {syncStatus?.storageWarning && (
                      <p className="text-[11px] text-amber-600 dark:text-amber-300 leading-snug pt-1">
                        {syncStatus.storageWarning}
                      </p>
                    )}
                  </div>

                  {/* Primary Account Actions */}
                  <div className="py-1 space-y-0.5">
                    {onOpenInbox && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenInbox();
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Bell className="w-3.5 h-3.5 opacity-80" />
                          <span>Inbox &amp; Highlights</span>
                        </span>
                        {unreadInboxCount > 0 && (
                          <span className="text-[11px] font-mono-nums font-semibold text-[var(--accent-primary)]">
                            {unreadInboxCount}
                          </span>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSelectTab('settings');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                    >
                      <Settings className="w-3.5 h-3.5 opacity-80" />
                      <span>Settings</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSelectTab('shared');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                    >
                      <Users className="w-3.5 h-3.5 opacity-80" />
                      <span>Shared with me</span>
                    </button>
                  </div>

                  {/* Optional Studios */}
                  <div className="py-1 border-t border-[var(--border-hairline)]/65 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSelectTab('profile');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                    >
                      <User className="w-3.5 h-3.5 opacity-80" />
                      <span>Author Page</span>
                    </button>

                    {onOpenIndieStudio && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenIndieStudio();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 opacity-80" />
                        <span>Paper &amp; Skins</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowGuide((v) => !v)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                    >
                      <HelpCircle className="w-3.5 h-3.5 opacity-80" />
                      <span>About October</span>
                    </button>
                  </div>

                  {showGuide && (
                    <div className="mx-1.5 my-1.5 p-2.5 rounded-[6px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]/70 text-[11.5px] text-[var(--text-secondary)] space-y-2">
                      <p className="leading-relaxed">
                        Write drafts, share book links with margin highlights, or join a 25-minute writing sprint.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {onOpenLegal && (
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              onOpenLegal('terms');
                            }}
                            className="text-[var(--accent-primary)] hover:underline font-medium"
                          >
                            Safety &amp; Terms
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Sign in / Sign out */}
                  <div className="pt-1 border-t border-[var(--border-hairline)]/65">
                    {isSignedIn ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onSignOut();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5 opacity-80" />
                        <span>Sign out</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onSignIn();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[6px] text-[var(--accent-primary)] font-medium hover:bg-[var(--bg-elevated)]/70 transition-colors"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>Sign in for Cloud Sync</span>
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* Quiet Mobile Navigation Strip */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-12 bg-[var(--bg-canvas)]/95 backdrop-blur-md flex items-center justify-around px-4"
      >
        {EDITORIAL_NAV_ITEMS.map((item) => {
          const active = item.matchTabs.includes(activeTab);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`px-3.5 py-1.5 rounded-full inline-flex items-center text-xs transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] font-medium'
                  : 'text-[var(--text-muted)] font-normal'
              }`}
            >
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
