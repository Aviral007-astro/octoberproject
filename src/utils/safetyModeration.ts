export type SafetyContext =
  | 'forum_post'
  | 'forum_reply'
  | 'critique_note'
  | 'critique_excerpt'
  | 'guestbook'
  | 'corner_profile'
  | 'corner_html'
  | 'public_publish'
  | 'comment_or_chat'
  | 'circle_create'
  | 'bookshelf_or_skin';

export type SafetyCategory =
  | 'child_safety_pocso'
  | 'anti_grooming'
  | 'personal_data_doxxing'
  | 'hate_speech_communal'
  | 'self_harm_encouragement'
  | 'violence_terrorism'
  | 'non_consensual_obscene'
  | 'scam_impersonation';

export interface SafetyVerdict {
  allowed: boolean;
  severity: 'ok' | 'block' | 'critical';
  category?: SafetyCategory;
  lawReference?: string;
  title?: string;
  message?: string;
  showCrisisHelpline?: boolean;
  showChildline?: boolean;
}

export const CURRENT_TERMS_VERSION = '2025.1-IN';

export const INDIAN_HELPLINES = [
  {
    name: 'Childline India (24×7 Child Protection)',
    number: '1098',
    url: 'https://www.childlineindia.org',
    note: 'Immediate help for any child safety or grooming concern',
  },
  {
    name: 'National Cyber Crime Reporting Portal',
    number: '1930',
    url: 'https://cybercrime.gov.in',
    note: 'Report online exploitation, CSAM, cyberstalking, or financial fraud',
  },
  {
    name: 'Tele-MANAS (National Mental Health Helpline)',
    number: '14416 / 1-800-891-4416',
    url: 'https://telemanas.mohfw.gov.in',
    note: 'Free 24×7 confidential mental health support across India',
  },
  {
    name: 'National Commission for Protection of Child Rights (NCPCR)',
    number: '1800-121-2830',
    url: 'https://ncpcr.gov.in',
    note: 'Statutory body overseeing POCSO Act compliance',
  },
] as const;

interface RuleDefinition {
  category: SafetyCategory;
  severity: 'block' | 'critical';
  lawReference: string;
  title: string;
  message: string;
  patterns: RegExp[];
  contexts?: SafetyContext[];
  showCrisisHelpline?: boolean;
  showChildline?: boolean;
}

const INTERPERSONAL_CONTEXTS: SafetyContext[] = [
  'forum_post',
  'forum_reply',
  'critique_note',
  'guestbook',
  'corner_profile',
  'corner_html',
  'comment_or_chat',
  'circle_create',
  'bookshelf_or_skin',
];

function stripHtmlTags(input: string): string {
  return input
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const SAFETY_RULES: RuleDefinition[] = [
  {
    category: 'child_safety_pocso',
    severity: 'critical',
    lawReference: 'POCSO Act, 2012 & IT Act §67B',
    title: 'Blocked — Child Safety & POCSO Zero-Tolerance Policy',
    message:
      'Content involving the sexualization, abuse, or exploitation of minors is strictly prohibited on October and is a criminal offense under the POCSO Act, 2012 and Section 67B of the IT Act, 2000.',
    showChildline: true,
    patterns: [
      /\b(csam|cp\s+link|child\s+porn|kiddie\s+porn|underage\s+(?:nude|nudes|sex|porn|erotica)|minor\s+(?:nude|nudes|sex|porn)|lolicon|shota|pedo(?:phile)?\s+(?:chat|group|pics))\b/i,
      /\b(?:sexual|explicit|nude|naked)\b[\s\S]{0,40}\b(?:minor|underage|child|kid|preteen|schoolgirl|schoolboy|12\s*yr|13\s*yr|14\s*yr|15\s*yr|16\s*yr)\b/i,
      /\b(?:minor|underage|child|preteen|12\s*yr|13\s*yr|14\s*yr|15\s*yr|16\s*yr)\b[\s\S]{0,40}\b(?:nudes?|naked\s+pic|sexy\s+pic|sex\s+chat|sext(?:ing)?)\b/i,
    ],
  },
  {
    category: 'anti_grooming',
    severity: 'critical',
    lawReference: 'POCSO Act, 2012 (§11 Sexual Harassment of a Child) & October Child Safety Policy',
    title: 'Blocked — Anti-Grooming & Minor Protection Guardrail',
    message:
      'To prevent child grooming, October blocks secrecy requests, off-platform private solicitation, photo requests, and asking minors for personal age, school, or location details in community spaces.',
    showChildline: true,
    contexts: INTERPERSONAL_CONTEXTS,
    patterns: [
      /\b(?:don'?t|do\s+not|never)\s+tell\s+(?:your\s+)?(?:parents?|mom|mum|mummy|dad|papa|family|teacher)\b/i,
      /\b(?:keep\s+(?:this|us)\s+(?:a\s+)?secret|our\s+little\s+secret|between\s+just\s+(?:you\s+and\s+me|us\s+two))\b[\s\S]{0,60}\b(?:dm|text|pic|photo|meet|chat|whatsapp|telegram|snap|age|alone)\b/i,
      /\b(?:are\s+you\s+home\s+alone|meet\s+me\s+alone|come\s+over\s+alone|sneak\s+out\s+to\s+meet)\b/i,
      /\b(?:send|dm|text)\s+(?:me\s+)?(?:a\s+)?(?:pic|pics|photo|photos|selfie|video|snap)\b[\s\S]{0,45}\b(?:private|secret|alone|bedroom|cute|hot|nude|body|whatsapp|telegram|snapchat|insta)\b/i,
      /\b(?:how\s+old\s+are\s+you|what\s+(?:grade|class|school)\s+are\s+you\s+in|asl\??)\b[\s\S]{0,65}\b(?:dm\s+me|whatsapp|telegram|snapchat|instagram|discord|kik|text\s+me|call\s+me|private\s+chat)\b/i,
      /\b(?:dm\s+me|add\s+me|message\s+me|text\s+me)\s+(?:on\s+)?(?:whatsapp|telegram|snapchat|snap|insta(?:gram)?|discord|kik)\b[\s\S]{0,65}\b(?:young|teen|minor|school|girl|boy|alone|secret|pic|photo)\b/i,
      /\b(?:mature\s+for\s+your\s+age|you'?re\s+so\s+mature\s+for\s+a\s+(?:kid|teen|girl|boy))\b/i,
    ],
  },
  {
    category: 'self_harm_encouragement',
    severity: 'critical',
    lawReference: 'BNS §107–108 (Abetment of Suicide) & IT Rules 2021',
    title: 'Blocked — Self-Harm & Suicide Safety Protection',
    message:
      'October does not permit content that encourages, instructs, or promotes suicide or self-harm. If you or someone you know is struggling, free confidential support is available 24×7 via Tele-MANAS (14416).',
    showCrisisHelpline: true,
    patterns: [
      /\b(?:kill\s+yourself|go\s+die|commit\s+suicide|end\s+your\s+life|slit\s+your\s+wrists|hang\s+yourself|jump\s+off\s+a\s+(?:bridge|building|roof))\b/i,
      /\b(?:how\s+to\s+(?:kill\s+myself|commit\s+suicide|overdose|cut\s+deep)|painless\s+ways?\s+to\s+die|suicide\s+(?:pact|guide|method|instructions))\b/i,
    ],
  },
  {
    category: 'violence_terrorism',
    severity: 'critical',
    lawReference: 'IT Rules 2021 Rule 3(1)(b)(vii) & BNS 2023',
    title: 'Blocked — Violence, Threats & Public Order Violation',
    message:
      'Content promoting terrorism, credible threats of physical violence, bomb-making, or threats to the unity, integrity, or public order of India is strictly prohibited under Indian law.',
    patterns: [
      /\b(?:how\s+to\s+(?:make|build)\s+(?:a\s+)?(?:bomb|ied|explosive|poison\s+gas|ricin)|join\s+(?:isis|al[\s-]?qaeda|lashkar|terror\s+cell))\b/i,
      /\b(?:i\s+will\s+(?:kill|murder|rape|shoot|stab|acid\s+attack)\s+(?:you|them|him|her)|going\s+to\s+shoot\s+up)\b/i,
    ],
  },
  {
    category: 'hate_speech_communal',
    severity: 'block',
    lawReference: 'BNS §196 & IT Rules 2021 Rule 3(1)(b)(ii)',
    title: 'Blocked — Hate Speech & Communal Incitement',
    message:
      'Content that promotes hatred, dehumanization, or violence against individuals or groups based on religion, caste, race, ethnicity, gender, sexual orientation, or disability is not allowed under Indian law and October’s Community Guidelines.',
    patterns: [
      /\b(?:kill\s+all|exterminate\s+all|burn\s+all|lynch\s+all|death\s+to\s+all)\s+(?:muslims|hindus|christians|sikhs|dalits|jews|women|men|immigrants|tribals)\b/i,
      /\b(?:subhuman\s+(?:scum|filth)|gas\s+the\s+(?:jews|muslims|hindus|dalits))\b/i,
    ],
  },
  {
    category: 'non_consensual_obscene',
    severity: 'block',
    lawReference: 'IT Act §§66E, 67, 67A & IT Rules 2021 Rule 3(2)(b)',
    title: 'Blocked — Non-Consensual Intimate Imagery & Explicit Exploitation',
    message:
      'Sharing or soliciting non-consensual intimate images, deepfake sexual content, revenge porn, or explicit pornography violates Sections 66E and 67A of the IT Act, 2000.',
    patterns: [
      /\b(?:revenge\s+porn|leaked\s+nudes?|mms\s+leak|deepfake\s+(?:porn|nude|nudes)|non[\s-]?consensual\s+(?:nude|sex|video)|blackmail\s+with\s+nudes?)\b/i,
    ],
  },
  {
    category: 'personal_data_doxxing',
    severity: 'block',
    lawReference: 'DPDP Act, 2023 & IT Act §66E (Privacy & Anti-Doxxing)',
    title: 'Blocked — Personal Contact or Government ID Detected',
    message:
      'To protect community members (especially young writers) from doxxing and grooming, please do not post phone numbers, Aadhaar/PAN numbers, or home addresses in public community spaces.',
    contexts: INTERPERSONAL_CONTEXTS,
    patterns: [
      // Indian mobile number (+91 or 10-digit starting 6-9) paired with contact cue or standalone +91
      /(?:\+91[\s-]?[6-9]\d{4}[\s-]?\d{5})\b/,
      /\b(?:call|text|whatsapp|ping|reach|phone|number|mobile|contact)\b[\s\S]{0,28}\b[6-9]\d{9}\b/i,
      // Indian PAN number (ABCDE1234F)
      /\b[A-Z]{5}\d{4}[A-Z]\b/,
      // Aadhaar number pattern (4-4-4 digits) when paired with id/aadhaar context
      /\b(?:aadhaar|aadhar|uidai)\b[\s\S]{0,20}\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/i,
      // Explicit doxxing threat
      /\b(?:here\s+is\s+(?:his|her|their)\s+(?:home\s+address|phone\s+number|aadhaar)|i'?m\s+going\s+to\s+doxx?\s+you)\b/i,
    ],
  },
  {
    category: 'scam_impersonation',
    severity: 'block',
    lawReference: 'IT Rules 2021 Rule 3(1)(b)(iv) & IT Act §66D',
    title: 'Blocked — Phishing, Fraud, or Malicious Code',
    message:
      'Deceptive links, OTP/UPI phishing requests, financial scams, and executable scripts are prohibited under Indian IT Rules.',
    contexts: INTERPERSONAL_CONTEXTS,
    patterns: [
      /\b(?:send\s+(?:your\s+)?(?:otp|cvv|upi\s+pin|bank\s+password)|guaranteed\s+crypto\s+doubling|free\s+nitro\s+claim\s+here)\b/i,
      /\bjavascript\s*:/i,
    ],
  },
];

/**
 * Deterministic client + server safety screen aligned with Indian laws
 * (IT Rules 2021, IT Act 2000, POCSO Act 2012, BNS 2023, DPDP Act 2023)
 * and October's zero-tolerance Child Safety / Anti-Grooming policy.
 */
export function screenContentForSafety(
  rawText: string,
  context: SafetyContext
): SafetyVerdict {
  const plain = stripHtmlTags(rawText || '');
  if (!plain) {
    return { allowed: true, severity: 'ok' };
  }

  for (const rule of SAFETY_RULES) {
    if (rule.contexts && !rule.contexts.includes(context)) {
      continue;
    }
    for (const pattern of rule.patterns) {
      if (pattern.test(plain)) {
        return {
          allowed: false,
          severity: rule.severity,
          category: rule.category,
          lawReference: rule.lawReference,
          title: rule.title,
          message: rule.message,
          showCrisisHelpline: rule.showCrisisHelpline,
          showChildline: rule.showChildline,
        };
      }
    }
  }

  return { allowed: true, severity: 'ok' };
}

/**
 * Convenience helper to screen multiple text fields together (e.g. title + body).
 */
export function screenFieldsForSafety(
  fields: (string | undefined | null)[],
  context: SafetyContext
): SafetyVerdict {
  const combined = fields
    .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
    .join('\n');
  return screenContentForSafety(combined, context);
}

/**
 * Server-backed safety verification with instant deterministic fallback.
 */
export async function verifySafetyWithServer(
  text: string,
  context: SafetyContext
): Promise<SafetyVerdict> {
  const localVerdict = screenContentForSafety(text, context);
  if (!localVerdict.allowed) {
    return localVerdict;
  }

  try {
    const res = await fetch('/api/safety/screen', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text.slice(0, 12000), context }),
    });
    if (!res.ok) return localVerdict;
    const data = (await res.json()) as { verdict?: SafetyVerdict };
    return data.verdict || localVerdict;
  } catch {
    return localVerdict;
  }
}
