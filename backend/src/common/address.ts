// An address is a hostname that ends in .zz, e.g. "tidepool.zz" or
// "notes.wren.zz". One address = one page, so there are no paths.
//
// The web app has its own copy of these rules (web/lib/address.ts) because the
// address bar has to decide "is this an address or a search?" before it asks
// the server anything. Keep the two in step.

export const TLD = 'zz';

const LABEL = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';
const ADDRESS_RE = new RegExp(`^(?:${LABEL}\\.)+${TLD}$`);

/** Tidies what someone typed or linked to. Doesn't promise it's valid. */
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
