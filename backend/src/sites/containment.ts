import sanitizeHtml from 'sanitize-html';

// Anyone can publish, so every page is treated as hostile. This is the first of
// three walls (the other two live in web/lib/frame.ts):
//
//   1. here    - an allowlist sanitizer. No scripts, no event handlers, no
//                forms, no embeds, no <meta>/<base>/<link>, no iframes.
//   2. CSP     - the frame only runs our own bridge script (nonce), and loads
//                nothing from the network.
//   3. sandbox - the iframe gets `allow-scripts` and nothing else, so it has an
//                opaque origin: no cookies, no storage, no reaching the parent
//                DOM, no top navigation, no popups, no form posts.
//
// What it costs authors: plain HTML and CSS only. No JavaScript, no images or
// fonts from anywhere, no forms. <style> blocks and style="" are kept because
// CSS can't get out of the frame and the CSP stops it loading anything.
//
// We sanitize on the way *out*, not on the way in. The raw HTML is kept as the
// author wrote it, so if this policy changes it applies to every page at once.

const ALLOWED_TAGS = [
  // structure
  'article', 'aside', 'div', 'footer', 'header', 'main', 'nav', 'section', 'span',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hgroup', 'p', 'br', 'hr',
  // text
  'a', 'abbr', 'b', 'blockquote', 'cite', 'code', 'del', 'dfn', 'em', 'i', 'ins',
  'kbd', 'mark', 'pre', 'q', 's', 'samp', 'small', 'strong', 'sub', 'sup', 'time',
  'u', 'var', 'wbr',
  // lists, tables, details
  'ul', 'ol', 'li', 'dl', 'dt', 'dd',
  'table', 'caption', 'colgroup', 'col', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
  'details', 'summary', 'figure', 'figcaption', 'address',
  // the author's own CSS
  'style',
];

const COMMON_ATTRS = ['class', 'id', 'style', 'title', 'lang', 'dir'];

export const LINK_ATTR = 'data-sw-href';

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: {
    '*': COMMON_ATTRS,
    a: ['href', 'name', LINK_ATTR],
    td: ['colspan', 'rowspan', 'headers'],
    th: ['colspan', 'rowspan', 'headers', 'scope'],
    col: ['span'],
    colgroup: ['span'],
    ol: ['start', 'reversed', 'type'],
    time: ['datetime'],
    details: ['open'],
  },
  // Text inside these is dropped too, not just the tag. <title> is in here so
  // a page title doesn't leak into the body as loose text.
  nonTextTags: ['script', 'textarea', 'option', 'noscript', 'title', 'iframe', 'object'],
  // <style> is "vulnerable" in a normal page. Inside the sandboxed, CSP'd frame
  // the worst it can do is make the author's own page ugly.
  allowVulnerableTags: true,
  // Hrefs never reach the browser as real hrefs (see below), so the scheme list
  // only matters for what we keep around to show in the status bar.
  allowedSchemes: ['zz', 'http', 'https'],
  allowProtocolRelative: false,
  transformTags: {
    // Links don't navigate the frame. The real target moves to data-sw-href
    // and the bridge script in the frame hands it up to the browser, which
    // decides what it means. If the bridge never runs, a click goes nowhere,
    // which is the safe way to fail.
    a: (tagName, attribs) => {
      // an author-supplied data-sw-href is thrown away, only href counts
      const { href, [LINK_ATTR]: _ignored, ...rest } = attribs;
      if (href === undefined || !safeHref(href)) return { tagName, attribs: rest };
      return { tagName, attribs: { ...rest, href: '#', [LINK_ATTR]: href.trim() } };
    },
  },
};

// transformTags runs before sanitize-html's own href checks, and once the value
// moves to data-sw-href nothing checks it, so we do it here. Browsers ignore
// tabs/newlines inside a scheme ("java\tscript:"), so strip those first.
function safeHref(href: string): boolean {
  const compact = href.replace(/[\u0000- \u007f]/g, '');
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(compact)?.[1]?.toLowerCase();
  return scheme === undefined || ['zz', 'http', 'https'].includes(scheme);
}

export function containHtml(raw: string): string {
  return sanitizeHtml(raw, OPTIONS);
}
