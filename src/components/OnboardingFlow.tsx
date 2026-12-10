import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Feather,
  NotebookPen,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import deskHeroImg from '../assets/images/october_desk_hero_1796757093539.jpg';
import { AppTab, AppTheme, TermsAcceptanceRecord, UserProfile, WritingMood } from '../types';
import {
  CURRENT_TERMS_VERSION,
  SafetyVerdict,
  screenFieldsForSafety,
} from '../utils/safetyModeration';
import { SketchOctopusEmblem } from './HandIllustrations';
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

type IntentChoiceId = 'write' | 'little-book' | 'inspiration';

const INTENT_OPTIONS: {
  id: IntentChoiceId;
  title: string;
  subtitle: string;
  mood: WritingMood;
  landingTab: AppTab;
  action: 'create-draft' | 'enter-app';
  draftPlaceholder: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'write',
    title: 'Write something',
    subtitle: 'Open a calm, private blank page right now—no account required.',
    mood: 'casual',
    landingTab: 'notebook',
    action: 'create-draft',
    draftPlaceholder: 'Untitled Afternoon Note',
    icon: NotebookPen,
  },
  {
    id: 'little-book',
    title: 'Make a little book',
    subtitle: 'Start a chapbook, zine, or multi-chapter novel with your own cover.',
    mood: 'novel',
    landingTab: 'notebook',
    action: 'create-draft',
    draftPlaceholder: 'Chapter One — A Quiet Beginning',
    icon: BookOpen,
  },
  {
    id: 'inspiration',
    title: 'Find inspiration',
    subtitle: 'Browse The October Library, public Thought Trees, and cozy writing circles.',
    mood: 'casual',
    landingTab: 'feed',
    action: 'enter-app',
    draftPlaceholder: 'Notes from the Library',
    icon: Compass,
  },
];

const ROOM_OPTIONS: {
  id: AppTheme;
  label: string;
  bg: string;
  ink: string;
  accent: string;
}[] = [
  { id: 'paper', label: 'Warm Paper', bg: '#F8F6F1', ink: '#1E1B18', accent: '#A86428' },
  { id: 'obsidian', label: 'Obsidian Night', bg: '#141416', ink: '#F3F1EC', accent: '#D4A359' },
  { id: 'sepia', label: 'Sepia Folio', bg: '#F3EAD6', ink: '#2A2118', accent: '#9E5B2A' },
  { id: 'matcha', label: 'Matcha Ink', bg: '#151B17', ink: '#EDF2EC', accent: '#93B88C' },
];

function buildSafeHandle(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '')
    .slice(0, 24);
  return cleaned.length >= 2 ? cleaned : 'october_writer';
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  profile,
  onPreviewTheme,
  onComplete,
  onSkip,
  onOpenLegal,
  onImportFiles,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [intentId, setIntentId] = useState<IntentChoiceId>('write');
  const [displayName, setDisplayName] = useState(
    profile.displayName && profile.displayName !== 'Writer' ? profile.displayName : ''
  );
  const [draftTitle, setDraftTitle] = useState('');
  const [selectedTheme, setSelectedTheme] = useState<AppTheme>(profile.theme || 'paper');
  const [ageConfirmed, setAgeConfirmed] = useState<'18-plus' | 'minor-with-guardian-consent'>(
    profile.termsAcceptance?.ageConfirmed || '18-plus'
  );
  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(
    Boolean(profile.termsAcceptance?.version === CURRENT_TERMS_VERSION)
  );
  const [termsError, setTermsError] = useState('');
  const [safetyBlock, setSafetyBlock] = useState<SafetyVerdict | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedIntent = useMemo(
    () => INTENT_OPTIONS.find((o) => o.id === intentId) || INTENT_OPTIONS[0],
    [intentId]
  );

  const effectiveDisplayName = displayName.trim() || profile.displayName || 'Quiet Writer';
  const effectiveHandle = buildSafeHandle(displayName.trim() || profile.handle || 'october_writer');

  const handleSelectTheme = (theme: AppTheme) => {
    setSelectedTheme(theme);
    onPreviewTheme(theme);
  };

  const finishOnboarding = (overrideAction?: 'create-draft' | 'enter-app') => {
    setTermsError('');
    setSafetyBlock(null);
    if (!acceptedTerms) {
      setTermsError(
        'Please confirm the Terms of Service and Community Safety guidelines to continue.'
      );
      return;
    }

    const action = overrideAction || selectedIntent.action;
    const titleToCheck = action === 'create-draft' ? draftTitle.trim() : '';
    const verdict = screenFieldsForSafety(
      [effectiveDisplayName, effectiveHandle, titleToCheck],
      'corner_profile'
    );
    if (!verdict.allowed) {
      setSafetyBlock(verdict);
      return;
    }

    onComplete({
      displayName: effectiveDisplayName.slice(0, 60),
      handle: effectiveHandle,
      pronouns: profile.pronouns || '',
      theme: selectedTheme,
      defaultMood: selectedIntent.mood,
      action,
      draftTitle:
        action === 'create-draft'
          ? (draftTitle.trim() || selectedIntent.draftPlaceholder).slice(0, 120)
          : undefined,
      landingTab: selectedIntent.landingTab,
      termsAcceptance: {
        version: CURRENT_TERMS_VERSION,
        acceptedAt: Date.now(),
        ageConfirmed,
      },
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      data-protected-shell="true"
      className="fixed inset-0 z-[70] bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col overflow-y-auto"
    >
      <header className="w-full max-w-[920px] mx-auto px-6 sm:px-10 pt-6 pb-3 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2.5 text-[var(--text-primary)]">
          <SketchOctopusEmblem className="w-5 h-5 text-[var(--text-primary)]" />
          <span className="font-editorial text-[20px] font-medium tracking-tight">October</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
            Step {step} of 2
          </span>
          <button
            type="button"
            onClick={onSkip}
            className="text-[13px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
          >
            Skip straight to desk
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 sm:px-10 py-6 sm:py-10">
        <div className="w-full max-w-[600px]">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.section
                key="step-1"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-7"
              >
                <div className="space-y-4">
                  <div className="aspect-[16/7.5] w-full rounded-2xl overflow-hidden border border-[var(--border-hairline)]/70 bg-[var(--bg-surface)]">
                    <img
                      src={deskHeroImg}
                      alt="Sunlit autumn writer's desk with an open notebook, fountain pen, and warm cup of tea"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="space-y-2">
                    <h1 className="font-editorial text-[32px] sm:text-[38px] leading-[1.12] font-medium tracking-tight text-[var(--text-primary)]">
                      What would you like to do today?
                    </h1>
                    <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
                      Everything starts privately on your device. Sign in only when you want cloud
                      sync, publishing, or community circles.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {INTENT_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    const active = intentId === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          setIntentId(option.id);
                          setStep(2);
                        }}
                        className={`text-left p-4 rounded-xl border transition-all flex flex-col justify-between gap-3.5 ${
                          active
                            ? 'bg-[var(--bg-surface)] border-[var(--ink-warm)] shadow-sm'
                            : 'bg-[var(--bg-surface)]/55 border-[var(--border-hairline)] hover:border-[var(--text-muted)]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Icon
                            className={`w-4 h-4 ${
                              active ? 'text-[var(--ink-warm)]' : 'text-[var(--text-muted)]'
                            }`}
                          />
                          <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-[14.5px] font-medium text-[var(--text-primary)]">
                            {option.title}
                          </p>
                          <p className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
                            {option.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {onImportFiles && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-hairline)]/60">
                    <span className="text-[12.5px] text-[var(--text-muted)]">
                      Already writing in Word, Google Docs, or Markdown?
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept=".docx,.md,.markdown,.html,.htm,.txt"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          onImportFiles(e.target.files);
                          onSkip();
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--ink-warm)] whitespace-nowrap shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5 text-[var(--ink-warm)]" />
                      <span>Import manuscript (.docx, .md, .txt)</span>
                    </button>
                  </div>
                )}
              </motion.section>
            )}

            {step === 2 && (
              <motion.section
                key="step-2"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-[var(--ink-warm)]">
                    {selectedIntent.title}
                  </p>
                  <h2 className="font-editorial text-[30px] sm:text-[34px] leading-[1.14] font-medium tracking-tight text-[var(--text-primary)]">
                    Set up your writing room.
                  </h2>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    finishOnboarding();
                  }}
                  className="space-y-5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="onboarding-pen-name"
                        className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1.5"
                      >
                        Name or pen name (optional)
                      </label>
                      <input
                        id="onboarding-pen-name"
                        type="text"
                        autoFocus
                        maxLength={60}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Quiet Writer"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--ink-warm)]"
                      />
                    </div>

                    {selectedIntent.action === 'create-draft' && (
                      <div>
                        <label
                          htmlFor="onboarding-draft-title"
                          className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1.5"
                        >
                          Working title (optional)
                        </label>
                        <input
                          id="onboarding-draft-title"
                          type="text"
                          maxLength={120}
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          placeholder={selectedIntent.draftPlaceholder}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--ink-warm)]"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <span className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                      Room lighting (click to preview)
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {ROOM_OPTIONS.map((room) => {
                        const active = selectedTheme === room.id;
                        return (
                          <button
                            key={room.id}
                            type="button"
                            onClick={() => handleSelectTheme(room.id)}
                            className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                              active
                                ? 'border-[var(--ink-warm)] bg-[var(--bg-surface)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]/50'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-4 h-4 rounded-full border border-black/20 shrink-0"
                                style={{ backgroundColor: room.bg }}
                              />
                              <span className="text-xs text-[var(--text-primary)] truncate">
                                {room.label}
                              </span>
                            </div>
                            {active && <Check className="w-3.5 h-3.5 text-[var(--ink-warm)] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-3">
                    <div className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--text-primary)]">
                      <ShieldCheck className="w-4 h-4 text-[var(--ink-warm)] shrink-0" />
                      <span>Safe Community &amp; Age Confirmation</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px]">
                      <button
                        type="button"
                        onClick={() => setAgeConfirmed('18-plus')}
                        className={`text-left px-3 py-2 rounded-lg border transition-colors ${
                          ageConfirmed === '18-plus'
                            ? 'border-[var(--ink-warm)] bg-[var(--bg-canvas)] text-[var(--text-primary)] font-medium'
                            : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                        }`}
                      >
                        I am 18 years or older
                      </button>
                      <button
                        type="button"
                        onClick={() => setAgeConfirmed('minor-with-guardian-consent')}
                        className={`text-left px-3 py-2 rounded-lg border transition-colors ${
                          ageConfirmed === 'minor-with-guardian-consent'
                            ? 'border-[var(--ink-warm)] bg-[var(--bg-canvas)] text-[var(--text-primary)] font-medium'
                            : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                        }`}
                      >
                        Under 18 (with parent/guardian consent)
                      </button>
                    </div>

                    <label className="flex items-start gap-2.5 cursor-pointer text-[12px] leading-relaxed text-[var(--text-secondary)]">
                      <input
                        type="checkbox"
                        checked={acceptedTerms}
                        onChange={(e) => {
                          setAcceptedTerms(e.target.checked);
                          if (e.target.checked) setTermsError('');
                        }}
                        className="mt-1 accent-[var(--ink-warm)] rounded shrink-0"
                      />
                      <span>
                        I agree to October&apos;s{' '}
                        <button
                          type="button"
                          onClick={() => onOpenLegal('terms')}
                          className="underline text-[var(--text-primary)] hover:text-[var(--ink-warm)]"
                        >
                          Terms of Service (India)
                        </button>{' '}
                        and{' '}
                        <button
                          type="button"
                          onClick={() => onOpenLegal('child-safety')}
                          className="underline text-[var(--text-primary)] hover:text-[var(--ink-warm)]"
                        >
                          Child Safety &amp; Anti-Grooming Policy
                        </button>
                        .
                      </span>
                    </label>
                    {termsError && <p className="text-[12px] text-[#C85A53]">{termsError}</p>}
                  </div>

                  <SafetyNoticeBanner
                    verdict={safetyBlock}
                    onDismiss={() => setSafetyBlock(null)}
                    onOpenLegal={onOpenLegal}
                  />

                  <div className="flex items-center justify-between gap-4 pt-1">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex items-center gap-1.5 text-[13.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Back</span>
                    </button>

                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--text-primary)] text-[var(--bg-canvas)] text-[14px] font-medium hover:opacity-90 whitespace-nowrap"
                    >
                      <Feather className="w-4 h-4" />
                      <span>
                        {selectedIntent.id === 'inspiration' ? 'Open The Library' : 'Begin'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </main>

      <footer className="w-full max-w-[920px] mx-auto px-6 sm:px-10 py-4 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[var(--text-muted)] shrink-0">
        <span>Human-first writing studio · Community safety tools &amp; India Terms</span>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => onOpenLegal('terms')}
            className="hover:text-[var(--text-primary)] transition-colors"
          >
            Terms (India)
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('child-safety')}
            className="hover:text-[var(--text-primary)] transition-colors"
          >
            Child Safety
          </button>
        </div>
      </footer>
    </motion.div>
  );
};
