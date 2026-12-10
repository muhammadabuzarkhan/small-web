// Same rules as backend/src/common/address.ts. Duplicated on purpose: the
// address bar has to decide what you meant before anything goes to the server.

export const TLD = 'zz';

const LABEL = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';
const ADDRESS_RE = new RegExp(`^(?:${LABEL}\\.)+${TLD}$`);

export function normalizeAddress(input: string): string {
  let s = input.trim().toLowerCase();
  if (s.startsWith(`${TLD}://`)) s = s.slice(TLD.length + 3);
  const hash = s.indexOf('#');
  if (hash !== -1) s = s.slice(0, hash);
  return s.replace(/\/+$/, '');
}

export function isAddress(s: string): boolean {
  return s.length <= 253 && ADDRESS_RE.test(s);
}

function fragmentOf(input: string): string | undefined {
  const hash = input.indexOf('#');
  const frag = hash === -1 ? '' : input.slice(hash + 1).trim();
  return frag || undefined;
}

// ---------------------------------------------------------------------------
// Targets: everything the browser can show. Sites live at their address; the
// browser's own pages live at about:something, like a real browser's.

export type Target =
  | { kind: 'site'; address: string; fragment?: string } // address may turn out to be nowhere
  | { kind: 'home' }
  | { kind: 'history' }
  | { kind: 'search'; q: string }
  | { kind: 'publish'; address?: string };

export const HOME: Target = { kind: 'home' };

/** What the address bar shows for a target, and what goes in ?u= */
export function targetToString(t: Target): string {
  switch (t.kind) {
    case 'site':
      return t.fragment ? `${t.address}#${t.fragment}` : t.address;
    case 'home':
      return 'about:home';
    case 'history':
      return 'about:history';
    case 'search':
      return `about:search?q=${encodeURIComponent(t.q)}`;
    case 'publish':
      return t.address ? `about:publish?address=${encodeURIComponent(t.address)}` : 'about:publish';
  }
}

/**
 * The inverse of targetToString, and also what the address bar uses on
 * Enter. Words that aren't an address become a search, like any browser.
 * Something that looks like a hostname but isn't a .zz one stays a "site"
 * so it can be shown as nowhere: it's outside the small web.
 */
export function parseInput(raw: string): Target | null {
  const input = raw.trim();
  if (!input) return null;

  if (input.toLowerCase().startsWith('about:')) {
    const [name, query = ''] = input.slice(6).split('?');
    const params = new URLSearchParams(query);
    switch (name.toLowerCase()) {
      case '':
      case 'home':
        return HOME;
      case 'history':
        return { kind: 'history' };
      case 'search':
        return { kind: 'search', q: params.get('q') ?? '' };
      case 'publish': {
        const address = params.get('address');
        return address ? { kind: 'publish', address } : { kind: 'publish' };
      }
      default:
        return { kind: 'site', address: input };
    }
  }

  const address = normalizeAddress(input);
  if (isAddress(address)) return { kind: 'site', address, fragment: fragmentOf(input) };

  // "rock pools", "kelp" -> search. "example.com", "http://x" -> try it, and fail.
  const looksLikeHost = !/\s/.test(input) && (input.includes('.') || input.includes('://'));
  return looksLikeHost ? { kind: 'site', address: input } : { kind: 'search', q: input };
}

/**
 * A link clicked inside a page. Unlike typed input, a link is never a
 * search: whatever it points at, that's where you go, broken or not.
 */
export function resolveLink(href: string): Target {
  const address = normalizeAddress(href);
  if (isAddress(address)) return { kind: 'site', address, fragment: fragmentOf(href) };
  return { kind: 'site', address: href.trim() };
}

/** Why an address leads nowhere, for the nowhere page. */
export function nowhereReason(address: string): 'missing' | 'outside' | 'invalid' {
  if (isAddress(address)) return 'missing';
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(address) || /^[^\s]+\.[a-z]{2,}$/i.test(address)) return 'outside';
  return 'invalid';
}
