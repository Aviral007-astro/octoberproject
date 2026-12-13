import React from 'react';
import { Phone, ShieldAlert, X } from 'lucide-react';
import { SafetyVerdict } from '../utils/safetyModeration';

interface SafetyNoticeBannerProps {
  verdict: SafetyVerdict | null;
  onDismiss?: () => void;
  onOpenLegal?: (tab?: 'terms' | 'child-safety' | 'grievance') => void;
}

export const SafetyNoticeBanner: React.FC<SafetyNoticeBannerProps> = ({
  verdict,
  onDismiss,
  onOpenLegal,
}) => {
  if (!verdict || verdict.allowed) return null;

  return (
    <div
      role="alert"
      className="rounded-[6px] border border-[#C85A53]/45 bg-[#C85A53]/[0.07] px-4 py-3.5 text-[13px] text-[var(--text-primary)] space-y-2"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <ShieldAlert className="w-4 h-4 text-[#C85A53] shrink-0 mt-0.5" />
          <div className="space-y-1 min-w-0">
            <p className="font-medium text-[var(--text-primary)] leading-snug">
              {verdict.title || 'Submission paused by October Safety Check'}
            </p>
            <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
              {verdict.message}
            </p>
            {verdict.lawReference && (
              <p className="text-[11.5px] text-[var(--text-muted)]">
                Policy basis: {verdict.lawReference}
              </p>
            )}
          </div>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss safety notice"
            className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {(verdict.showChildline || verdict.showCrisisHelpline || onOpenLegal) && (
        <div className="pt-2 border-t border-[#C85A53]/20 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px]">
          {verdict.showChildline && (
            <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)] font-medium">
              <Phone className="w-3.5 h-3.5 text-[#C85A53]" />
              Childline India: 1098 · Cyber Crime: 1930
            </span>
          )}
          {verdict.showCrisisHelpline && (
            <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)] font-medium">
              <Phone className="w-3.5 h-3.5 text-[#C85A53]" />
              Tele-MANAS 24×7 Support: 14416
            </span>
          )}
          {onOpenLegal && (
            <button
              type="button"
              onClick={() =>
                onOpenLegal(verdict.showChildline ? 'child-safety' : 'terms')
              }
              className="text-[var(--ink-warm)] hover:underline font-medium"
            >
              Read Safety &amp; Indian Law Policy
            </button>
          )}
        </div>
      )}
    </div>
  );
};
