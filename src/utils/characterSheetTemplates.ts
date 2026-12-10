import { DEFAULT_COVERS } from '../data/seedData';
import {
  CharacterPanelKind,
  CharacterSheetBackdrop,
  CharacterSheetData,
  CharacterSheetPanel,
  CharacterSheetTheme,
  StoryCard,
} from '../types';

export interface SheetThemePalette {
  id: CharacterSheetTheme;
  label: string;
  sidebarBg: string;
  sidebarHeaderBg: string;
  sidebarBorder: string;
  panelBg: string;
  panelBorder: string;
  panelShadow: string;
  divider: string;
  headingInk: string;
  bodyInk: string;
  mutedInk: string;
  inputBg: string;
  chipBg: string;
  chipInk: string;
  accent: string;
  paperGrain: boolean;
}

export const CHARACTER_SHEET_THEMES: Record<CharacterSheetTheme, SheetThemePalette> = {
  parchment: {
    id: 'parchment',
    label: 'Aged Parchment',
    sidebarBg: '#EFE7D6',
    sidebarHeaderBg: '#D8CEBA',
    sidebarBorder: 'rgba(66, 52, 34, 0.22)',
    panelBg: '#F4EDDF',
    panelBorder: 'rgba(68, 54, 36, 0.20)',
    panelShadow: '0 10px 28px rgba(10, 12, 16, 0.32)',
    divider: 'rgba(72, 58, 39, 0.16)',
    headingInk: '#1A1612',
    bodyInk: '#2B241D',
    mutedInk: '#6E6254',
    inputBg: 'rgba(130, 114, 92, 0.14)',
    chipBg: '#191715',
    chipInk: '#F6F1E7',
    accent: '#9A5B13',
    paperGrain: true,
  },
  linen: {
    id: 'linen',
    label: 'Daylight Linen',
    sidebarBg: '#F6F4EE',
    sidebarHeaderBg: '#EAE5DA',
    sidebarBorder: 'rgba(28, 25, 23, 0.14)',
    panelBg: '#FFFDF9',
    panelBorder: 'rgba(28, 25, 23, 0.12)',
    panelShadow: '0 10px 26px rgba(15, 20, 28, 0.16)',
    divider: 'rgba(28, 25, 23, 0.10)',
    headingInk: '#171614',
    bodyInk: '#2C2A26',
    mutedInk: '#736D65',
    inputBg: 'rgba(28, 25, 23, 0.06)',
    chipBg: '#1C1917',
    chipInk: '#FAF8F5',
    accent: '#8F3D24',
    paperGrain: false,
  },
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian Ink',
    sidebarBg: '#161618',
    sidebarHeaderBg: '#101012',
    sidebarBorder: 'rgba(255, 255, 255, 0.11)',
    panelBg: '#1E1E21',
    panelBorder: 'rgba(255, 255, 255, 0.11)',
    panelShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
    divider: 'rgba(255, 255, 255, 0.10)',
    headingInk: '#F4F1EA',
    bodyInk: '#DDD8CE',
    mutedInk: '#938E86',
    inputBg: 'rgba(255, 255, 255, 0.07)',
    chipBg: '#D4A359',
    chipInk: '#141416',
    accent: '#D4A359',
    paperGrain: false,
  },
  velvet: {
    id: 'velvet',
    label: 'Midnight Velvet',
    sidebarBg: '#1B1317',
    sidebarHeaderBg: '#130D10',
    sidebarBorder: 'rgba(245, 232, 238, 0.12)',
    panelBg: '#23181E',
    panelBorder: 'rgba(245, 232, 238, 0.12)',
    panelShadow: '0 12px 32px rgba(0, 0, 0, 0.48)',
    divider: 'rgba(245, 232, 238, 0.10)',
    headingInk: '#F7EEF2',
    bodyInk: '#E3D3DA',
    mutedInk: '#A38B96',
    inputBg: 'rgba(245, 232, 238, 0.07)',
    chipBg: '#E29CA7',
    chipInk: '#170E12',
    accent: '#E29CA7',
    paperGrain: false,
  },
  herbarium: {
    id: 'herbarium',
    label: 'Sage Herbarium',
    sidebarBg: '#E7ECE3',
    sidebarHeaderBg: '#D5DEC9',
    sidebarBorder: 'rgba(30, 48, 36, 0.18)',
    panelBg: '#F2F5EE',
    panelBorder: 'rgba(30, 48, 36, 0.16)',
    panelShadow: '0 10px 26px rgba(14, 24, 18, 0.24)',
    divider: 'rgba(30, 48, 36, 0.13)',
    headingInk: '#18241C',
    bodyInk: '#28362C',
    mutedInk: '#5F7163',
    inputBg: 'rgba(30, 48, 36, 0.08)',
    chipBg: '#213728',
    chipInk: '#F1F5EE',
    accent: '#3F6E4E',
    paperGrain: true,
  },
};

export const CHARACTER_BACKDROPS: {
  id: CharacterSheetBackdrop;
  label: string;
  cssBackground: string;
}[] = [
  {
    id: 'misty-keep',
    label: 'Misty Keep',
    cssBackground:
      'radial-gradient(ellipse at 72% 18%, rgba(215, 222, 230, 0.26), transparent 55%), linear-gradient(160deg, #434B54 0%, #272D35 48%, #15181E 100%)',
  },
  {
    id: 'sea-fog',
    label: 'Coastal Fog',
    cssBackground:
      'radial-gradient(ellipse at 30% 15%, rgba(196, 214, 222, 0.28), transparent 55%), linear-gradient(155deg, #3D4E59 0%, #243038 52%, #141B20 100%)',
  },
  {
    id: 'candlelit-study',
    label: 'Candlelit Study',
    cssBackground:
      'radial-gradient(ellipse at 65% 20%, rgba(218, 162, 92, 0.24), transparent 55%), linear-gradient(160deg, #3A2C22 0%, #221914 52%, #130E0B 100%)',
  },
  {
    id: 'ink-wash',
    label: 'Charcoal Wash',
    cssBackground:
      'radial-gradient(ellipse at 50% 0%, rgba(255, 255, 255, 0.08), transparent 60%), linear-gradient(180deg, #25262B 0%, #151619 100%)',
  },
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createPanelByKind(
  kind: CharacterPanelKind,
  column: 0 | 1 | 2,
  seedImageUrl?: string,
  customTitle?: string
): CharacterSheetPanel {
  const titleOverride = customTitle?.trim();
  switch (kind) {
    case 'attributes':
      return {
        id: makeId('panel'),
        kind: 'attributes',
        title: titleOverride || 'Basic Info',
        column,
        attributes: [
          { id: makeId('attr'), label: 'Given Name', fieldType: 'text', value: '' },
          { id: makeId('attr'), label: 'Age', fieldType: 'text', value: '' },
          { id: makeId('attr'), label: 'Role / Title', fieldType: 'text', value: '' },
          { id: makeId('attr'), label: 'Affiliation', fieldType: 'tags', value: '', tags: [] },
        ],
      };
    case 'image':
      return {
        id: makeId('panel'),
        kind: 'image',
        title: titleOverride || 'Visual Mood',
        column,
        height: 'standard',
        imageUrl: seedImageUrl || DEFAULT_COVERS[2].url,
        imageCaption: '',
      };
    case 'lists':
      return {
        id: makeId('panel'),
        kind: 'lists',
        title: titleOverride || 'Personality Traits',
        column,
        listGroups: [
          { id: makeId('grp'), heading: 'Strengths', items: ['Observant', 'Resourceful'] },
          { id: makeId('grp'), heading: 'Weaknesses', items: ['Guarded', 'Restless'] },
        ],
      };
    case 'sections':
      return {
        id: makeId('panel'),
        kind: 'sections',
        title: titleOverride || 'Physical Attributes',
        column,
        textSections: [
          { id: makeId('sec'), heading: 'Distinguishing Features', body: '' },
          { id: makeId('sec'), heading: 'Clothing Style', body: '' },
        ],
      };
    case 'relationships':
      return {
        id: makeId('panel'),
        kind: 'relationships',
        title: titleOverride || 'Relationships',
        column,
        relationships: [
          { id: makeId('rel'), name: '', relation: 'Ally', note: '' },
        ],
      };
    case 'meters':
      return {
        id: makeId('panel'),
        kind: 'meters',
        title: titleOverride || 'Core Arc & Skills',
        column,
        meters: [
          { id: makeId('m'), label: 'Resolve', value: 75 },
          { id: makeId('m'), label: 'Intuition', value: 80 },
          { id: makeId('m'), label: 'Charm', value: 60 },
          { id: makeId('m'), label: 'Composure', value: 55 },
        ],
      };
  }
}

/**
 * Generates a rich Campfire-style 3-column modular character sheet from an existing StoryCard.
 */
export function buildDefaultCharacterSheet(card: StoryCard): CharacterSheetData {
  if (card.characterSheet && Array.isArray(card.characterSheet.panels) && card.characterSheet.panels.length > 0) {
    return card.characterSheet;
  }

  const key = card.id || 'char';
  const firstName = card.title.trim().split(/\s+/)[0] || card.title || '';
  const extraAttrs = (card.customFields || [])
    .filter((f) => f.label.trim())
    .slice(0, 4)
    .map((f, idx) => ({
      id: `attr-${key}-extra-${idx}`,
      label: f.label,
      fieldType: 'text' as const,
      value: f.value,
    }));

  const portraitUrl = card.imageUrl || DEFAULT_COVERS[1].url;
  const settingUrl = DEFAULT_COVERS[2].url;

  const strengths =
    card.traits && card.traits.length > 0
      ? card.traits.slice(0, 4)
      : ['Charming', 'Imaginative', 'Curious', 'Artistic'];

  return {
    theme: 'parchment',
    backdrop: 'misty-keep',
    pinned: false,
    panels: [
      {
        id: `panel-${key}-basic`,
        kind: 'attributes',
        title: 'Basic Info',
        column: 0,
        attributes: [
          { id: `attr-${key}-given`, label: 'Given Name', fieldType: 'text', value: firstName },
          { id: `attr-${key}-full`, label: 'Full Name', fieldType: 'text', value: card.title || '' },
          { id: `attr-${key}-age`, label: 'Age', fieldType: 'text', value: '' },
          { id: `attr-${key}-birthday`, label: 'Birthday', fieldType: 'text', value: '' },
          { id: `attr-${key}-birthplace`, label: 'Birthplace', fieldType: 'text', value: '' },
          { id: `attr-${key}-residence`, label: 'Place of Residence', fieldType: 'text', value: '' },
          { id: `attr-${key}-gender`, label: 'Gender', fieldType: 'tags', value: '', tags: [] },
          { id: `attr-${key}-race`, label: 'Race / Origin', fieldType: 'tags', value: '', tags: ['Human'] },
          { id: `attr-${key}-height`, label: 'Height', fieldType: 'text', value: '' },
          { id: `attr-${key}-weight`, label: 'Weight', fieldType: 'text', value: '' },
          ...extraAttrs,
        ],
      },
      {
        id: `panel-${key}-portrait`,
        kind: 'image',
        title: 'Character Portrait',
        column: 1,
        height: 'standard',
        imageUrl: portraitUrl,
        imageCaption: '',
      },
      {
        id: `panel-${key}-personality`,
        kind: 'lists',
        title: 'Personality Traits',
        column: 1,
        listGroups: [
          {
            id: `grp-${key}-strengths`,
            heading: 'Strengths',
            items: strengths,
          },
          {
            id: `grp-${key}-weaknesses`,
            heading: 'Weaknesses',
            items: ['Fiercely Independent', 'Unpredictable', 'Guarded'],
          },
        ],
      },
      {
        id: `panel-${key}-physical`,
        kind: 'sections',
        title: 'Physical Attributes',
        column: 2,
        textSections: [
          {
            id: `sec-${key}-features`,
            heading: 'Distinguishing Features',
            body: card.notes || '',
          },
          {
            id: `sec-${key}-clothing`,
            heading: 'Clothing Style',
            body: card.backNotes || '',
          },
        ],
      },
      {
        id: `panel-${key}-setting`,
        kind: 'image',
        title: 'World & Atmosphere',
        column: 2,
        height: 'standard',
        imageUrl: settingUrl,
        imageCaption: '',
      },
    ],
  };
}

export interface CharacterSheetTemplatePreset {
  id: string;
  name: string;
  description: string;
  build: (card: StoryCard) => CharacterSheetData;
}

export const CHARACTER_SHEET_TEMPLATES: CharacterSheetTemplatePreset[] = [
  {
    id: 'fantasy-protagonist',
    name: 'Fantasy Protagonist',
    description: 'Basic Info, Portrait, Personality Traits, Physical Attributes, and Setting Mood.',
    build: (card) => buildDefaultCharacterSheet({ ...card, characterSheet: undefined }),
  },
  {
    id: 'mystery-dossier',
    name: 'Mystery & Literary Dossier',
    description: 'Basic Info, Portrait, Secrets & Motives, Relationships Web, and Alibi Notes.',
    build: (card) => ({
      theme: 'linen',
      backdrop: 'sea-fog',
      pinned: false,
      panels: [
        {
          id: makeId('panel'),
          kind: 'attributes',
          title: 'Dossier Info',
          column: 0,
          attributes: [
            { id: makeId('attr'), label: 'Full Name', fieldType: 'text', value: card.title },
            { id: makeId('attr'), label: 'Occupation', fieldType: 'text', value: card.subtitle },
            { id: makeId('attr'), label: 'Age', fieldType: 'text', value: '' },
            { id: makeId('attr'), label: 'Residence', fieldType: 'text', value: '' },
            { id: makeId('attr'), label: 'Status', fieldType: 'tags', value: '', tags: ['Suspect'] },
          ],
        },
        {
          id: makeId('panel'),
          kind: 'image',
          title: 'Portrait',
          column: 1,
          height: 'standard',
          imageUrl: card.imageUrl || DEFAULT_COVERS[1].url,
        },
        {
          id: makeId('panel'),
          kind: 'lists',
          title: 'Motives & Blind Spots',
          column: 1,
          listGroups: [
            { id: makeId('grp'), heading: 'What They Want', items: ['Protect a hidden ledger'] },
            { id: makeId('grp'), heading: 'What They Hide', items: ['Where they were in October 1994'] },
          ],
        },
        {
          id: makeId('panel'),
          kind: 'sections',
          title: 'Voice & Presence',
          column: 2,
          textSections: [
            { id: makeId('sec'), heading: 'Mannerisms & Speech', body: card.notes || '' },
            { id: makeId('sec'), heading: 'Backstory Turning Point', body: card.backNotes || '' },
          ],
        },
        {
          id: makeId('panel'),
          kind: 'relationships',
          title: 'Key Connections',
          column: 2,
          relationships: [
            { id: makeId('rel'), name: '', relation: 'Confidant', note: '' },
          ],
        },
      ],
    }),
  },
  {
    id: 'rpg-worldbuilder',
    name: 'RPG & Arc Sheet',
    description: 'Includes interactive Ability Meters, Personality Traits, Lore, and Gear.',
    build: (card) => ({
      theme: 'obsidian',
      backdrop: 'candlelit-study',
      pinned: false,
      panels: [
        {
          id: makeId('panel'),
          kind: 'attributes',
          title: 'Identity',
          column: 0,
          attributes: [
            { id: makeId('attr'), label: 'Full Name', fieldType: 'text', value: card.title },
            { id: makeId('attr'), label: 'Class / Calling', fieldType: 'tags', value: '', tags: ['Wanderer'] },
            { id: makeId('attr'), label: 'Species', fieldType: 'tags', value: '', tags: ['Human'] },
            { id: makeId('attr'), label: 'Homeland', fieldType: 'text', value: '' },
          ],
        },
        {
          id: makeId('panel'),
          kind: 'meters',
          title: 'Core Attributes',
          column: 0,
          meters: (card.stats?.length ? card.stats : [
            { label: 'Resolve', value: 82 },
            { label: 'Cunning', value: 74 },
            { label: 'Lore', value: 88 },
            { label: 'Presence', value: 66 },
          ]).map((s) => ({ id: makeId('m'), label: s.label, value: s.value })),
        },
        {
          id: makeId('panel'),
          kind: 'image',
          title: 'Portrait',
          column: 1,
          height: 'standard',
          imageUrl: card.imageUrl || DEFAULT_COVERS[0].url,
        },
        {
          id: makeId('panel'),
          kind: 'lists',
          title: 'Traits & Flaws',
          column: 1,
          listGroups: [
            { id: makeId('grp'), heading: 'Strengths', items: card.traits.length ? card.traits : ['Quick-witted', 'Steadfast'] },
            { id: makeId('grp'), heading: 'Weaknesses', items: ['Refuses help', 'Haunted by old oath'] },
          ],
        },
        {
          id: makeId('panel'),
          kind: 'sections',
          title: 'Appearance & Gear',
          column: 2,
          textSections: [
            { id: makeId('sec'), heading: 'Distinguishing Features', body: card.notes || '' },
            { id: makeId('sec'), heading: 'Carried Belongings', body: card.backNotes || '' },
          ],
        },
      ],
    }),
  },
  {
    id: 'blank-minimal',
    name: 'Minimal Blank Canvas',
    description: 'Start lightweight with Basic Info and Notes, then add only the panels you want.',
    build: (card) => ({
      theme: 'parchment',
      backdrop: 'ink-wash',
      pinned: false,
      panels: [
        {
          id: makeId('panel'),
          kind: 'attributes',
          title: 'Basic Info',
          column: 0,
          attributes: [
            { id: makeId('attr'), label: 'Full Name', fieldType: 'text', value: card.title },
            { id: makeId('attr'), label: 'Age', fieldType: 'text', value: '' },
          ],
        },
        {
          id: makeId('panel'),
          kind: 'sections',
          title: 'Character Notes',
          column: 1,
          textSections: [
            { id: makeId('sec'), heading: 'Overview', body: card.notes || '' },
          ],
        },
      ],
    }),
  },
];

export function exportCharacterSheetMarkdown(card: StoryCard, sheet: CharacterSheetData): string {
  const lines: string[] = [`# ${card.title}`, card.subtitle ? `*${card.subtitle}*` : '', ''];
  if (card.notes) {
    lines.push(card.notes, '');
  }
  const ordered = [...sheet.panels].sort((a, b) => a.column - b.column);
  for (const panel of ordered) {
    if (panel.kind === 'image') continue;
    lines.push(`## ${panel.title}`);
    if (panel.kind === 'attributes' && panel.attributes) {
      for (const a of panel.attributes) {
        const val = a.fieldType === 'tags' ? (a.tags || []).join(', ') : a.value;
        if (val.trim()) lines.push(`- **${a.label}:** ${val}`);
      }
    } else if (panel.kind === 'lists' && panel.listGroups) {
      for (const grp of panel.listGroups) {
        lines.push(`### ${grp.heading}`);
        for (const item of grp.items) {
          if (item.trim()) lines.push(`- ${item}`);
        }
      }
    } else if (panel.kind === 'sections' && panel.textSections) {
      for (const sec of panel.textSections) {
        lines.push(`### ${sec.heading}`);
        if (sec.body.trim()) lines.push(sec.body);
      }
    } else if (panel.kind === 'relationships' && panel.relationships) {
      for (const rel of panel.relationships) {
        if (rel.name.trim()) {
          lines.push(`- **${rel.name}** (${rel.relation || 'Connection'}): ${rel.note}`);
        }
      }
    } else if (panel.kind === 'meters' && panel.meters) {
      for (const m of panel.meters) {
        lines.push(`- **${m.label}:** ${m.value}/100`);
      }
    }
    lines.push('');
  }
  return lines.join('\n').trim();
}
