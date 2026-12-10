import type { DirectoryEntry, HistoryItem, SearchResult } from '../types';

// "A page gone back to is the page that was left." For each entry we keep
// enough to rebuild exactly what was on screen, without asking what's
// *current*:
//
//   site     -> the revision number (revisions never change, so refetching
//               rev 3 always gives rev 3 even if the author is on rev 5)
//   nowhere  -> just that; if someone publishes there later, going back
//               still shows the nowhere page you left. Reload to see news.
//   search   -> the results as they were
//   home     -> the directory as it was
//   history  -> the rows already loaded, and where paging had got to
//   publish  -> whatever you'd typed
//
// plus the scroll position. Kept in sessionStorage, keyed by entry id.

export type SavedView =
  | { kind: 'site'; rev: number }
  | { kind: 'nowhere' }
  | { kind: 'search'; result: SearchResult }
  | { kind: 'home'; directory: DirectoryEntry[] }
  | { kind: 'history'; items: HistoryItem[]; next: string | null }
  | { kind: 'publish' };

export interface Snapshot {
  view?: SavedView;
  scroll?: number;
  draft?: { address: string; html: string };
}

const PREFIX = 'sw:snap:';
const ORDER = 'sw:snap-order';
const KEEP = 150; // a browser forgets old entries too; this keeps storage small

function read<T>(key: string): T | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const snapshots = {
  get(id: string): Snapshot {
    return read<Snapshot>(PREFIX + id) ?? {};
  },

  patch(id: string, change: Partial<Snapshot>) {
    const next = { ...snapshots.get(id), ...change };
    if (!write(PREFIX + id, next)) {
      // out of room: drop the oldest half and try once more
      prune(Math.floor(KEEP / 2));
      write(PREFIX + id, next);
    }
    touch(id);
  },
};

function touch(id: string) {
  const order = (read<string[]>(ORDER) ?? []).filter((x) => x !== id);
  order.push(id);
  write(ORDER, order);
  if (order.length > KEEP) prune(KEEP);
}

function prune(keep: number) {
  const order = read<string[]>(ORDER) ?? [];
  const drop = order.slice(0, Math.max(0, order.length - keep));
  for (const id of drop) {
    try {
      window.sessionStorage.removeItem(PREFIX + id);
    } catch {
      // ignore
    }
  }
  write(ORDER, order.slice(drop.length));
}
