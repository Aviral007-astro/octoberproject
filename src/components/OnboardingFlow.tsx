import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Flame,
  Moon,
  PenTool,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { AppTab, AppTheme, TermsAcceptanceRecord, UserProfile, WritingMood } from '../types';
import {
  CURRENT_TERMS_VERSION,
  SafetyVerdict,
  screenFieldsForSafety,
} from '../utils/safetyModeration';
import { LegalModalTab } from './LegalSafetyModal';
import { SafetyNoticeBanner } from './SafetyNoticeBanner';

export type OnboardingStartAction = 'create-draft' | 'enter-app' | 'join-bonfire-sprint';

export interface OnboardingResult {
  displayName: string;
  handle: string;
  pronouns: string;
  theme: AppTheme;
  defaultMood: WritingMood;
  action: OnboardingStartAction;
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

const TOUR_PILLARS = [
  {
    number: '01.',
    title: 'Write privately on your Desk',
    description:
      'Draft novels, diaries, letters, or essays in calm paper typography. Type @ mid-sentence to link characters and places from your World Story Bible, and preview any draft as a print-style Flipbook.',
  },
  {
    number: '02.',
    title: 'Share readable book links',
    description:
      'Keep drafts completely private, or publish a clean share link. Friends can highlight favorite lines and leave margin notes without creating an account.',
  },
  {
    number: '03.',
    title: 'Write together on October Island',
    description:
      'Step onto a live 3D autumn island whenever you want quiet company. Browse community books in the Grand Library or send a 1-click invite link to sit by the Bonfire for a 25-minute sprint.',
  },
];

/**
 * Thoughtful 2-step literary welcome guide that clearly explains how October works
 * (Desk, World, Share Links, Island) and lets new writers personalize their desk in seconds.
 */
export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  profile,
  onPreviewTheme,
  onComplete,
  onSkip,
  onOpenLegal,
  onImportFiles,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [displayName, setDisplayName] = useState(
    profile.displayName && profile.displayName !== 'Writer' ? profile.displayName : ''
  );
  const [theme, setTheme] = useState<AppTheme>(profile.theme || 'autumn-folio');
  const [startChoice, setStartChoice] = useState<OnboardingStartAction>('enter-app');
  const [draftTitle, setDraftTitle] = useState('');
  const [safetyAlert, setSafetyAlert] = useState<SafetyVerdict | null>(null);

  const previewAuthor = displayName.trim() || 'Your Name';
  const previewBookTitle =
    startChoice === 'create-draft' && draftTitle.trim()
      ? draftTitle.trim()
      : 'First Pages';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = displayName.trim() || 'Writer';
    const fieldsToCheck = [finalName];
    if (startChoice === 'create-draft' && draftTitle.trim()) {
      fieldsToCheck.push(draftTitle.trim());
    }
    const verdict = screenFieldsForSafety(fieldsToCheck, 'corner_profile');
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
      action: startChoice,
      draftTitle:
        startChoice === 'create-draft' ? draftTitle.trim() || 'Untitled Book' : undefined,
      landingTab: startChoice === 'join-bonfire-sprint' ? 'island' : 'notebook',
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
      data-onboarding-modal="true"
      role="dialog"
      aria-modal="true"
      aria-labelledby="october-onboarding-heading"
      className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.985 }}
        transition={{ duration: 0.18 }}
        className="relative w-full max-w-[660px] my-auto rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
      >
        {/* Top editorial progress strip */}
        <div className="px-7 sm:px-9 pt-6 pb-4 border-b border-[var(--border-hairline)]/65 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
            <span className="font-editorial text-base font-medium text-[var(--text-primary)] tracking-[-0.02em]">
              October
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-nums">Step {step} of 2</span>
          </div>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Skip welcome guide"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            <span>Skip</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {step === 1 ? (
          <div className="px-7 sm:px-9 py-7 space-y-7">
            <div className="space-y-2.5 max-w-xl">
              <h1
                id="october-onboarding-heading"
                className="font-editorial text-[28px] sm:text-[34px] font-medium tracking-[-0.025em] leading-[1.12] text-[var(--text-primary)] text-balance"
              >
                A quiet room to write, bind, and share your books.
              </h1>
              <p className="text-[14.5px] text-[var(--text-secondary)] leading-relaxed">
                October combines a distraction-free desk, clothbound reader links, and a shared
                autumn island for co-writing. Everything stays private on your desk until you
                choose to share it.
              </p>
            </div>

            <ol className="divide-y divide-[var(--border-hairline)]/55 border-y border-[var(--border-hairline)]/55">
              {TOUR_PILLARS.map((item) => (
                <li
                  key={item.number}
                  className="py-4 grid grid-cols-[2.25rem_1fr] gap-3 items-baseline"
                >
                  <span className="font-mono-nums text-xs font-medium text-[var(--accent-primary)]">
                    {item.number}
                  </span>
                  <div className="space-y-1">
                    <h2 className="font-editorial text-[16.5px] font-medium text-[var(--text-primary)] leading-snug">
                      {item.title}
                    </h2>
                    <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <p className="text-xs text-[var(--text-muted)]">
                No account required to write. Your drafts save locally right away.
              </p>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[6px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-sm font-medium hover:opacity-92 transition-opacity whitespace-nowrap"
              >
                <span>Set up your desk</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="px-7 sm:px-9 py-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
              <div className="flex-1 space-y-5 min-w-0">
                <div className="space-y-1.5">
                  <h1
                    id="october-onboarding-heading"
                    className="font-editorial text-[26px] sm:text-[30px] font-medium tracking-[-0.02em] leading-[1.15] text-[var(--text-primary)]"
                  >
                    Make the desk yours
                  </h1>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    Choose the name printed on your book covers and pick your room light. You can
                    change both anytime.
                  </p>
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
                    Pen name (optional)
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
                    Room light (also syncs October Island)
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setTheme('autumn-folio');
                        onPreviewTheme('autumn-folio');
                      }}
                      className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-[6px] border text-xs font-medium transition-colors whitespace-nowrap ${
                        theme === 'autumn-folio'
                          ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5 shrink-0" />
                      <span>Autumn Folio</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTheme('hearth-dusk');
                        onPreviewTheme('hearth-dusk');
                      }}
                      className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-[6px] border text-xs font-medium transition-colors whitespace-nowrap ${
                        theme === 'hearth-dusk'
                          ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5 shrink-0" />
                      <span>Hearth Dusk</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Live tactile clothbound bookplate preview */}
              <div className="hidden sm:flex flex-col items-center shrink-0 pt-1">
                <div
                  aria-hidden="true"
                  className="relative w-[124px] aspect-[2/3] rounded-l-[2px] rounded-r-[5px] bg-[#6D2B26] text-[#FAF5EC] p-4 flex flex-col justify-between shadow-lg overflow-hidden"
                >
                  <span className="absolute inset-y-0 left-0 w-[10px] bg-gradient-to-r from-black/28 via-black/8 to-transparent border-r border-white/10" />
                  <div className="relative pl-1.5 pt-1">
                    <div className="w-5 h-[1px] bg-[#D9B07E]/80 mb-2.5" />
                    <p className="font-editorial text-[14px] leading-[1.2] font-medium line-clamp-3 break-words">
                      {previewBookTitle}
                    </p>
                  </div>
                  <p className="relative pl-1.5 text-[10px] tracking-[0.06em] text-[#FAF5EC]/80 truncate">
                    {previewAuthor}
                  </p>
                </div>
                <span className="mt-2 text-[11px] text-[var(--text-muted)]">Cover preview</span>
              </div>
            </div>

            {/* Choose where to start */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-[var(--text-secondary)]">
                Where would you like to begin?
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      id: 'enter-app',
                      label: 'Explore my Desk',
                      sub: 'Open your shelf & starter guide',
                      icon: BookOpen,
                    },
                    {
                      id: 'create-draft',
                      label: 'Start a blank book',
                      sub: 'Open a fresh page right away',
                      icon: PenTool,
                    },
                    {
                      id: 'join-bonfire-sprint',
                      label: '25m Bonfire Sprint',
                      sub: 'Write live on October Island',
                      icon: Flame,
                    },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = startChoice === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStartChoice(opt.id)}
                      className={`text-left p-3 rounded-[6px] border transition-colors space-y-1 ${
                        active
                          ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]/85'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 hover:border-[var(--text-muted)]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                        <Icon className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                        <span>{opt.label}</span>
                      </div>
                      <p className="text-[11.5px] text-[var(--text-muted)] leading-snug">
                        {opt.sub}
                      </p>
                    </button>
                  );
                })}
              </div>

              {startChoice === 'create-draft' && (
                <div className="pt-1.5">
                  <label htmlFor="october-first-book-title" className="sr-only">
                    Working title for your first book
                  </label>
                  <input
                    id="october-first-book-title"
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="Working title (optional, e.g. Letters from Cedar Bay)"
                    className="w-full px-3.5 py-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm font-editorial text-[var(--text-primary)] placeholder:text-[var(--text-muted)] placeholder:font-sans focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-hairline)]/55">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                {onImportFiles && (
                  <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import draft</span>
                    <input
                      type="file"
                      multiple
                      accept=".docx,.md,.markdown,.txt,.html,.htm"
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          onImportFiles(e.target.files);
                          onSkip();
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                )}
                <button
                  type="button"
                  onClick={() => onOpenLegal('terms')}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-2"
                >
                  Terms &amp; privacy
                </button>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[6px] bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-sm font-medium hover:opacity-92 transition-opacity whitespace-nowrap"
              >
                <span>
                  {startChoice === 'join-bonfire-sprint'
                    ? 'Join Bonfire Sprint'
                    : startChoice === 'create-draft'
                      ? 'Open blank book'
                      : 'Enter October'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
};
