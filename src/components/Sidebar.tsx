import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Bell,
  BookMarked,
  Check,
  Cloud,
  CloudOff,
  Compass,
  FlaskConical,
  HelpCircle,
  Home,
  Loader2,
  LogIn,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  User,
  Users,
} from 'lucide-react';
import { AppTab, AppTheme, UserProfile, WorkspaceMode } from '../types';
import { SyncStatusSnapshot } from '../services/localFirstStore';
import { SketchOctopusEmblem } from './HandIllustrations';
import { LegalModalTab } from './LegalSafetyModal';
import { PWAInstallButton } from './PWAControls';

interface SidebarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  theme: AppTheme;
  onChangeTheme: (theme: AppTheme) => void;
  profile: UserProfile;
  isSignedIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  isOnline: boolean;
  sidebarPosition?: 'left' | 'right';
  onOpenIndieStudio: () => void;
  onOpenOctoberAi: () => void;
  onReplayOnboarding?: () => void;
  onOpenLegal?: (tab?: LegalModalTab) => void;
  onQuickCreatePage?: () => void;
  workspaceMode?: WorkspaceMode;
  onChangeWorkspaceMode?: (mode: WorkspaceMode) => void;
  syncStatus?: SyncStatusSnapshot;
  onRetrySync?: () => void;
  unreadInboxCount?: number;
  onOpenInbox?: () => void;
}

const PILLAR_ITEMS: {
  id: 'notebook' | 'story-bible' | 'commons';
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  matchTabs: AppTab[];
}[] = [
  {
    id: 'notebook',
    label: 'Desk',
    hint: 'Write & resume manuscripts',
    icon: Home,
    matchTabs: ['notebook', 'shared'],
  },
  {
    id: 'story-bible',
    label: 'Story Bible',
    hint: 'Outline, Wiki, Characters & Timeline',
    icon: BookMarked,
    matchTabs: ['story-bible', 'moodboard', 'cards', 'timeline'],
  },
  {
    id: 'commons',
    label: 'Commons',
    hint: 'Library, Reading Circle & October Island',
    icon: Compass,
    matchTabs: ['commons', 'feed', 'forum', 'island'],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  theme,
  onChangeTheme,
  profile,
  isSignedIn,
  onSignIn,
  onSignOut,
  isOnline,
  sidebarPosition = 'left',
  onOpenIndieStudio,
  onOpenOctoberAi,
  onReplayOnboarding,
  onOpenLegal,
  onQuickCreatePage,
  syncStatus,
  onRetrySync,
  unreadInboxCount = 0,
  onOpenInbox,
}) => {
  const [showHelp, setShowHelp] = useState(false);
  const [showLabs, setShowLabs] = useState(false);

  const isLight = theme === 'autumn-folio';

  const renderSaveIndicator = () => {
    const st = syncStatus?.status || (isOnline ? (isSignedIn ? 'synced' : 'saved-local') : 'offline');
    if (st === 'saving') {
      return (
        <span className="inline-flex items-center gap-1 text-[10.5px] text-[var(--text-muted)]">
          <Loader2 className="w-3 h-3 animate-spin text-[var(--accent-primary)]" /> Saving…
        </span>
      );
    }
    if (st === 'sync-failed') {
      return (
        <span className="inline-flex items-center gap-1 text-[10.5px] text-rose-500">
          <AlertTriangle className="w-3 h-3" /> Sync failed
          {onRetrySync && (
            <button
              type="button"
              onClick={onRetrySync}
              className="underline ml-1 hover:opacity-80"
            >
              Retry
            </button>
          )}
        </span>
      );
    }
    if (st === 'offline' || !isOnline) {
      return (
        <span className="inline-flex items-center gap-1 text-[10.5px] text-[var(--accent-highlight)]">
          <CloudOff className="w-3 h-3" /> Offline · Saved locally
        </span>
      );
    }
    if (isSignedIn && st === 'synced') {
      return (
        <span className="inline-flex items-center gap-1 text-[10.5px] text-[var(--accent-saved)]">
          <Cloud className="w-3 h-3" /> Synced
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[10.5px] text-[var(--text-muted)]">
        <Check className="w-3 h-3 text-[var(--accent-saved)]" /> Saved locally
      </span>
    );
  };

  return (
    <>
      <aside
        data-protected-shell="true"
        className={`hidden md:flex h-full shrink-0 ${
          sidebarPosition === 'right' ? 'border-l' : 'border-r'
        } border-[var(--border-hairline)] bg-[var(--bg-sidebar)] flex-col justify-between transition-[width] duration-200 select-none ${
          collapsed ? 'w-[64px]' : 'w-[236px]'
        }`}
      >
        <div className="p-3.5 flex flex-col gap-5 overflow-y-auto">
          {/* Editorial Brand Row */}
          <div className="flex items-center justify-between px-1.5 pt-1">
            {!collapsed && (
              <button
                type="button"
                onClick={() => onSelectTab('notebook')}
                className="flex items-center gap-2 text-[var(--text-primary)] whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity"
              >
                <SketchOctopusEmblem className="w-5 h-5 text-[var(--accent-primary)]" />
                <span className="font-editorial text-[20px] font-medium tracking-tight">
                  October
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleCollapse}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors shrink-0"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* One-Click New Page Action */}
          {onQuickCreatePage && (
            <button
              type="button"
              onClick={onQuickCreatePage}
              title="Start a new private page"
              className={`flex items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium text-[13px] hover:opacity-92 transition-opacity whitespace-nowrap shrink-0 ${
                collapsed ? 'p-2' : 'px-3.5 py-2.5'
              }`}
            >
              <Plus className="w-4 h-4 shrink-0" />
              {!collapsed && <span>New Page</span>}
            </button>
          )}

          {/* 3 Clear Pillars: Desk · Story Bible · Commons */}
          <nav className="flex flex-col gap-1" aria-label="Primary">
            {PILLAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.matchTabs.includes(activeTab);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  title={item.hint}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors whitespace-nowrap shrink-0 text-[13.5px] ${
                    active
                      ? 'text-[var(--text-primary)] font-semibold'
                      : 'text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="october-sidebar-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]/80"
                    />
                  )}
                  <Icon
                    className={`relative z-10 w-4 h-4 shrink-0 ${
                      active ? 'text-[var(--accent-primary)]' : 'opacity-75'
                    }`}
                  />
                  {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>

          {/* Quiet Utility Section */}
          <div className="pt-3 border-t border-[var(--border-hairline)]/60 flex flex-col gap-0.5">
            {onOpenInbox && (
              <button
                type="button"
                onClick={onOpenInbox}
                title="Activity & notifications"
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/55 transition-colors whitespace-nowrap shrink-0"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Bell className="w-4 h-4 shrink-0 opacity-80" />
                  {!collapsed && <span className="truncate">Inbox</span>}
                </span>
                {unreadInboxCount > 0 && (
                  <span className="text-[11px] font-medium text-[var(--accent-primary)] tabular-nums shrink-0">
                    {unreadInboxCount}
                  </span>
                )}
              </button>
            )}

            {profile.aiHelperEnabled && (
              <button
                type="button"
                onClick={onOpenOctoberAi}
                title="Optional Writing Helper (No Ghostwriting)"
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/55 transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4 text-[var(--accent-primary)] shrink-0 opacity-85" />
                {!collapsed && <span className="truncate">Writing Helper</span>}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setShowLabs((v) => !v);
                setShowHelp(false);
              }}
              title="Optional Labs & Decorative Studios"
              aria-expanded={showLabs}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'profile' || activeTab === 'shared' || showLabs
                  ? 'text-[var(--text-primary)] bg-[var(--bg-elevated)]/65 font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/55'
              }`}
            >
              <FlaskConical className="w-4 h-4 shrink-0 opacity-80" />
              {!collapsed && <span className="truncate">Labs</span>}
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              title="Settings"
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'settings'
                  ? 'text-[var(--text-primary)] bg-[var(--bg-elevated)]/65 font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/55'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0 opacity-80" />
              {!collapsed && <span className="truncate">Settings</span>}
            </button>
          </div>
        </div>

        {/* Footer: 2-Palette Switcher (syncs with Island) + Account */}
        <div className="p-3 border-t border-[var(--border-hairline)]/70 flex flex-col gap-2.5 relative">
          {!collapsed && syncStatus?.storageWarning && (
            <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/35 text-[10.5px] text-amber-700 dark:text-amber-200 leading-snug">
              {syncStatus.storageWarning}
            </div>
          )}

          {!collapsed && <PWAInstallButton />}

          {/* Signature 2-Palette Toggle (Autumn Folio <-> Hearth Dusk) */}
          {!collapsed ? (
            <div
              role="group"
              aria-label="October palette"
              className="grid grid-cols-2 p-0.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11px]"
            >
              <button
                type="button"
                onClick={() => onChangeTheme('autumn-folio')}
                aria-pressed={isLight}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-medium transition-colors ${
                  isLight
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Sun className="w-3.5 h-3.5 text-[var(--accent-highlight)]" />
                <span>Autumn Folio</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTheme('hearth-dusk')}
                aria-pressed={!isLight}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-medium transition-colors ${
                  !isLight
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Moon className="w-3.5 h-3.5 text-[var(--accent-highlight)]" />
                <span>Hearth Dusk</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onChangeTheme(isLight ? 'hearth-dusk' : 'autumn-folio')}
              title={isLight ? 'Switch to Hearth Dusk' : 'Switch to Autumn Folio'}
              aria-label={isLight ? 'Switch to Hearth Dusk' : 'Switch to Autumn Folio'}
              className="mx-auto p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          )}

          {!collapsed && (
            <div className="flex items-center justify-between gap-1.5 px-1 py-1 rounded-lg hover:bg-[var(--bg-elevated)]/45 transition-colors">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.displayName || 'Writer avatar'}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover shrink-0 border border-[var(--border-hairline)]"
                  />
                ) : (
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 text-[#FFFDF9]"
                    style={{ backgroundColor: profile.avatarColor || '#C25224' }}
                  >
                    {(profile.displayName || 'W').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0 overflow-hidden">
                  <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {profile.displayName}
                  </p>
                  <div className="text-[10.5px] leading-tight overflow-hidden whitespace-nowrap text-ellipsis">
                    {renderSaveIndicator()}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowHelp((v) => !v);
                    setShowLabs(false);
                  }}
                  title="Field guide"
                  aria-label="Open October field guide"
                  className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </button>
                {isSignedIn ? (
                  <>
                    {syncStatus?.status === 'sync-failed' && onRetrySync && (
                      <button
                        type="button"
                        onClick={onRetrySync}
                        title="Retry cloud sync"
                        className="p-1 rounded-md text-rose-500 hover:bg-[var(--bg-elevated)]"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onSignOut}
                      title="Sign out"
                      aria-label="Sign out"
                      className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={onSignIn}
                    title="Sign in with Google for cloud sync"
                    className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-[var(--accent-primary)] hover:bg-[var(--bg-elevated)] transition-colors shrink-0"
                  >
                    <LogIn className="w-3 h-3" />
                    <span>Sync</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Optional Labs Menu (Decorative Studios & Shared Drafts) */}
          <AnimatePresence>
            {showLabs && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className="absolute bottom-24 left-3 z-40 w-60 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 shadow-2xl space-y-1"
              >
                <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Labs &amp; Extras
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowLabs(false);
                    onSelectTab('shared');
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                >
                  <Users className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>Shared with me</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowLabs(false);
                    onSelectTab('profile');
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                >
                  <User className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>My Corner (Neocities)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowLabs(false);
                    onOpenIndieStudio();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>Custom Skins Studio</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Quiet Field Guide Popover */}
          <AnimatePresence>
            {showHelp && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className="absolute bottom-14 left-3 z-40 w-64 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-2xl text-xs text-[var(--text-secondary)] space-y-2"
              >
                <p className="font-editorial text-sm font-medium text-[var(--text-primary)]">
                  October Field Guide
                </p>
                <p>
                  Draft on your Desk, keep your Story Bible in a slide-over drawer with @mentions,
                  and visit the Commons to read books or explore October Island.
                </p>
                <div className="flex flex-col gap-1.5 pt-1">
                  {onOpenLegal && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowHelp(false);
                        onOpenLegal('terms');
                      }}
                      className="w-full py-1.5 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium transition-colors"
                    >
                      Safety, Child Protection &amp; Terms (India)
                    </button>
                  )}
                  <div className="flex items-center gap-2">
                    {onReplayOnboarding && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowHelp(false);
                          onReplayOnboarding();
                        }}
                        className="flex-1 py-1.5 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium transition-colors"
                      >
                        Welcome setup
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowHelp(false)}
                      className="flex-1 py-1.5 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium hover:opacity-90"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </aside>

      {/* Compact Mobile Bottom Navigation Bar — 3 Clear Pillars + Quick Write */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[var(--bg-sidebar)]/95 backdrop-blur border-t border-[var(--border-hairline)] flex items-center justify-around px-2"
      >
        <button
          type="button"
          onClick={() => onSelectTab('notebook')}
          className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 text-[10.5px] ${
            activeTab === 'notebook' || activeTab === 'shared'
              ? 'text-[var(--accent-primary)] font-semibold'
              : 'text-[var(--text-muted)]'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Desk</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('story-bible')}
          className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 text-[10.5px] ${
            activeTab === 'story-bible' ||
            activeTab === 'moodboard' ||
            activeTab === 'cards' ||
            activeTab === 'timeline'
              ? 'text-[var(--accent-primary)] font-semibold'
              : 'text-[var(--text-muted)]'
          }`}
        >
          <BookMarked className="w-4 h-4" />
          <span>Story Bible</span>
        </button>

        {onQuickCreatePage && (
          <button
            type="button"
            onClick={onQuickCreatePage}
            aria-label="Write new page"
            className="w-10 h-10 rounded-full bg-[var(--accent-primary)] text-[var(--accent-contrast)] flex items-center justify-center shadow-md"
          >
            <Plus className="w-5 h-5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => onSelectTab('commons')}
          className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 text-[10.5px] ${
            activeTab === 'commons' ||
            activeTab === 'feed' ||
            activeTab === 'forum' ||
            activeTab === 'island'
              ? 'text-[var(--accent-primary)] font-semibold'
              : 'text-[var(--text-muted)]'
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>Commons</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('settings')}
          className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 text-[10.5px] ${
            activeTab === 'settings' || activeTab === 'profile'
              ? 'text-[var(--accent-primary)] font-semibold'
              : 'text-[var(--text-muted)]'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Settings</span>
        </button>
      </nav>
    </>
  );
};
