// Builds the document that goes into a site's <iframe srcdoc>.
//
// Pages on the small web are written by anyone, so they get three walls:
//
//   1. The API has already run them through an allowlist (no scripts, no
//      handlers, no forms, no embeds, links rewritten to data-sw-href).
//   2. This document carries a CSP that allows nothing but inline styles and
//      our own little script (by nonce). If something slipped past step 1 it
//      still can't run, load anything remote or submit anywhere.
//   3. The iframe is sandboxed with allow-scripts only, so even our script
//      runs on an opaque origin: no cookies, no storage, no access to us.
//
// The only way out is postMessage, and the parent only listens to this frame.

export interface FrameOptions {
  /** Already contained HTML from the API. */
  html: string;
  /** Where the page was scrolled to when it was left, if anywhere. */
  scroll?: number;
  /** "#rocks" part of the address, used when there's no scroll to restore. */
  fragment?: string;
  /** Exposed for tests; normally random per page. */
  nonce?: string;
}

/** Messages a frame can send. Anything else is ignored. */
export type FrameMessage =
  | { type: 'navigate'; href: string }
  | { type: 'hover'; href: string | null }
  | { type: 'scroll'; y: number };

const MARK = 'small-web-frame';

export function makeNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function csp(nonce: string): string {
  return [
    "default-src 'none'",
    "style-src 'unsafe-inline'",
    'img-src data:',
    `script-src 'nonce-${nonce}'`,
    "form-action 'none'",
    "base-uri 'none'",
  ].join('; ');
}

// Goes before the author's styles so theirs win.
const BASE_CSS = `
html { color-scheme: light; }
body { margin: 2rem; font: 17px/1.6 Georgia, 'Times New Roman', serif; color: #222; background: #fff; }
a[data-sw-href] { cursor: pointer; }
`;

// Kept as plain ES5 in a string so no bundler gets to rewrite it. It sits in
// <head>, before the author's markup, so nothing on the page can get in its
// way. It only listens on document, so it doesn't need the body to exist.
const BRIDGE = `
(function (opts) {
  var MARK = ${JSON.stringify(MARK)};
  function send(msg) { msg.from = MARK; parent.postMessage(msg, '*'); }
  function linkOf(node) {
    while (node && node.nodeType === 1) {
      if (node.hasAttribute('data-sw-href')) return node;
      node = node.parentNode;
    }
    return null;
  }
  function jumpTo(hash) {
    var id = hash.replace(/^#/, '');
    try { id = decodeURIComponent(id); } catch (e) {}
    if (!id) { window.scrollTo(0, 0); return true; }
    var el = document.getElementById(id) || document.getElementsByName(id)[0];
    if (el) { el.scrollIntoView(); return true; }
    return false;
  }

  document.addEventListener('click', function (e) {
    var a = linkOf(e.target);
    if (!a) return;
    e.preventDefault();
    var href = a.getAttribute('data-sw-href') || '';
    // jumps within the page stay in the page
    if (href.charAt(0) === '#') { jumpTo(href); return; }
    send({ type: 'navigate', href: href });
  }, true);

  var hovered = null;
  function hover(node) {
    var a = linkOf(node);
    var href = a ? a.getAttribute('data-sw-href') : null;
    if (href === hovered) return;
    hovered = href;
    send({ type: 'hover', href: href });
  }
  document.addEventListener('mouseover', function (e) { hover(e.target); });
  document.addEventListener('mouseout', function (e) { if (!e.relatedTarget) hover(null); });
  document.addEventListener('focusin', function (e) { hover(e.target); });
  document.addEventListener('focusout', function () { hover(null); });

  // report scroll, but not on every frame
  var timer = null, lastY = -1;
  window.addEventListener('scroll', function () {
    if (timer) return;
    timer = setTimeout(function () {
      timer = null;
      var y = Math.round(window.scrollY);
      if (y !== lastY) { lastY = y; send({ type: 'scroll', y: y }); }
    }, 120);
  }, { passive: true });

  // Put the page back where it was left. Chrome can still reset a new
  // frame's scroll after load, so keep putting it back for a moment, and
  // stop the instant the reader scrolls for themselves.
  var touched = false;
  function mine() { touched = true; }
  ['wheel', 'keydown', 'touchstart', 'mousedown'].forEach(function (t) {
    window.addEventListener(t, mine, { passive: true, capture: true });
  });
  function restore() {
    if (touched) return;
    if (opts.scroll > 0) window.scrollTo(0, opts.scroll);
    else if (opts.fragment) jumpTo(opts.fragment);
    lastY = Math.round(window.scrollY);
  }
  function settle() {
    var until = Date.now() + 600;
    (function again() {
      restore();
      if (!touched && Date.now() < until) requestAnimationFrame(again);
    })();
  }
  if (opts.scroll > 0 || opts.fragment) {
    if (document.readyState === 'complete') settle();
    else window.addEventListener('load', settle);
  }
})(OPTIONS);
`;

/** JSON that is safe inside a <script> element. */
function scriptJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function buildSrcdoc({ html, scroll, fragment, nonce = makeNonce() }: FrameOptions): string {
  const opts = scriptJson({ scroll: scroll ?? 0, fragment: fragment ?? '' });
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp(nonce)}">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${BASE_CSS}</style>
<script nonce="${nonce}">${BRIDGE.replace('OPTIONS', () => opts)}</script>
</head>
<body>
${html}
</body>
</html>`;
}

/** Checks a postMessage payload really is one of ours and well formed. */
export function readFrameMessage(data: unknown): FrameMessage | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (d.from !== MARK) return null;
  const okHref = (v: unknown): v is string => typeof v === 'string' && v.length <= 2048;
  switch (d.type) {
    case 'navigate':
      return okHref(d.href) ? { type: 'navigate', href: d.href } : null;
    case 'hover':
      if (d.href === null) return { type: 'hover', href: null };
      return okHref(d.href) ? { type: 'hover', href: d.href } : null;
    case 'scroll':
      return typeof d.y === 'number' && Number.isFinite(d.y) && d.y >= 0
        ? { type: 'scroll', y: Math.round(d.y) }
        : null;
    default:
      return null;
  }
}
