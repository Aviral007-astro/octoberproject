import { isSafePhotoStickerDataUrl } from './photoStickerData';
/**
 * Strict allowlist sanitizers for rich prose HTML and inline vector sticker SVGs.
 * Protects readers and writers from embedded scripts, event handlers, dangerous protocols,
 * and unsafe SVG elements across the editor, flipbook, moodboard, and cloud-loaded documents.
 */

const ALLOWED_HTML_TAGS = new Set([
  'p',
  'br',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'ul',
  'ol',
  'li',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'del',
  'ins',
  'span',
  'div',
  'hr',
  'a',
  'sup',
  'sub',
  'mark',
  'pre',
  'code',
]);

const DROP_ENTIRELY_HTML_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'applet',
  'svg',
  'math',
  'form',
  'input',
  'textarea',
  'select',
  'button',
  'link',
  'meta',
  'base',
  'template',
  'noscript',
]);

const ALLOWED_HTML_CLASSES = new Set([
  'october-spoiler',
  'october-mention-token',
  'october-page-break',
]);

const ALLOWED_INLINE_STYLE_PROPS = new Set([
  'text-align',
  'font-weight',
  'font-style',
  'text-decoration',
  'color',
  'background-color',
]);

const SAFE_STYLE_VALUE_RE = /^[a-zA-Z0-9#(),.\s%-]{1,60}$/;
const DANGEROUS_STYLE_RE = /(url\s*\(|expression\s*\(|javascript:|data:|@import|behavior\s*:)/i;

const ALLOWED_SVG_TAGS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'rect',
  'line',
  'polyline',
  'polygon',
  'defs',
  'lineargradient',
  'radialgradient',
  'stop',
  'title',
]);

const ALLOWED_SVG_ATTRS = new Set([
  'viewbox',
  'width',
  'height',
  'xmlns',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-miterlimit',
  'opacity',
  'fill-opacity',
  'stroke-opacity',
  'fill-rule',
  'clip-rule',
  'd',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'points',
  'transform',
  'offset',
  'stop-color',
  'stop-opacity',
  'id',
  'gradientunits',
  'gradienttransform',
  'class',
]);

export function escapeHtmlText(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed, 'https://october.invalid');
    if (
      parsed.protocol === 'http:' ||
      parsed.protocol === 'https:' ||
      parsed.protocol === 'mailto:'
    ) {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

function sanitizeInlineStyle(rawStyle: string): string {
  const safeParts: string[] = [];
  for (const decl of rawStyle.split(';')) {
    const idx = decl.indexOf(':');
    if (idx <= 0) continue;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const val = decl.slice(idx + 1).trim();
    if (!ALLOWED_INLINE_STYLE_PROPS.has(prop)) continue;
    if (!val || DANGEROUS_STYLE_RE.test(val) || !SAFE_STYLE_VALUE_RE.test(val)) continue;
    safeParts.push(`${prop}: ${val}`);
  }
  return safeParts.join('; ');
}

function sanitizeHtmlNode(node: Node, targetDoc: Document): Node | null {
  if (node.nodeType === Node.TEXT_NODE) {
    return targetDoc.createTextNode(node.textContent || '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as Element;
  const tag = el.tagName.toLowerCase();

  if (DROP_ENTIRELY_HTML_TAGS.has(tag)) {
    return null;
  }

  // Unwrap unknown non-dangerous wrapper tags into a fragment keeping safe children
  if (!ALLOWED_HTML_TAGS.has(tag)) {
    const frag = targetDoc.createDocumentFragment();
    el.childNodes.forEach((child) => {
      const clean = sanitizeHtmlNode(child, targetDoc);
      if (clean) frag.appendChild(clean);
    });
    return frag;
  }

  const cleanEl = targetDoc.createElement(tag);

  if (tag === 'a') {
    const href = el.getAttribute('href');
    const safeHref = href ? sanitizeHref(href) : null;
    if (safeHref) {
      cleanEl.setAttribute('href', safeHref);
      if (!safeHref.startsWith('mailto:')) {
        cleanEl.setAttribute('target', '_blank');
        cleanEl.setAttribute('rel', 'noopener noreferrer');
      }
    }
  }

  if (tag === 'span') {
    const cls = el.getAttribute('class') || '';
    const safeClasses = cls
      .split(/\s+/)
      .filter((c) => ALLOWED_HTML_CLASSES.has(c));
    if (safeClasses.length > 0) {
      cleanEl.setAttribute('class', safeClasses.join(' '));
    }
    const revealed = el.getAttribute('data-revealed');
    if (revealed === 'true' || revealed === 'false') {
      cleanEl.setAttribute('data-revealed', revealed);
    }
    const cardId = el.getAttribute('data-card-id');
    if (cardId && /^[a-zA-Z0-9_-]{1,64}$/.test(cardId)) {
      cleanEl.setAttribute('data-card-id', cardId);
    }
    const titleAttr = el.getAttribute('title');
    if (titleAttr && titleAttr.length <= 120) {
      cleanEl.setAttribute('title', titleAttr);
    }
  }

  if (tag === 'hr') {
    const cls = el.getAttribute('class') || '';
    const safeClasses = cls
      .split(/\s+/)
      .filter((c) => ALLOWED_HTML_CLASSES.has(c));
    if (safeClasses.length > 0) {
      cleanEl.setAttribute('class', safeClasses.join(' '));
    }
    if (el.getAttribute('data-page-break') === 'true') {
      cleanEl.setAttribute('data-page-break', 'true');
    }
  }

  const styleAttr = el.getAttribute('style');
  if (styleAttr) {
    const safeStyle = sanitizeInlineStyle(styleAttr);
    if (safeStyle) {
      cleanEl.setAttribute('style', safeStyle);
    }
  }

  el.childNodes.forEach((child) => {
    const cleanChild = sanitizeHtmlNode(child, targetDoc);
    if (cleanChild) cleanEl.appendChild(cleanChild);
  });

  return cleanEl;
}

function fallbackStripHtml(rawHtml: string): string {
  return String(rawHtml || '')
    .replace(/<(script|style|iframe|object|embed|svg|math|form|noscript|template)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|form|input|link|meta|img|base|button|textarea|select)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(?:href|src|xlink:href|formaction)\s*=\s*(?:"\s*(?:javascript|vbscript|data):[^"]*"|'\s*(?:javascript|vbscript|data):[^']*'|(?:javascript|vbscript|data):[^\s>]+)/gi, '');
}

/**
 * Sanitizes rich manuscript prose HTML using a strict DOM allowlist.
 */
export function sanitizeRichHtml(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== 'string') return '';
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return fallbackStripHtml(rawHtml);
  }
  try {
    const parser = new DOMParser();
    const parsed = parser.parseFromString(rawHtml, 'text/html');
    const cleanDoc = window.document.implementation.createHTMLDocument('');
    const container = cleanDoc.createElement('div');
    parsed.body.childNodes.forEach((child) => {
      const cleanNode = sanitizeHtmlNode(child, cleanDoc);
      if (cleanNode) container.appendChild(cleanNode);
    });
    return container.innerHTML;
  } catch {
    return fallbackStripHtml(rawHtml);
  }
}

function isSafeSvgAttrValue(name: string, value: string): boolean {
  const v = value.trim();
  if (!v || v.length > 4000) return false;
  const low = v.toLowerCase();
  if (
    low.includes('javascript:') ||
    low.includes('vbscript:') ||
    low.includes('data:') ||
    low.includes('expression(')
  ) {
    return false;
  }
  // Allow only internal fragment url(#id) references inside fill/stroke
  if (low.includes('url(') && !/^url\(\s*#[a-zA-Z0-9_-]+\s*\)$/i.test(v)) {
    return false;
  }
  if (name === 'class' && !/^[a-zA-Z0-9_\s-]{1,120}$/.test(v)) {
    return false;
  }
  return true;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function sanitizeSvgNode(node: Node, targetDoc: XMLDocument): Node | null {
  if (node.nodeType === Node.TEXT_NODE) {
    const parentTag = node.parentElement?.tagName.toLowerCase();
    if (parentTag === 'title') {
      return targetDoc.createTextNode((node.textContent || '').slice(0, 120));
    }
    return null;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as Element;
  const tagLower = el.tagName.toLowerCase();
  // The only raster content accepted in stickers is a bounded, embedded PNG thumbnail.
  // Copy no other image attributes: no event handlers, remote URLs or SVG data URLs.
  if (tagLower === 'image') {
    const href = el.getAttribute('href') || '';
    if (!isSafePhotoStickerDataUrl(href)) return null;
    const image = targetDoc.createElementNS(SVG_NS, 'image');
    image.setAttribute('href', href);
    for (const name of ['x', 'y', 'width', 'height']) {
      const value = el.getAttribute(name) || '';
      if (/^\\d{1,4}(?:\\.\\d{1,2})?$/.test(value)) image.setAttribute(name, value);
    }
    return image;
  }

  if (!ALLOWED_SVG_TAGS.has(tagLower)) {
    return null;
  }

  // Preserve canonical camelCase for gradient tags
  const canonicalTag =
    tagLower === 'lineargradient'
      ? 'linearGradient'
      : tagLower === 'radialgradient'
        ? 'radialGradient'
        : tagLower;

  const cleanEl = targetDoc.createElementNS(SVG_NS, canonicalTag);

  for (const attr of Array.from(el.attributes)) {
    const attrLower = attr.name.toLowerCase();
    if (attrLower.startsWith('on')) continue;
    if (!ALLOWED_SVG_ATTRS.has(attrLower)) continue;
    if (!isSafeSvgAttrValue(attrLower, attr.value)) continue;

    // Preserve canonical camelCase for viewBox / gradient attributes
    const canonicalAttr =
      attrLower === 'viewbox'
        ? 'viewBox'
        : attrLower === 'gradientunits'
          ? 'gradientUnits'
          : attrLower === 'gradienttransform'
            ? 'gradientTransform'
            : attr.name;

    cleanEl.setAttribute(canonicalAttr, attr.value);
  }

  el.childNodes.forEach((child) => {
    const cleanChild = sanitizeSvgNode(child, targetDoc);
    if (cleanChild) cleanEl.appendChild(cleanChild);
  });

  return cleanEl;
}

/**
 * Sanitizes sticker SVG markup so only pure vector geometry renders (no scripts, foreignObject, use, or event handlers).
 */
export function sanitizeSvgMarkup(rawSvg: string): string {
  if (!rawSvg || typeof rawSvg !== 'string') return '';
  const trimmed = rawSvg.trim();
  if (!trimmed.toLowerCase().includes('<svg')) return '';

  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return '';
  }

  try {
    const parser = new DOMParser();
    const parsed = parser.parseFromString(trimmed, 'image/svg+xml');
    if (parsed.querySelector('parsererror')) return '';
    const root = parsed.documentElement;
    if (!root || root.tagName.toLowerCase() !== 'svg') return '';

    const cleanDoc = window.document.implementation.createDocument(SVG_NS, 'svg', null);
    const cleanRoot = sanitizeSvgNode(root, cleanDoc);
    if (!cleanRoot) return '';

    const serializer = new XMLSerializer();
    return serializer.serializeToString(cleanRoot);
  } catch {
    return '';
  }
}
