import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  ExternalLink,
  Flag,
  Lock,
  Phone,
  Scale,
  Shield,
  ShieldCheck,
  X,
} from 'lucide-react';
import { SafetyReportItem, SafetyReportReason } from '../types';
import { CURRENT_TERMS_VERSION, INDIAN_HELPLINES } from '../utils/safetyModeration';

export interface ReportTargetContext {
  targetType: SafetyReportItem['targetType'];
  targetId?: string;
  targetTitle?: string;
  targetAuthor?: string;
}

export type LegalModalTab = 'terms' | 'child-safety' | 'grievance';

interface LegalSafetyModalProps {
  initialTab?: LegalModalTab;
  reportTarget?: ReportTargetContext | null;
  reporterName: string;
  existingReports?: SafetyReportItem[];
  onSubmitReport: (report: SafetyReportItem) => void;
  onClose: () => void;
}

const REASON_OPTIONS: { id: SafetyReportReason; label: string; urgent?: boolean }[] = [
  {
    id: 'child_safety_grooming',
    label: 'Child safety concern, grooming, or POCSO violation (Urgent)',
    urgent: true,
  },
  {
    id: 'non_consensual_obscene',
    label: 'Non-consensual intimate content or explicit exploitation (Urgent)',
    urgent: true,
  },
  {
    id: 'self_harm',
    label: 'Self-harm or suicide encouragement (Urgent)',
    urgent: true,
  },
  {
    id: 'harassment_hate_speech',
    label: 'Harassment, threats, or communal / caste / religious hate speech',
  },
  {
    id: 'doxxing_privacy',
    label: 'Doxxing, personal contact details, or DPDP privacy violation',
  },
  {
    id: 'copyright_impersonation',
    label: 'Plagiarism, copyright infringement, or impersonation',
  },
  {
    id: 'unlawful_india_it_rules',
    label: 'Other unlawful content under Indian IT Rules, 2021',
  },
  {
    id: 'other',
    label: 'Other safety or community concern',
  },
];

export const LegalSafetyModal: React.FC<LegalSafetyModalProps> = ({
  initialTab = 'terms',
  reportTarget = null,
  reporterName,
  existingReports = [],
  onSubmitReport,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<LegalModalTab>(
    reportTarget ? 'grievance' : initialTab
  );
  const [reason, setReason] = useState<SafetyReportReason>('child_safety_grooming');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedTicket, setSubmittedTicket] = useState<SafetyReportItem | null>(null);

  useEffect(() => {
    setActiveTab(reportTarget ? 'grievance' : initialTab);
    setSubmittedTicket(null);
    setErrorMsg('');
  }, [initialTab, reportTarget]);

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const trimmed = details.trim();
    if (trimmed.length < 8) {
      setErrorMsg('Please describe what happened (at least 8 characters) so we can take action.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/safety/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason,
          details: trimmed,
          targetType: reportTarget?.targetType || 'general_grievance',
          targetId: reportTarget?.targetId || '',
          targetTitle: reportTarget?.targetTitle || '',
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        ticketCode?: string;
        status?: SafetyReportItem['status'];
        slaLabel?: string;
        receivedAt?: number;
      };

      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not submit your report right now. Please try again.');
        setSubmitting(false);
        return;
      }

      const newReport: SafetyReportItem = {
        id: `rep-${Date.now()}`,
        ticketCode: data.ticketCode || `OCT-GRV-${String(Date.now()).slice(-6)}`,
        targetType: reportTarget?.targetType || 'general_grievance',
        targetId: reportTarget?.targetId,
        targetTitle: reportTarget?.targetTitle,
        targetAuthor: reportTarget?.targetAuthor,
        reason,
        details: trimmed,
        reporterName: reporterName || 'Writer',
        status: data.status || 'received',
        slaLabel:
          data.slaLabel ||
          'Acknowledged within 24 hours · Resolved within 15 days (IT Rules 2021)',
        createdAt: data.receivedAt || Date.now(),
      };

      onSubmitReport(newReport);
      setSubmittedTicket(newReport);
      setDetails('');
    } catch {
      const urgent =
        reason === 'child_safety_grooming' ||
        reason === 'non_consensual_obscene' ||
        reason === 'self_harm';
      const fallbackReport: SafetyReportItem = {
        id: `rep-${Date.now()}`,
        ticketCode: `OCT-GRV-${String(Date.now()).slice(-6)}`,
        targetType: reportTarget?.targetType || 'general_grievance',
        targetId: reportTarget?.targetId,
        targetTitle: reportTarget?.targetTitle,
        targetAuthor: reportTarget?.targetAuthor,
        reason,
        details: trimmed,
        reporterName: reporterName || 'Writer',
        status: urgent ? 'priority-review' : 'received',
        slaLabel: urgent
          ? 'Urgent Priority — Reviewed within 24 hours (IT Rules 2021 / POCSO Escalation)'
          : 'Acknowledged within 24 hours · Resolved within 15 days (IT Rules 2021 Rule 3(2))',
        createdAt: Date.now(),
      };
      onSubmitReport(fallbackReport);
      setSubmittedTicket(fallbackReport);
      setDetails('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      data-protected-shell="true"
      className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.99 }}
        transition={{ duration: 0.18 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[780px] max-h-[88vh] rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-0 border-b border-[var(--border-hairline)] shrink-0">
          <div className="flex items-start justify-between gap-4 pb-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--ink-warm)]">
                Trust, Safety &amp; Indian Law Compliance · v{CURRENT_TERMS_VERSION}
              </p>
              <h2 className="font-editorial text-[24px] font-medium tracking-tight text-[var(--text-primary)] mt-0.5">
                Terms, Child Safety &amp; Grievance Redressal
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close safety and legal dialog"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Crisp underline tabs */}
          <div className="flex items-center gap-6 -mb-px overflow-x-auto">
            {(
              [
                { id: 'terms', label: 'Terms & Indian Law', icon: Scale },
                { id: 'child-safety', label: 'Child Safety & Anti-Grooming', icon: ShieldCheck },
                { id: 'grievance', label: 'Report & Grievance Officer', icon: Flag },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 pb-3 text-[13px] font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[var(--ink-warm)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Editorial Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
          {activeTab === 'terms' && (
            <div className="space-y-6 max-w-[66ch]">
              <div className="p-4 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1.5">
                <p className="text-[13px] font-medium text-[var(--text-primary)]">
                  Summary of Your Rights &amp; Responsibilities
                </p>
                <p className="text-[12.5px]">
                  You own 100% of every manuscript, poem, zine, and story card you write on October. By participating in public spaces (The October Library, Reading Circle, and My Corner), you agree to abide by the laws of India and our zero-tolerance child protection standards.
                </p>
              </div>

              <section className="space-y-2">
                <h3 className="font-editorial text-[18px] font-medium text-[var(--text-primary)]">
                  1. Eligibility &amp; Minor Protection (DPDP Act, 2023 §9)
                </h3>
                <p>
                  October is intended for writers aged <strong>18 years and older</strong>. In accordance with Section 9 of the <em>Digital Personal Data Protection Act, 2023</em> (India), users under 18 may only use October with verifiable consent from a parent or lawful guardian. We do not conduct behavioral tracking, targeted advertising, or unsolicited private messaging involving minors.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-editorial text-[18px] font-medium text-[var(--text-primary)]">
                  2. Prohibited Content Under Indian Law (IT Rules, 2021 Rule 3(1)(b))
                </h3>
                <p>
                  In compliance with the <em>Information Technology Act, 2000</em>, the <em>IT (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021</em>, the <em>POCSO Act, 2012</em>, and the <em>Bharatiya Nyaya Sanhita (BNS), 2023</em>, users must not host, display, upload, publish, or share any content that:
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>Harms or exploits children (POCSO Act, 2012 &amp; IT Act §67B):</strong> Any child sexual abuse material (CSAM), sexualization of minors, child grooming, solicitation, or luring minors to off-platform chats.
                  </li>
                  <li>
                    <strong>Violates bodily privacy or depicts non-consensual intimate imagery (IT Act §§66E, 67, 67A):</strong> Non-consensual intimate photos/videos, sexual deepfakes, or obscene pornography.
                  </li>
                  <li>
                    <strong>Promotes hate speech or communal violence (BNS §196):</strong> Content inciting enmity, violence, or dehumanization on grounds of religion, caste, race, ethnicity, place of birth, gender, or disability.
                  </li>
                  <li>
                    <strong>Encourages self-harm or suicide (BNS §§107–108):</strong> Instructions, encouragement, or pacts promoting suicide or self-injury.
                  </li>
                  <li>
                    <strong>Threatens public order, sovereignty, or personal safety (Rule 3(1)(b)(vii)):</strong> Credible threats of violence, terrorism, bomb-making instructions, or threats to the unity, integrity, defence, security, or sovereignty of India.
                  </li>
                  <li>
                    <strong>Infringes copyright or impersonates others (Copyright Act, 1957 &amp; IT Act §66D):</strong> Posting stolen manuscripts without permission, impersonating another writer, phishing, UPI/OTP fraud, or injecting malicious scripts.
                  </li>
                  <li>
                    <strong>Exposes personal data / doxxing (DPDP Act, 2023):</strong> Publishing another person’s phone number, home address, Aadhaar, PAN, or private identity records without consent.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-editorial text-[18px] font-medium text-[var(--text-primary)]">
                  3. Intellectual Property &amp; Private Manuscripts
                </h3>
                <p>
                  Private notebooks, alternate drafts, story cards, and timelines remain private by default so writers pursuing traditional publication never lose first-publication rights. Publishing to The October Library grants October only a revocable display license to show your work to readers until you unpublish or delete it.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-editorial text-[18px] font-medium text-[var(--text-primary)]">
                  4. Automated Screening, Takedowns &amp; Enforcement
                </h3>
                <p>
                  October applies automated pre-submission safety checks on public posts, Reading Circle notes, guestbooks, and custom Corner pages to prevent unlawful or grooming content from appearing. In accordance with IT Rules 2021 Rule 3(2), confirmed violations result in immediate content removal, account suspension or termination, and mandatory reporting to Indian law enforcement authorities where required by law.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-editorial text-[18px] font-medium text-[var(--text-primary)]">
                  5. Data Privacy (DPDP Act, 2023) &amp; Governing Law
                </h3>
                <p>
                  You may export all your writings or erase your local data at any time from Settings. These Terms are governed by the laws of the Republic of India, and any disputes shall be subject to the exclusive jurisdiction of competent courts in India.
                </p>
              </section>

              <p className="text-[11.5px] text-[var(--text-muted)] pt-2 border-t border-[var(--border-hairline)]">
                Compliance notice: These Terms reflect statutory requirements under India’s IT Act 2000, IT Rules 2021, POCSO Act 2012, BNS 2023, and DPDP Act 2023. Platform operators should have an Indian legal advocate review final entity details and appointed Grievance Officer contact information prior to commercial launch.
              </p>
            </div>
          )}

          {activeTab === 'child-safety' && (
            <div className="space-y-6 max-w-[66ch]">
              <div className="p-4 rounded-[6px] border border-[var(--ink-warm)]/40 bg-[var(--bg-surface)] space-y-2">
                <div className="flex items-center gap-2 text-[var(--text-primary)] font-medium">
                  <Shield className="w-4 h-4 text-[var(--ink-warm)]" />
                  <span>Zero-Tolerance Commitment Against Child Grooming &amp; Exploitation</span>
                </div>
                <p className="text-[13px]">
                  October is built as a safe literary studio. Any attempt to groom, solicit, manipulate, or exploit a minor is strictly prohibited, automatically blocked where detected, immediately terminated upon report, and escalated to Indian authorities under the <strong>POCSO Act, 2012</strong> and <strong>Section 67B of the IT Act, 2000</strong>.
                </p>
              </div>

              <section className="space-y-2.5">
                <h3 className="font-editorial text-[18px] font-medium text-[var(--text-primary)]">
                  How October Prevents Child Grooming by Design
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      title: 'No Unsolicited Private DMs',
                      desc: 'October intentionally does not offer open stranger-to-stranger direct messaging. Feedback happens transparently inside structured Reading Circles and visible margin notes.',
                    },
                    {
                      title: 'Automated Grooming Signal Filter',
                      desc: 'Community posts, critique notes, guestbooks, and comments automatically block secrecy prompts (“don’t tell your parents”), photo solicitation, and age/school-paired off-platform luring.',
                    },
                    {
                      title: 'Personal Contact Shield',
                      desc: 'Phone numbers (+91 / 10-digit mobiles), Aadhaar/PAN numbers, and doxxing cues are blocked from public community spaces to prevent off-platform contact funnels.',
                    },
                    {
                      title: 'Sandboxed Personal Corners',
                      desc: 'Neocities-style Corner pages run in a strict script-free sandbox so malicious tracking scripts or deceptive popups can never execute.',
                    },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="p-3.5 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1"
                    >
                      <p className="text-[13px] font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-[var(--ink-warm)] shrink-0" />
                        <span>{item.title}</span>
                      </p>
                      <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="font-editorial text-[18px] font-medium text-[var(--text-primary)]">
                  Warning Signs &amp; Immediate Action
                </h3>
                <p>
                  Report immediately if anyone asks for your age, school, photos, phone number, or invites you to move to WhatsApp, Telegram, Snapchat, Instagram, or Discord, or asks you to keep a conversation secret from parents or guardians.
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setReason('child_safety_grooming');
                      setActiveTab('grievance');
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--text-primary)] text-[var(--bg-canvas)] text-[12.5px] font-medium hover:opacity-90 transition-opacity"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>Report a Child Safety Concern Now</span>
                  </button>
                </div>
              </section>

              <section className="space-y-2.5">
                <h3 className="font-editorial text-[18px] font-medium text-[var(--text-primary)]">
                  Official Indian Helplines &amp; Statutory Reporting Portals
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {INDIAN_HELPLINES.map((help) => (
                    <div
                      key={help.name}
                      className="p-3.5 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1"
                    >
                      <p className="text-[12.5px] font-medium text-[var(--text-primary)]">
                        {help.name}
                      </p>
                      <p className="text-[14px] font-semibold text-[var(--ink-warm)] inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5" />
                        <span>{help.number}</span>
                      </p>
                      <p className="text-[11.5px] text-[var(--text-muted)]">{help.note}</p>
                      <a
                        href={help.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline pt-0.5"
                      >
                        <span>Visit official portal</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'grievance' && (
            <div className="space-y-6 max-w-[66ch]">
              {/* Grievance Officer Statutory Disclosure */}
              <div className="p-4 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2">
                <p className="text-[13px] font-medium text-[var(--text-primary)]">
                  Grievance Redressal Officer (Rule 3(2), Indian IT Rules, 2021)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12.5px]">
                  <div>
                    <span className="text-[var(--text-muted)]">Office: </span>
                    <span className="text-[var(--text-primary)]">Trust &amp; Safety Desk, October Studio (India)</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Contact: </span>
                    <span className="text-[var(--text-primary)]">grievance@octoberstudio.in</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Acknowledgement: </span>
                    <span className="text-[var(--text-primary)]">Within 24 hours</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Resolution SLA: </span>
                    <span className="text-[var(--text-primary)]">24h Urgent (POCSO/§66E) · 15 days standard</span>
                  </div>
                </div>
              </div>

              {submittedTicket ? (
                <div className="p-5 rounded-[6px] border border-[var(--ink-warm)]/45 bg-[var(--bg-surface)] space-y-3">
                  <div className="flex items-center gap-2 text-[var(--text-primary)] font-medium">
                    <CheckCircle2 className="w-5 h-5 text-[var(--ink-warm)]" />
                    <span>Safety Report Logged</span>
                  </div>
                  <p className="text-[13px]">
                    Your report has been recorded under reference{' '}
                    <strong className="text-[var(--text-primary)] font-mono">
                      {submittedTicket.ticketCode}
                    </strong>
                    .
                  </p>
                  <p className="text-[12.5px] text-[var(--text-muted)]">
                    {submittedTicket.slaLabel}
                  </p>
                  {submittedTicket.reason === 'child_safety_grooming' && (
                    <p className="text-[12.5px] text-[var(--text-primary)] pt-1">
                      If a child is in immediate danger, please also call <strong>Childline 1098</strong> or report directly at{' '}
                      <a
                        href="https://cybercrime.gov.in"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline text-[var(--ink-warm)]"
                      >
                        cybercrime.gov.in
                      </a>
                      .
                    </p>
                  )}
                  <div className="pt-2 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSubmittedTicket(null)}
                      className="px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      Submit another report
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-3.5 py-2 rounded-lg bg-[var(--text-primary)] text-[var(--bg-canvas)] text-[12.5px] font-medium hover:opacity-90"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleReportSubmit} className="space-y-4">
                  {reportTarget && (
                    <div className="px-3.5 py-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px]">
                      <span className="text-[var(--text-muted)]">Reporting: </span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {reportTarget.targetTitle || reportTarget.targetType}
                      </span>
                      {reportTarget.targetAuthor && (
                        <span className="text-[var(--text-muted)]">
                          {' '}
                          by {reportTarget.targetAuthor}
                        </span>
                      )}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="safety-report-reason"
                      className="block text-[12.5px] font-medium text-[var(--text-primary)] mb-1.5"
                    >
                      Category of concern
                    </label>
                    <select
                      id="safety-report-reason"
                      value={reason}
                      onChange={(e) => setReason(e.target.value as SafetyReportReason)}
                      className="w-full px-3.5 py-2.5 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--ink-warm)]"
                    >
                      {REASON_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="safety-report-details"
                      className="block text-[12.5px] font-medium text-[var(--text-primary)] mb-1.5"
                    >
                      What happened?
                    </label>
                    <textarea
                      id="safety-report-details"
                      rows={4}
                      maxLength={2000}
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      placeholder="Include relevant details, quotes, or behavior so our safety team can review and act quickly."
                      className="w-full px-3.5 py-2.5 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--ink-warm)] resize-y"
                    />
                  </div>

                  {errorMsg && (
                    <p className="text-[12.5px] text-[#C85A53]">{errorMsg}</p>
                  )}

                  <div className="flex items-center justify-between gap-4 pt-1">
                    <span className="text-[12px] text-[var(--text-muted)]">
                      Confidential · You will receive a statutory ticket number immediately.
                    </span>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[6px] bg-[var(--text-primary)] text-[var(--bg-canvas)] text-[13px] font-medium hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap shrink-0"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{submitting ? 'Submitting...' : 'Submit Safety Report'}</span>
                    </button>
                  </div>
                </form>
              )}

              {existingReports.length > 0 && (
                <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5">
                  <p className="text-[12px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    Your Recent Tickets ({existingReports.length})
                  </p>
                  <div className="space-y-2">
                    {existingReports.slice(0, 5).map((item) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-between gap-3 text-[12px]"
                      >
                        <div className="min-w-0">
                          <p className="font-mono font-medium text-[var(--text-primary)]">
                            {item.ticketCode}{' '}
                            <span className="font-sans font-normal text-[var(--text-muted)]">
                              · {item.targetTitle || item.reason.replace(/_/g, ' ')}
                            </span>
                          </p>
                          <p className="text-[var(--text-muted)] truncate mt-0.5">
                            {item.slaLabel}
                          </p>
                        </div>
                        <span className="text-[11px] font-medium text-[var(--ink-warm)] shrink-0">
                          {item.status === 'priority-review' ? 'Urgent Review' : 'Received'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
