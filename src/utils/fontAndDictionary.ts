import { CustomFontAsset, DictionaryEntry, StoryCard } from '../types';

const FONT_STYLE_TAG_ID = 'october-uploaded-fonts-style';

export function inferFontFormat(fileName: string): CustomFontAsset['format'] {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.woff2')) return 'woff2';
  if (lower.endsWith('.woff')) return 'woff';
  if (lower.endsWith('.otf')) return 'opentype';
  return 'truetype';
}

export function sanitizeFontFamilyName(raw: string): string {
  const cleaned = raw
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9 _-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, 48) || 'Custom Font';
}

export function syncCustomFontsToDocument(fonts: CustomFontAsset[]): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  let styleEl = document.getElementById(FONT_STYLE_TAG_ID) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = FONT_STYLE_TAG_ID;
    document.head.appendChild(styleEl);
  }

  const rules = fonts
    .filter((f) => f.dataUrl && f.familyName)
    .map((f) => {
      const safeFamily = f.familyName.replace(/"/g, '');
      return `@font-face {
  font-family: "${safeFamily}";
  src: url("${f.dataUrl}") format("${f.format}");
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
}`;
    });

  styleEl.textContent = rules.join('\n\n');
}

// Compact high-frequency literary English lexicon so unusual / fictional terms surface reliably
// for writers who want to save worldbuilding vocabulary to their Custom Dictionary.
const COMMON_WORDS = new Set([
  'a','about','above','across','after','again','against','age','ago','air','all','almost','alone','along','already','also','although','always','am','among','an','and','another','answer','any','anyone','anything','are','around','as','ask','asked','at','away',
  'back','bad','be','because','become','been','before','began','begin','behind','being','believe','below','beneath','beside','best','better','between','beyond','big','black','blue','body','book','books','both','boy','breath','bring','broke','broken','brought','brown','build','built','but','by',
  'call','called','came','can','cannot','care','carry','case','caught','change','changed','chapter','child','children','city','clear','close','closed','cold','color','come','comes','coming','could','country','course','cover','cup',
  'dark','darkness','day','days','dead','dear','deep','desk','did','different','do','does','doing','done','door','doors','down','draft','drafts','draw','dream','dreams','drink','dry','during','dusk',
  'each','early','earth','east','easy','eat','edge','else','empty','end','ended','enough','enter','entered','even','evening','ever','every','everyone','everything','eye','eyes',
  'face','fact','fall','fallen','falling','family','far','fast','father','feel','feeling','feet','fell','felt','few','field','filled','find','fine','finger','fingers','fire','first','five','floor','fog','follow','followed','foot','for','forest','forget','forgot','form','found','four','free','friend','friends','from','front','full',
  'gave','get','getting','girl','give','given','glass','go','goes','going','gold','golden','gone','good','got','gray','great','green','grey','ground','group','grow','grew',
  'had','hair','half','hall','hand','hands','happen','happened','happy','hard','has','have','having','he','head','hear','heard','heart','heavy','held','help','her','here','hers','herself','high','hill','him','himself','his','hold','holding','home','hope','hour','hours','house','how','however','hundred',
  'i','idea','ideas','if','image','in','ink','inside','instead','into','is','island','it','its','itself',
  'just','keep','keeper','keeping','kept','key','kind','knew','know','known',
  'lamp','land','lantern','large','last','late','later','laugh','laughed','lay','lead','leaf','learn','learned','least','leave','leaving','left','legs','less','let','letter','letters','library','life','light','lighthouse','like','liked','line','lines','lips','listen','listened','little','live','lived','living','long','longer','look','looked','looking','lost','love','loved','low',
  'made','make','making','man','many','map','margin','mark','matter','may','maybe','me','mean','meaning','meant','memory','men','met','middle','midnight','might','mile','miles','mind','mine','minute','minutes','mirror','mist','moment','moments','month','months','moon','more','morning','most','mother','mountain','mouth','move','moved','moving','much','music','must','my','myself',
  'name','names','narrow','near','nearly','neck','need','needed','neither','never','new','next','night','nights','nine','no','nobody','noise','none','nor','north','nose','not','note','notebook','notes','nothing','noticed','now','number',
  'october','of','off','often','oh','old','on','once','one','ones','only','open','opened','opening','or','order','other','others','our','ours','out','outside','over','own',
  'page','pages','pale','paper','part','pass','passed','past','path','pause','paused','pen','people','perhaps','person','pick','picked','picture','piece','place','places','plan','play','played','please','pocket','poem','poems','poetry','point','poor','possible','pour','poured','power','present','pretty','probably','promise','promised','pull','pulled','put',
  'question','quick','quickly','quiet','quietly','quite',
  'radio','rain','ran','rather','reach','reached','read','reader','readers','reading','ready','real','really','reason','red','remember','remembered','rest','return','returned','right','ring','river','road','rock','room','rooms','rose','round','run','running',
  'said','salt','same','sat','save','saved','saw','say','saying','says','scene','sea','search','second','secret','see','seem','seemed','seems','seen','send','sense','sent','sentence','set','seven','several','shadow','shadows','shall','shape','share','shared','she','sheet','shelf','ship','shore','short','shoulder','should','show','showed','shut','side','sigh','sighed','sight','sign','signal','silence','silent','silver','simple','since','sing','single','sister','sit','sitting','six','skin','sky','sleep','slow','slowly','small','smell','smile','smiled','smoke','snow','so','soft','softly','some','someone','something','sometimes','somewhere','son','song','soon','sorry','sound','sounds','south','space','speak','speaking','spoke','spring','stairs','stand','standing','star','stars','start','started','state','stay','stayed','steam','step','stepped','steps','still','stone','stood','stop','stopped','stories','storm','story','straight','strange','street','strong','studio','study','such','suddenly','summer','sun','sunlight','sure','surface','sweet',
  'table','take','taken','taking','talk','talked','talking','tall','tea','teacup','tell','telling','ten','than','thank','that','the','their','theirs','them','themselves','then','there','these','they','thick','thin','thing','things','think','thinking','third','this','those','though','thought','thoughts','thousand','three','through','throw','tide','time','times','tiny','to','today','together','told','tomorrow','tone','tonight','too','took','top','touch','touched','toward','towards','town','train','tree','trees','tried','true','truth','try','trying','turn','turned','turning','twenty','two',
  'under','understand','understood','until','up','upon','us','use','used','using','usually',
  'very','voice','voices','wait','waited','waiting','wake','walk','walked','walking','wall','walls','want','wanted','warm','was','watch','watched','watching','water','wave','waves','way','ways','we','wear','weather','week','weeks','welcome','well','went','were','west','wet','what','whatever','when','where','whether','which','while','whisper','whispered','white','who','whole','whom','whose','why','wide','wife','wild','will','wind','window','windows','wine','winter','wish','with','within','without','woke','woman','women','wonder','wondered','wood','wooden','word','words','work','worked','working','world','worry','worse','worst','worth','would','write','writer','writers','writing','written','wrong','wrote',
  'year','years','yellow','yes','yesterday','yet','you','young','your','yours','yourself','zine','zines',
]);

export interface SpellDictionaryReport {
  sentencesCount: number;
  avgSentenceLen: number;
  repeatedWords: string[];
  unfamiliarWords: { word: string; count: number }[];
  recognizedCustomWords: string[];
}

export function analyzeTextWithDictionary(
  html: string,
  dictionary: DictionaryEntry[],
  cards: StoryCard[] = []
): SpellDictionaryReport {
  const plain = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const rawTokens = plain ? plain.split(' ') : [];

  const repeated: string[] = [];
  for (let i = 1; i < rawTokens.length; i++) {
    const a = rawTokens[i - 1].replace(/[^a-zA-Z'-]/g, '').toLowerCase();
    const b = rawTokens[i].replace(/[^a-zA-Z'-]/g, '').toLowerCase();
    if (a && a === b && a.length > 2) {
      repeated.push(rawTokens[i].replace(/[^a-zA-Z'-]/g, ''));
    }
  }

  const dictSet = new Set(dictionary.map((d) => d.word.trim().toLowerCase()).filter(Boolean));
  const wikiTerms = new Set<string>();
  for (const c of cards) {
    for (const part of [c.title, ...(c.aliases || [])]) {
      part
        .split(/\s+/)
        .map((w) => w.replace(/[^a-zA-Z'-]/g, '').toLowerCase())
        .filter((w) => w.length >= 2)
        .forEach((w) => wikiTerms.add(w));
    }
  }

  const unfamiliarCounts = new Map<string, { display: string; count: number }>();
  const recognizedCustom = new Set<string>();

  for (const tok of rawTokens) {
    const cleaned = tok.replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, '');
    if (!cleaned || cleaned.length < 3) continue;
    const lower = cleaned.toLowerCase();

    if (dictSet.has(lower)) {
      recognizedCustom.add(cleaned);
      continue;
    }
    if (wikiTerms.has(lower) || COMMON_WORDS.has(lower)) continue;
    // Allow simple plural / past / gerund stems of common words
    if (
      (lower.endsWith('s') && COMMON_WORDS.has(lower.slice(0, -1))) ||
      (lower.endsWith('ed') && COMMON_WORDS.has(lower.slice(0, -2))) ||
      (lower.endsWith('ing') && COMMON_WORDS.has(lower.slice(0, -3))) ||
      (lower.endsWith('ly') && COMMON_WORDS.has(lower.slice(0, -2)))
    ) {
      continue;
    }

    const existing = unfamiliarCounts.get(lower);
    if (existing) {
      existing.count += 1;
    } else {
      unfamiliarCounts.set(lower, { display: cleaned, count: 1 });
    }
  }

  const sentences = plain.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const avgSentenceLen =
    sentences.length > 0 ? Math.round(rawTokens.length / sentences.length) : 0;

  return {
    sentencesCount: sentences.length,
    avgSentenceLen,
    repeatedWords: Array.from(new Set(repeated)).slice(0, 6),
    unfamiliarWords: Array.from(unfamiliarCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 14)
      .map((v) => ({ word: v.display, count: v.count })),
    recognizedCustomWords: Array.from(recognizedCustom).slice(0, 12),
  };
}
