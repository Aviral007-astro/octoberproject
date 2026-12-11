import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Moon, Sun, X } from 'lucide-react';
import { AppTab, AppTheme, TermsAcceptanceRecord, UserProfile, WritingMood } from '../types';
import {
  CURRENT_TERMS_VERSION,
  SafetyVerdict,
  screenFieldsForSafety,
} from '../utils/safetyModeration';
import { LegalModalTab } from './LegalSafetyModal';
import { SafetyNoticeBanner } from './SafetyNoticeBanner';

export interface OnboardingResult {
  displayName: string;
  handle: string;
  pronouns: string;
  theme: AppTheme;
  defaultMood: WritingMood;
  action: 'create-draft' | 'enter-app';
  draftTitle?: string;
  landingTab: AppTab;
  termsAcceptance: TermsAcceptanceRecord;
}

interface OnboardingFlowProps {
  profile: UserProfile;
  onPreviewTheme: (theme: AppTheme) => void;
  onComplete: (result: OnboardingResult) => void;
  onSkip: () => void;
  onOpenLegal: (tab?: LegalModalTab) => void;
  onImportFiles?: (files: FileList) => void;
}

function makeHandle(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20);
  return cleaned || 'october_writer';
}

/**
 * Single-step Ellipsus-inspired pen name setup modal.
 * First-time visitors land straight on their Desk; this opens only when requested from the menu.
 */
export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  profile,
  onPreviewTheme,
  onComplete,
  onSkip,
  onOpenLegal,
}) => {
  const [displayName, setDisplayName] = useState(
    profile.displayName && profile.displayName !== 'Writer' ? profile.displayName : ''
  );
  const [theme, setTheme] = useState<AppTheme>(profile.theme || 'autumn-folio');
  const [safetyAlert, setSafetyAlert] = useState<SafetyVerdict | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = displayName.trim() || 'Writer';
    const verdict = screenFieldsForSafety([finalName], 'corner_profile');
    if (!verdict.allowed) {
      setSafetyAlert(verdict);
      return;
    }

    onComplete({
      displayName: finalName,
      handle: makeHandle(finalName),
      pronouns: profile.pronouns || '',
      theme,
      defaultMood: profile.defaultMood || 'novel',
      action: 'enter-app',
      landingTab: 'notebook',
      termsAcceptance: {
        version: CURRENT_TERMS_VERSION,
        acceptedAt: Date.now(),
        ageConfirmed: '18-plus',
      },
    });
  };

  return (
    <div
      data-protected-shell="true"
      className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <motion.form
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18 }}
        onSubmit={handleSubmit}
        className="relative w-full max-w-md rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl p-7 space-y-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
              October
            </p>
            <h1 className="font-editorial text-2xl font-medium tracking-[-0.02em] text-[var(--text-primary)]">
              Set your pen name
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              This appears on your book covers and shared links. Everything stays private until you share it.
            </p>
          </div>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Close"
            className="p-1.5 rounded-[5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {safetyAlert && (
          <SafetyNoticeBanner
            verdict={safetyAlert}
            onDismiss={() => setSafetyAlert(null)}
            onOpenLegal={(tab) => onOpenLegal(tab || 'terms')}
          />
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="october-pen-name-input"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Your pen name
          </label>
          <input
            id="october-pen-name-input"
            type="text"
            value={displayName}
            onChange={(e) => {
              setDisplayName(e.target.value);
              setSafetyAlert(null);
            }}
            placeholder="e.g. Clara, M. Vance, or leave blank"
            autoFocus
            className="w-full px-3.5 py-2.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[var(--text-secondary)]">
            Room light
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setTheme('autumn-folio');
                onPreviewTheme('autumn-folio');
              }}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-[6px] border text-xs font-medium transition-colors ${
                theme === 'autumn-folio'
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Autumn Folio
            </button>
            <button
              type="button"
              onClick={() => {
                setTheme('hearth-dusk');
                onPreviewTheme('hearth-dusk');
              }}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-[6px] border text-xs font-medium transition-colors ${
                theme === 'hearth-dusk'
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              Hearth Dusk
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => onOpenLegal('terms')}
            className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-2"
          >
            Terms &amp; privacy
          </button>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[6px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-sm font-medium hover:opacity-92 transition-opacity"
          >
            <span>Start writing</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </motion.form>
    </div>
  );
};
