import JSZip from 'jszip';
import {
  CuratedBookshelf,
  CustomFontAsset,
  DictionaryEntry,
  DocumentChatMessage,
  DocumentComment,
  DocumentDraft,
  DocumentVersion,
  ManuscriptSection,
  MoodboardConnection,
  MoodboardItem,
  OutlineColumn,
  StoryCard,
  TimelineEvent,
  UserProfile,
  WritingDocument,
  WritingGroup,
} from '../types';
import { escapeHtmlText, sanitizeRichHtml } from './htmlSanitizer';
import { countWordsFromHtml, makeId } from '../services/storageService';

export interface CompleteWorkspaceBackup {
  schemaVersion: number;
  exportedAt: string;
  profile?: Partial<UserProfile>;
  documents?: WritingDocument[];
  drafts?: Record<string, DocumentDraft[]>;
  versions?: Record<string, DocumentVersion[]>;
  comments?: Record<string, DocumentComment[]>;
  chat?: Record<string, DocumentChatMessage[]>;
  cards?: StoryCard[];
  timelineEvents?: TimelineEvent[];
  moodboard?: MoodboardItem[];
  moodboardConnections?: MoodboardConnection[];
  moodboardPalette?: string[];
  outlineColumns?: OutlineColumn[];
  customFonts?: CustomFontAsset[];
  customDictionary?: DictionaryEntry[];
  curatedBookshelves?: CuratedBookshelf[];
  writingGroups?: WritingGroup[];
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function safeFileSlug(title: string): string {
  const cleaned = (title || 'manuscript')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'manuscript';
}

// ============================================================================
// Markdown / Plain Text / HTML / DOCX Importers
// ============================================================================

export function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inList = false;

  const formatInline = (text: string): string => {
    let s = escapeHtmlText(text);
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__(.+?)__/g, '<strong>$1</strong>');
    s = s.replace(/\*(.+?)\*/g, '<em>$1</em>');
    s = s.replace(/_(.+?)_/g, '<em>$1</em>');
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    return s;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      continue;
    }
    if (line.startsWith('### ')) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      out.push(`<h3>${formatInline(line.slice(4))}</h3>`);
    } else if (line.startsWith('## ')) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      out.push(`<h2>${formatInline(line.slice(3))}</h2>`);
    } else if (line.startsWith('# ')) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      out.push(`<h1>${formatInline(line.slice(2))}</h1>`);
    } else if (line.startsWith('> ')) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      out.push(`<blockquote>${formatInline(line.slice(2))}</blockquote>`);
    } else if (/^[-*+]\s+/.test(line)) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${formatInline(line.replace(/^[-*+]\s+/, ''))}</li>`);
    } else {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      out.push(`<p>${formatInline(line)}</p>`);
    }
  }
  if (inList) out.push('</ul>');
  return sanitizeRichHtml(out.join('\n'));
}

export function plainTextToHtml(text: string): string {
  const blocks = text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);
  if (blocks.length === 0) return '<p></p>';
  return sanitizeRichHtml(
    blocks
      .map((block) => `<p>${escapeHtmlText(block).replace(/\n/g, '<br/>')}</p>`)
      .join('\n')
  );
}

/**
 * Parses a .docx archive in-browser using JSZip + DOMParser on word/document.xml,
 * preserving Heading 1/2/3, bold, italic, underline, and paragraph boundaries.
 */
export async function parseDocxFileToHtml(file: File): Promise<{
  title: string;
  html: string;
  sections: ManuscriptSection[];
}> {
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);
  const docXmlEntry = zip.file('word/document.xml');
  if (!docXmlEntry) {
    throw new Error('This .docx file does not contain a readable word/document.xml body.');
  }
  const xmlText = await docXmlEntry.async('text');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'application/xml');

  const paragraphs = Array.from(xmlDoc.getElementsByTagNameNS('*', 'p'));
  const blocks: Array<{ tag: 'h1' | 'h2' | 'h3' | 'p'; html: string; text: string }> = [];

  paragraphs.forEach((pEl) => {
    let tag: 'h1' | 'h2' | 'h3' | 'p' = 'p';
    const pStyle = pEl.getElementsByTagNameNS('*', 'pStyle')[0];
    const styleVal = (pStyle?.getAttribute('w:val') || pStyle?.getAttribute('val') || '').toLowerCase();
    if (styleVal.includes('heading1') || styleVal === 'title') tag = 'h1';
    else if (styleVal.includes('heading2') || styleVal === 'subtitle') tag = 'h2';
    else if (styleVal.includes('heading3')) tag = 'h3';

    const runs = Array.from(pEl.getElementsByTagNameNS('*', 'r'));
    let innerHtml = '';
    let plainText = '';

    runs.forEach((rEl) => {
      const tNodes = Array.from(rEl.getElementsByTagNameNS('*', 't'));
      const runText = tNodes.map((n) => n.textContent || '').join('');
      if (!runText) return;
      plainText += runText;

      const rPr = rEl.getElementsByTagNameNS('*', 'rPr')[0];
      const isBold = rPr ? rPr.getElementsByTagNameNS('*', 'b').length > 0 : false;
      const isItalic = rPr ? rPr.getElementsByTagNameNS('*', 'i').length > 0 : false;
      const isUnderline = rPr ? rPr.getElementsByTagNameNS('*', 'u').length > 0 : false;

      let chunk = escapeHtmlText(runText);
      if (isUnderline) chunk = `<u>${chunk}</u>`;
      if (isItalic) chunk = `<em>${chunk}</em>`;
      if (isBold) chunk = `<strong>${chunk}</strong>`;
      innerHtml += chunk;
    });

    if (plainText.trim()) {
      blocks.push({ tag, html: `<${tag}>${innerHtml}</${tag}>`, text: plainText.trim() });
    }
  });

  const fallbackTitle = file.name.replace(/\.docx$/i, '').replace(/[_-]+/g, ' ').trim() || 'Imported Manuscript';
  const fullHtml = sanitizeRichHtml(blocks.map((b) => b.html).join('\n') || '<p></p>');

  // Automatically split into chapters if there are multiple H1 headings
  const h1Indices = blocks.reduce<number[]>((acc, b, idx) => {
    if (b.tag === 'h1') acc.push(idx);
    return acc;
  }, []);

  const now = Date.now();
  const sections: ManuscriptSection[] = [];
  if (h1Indices.length >= 2) {
    for (let i = 0; i < h1Indices.length; i += 1) {
      const start = h1Indices[i];
      const end = i + 1 < h1Indices.length ? h1Indices[i + 1] : blocks.length;
      const slice = blocks.slice(start, end);
      const secTitle = slice[0]?.text.slice(0, 120) || `Chapter ${i + 1}`;
      const secHtml = sanitizeRichHtml(slice.map((b) => b.html).join('\n'));
      sections.push({
        id: makeId('sec'),
        kind: 'chapter',
        title: secTitle,
        status: 'draft',
        contentHtml: secHtml,
        wordCount: countWordsFromHtml(secHtml),
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  return {
    title: fallbackTitle,
    html: fullHtml,
    sections,
  };
}

export async function importManuscriptFiles(
  files: FileList | File[],
  ownerId: string,
  ownerName: string,
  ownerHandle?: string
): Promise<WritingDocument[]> {
  const fileArr = Array.from(files);
  const importedDocs: WritingDocument[] = [];
  const now = Date.now();

  for (const file of fileArr) {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const cleanTitle =
      file.name.replace(/\.(docx|md|markdown|html|htm|txt)$/i, '').replace(/[_-]+/g, ' ').trim() ||
      'Imported Draft';

    let contentHtml = '<p></p>';
    let sections: ManuscriptSection[] | undefined = undefined;

    if (ext === 'docx') {
      const parsed = await parseDocxFileToHtml(file);
      contentHtml = parsed.html;
      if (parsed.sections.length > 0) {
        sections = parsed.sections;
      }
    } else {
      const text = await file.text();
      if (ext === 'md' || ext === 'markdown') {
        contentHtml = markdownToHtml(text);
      } else if (ext === 'html' || ext === 'htm') {
        const bodyMatch = text.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
        contentHtml = sanitizeRichHtml(bodyMatch ? bodyMatch[1] : text);
      } else {
        contentHtml = plainTextToHtml(text);
      }
    }

    const totalWords = sections
      ? sections.reduce((sum, s) => sum + (s.wordCount || 0), 0)
      : countWordsFromHtml(contentHtml);

    importedDocs.push({
      id: makeId('doc'),
      ownerId,
      ownerName,
      ownerHandle,
      title: cleanTitle.slice(0, 140),
      mood: sections && sections.length > 1 ? 'novel' : 'casual',
      contentHtml: sections && sections.length > 0 ? sections[0].contentHtml : contentHtml,
      sections,
      synopsis: `Imported from ${file.name}`,
      coverUrl: '',
      wordCount: totalWords,
      wordGoal: Math.max(500, Math.ceil(totalWords / 500) * 500),
      isPublic: false,
      visibility: 'private',
      readingCircleEnabled: false,
      collaboratorIds: [],
      tags: ['imported'],
      stickers: [],
      marginNotes: '',
      publication: {
        format: sections && sections.length > 1 ? 'novel' : 'chapbook',
        paperTexture: 'cream',
        pageLayout: 'classic-book',
        showIllustrations: true,
        readingModeDefault: 'flipbook',
        visibility: 'private',
      },
      createdAt: now,
      updatedAt: now,
    });
  }

  return importedDocs;
}

// ============================================================================
// Native DOCX & EPUB 3 Exporters
// ============================================================================

function xmlEscape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function htmlToPlainParagraphs(html: string): Array<{ kind: 'h1' | 'h2' | 'p'; text: string }> {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(`<div>${sanitizeRichHtml(html)}</div>`, 'text/html');
  const root = parsed.body.firstElementChild;
  if (!root) return [];
  const results: Array<{ kind: 'h1' | 'h2' | 'p'; text: string }> = [];

  Array.from(root.children).forEach((el) => {
    const tag = el.tagName.toLowerCase();
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) return;
    if (tag === 'h1') results.push({ kind: 'h1', text });
    else if (tag === 'h2' || tag === 'h3') results.push({ kind: 'h2', text });
    else results.push({ kind: 'p', text });
  });

  if (results.length === 0) {
    const fallback = (root.textContent || '').trim();
    if (fallback) results.push({ kind: 'p', text: fallback });
  }
  return results;
}

function getAllManuscriptChapters(docItem: WritingDocument): Array<{ title: string; html: string }> {
  const sections = (docItem.sections || []).filter(
    (s) => s.kind === 'chapter' || s.kind === 'scene'
  );
  if (sections.length > 0) {
    return sections.map((s) => ({
      title: s.title || 'Chapter',
      html: s.contentHtml || '<p></p>',
    }));
  }
  return [
    {
      title: docItem.title || 'Untitled Manuscript',
      html: docItem.contentHtml || '<p></p>',
    },
  ];
}

export async function exportDocumentAsDocx(docItem: WritingDocument): Promise<void> {
  const zip = new JSZip();
  const chapters = getAllManuscriptChapters(docItem);

  const paragraphXmlParts: string[] = [];
  // Title header
  paragraphXmlParts.push(
    `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="44"/></w:rPr><w:t>${xmlEscape(
      docItem.title || 'Untitled'
    )}</w:t></w:r></w:p>`
  );
  paragraphXmlParts.push(
    `<w:p><w:r><w:rPr><w:i/><w:color w:val="666666"/></w:rPr><w:t>By ${xmlEscape(
      docItem.ownerName || 'Writer'
    )}</w:t></w:r></w:p>`
  );

  chapters.forEach((chapter, idx) => {
    if (chapters.length > 1) {
      paragraphXmlParts.push(
        `<w:p><w:pPr><w:pStyle w:val="Heading1"/>${
          idx > 0 ? '<w:pageBreakBefore/>' : ''
        }</w:pPr><w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:t>${xmlEscape(
          chapter.title
        )}</w:t></w:r></w:p>`
      );
    }
    const paras = htmlToPlainParagraphs(chapter.html);
    paras.forEach((p) => {
      if (p.kind === 'h1') {
        paragraphXmlParts.push(
          `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:t>${xmlEscape(
            p.text
          )}</w:t></w:r></w:p>`
        );
      } else if (p.kind === 'h2') {
        paragraphXmlParts.push(
          `<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="26"/></w:rPr><w:t>${xmlEscape(
            p.text
          )}</w:t></w:r></w:p>`
        );
      } else {
        paragraphXmlParts.push(
          `<w:p><w:r><w:t xml:space="preserve">${xmlEscape(p.text)}</w:t></w:r></w:p>`
        );
      }
    });
  });

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );

  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphXmlParts.join('\n    ')}
    <w:sectPr/>
  </w:body>
</w:document>`
  );

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  triggerBlobDownload(blob, `${safeFileSlug(docItem.title)}.docx`);
}

export async function exportDocumentAsEpub(docItem: WritingDocument): Promise<void> {
  const zip = new JSZip();
  const chapters = getAllManuscriptChapters(docItem);
  const bookId = `urn:uuid:${docItem.id || makeId('epub')}`;
  const nowIso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');

  // mimetype MUST be stored uncompressed as first entry per EPUB 3 spec
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  zip.file(
    'OEBPS/style.css',
    `body { font-family: Georgia, serif; line-height: 1.7; margin: 1.5em; color: #1f1c18; }
h1, h2, h3 { font-weight: 600; line-height: 1.25; margin-top: 1.4em; }
p { margin: 0 0 1em 0; text-indent: 1.2em; }
blockquote { margin: 1.2em 1.5em; font-style: italic; }`
  );

  const manifestItems: string[] = [
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `<item id="css" href="style.css" media-type="text/css"/>`,
  ];
  const spineItems: string[] = [];
  const navLinks: string[] = [];

  chapters.forEach((chapter, idx) => {
    const fileId = `ch${idx + 1}`;
    const href = `${fileId}.xhtml`;
    manifestItems.push(`<item id="${fileId}" href="${href}" media-type="application/xhtml+xml"/>`);
    spineItems.push(`<itemref idref="${fileId}"/>`);
    navLinks.push(`<li><a href="${href}">${xmlEscape(chapter.title)}</a></li>`);

    const paras = htmlToPlainParagraphs(chapter.html);
    const bodyXhtml = paras
      .map((p) => {
        if (p.kind === 'h1') return `<h1>${xmlEscape(p.text)}</h1>`;
        if (p.kind === 'h2') return `<h2>${xmlEscape(p.text)}</h2>`;
        return `<p>${xmlEscape(p.text)}</p>`;
      })
      .join('\n    ');

    zip.file(
      `OEBPS/${href}`,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="en">
<head>
  <title>${xmlEscape(chapter.title)}</title>
  <link rel="stylesheet" type="text/css" href="style.css"/>
</head>
<body>
  <h1>${xmlEscape(chapter.title)}</h1>
  ${bodyXhtml || '<p></p>'}
</body>
</html>`
    );
  });

  zip.file(
    'OEBPS/nav.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en">
<head><title>${xmlEscape(docItem.title || 'Contents')}</title></head>
<body>
  <nav epub:type="toc">
    <h1>Contents</h1>
    <ol>
      ${navLinks.join('\n      ')}
    </ol>
  </nav>
</body>
</html>`
  );

  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">${xmlEscape(bookId)}</dc:identifier>
    <dc:title>${xmlEscape(docItem.title || 'Untitled')}</dc:title>
    <dc:creator>${xmlEscape(docItem.ownerName || 'Writer')}</dc:creator>
    <dc:language>en</dc:language>
    <meta property="dcterms:modified">${nowIso}</meta>
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine>
    ${spineItems.join('\n    ')}
  </spine>
</package>`
  );

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/epub+zip',
  });
  triggerBlobDownload(blob, `${safeFileSlug(docItem.title)}.epub`);
}

export function exportDocumentAsMarkdown(docItem: WritingDocument): void {
  const chapters = getAllManuscriptChapters(docItem);
  const parts: string[] = [
    `# ${docItem.title || 'Untitled'}`,
    `_By ${docItem.ownerName || 'Writer'}_`,
    '',
  ];
  chapters.forEach((chapter) => {
    if (chapters.length > 1) {
      parts.push(`## ${chapter.title}`, '');
    }
    const paras = htmlToPlainParagraphs(chapter.html);
    paras.forEach((p) => {
      if (p.kind === 'h1') parts.push(`# ${p.text}`, '');
      else if (p.kind === 'h2') parts.push(`## ${p.text}`, '');
      else parts.push(p.text, '');
    });
  });
  const blob = new Blob([parts.join('\n')], { type: 'text/markdown;charset=utf-8' });
  triggerBlobDownload(blob, `${safeFileSlug(docItem.title)}.md`);
}

// ============================================================================
// Complete Workspace JSON Backup & Restore
// ============================================================================

export function downloadWorkspaceBackup(backupJson: string): void {
  const stamp = new Date().toISOString().slice(0, 10);
  const blob = new Blob([backupJson], { type: 'application/json;charset=utf-8' });
  triggerBlobDownload(blob, `october-complete-backup-${stamp}.json`);
}

export function parseAndValidateWorkspaceBackup(rawJson: string): {
  ok: boolean;
  data?: CompleteWorkspaceBackup;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawJson) as CompleteWorkspaceBackup;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Backup file is not a valid JSON object.' };
    }
    if (!Array.isArray(parsed.documents) && !parsed.profile && !Array.isArray(parsed.cards)) {
      return {
        ok: false,
        error: 'This JSON file does not appear to be an October workspace backup.',
      };
    }
    // Sanitize all HTML inside restored manuscripts/sections
    if (Array.isArray(parsed.documents)) {
      parsed.documents = parsed.documents.map((docItem) => ({
        ...docItem,
        contentHtml: sanitizeRichHtml(docItem.contentHtml || ''),
        sections: Array.isArray(docItem.sections)
          ? docItem.sections.map((s) => ({
              ...s,
              contentHtml: sanitizeRichHtml(s.contentHtml || ''),
            }))
          : undefined,
      }));
    }
    return { ok: true, data: parsed };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not parse backup JSON.',
    };
  }
}

export interface PrintPdfOptions {
  trimSize?: 'trade-6x9' | 'letter';
  customFontFamily?: string;
  poetryCentered?: boolean;
  illustrationUrls?: string[];
}

/**
 * Generates a print-ready, book-typeset HTML document with @page rules,
 * running titles, page counters, Fraunces chapter headings, Newsreader serif
 * body copy, and automatic chapter page breaks.
 */
export function buildPrintReadyBookHtml(
  doc: WritingDocument,
  options: PrintPdfOptions = {}
): string {
  const title = escapeHtmlText(doc.title || 'Untitled Manuscript');
  const author = escapeHtmlText(doc.ownerName || 'October Writer');
  const synopsis = doc.synopsis ? escapeHtmlText(doc.synopsis) : '';
  const chapters = getAllManuscriptChapters(doc);
  const trimCss =
    options.trimSize === 'letter'
      ? 'size: letter; margin: 1in 0.9in;'
      : 'size: 6in 9in; margin: 0.85in 0.72in 0.85in 0.82in;';

  const bodyFont = options.customFontFamily
    ? `'${options.customFontFamily.replace(/['"\\<>]/g, '')}', 'Newsreader', Georgia, serif`
    : `'Newsreader', Georgia, 'Times New Roman', serif`;

  const chapterSections = chapters
    .map((ch, idx) => {
      const chTitle = escapeHtmlText(ch.title || `Chapter ${idx + 1}`);
      const safeBody = sanitizeRichHtml(ch.html || '<p></p>');
      const chapterNum = chapters.length > 1 ? `<p class="chapter-num">Chapter ${idx + 1}</p>` : '';
      return `<section class="chapter">
  <header class="chapter-header">
    ${chapterNum}
    <h2 class="chapter-title">${chTitle}</h2>
    <div class="chapter-rule" aria-hidden="true"></div>
  </header>
  <div class="chapter-body">${safeBody}</div>
</section>`;
    })
    .join('\n');

  const illustrationsMarkup =
    options.illustrationUrls && options.illustrationUrls.length > 0
      ? `<section class="illustrations">
  ${options.illustrationUrls
    .slice(0, 8)
    .map((url) => `<figure><img src="${escapeHtmlText(url)}" alt="Edition illustration" /></figure>`)
    .join('\n')}
</section>`
      : '';

  const year = new Date().getFullYear();

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${title} — Print Edition</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&display=swap" rel="stylesheet" />
  <style>
    @page {
      ${trimCss}
      @top-center {
        content: "${title.replace(/"/g, '\\"')}";
        font-family: 'Newsreader', Georgia, serif;
        font-size: 8.5pt;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #6a574b;
      }
      @bottom-center {
        content: counter(page);
        font-family: 'Newsreader', Georgia, serif;
        font-size: 9pt;
        color: #6a574b;
      }
    }
    @page :first {
      @top-center { content: none; }
      @bottom-center { content: none; }
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #231914;
      font-family: ${bodyFont};
      font-size: 11pt;
      line-height: 1.66;
      -webkit-font-smoothing: antialiased;
    }
    .title-page {
      min-height: 92vh;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      text-align: center;
      padding: 1.2in 0.4in;
      page-break-after: always;
      break-after: page;
    }
    .title-page .imprint {
      font-size: 8.5pt;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #6a574b;
      margin: 0 0 28pt;
    }
    .title-page h1 {
      font-family: 'Fraunces', Georgia, serif;
      font-size: 28pt;
      font-weight: 500;
      line-height: 1.18;
      margin: 0 0 14pt;
      color: #231914;
    }
    .title-page .author {
      font-size: 12pt;
      color: #524238;
      margin: 0 0 28pt;
    }
    .title-page .ornament {
      width: 54pt;
      height: 1pt;
      background: #c25224;
      margin: 0 auto 24pt;
    }
    .title-page .synopsis {
      max-width: 340pt;
      font-style: italic;
      font-size: 10.5pt;
      color: #5c4b41;
      margin: 0;
    }
    .colophon {
      margin-top: auto;
      padding-top: 40pt;
      font-size: 8.5pt;
      color: #7c695d;
    }
    .chapter {
      break-before: page;
      page-break-before: always;
    }
    hr.october-page-break,
    hr[data-page-break="true"] {
      border: 0;
      height: 0;
      margin: 0;
      page-break-after: always;
      break-after: page;
    }
    .chapter-header {
      text-align: center;
      margin: 0 0 24pt;
      padding-top: 18pt;
      break-after: avoid;
    }
    .chapter-num {
      font-size: 8.5pt;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: #c25224;
      margin: 0 0 6pt;
    }
    .chapter-title {
      font-family: 'Fraunces', Georgia, serif;
      font-size: 19pt;
      font-weight: 500;
      margin: 0 0 12pt;
      color: #231914;
    }
    .chapter-rule {
      width: 36pt;
      height: 1pt;
      background: #d9cfc2;
      margin: 0 auto;
    }
    .chapter-body {
      text-align: ${options.poetryCentered ? 'center' : 'justify'};
      hyphens: auto;
    }
    .chapter-body p {
      margin: 0 0 0.7em;
      orphans: 3;
      widows: 3;
    }
    .chapter-body p + p {
      text-indent: ${options.poetryCentered ? '0' : '1.4em'};
    }
    .chapter-body h1, .chapter-body h2, .chapter-body h3 {
      font-family: 'Fraunces', Georgia, serif;
      font-weight: 500;
      margin: 1.4em 0 0.5em;
      text-align: left;
      break-after: avoid;
    }
    .chapter-body blockquote {
      margin: 1.1em 1.6em;
      padding-left: 0.9em;
      border-left: 1.5pt solid #c25224;
      color: #4f4037;
      font-style: italic;
    }
    .chapter-body .october-mention-token {
      font-weight: 500;
      color: #231914;
    }
    .illustrations {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12pt;
      margin: 16pt 0;
      break-inside: avoid;
    }
    .illustrations figure { margin: 0; }
    .illustrations img {
      width: 100%;
      max-height: 220pt;
      object-fit: cover;
      border-radius: 4pt;
    }
    @media screen {
      body {
        max-width: 6in;
        margin: 0 auto;
        padding: 24px;
      }
    }
  </style>
</head>
<body>
  <section class="title-page">
    <p class="imprint">October Print Edition</p>
    <h1>${title}</h1>
    <p class="author">by ${author}</p>
    <div class="ornament" aria-hidden="true"></div>
    ${synopsis ? `<p class="synopsis">${synopsis}</p>` : ''}
    <p class="colophon">${Math.max(0, doc.wordCount || 0).toLocaleString()} words · Typeset in Fraunces &amp; Newsreader · ${year}</p>
  </section>
  ${illustrationsMarkup}
  <main>
    ${chapterSections}
  </main>
</body>
</html>`;
}

/**
 * Triggers a clean print-ready PDF export via a hidden same-origin iframe
 * (never uses window.open so it works reliably inside embedded preview iframes).
 */
export function exportDocumentAsPrintPdf(
  doc: WritingDocument,
  options: PrintPdfOptions = {}
): void {
  if (typeof window === 'undefined' || typeof window.document === 'undefined') return;
  const html = buildPrintReadyBookHtml(doc, options);
  const iframe = window.document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  window.document.body.appendChild(iframe);

  const cleanup = () => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  const frameWin = iframe.contentWindow;
  const frameDoc = frameWin?.document;
  if (!frameWin || !frameDoc) {
    cleanup();
    return;
  }

  frameDoc.open();
  frameDoc.write(html);
  frameDoc.close();

  let printed = false;
  const runPrint = () => {
    if (printed) return;
    printed = true;
    try {
      frameWin.focus();
      frameWin.print();
    } finally {
      window.setTimeout(cleanup, 1200);
    }
  };

  const fontsReady = (frameDoc as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready;
  if (fontsReady) {
    void Promise.race([
      fontsReady,
      new Promise((resolve) => window.setTimeout(resolve, 600)),
    ]).then(() => {
      window.setTimeout(runPrint, 120);
    });
  } else {
    window.setTimeout(runPrint, 280);
  }
}
