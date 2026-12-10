import type { Target } from '../address';
import { newId, type Entry } from './entry';

// The browser keeps the list of entries, but it won't tell us whether there's
// anything to go forward to, or how far back we are. So we keep two numbers:
//
//   cur - index of the entry on screen
//   max - highest index that still exists ahead of us
//
// Pushing from the middle of the list throws away everything ahead, exactly
// as the browser does, so max becomes the new index. That's "forward can be
// lost". Both numbers live in sessionStorage, which is per tab and survives
// reloads, like the browser's own list.

export interface KV {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

const CUR = 'sw:cur';
const MAX = 'sw:max';

export class Session {
  constructor(private readonly store: KV) {}

  private num(key: string): number | null {
    const v = this.store.get(key);
    const n = v === null ? NaN : Number(v);
    return Number.isInteger(n) && n >= 0 ? n : null;
  }

  get max(): number {
    return this.num(MAX) ?? 0;
  }

  canGoBack(entry: Entry | null) {
    return !!entry && entry.index > 0;
  }

  canGoForward(entry: Entry | null) {
    return !!entry && entry.index < this.max;
  }

  /** A new page on top of `from`. Anything ahead of `from` is gone. */
  push(from: Entry | null, target: Target, person: string): Entry {
    const index = from ? from.index + 1 : this.nextFreshIndex();
    this.store.set(CUR, String(index));
    this.store.set(MAX, String(index));
    return { id: newId(), index, target, person };
  }

  /** Same slot, new contents (a link to the page you're already on). */
  replace(current: Entry, target: Target, person: string): Entry {
    return { id: newId(), index: current.index, target, person };
  }

  /**
   * Landed on a page with no entry of ours: first visit in this tab, or a URL
   * typed into the real address bar. Either way the browser just added a
   * new entry, so it goes one past wherever we were.
   */
  fresh(target: Target, person: string): Entry {
    return this.push(null, target, person);
  }

  /** The browser moved us (back, forward, or a reload). Returns the direction. */
  arrive(entry: Entry, previous: Entry | null): 'back' | 'forward' | null {
    this.store.set(CUR, String(entry.index));
    // max can only be lower than what we see if storage was lost; heal it
    if (entry.index > this.max) this.store.set(MAX, String(entry.index));
    if (!previous || previous.id === entry.id) return null;
    return entry.index < previous.index ? 'back' : 'forward';
  }

  private nextFreshIndex(): number {
    const cur = this.num(CUR);
    return cur === null ? 0 : cur + 1;
  }
}

export function sessionStorageKV(): KV {
  return {
    get: (k) => {
      try {
        return window.sessionStorage.getItem(k);
      } catch {
        return null;
      }
    },
    set: (k, v) => {
      try {
        window.sessionStorage.setItem(k, v);
      } catch {
        // storage full or blocked: back/forward still work, the buttons just guess
      }
    },
  };
}

export function memoryKV(): KV {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
}
