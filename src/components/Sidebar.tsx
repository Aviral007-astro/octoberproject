import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Calendar,
  Check,
  Cloud,
  CloudOff,
  Compass,
  HeartHandshake,
  HelpCircle,
  Home,
  LayoutGrid,
  Loader2,
  LogIn,
  LogOut,
  Paintbrush,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  TreePine,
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

const CORE_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'notebook', label: 'My Desk', icon: Home },
  { id: 'feed', label: 'Library', icon: Compass },
  { id: 'island', label: 'Island', icon: TreePine },
  { id: 'forum', label: 'Reading Circle', icon: HeartHandshake },
  { id: 'profile', label: 'My Corner', icon: User },
];

const STUDIO_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'moodboard', label: 'Story Outline', icon: LayoutGrid },
  { id: 'cards', label: 'Story Wiki', icon: BookOpen },
  { id: 'timeline', label: 'Timeline', icon: Calendar },
  { id: 'shared', label: 'Shared with me', icon: Users },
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
  workspaceMode = 'simple',
  onChangeWorkspaceMode,
  syncStatus,
  onRetrySync,
  unreadInboxCount = 0,
  onOpenInbox,
}) => {
  const isStudioTab = STUDIO_ITEMS.some((i) => i.id === activeTab);
  const showAdvanced = workspaceMode === 'advanced' || isStudioTab;
  const [showHelp, setShowHelp] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);

  const themes: { id: AppTheme; label: string; swatch: string }[] = [
    { id: 'obsidian', label: 'Obsidian', swatch: '#141416' },
    { id: 'espresso', label: 'Espresso', swatch: '#221A16' },
    { id: 'velvet', label: 'Burgundy', swatch: '#21171C' },
    { id: 'matcha', label: 'Matcha Ink', swatch: '#151B17' },
    { id: 'twilight', label: 'Twilight', swatch: '#161822' },
    { id: 'paper', label: 'Warm Paper', swatch: '#F8F6F1' },
    { id: 'sepia', label: 'Sepia Folio', swatch: '#F3EAD6' },
    { id: 'nordic', label: 'Nordic Frost', swatch: '#F2F5F8' },
  ];

  const renderSaveIndicator = () => {
    const st = syncStatus?.status || (isOnline ? (isSignedIn ? 'synced' : 'saved-local') : 'offline');
    if (st === 'saving') {
      return (
        <span className="inline-flex items-center gap-1 text-[10.5px] text-[var(--text-muted)]">
          <Loader2 className="w-3 h-3 animate-spin text-[var(--ink-warm)]" /> Saving…
        </span>
      );
    }
    if (st === 'sync-failed') {
      return (
        <span className="inline-flex items-center gap-1 text-[10.5px] text-rose-400">
          <AlertTriangle className="w-3 h-3" /> Sync failed
          {onRetrySync && (
            <button
              type="button"
              onClick={onRetrySync}
              className="underline ml-1 hover:text-rose-300"
            >
              Retry
            </button>
          )}
        </span>
      );
    }
    if (st === 'offline' || !isOnline) {
      return (
        <span className="inline-flex items-center gap-1 text-[10.5px] text-amber-400">
          <CloudOff className="w-3 h-3" /> Offline · Saved locally
        </span>
      );
    }
    if (isSignedIn && st === 'synced') {
      return (
        <span className="inline-flex items-center gap-1 text-[10.5px] text-emerald-400/90">
          <Cloud className="w-3 h-3" /> Synced
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[10.5px] text-[var(--text-muted)]">
        <Check className="w-3 h-3" /> Saved locally
      </span>
    );
  };

  const renderNavBtn = (
    item: {
      id: AppTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
    },
    subtle = false
  ) => {
    const Icon = item.icon;
    const active = activeTab === item.id;
    return (
      <button
        key={item.id}
        onClick={() => onSelectTab(item.id)}
        title={item.label}
        className={`relative flex items-center gap-3 px-3 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
          subtle ? 'text-[13px]' : 'text-[13.5px] font-medium'
        } ${
          active
            ? 'text-[var(--text-primary)] font-medium'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/45'
        }`}
      >
        {active && (
          <motion.span
            layoutId="october-sidebar-pill"
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="absolute inset-0 rounded-lg bg-[var(--bg-elevated)]/80"
          />
        )}
        <Icon
          className={`relative z-10 w-4 h-4 shrink-0 ${
            active ? 'text-[var(--ink-warm)]' : 'opacity-75'
          }`}
        />
        {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
      </button>
    );
  };

  return (
    <>
      <aside
        data-protected-shell="true"
        className={`hidden md:flex h-full shrink-0 ${
          sidebarPosition === 'right' ? 'border-l' : 'border-r'
        } border-[var(--border-hairline)]/40 bg-[var(--bg-sidebar)] flex-col justify-between transition-[width] duration-200 select-none ${
          collapsed ? 'w-[64px]' : 'w-[232px]'
        }`}
      >
        <div className="p-3.5 flex flex-col gap-5 overflow-y-auto">
          {/* Editorial Brand Row */}
          <div className="flex items-center justify-between px-1.5 pt-1">
            {!collapsed && (
              <button
                onClick={() => onSelectTab('notebook')}
                className="flex items-center gap-2 text-[var(--text-primary)] whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity"
              >
                <SketchOctopusEmblem className="w-5 h-5 text-[var(--text-primary)]" />
                <span className="font-editorial text-[20px] font-medium tracking-tight">
                  October
                </span>
              </button>
            )}
            <button
              onClick={onToggleCollapse}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60 transition-colors shrink-0"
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
              className={`flex items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium text-[13px] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 ${
                collapsed ? 'p-2' : 'px-3.5 py-2.5'
              }`}
            >
              <Plus className="w-4 h-4 shrink-0" />
              {!collapsed && <span>Write</span>}
            </button>
          )}

          {/* Core 4 Simple Workspace Pillars */}
          <nav className="flex flex-col gap-1" aria-label="Primary">
            {CORE_ITEMS.map((item) => renderNavBtn(item))}
          </nav>

          {/* Progressive Disclosure: Simple Workspace vs Advanced Studio */}
          {!collapsed && onChangeWorkspaceMode && (
            <div className="px-1">
              <div className="grid grid-cols-2 p-0.5 rounded-lg bg-[var(--bg-elevated)]/60 border border-[var(--border-hairline)]/40 text-[11px]">
                <button
                  type="button"
                  onClick={() => onChangeWorkspaceMode('simple')}
                  className={`py-1 rounded-md font-medium transition-colors ${
                    workspaceMode === 'simple'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Simple
                </button>
                <button
                  type="button"
                  onClick={() => onChangeWorkspaceMode('advanced')}
                  className={`py-1 rounded-md font-medium transition-colors ${
                    workspaceMode === 'advanced'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Studio
                </button>
              </div>
            </div>
          )}

          {showAdvanced && (
            <div className="space-y-1">
              {!collapsed && (
                <div className="px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Advanced Studio
                </div>
              )}
              <nav className="flex flex-col gap-0.5" aria-label="Advanced Studio">
                {STUDIO_ITEMS.map((item) => renderNavBtn(item, true))}
              </nav>
            </div>
          )}

          {/* Quiet Utility Links: Inbox, Optional Opt-in AI Helper, Settings */}
          <div className="pt-2 border-t border-[var(--border-hairline)]/40 flex flex-col gap-0.5">
            {onOpenInbox && (
              <button
                type="button"
                onClick={onOpenInbox}
                title="Little things that happened"
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/45 transition-colors whitespace-nowrap shrink-0"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Bell className="w-4 h-4 shrink-0 opacity-80" />
                  {!collapsed && <span className="truncate">Inbox</span>}
                </span>
                {unreadInboxCount > 0 && (
                  <span className="text-[11px] font-medium text-[var(--ink-warm)] tabular-nums shrink-0">
                    {unreadInboxCount}
                  </span>
                )}
              </button>
            )}

            {/* AI Helper is strictly opt-in (off by default in Settings) */}
            {profile.aiHelperEnabled && (
              <button
                type="button"
                onClick={onOpenOctoberAi}
                title="Optional Writing Helper (No Ghostwriting)"
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/45 transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4 text-[var(--ink-warm)] shrink-0 opacity-85" />
                {!collapsed && <span className="truncate">Writing Helper</span>}
              </button>
            )}

            {renderNavBtn({ id: 'settings', label: 'Settings', icon: Settings }, true)}
          </div>
        </div>

        {/* Footer with Honest Save Status + Account */}
        <div className="p-3 border-t border-[var(--border-hairline)]/40 flex flex-col gap-2 relative">
          {!collapsed && syncStatus?.storageWarning && (
            <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/35 text-[10.5px] text-amber-200 leading-snug">
              {syncStatus.storageWarning}
            </div>
          )}

          {!collapsed && <PWAInstallButton />}

          {!collapsed && (
            <div className="flex items-center justify-between gap-2 px-1.5 py-1 rounded-lg hover:bg-[var(--bg-elevated)]/35 transition-colors">
              <div className="flex items-center gap-2 min-w-0">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.displayName || 'Writer avatar'}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover shrink-0 border border-[var(--border-hairline)]"
                  />
                ) : (
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 text-[#141416]"
                    style={{ backgroundColor: profile.avatarColor || '#D4A359' }}
                  >
                    {(profile.displayName || 'W').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {profile.displayName}
                  </p>
                  <div className="truncate">{renderSaveIndicator()}</div>
                </div>
              </div>
              {isSignedIn ? (
                <div className="flex items-center gap-0.5 shrink-0">
                  {syncStatus?.status === 'sync-failed' && onRetrySync && (
                    <button
                      onClick={onRetrySync}
                      title="Retry cloud sync"
                      className="p-1 rounded-md text-rose-400 hover:bg-[var(--bg-elevated)]"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={onSignOut}
                    title="Sign out"
                    className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={onSignIn}
                  title="Sign in with Google for cloud sync"
                  className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-[var(--ink-warm)] hover:bg-[var(--bg-elevated)] transition-colors shrink-0"
                >
                  <LogIn className="w-3 h-3" />
                  <span>Sync</span>
                </button>
              )}
            </div>
          )}

          <div
            className={`flex items-center ${
              collapsed ? 'flex-col gap-1.5' : 'justify-between px-1'
            }`}
          >
            <button
              onClick={() => {
                setShowHelp((v) => !v);
                setShowThemePicker(false);
              }}
              title="Writing guide"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60 transition-colors"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                setShowHelp(false);
                setShowThemePicker(false);
                onOpenIndieStudio();
              }}
              title="Customize Look & Skins"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--ink-warm)] hover:bg-[var(--bg-elevated)]/60 transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                setShowThemePicker((v) => !v);
                setShowHelp(false);
              }}
              title="Switch theme"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60 transition-colors"
            >
              <Paintbrush className="w-4 h-4" />
            </button>
          </div>

          <AnimatePresence>
            {showThemePicker && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className="absolute bottom-14 left-3 z-40 w-64 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 shadow-2xl"
              >
                <p className="px-2 py-1 text-xs font-medium text-[var(--text-muted)]">Appearance</p>
                <div className="mt-1 grid grid-cols-2 gap-1">
                  {themes.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        onChangeTheme(t.id);
                        setShowThemePicker(false);
                      }}
                      className={`flex items-center justify-between px-2 py-2 rounded-lg text-xs font-medium transition-colors ${
                        theme === t.id
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full border border-[var(--border-hairline)] shrink-0"
                          style={{ backgroundColor: t.swatch }}
                        />
                        <span className="truncate">{t.label}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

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
                  Stay in Simple mode for calm writing, or switch to Studio mode whenever you want
                  outlines, timelines, and story wikis.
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

      {/* Compact Mobile Bottom Navigation Bar (<= 56px, well under 15% mobile viewport cap) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[var(--bg-sidebar)]/95 backdrop-blur border-t border-[var(--border-hairline)]/60 flex items-center justify-around px-1"
      >
        <button
          type="button"
          onClick={() => onSelectTab('notebook')}
          className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[10px] ${
            activeTab === 'notebook' ? 'text-[var(--ink-warm)] font-medium' : 'text-[var(--text-muted)]'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Desk</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('feed')}
          className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[10px] ${
            activeTab === 'feed' ? 'text-[var(--ink-warm)] font-medium' : 'text-[var(--text-muted)]'
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>Library</span>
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
          onClick={() => onSelectTab('island')}
          className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[10px] ${
            activeTab === 'island' ? 'text-[var(--ink-warm)] font-medium' : 'text-[var(--text-muted)]'
          }`}
        >
          <TreePine className="w-4 h-4" />
          <span>Island</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('forum')}
          className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[10px] ${
            activeTab === 'forum' ? 'text-[var(--ink-warm)] font-medium' : 'text-[var(--text-muted)]'
          }`}
        >
          <HeartHandshake className="w-4 h-4" />
          <span>Circle</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('profile')}
          className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[10px] ${
            activeTab === 'profile' || activeTab === 'settings'
              ? 'text-[var(--ink-warm)] font-medium'
              : 'text-[var(--text-muted)]'
          }`}
        >
          <User className="w-4 h-4" />
          <span>Corner</span>
        </button>
      </nav>
    </>
  );
};
