import { HOME, parseInput, targetToString, type Target } from '../address';

// One stop in this tab's back/forward list. It rides along in history.state,
// so the browser itself keeps the list: our Back button and the browser's
// Back button are the same button.
export interface Entry {
  id: string; // key for this entry's snapshot (see snapshots.ts)
  index: number; // position in the list, 0 = first page of the session
  target: Target;
  person: string; // who was browsing; going back to an entry brings them back too
}

const KEY = 'sw';

export function entryFromState(state: unknown): Entry | null {
  const e = (state as Record<string, unknown> | null)?.[KEY] as Entry | undefined;
  if (!e || typeof e.id !== 'string' || typeof e.index !== 'number' || !e.target || !e.person) return null;
  return e;
}

export function stateFor(entry: Entry) {
  return { [KEY]: entry };
}

/** The page URL for an entry: /?u=tidepool.zz&as=ada */
export function urlFor(entry: Entry): string {
  const params = new URLSearchParams({ u: targetToString(entry.target), as: entry.person });
  return `/?${params}`;
}

/** What the URL asks for, when we land without any history state. */
export function fromUrl(search: string): { target: Target; person: string | null } {
  const params = new URLSearchParams(search);
  const u = params.get('u');
  return { target: (u && parseInput(u)) || HOME, person: params.get('as') };
}

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function sameTarget(a: Target, b: Target) {
  return targetToString(a) === targetToString(b);
}
