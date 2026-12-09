import sanitizeHtml from 'sanitize-html';

// What a reader can actually read on a page, flattened to text. This is what
// search indexes, so CSS and markup never match a query.
export function pageText(html: string): string {
  const text = sanitizeHtml(html, {
    allowedTags: [],
    allowedAttributes: {},
    nonTextTags: ['style', 'script', 'textarea', 'option', 'noscript', 'title'],
    // block-ish tags become spaces so words from neighbouring paragraphs
    // don't get glued together
    textFilter: (t) => t + ' ',
  });
  return decodeEntities(text).replace(/\s+/g, ' ').trim();
}

// Title comes from the HTML itself: <title>, else the first <h1>, else nothing
// (the caller falls back to the address). Publishing is "an address and a page
// of HTML", so we don't ask for a separate title field.
export function pageTitle(html: string): string | null {
  const fromTag = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const fromH1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1];
  for (const candidate of [fromTag, fromH1]) {
    if (!candidate) continue;
    const t = pageText(candidate).slice(0, 140);
    if (t) return t;
  }
  return null;
}

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  mdash: '—', ndash: '–', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“',
};

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** A short piece of text around the first place any search term shows up. */
export function snippet(text: string, terms: string[], width = 220): string {
  const lower = text.toLowerCase();
  let at = -1;
  for (const term of terms) {
    // search is stemmed ("tides" finds "tide"), so look for the start of the word
    const stem = term.toLowerCase().slice(0, Math.max(4, term.length - 2));
    const i = lower.indexOf(stem);
    if (i !== -1 && (at === -1 || i < at)) at = i;
  }
  if (at === -1) return text.slice(0, width) + (text.length > width ? '…' : '');
  const start = Math.max(0, at - Math.floor(width / 3));
  const end = Math.min(text.length, start + width);
  // don't start or end mid-word
  const from = start === 0 ? 0 : text.indexOf(' ', start) + 1;
  const toSpace = text.lastIndexOf(' ', end);
  const to = end === text.length || toSpace <= from ? end : toSpace;
  return (from > 0 ? '…' : '') + text.slice(from, to) + (to < text.length ? '…' : '');
}
