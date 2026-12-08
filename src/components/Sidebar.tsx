import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Compass,
  HelpCircle,
  Home,
  LayoutGrid,
  LogIn,
  LogOut,
  MessageSquare,
  Paintbrush,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  SlidersHorizontal,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { AppTab, AppTheme, UserProfile } from '../types';
import { SketchOctopusEmblem } from './HandIllustrations';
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
}

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'notebook', label: 'Notebook', icon: Home },
  { id: 'shared', label: 'Shared w/ me', icon: Users },
  { id: 'feed', label: 'Public Feed', icon: Compass },
];

const SECONDARY_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'forum', label: 'Forum', icon: MessageSquare },
  { id: 'moodboard', label: 'Moodboard', icon: LayoutGrid },
  { id: 'cards', label: 'Cards', icon: BookOpen },
];

const ACCOUNT_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'settings', label: 'Settings', icon: Settings },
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
}) => {
  const [showHelp, setShowHelp] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);

  const themes: { id: AppTheme; label: string; swatch: string }[] = [
    { id: 'obsidian', label: 'Obsidian', swatch: '#141416' },
    { id: 'paper', label: 'Warm Paper', swatch: '#F8F6F1' },
    { id: 'matcha', label: 'Matcha Ink', swatch: '#151B17' },
    { id: 'twilight', label: 'Twilight', swatch: '#161822' },
  ];

  const renderNavBtn = (item: {
    id: AppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }) => {
    const Icon = item.icon;
    const active = activeTab === item.id;
    return (
      <button
        key={item.id}
        onClick={() => onSelectTab(item.id)}
        title={item.label}
        className={`relative flex items-center gap-3 px-3 py-2 rounded-lg text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
          active
            ? 'text-[var(--text-primary)]'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/50'
        }`}
      >
        {active && (
          <motion.span
            layoutId="october-sidebar-pill"
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="absolute inset-0 rounded-lg bg-[var(--bg-elevated)]/85"
          />
        )}
        <Icon
          className={`relative z-10 w-4 h-4 shrink-0 ${
            active ? 'text-[var(--ink-warm)]' : ''
          }`}
        />
        {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
      </button>
    );
  };

  return (
    <aside
      data-protected-shell="true"
      className={`h-full shrink-0 ${
        sidebarPosition === 'right' ? 'border-l' : 'border-r'
      } border-[var(--border-hairline)]/45 bg-[var(--bg-sidebar)] flex flex-col justify-between transition-[width] duration-200 select-none ${
        collapsed ? 'w-[68px]' : 'w-[236px]'
      }`}
    >
      <div className="p-3 flex flex-col gap-5 overflow-y-auto">
        {/* Hand-illustrated Brand Row matching Ellipsus cleanliness */}
        <div className="flex items-center justify-between px-1.5 pt-1">
          {!collapsed && (
            <button
              onClick={() => onSelectTab('notebook')}
              className="flex items-center gap-2 text-[var(--text-primary)] whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity"
            >
              <SketchOctopusEmblem className="w-6 h-6 text-[var(--text-primary)]" />
              <span className="font-editorial text-[21px] font-medium tracking-tight">
                October
              </span>
            </button>
          )}
          <button
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors shrink-0"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Primary Nav */}
        <nav className="flex flex-col gap-1" aria-label="Primary">
          {NAV_ITEMS.map(renderNavBtn)}
        </nav>

        <div className="h-px bg-[var(--border-hairline)] mx-2" />

        {/* Creative Spaces: Forum, Moodboard, Cards */}
        <nav className="flex flex-col gap-1" aria-label="Spaces">
          {SECONDARY_ITEMS.map(renderNavBtn)}
        </nav>

        <div className="h-px bg-[var(--border-hairline)] mx-2" />

        {/* Profile & Settings */}
        <nav className="flex flex-col gap-1" aria-label="Account">
          {ACCOUNT_ITEMS.map(renderNavBtn)}
        </nav>

        <button
          type="button"
          onClick={onOpenOctoberAi}
          title="October AI — Thinking, Search & Visual Art"
          className="mt-1 flex items-center gap-2.5 px-3 py-2 rounded-lg border border-[var(--ink-warm)]/35 bg-[var(--ink-warm)]/10 text-[13px] font-medium text-[var(--text-primary)] hover:border-[var(--ink-warm)] transition-colors whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-4 h-4 text-[var(--ink-warm)] shrink-0" />
          {!collapsed && <span className="truncate">October AI</span>}
        </button>
      </div>

      {/* Bottom Controls: Auth, PWA, Help, Indie Studio, Appearance */}
      <div className="p-3 border-t border-[var(--border-hairline)]/45 flex flex-col gap-2.5 relative">
        {!collapsed && <PWAInstallButton />}

        {!collapsed && (
          <div className="flex items-center justify-between gap-2 px-1.5 py-1.5 rounded-lg hover:bg-[var(--bg-elevated)]/40 transition-colors">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 text-[#141416]"
                style={{ backgroundColor: profile.avatarColor || '#D4A359' }}
              >
                {(profile.displayName || 'W').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                  {profile.displayName}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  {isSignedIn ? (isOnline ? 'Synced' : 'Cached offline') : 'Local offline'}
                </p>
              </div>
            </div>
            {isSignedIn ? (
              <button
                onClick={onSignOut}
                title="Sign out"
                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={onSignIn}
                title="Sign in with Google for cloud sync"
                className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity shrink-0"
              >
                <LogIn className="w-3 h-3" />
                <span>Sync</span>
              </button>
            )}
          </div>
        )}

        <div className={`flex items-center ${collapsed ? 'flex-col gap-2' : 'justify-between px-1'}`}>
          <button
            onClick={() => {
              setShowHelp((v) => !v);
              setShowThemePicker(false);
            }}
            title="Writing shortcuts & guide"
            className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              setShowHelp(false);
              setShowThemePicker(false);
              onOpenIndieStudio();
            }}
            title="Customize Notebook Layout & CSS (Indie-Web Studio)"
            className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--ink-warm)] hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              setShowThemePicker((v) => !v);
              setShowHelp(false);
            }}
            title="Switch theme"
            className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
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
              className="absolute bottom-14 left-3 z-40 w-52 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 shadow-2xl"
            >
              <p className="px-2 py-1 text-xs font-medium text-[var(--text-muted)]">Studio Appearance</p>
              <div className="mt-1 flex flex-col gap-1">
                {themes.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      onChangeTheme(t.id);
                      setShowThemePicker(false);
                    }}
                    className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                      theme === t.id
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-[var(--border-hairline)]"
                        style={{ backgroundColor: t.swatch }}
                      />
                      {t.label}
                    </span>
                    {theme === t.id && <Sparkles className="w-3 h-3 text-[var(--ink-warm)]" />}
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
              <p>Switch writing moods anytime inside any doc: Casual, Diary, Letter, Novel, or Zine.</p>
              <p>Highlight text in the editor to drop Google Docs–style comments, or open Flipbook to annotate with your Reading Circle.</p>
              <button
                onClick={() => setShowHelp(false)}
                className="w-full mt-1 py-1.5 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium hover:opacity-90"
              >
                Close
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </aside>
  );
};
