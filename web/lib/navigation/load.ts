import { isAddress, nowhereReason, type Target } from '../address';
import { api, ApiError } from '../api';
import type { DirectoryEntry, HistoryItem, Page, SearchResult } from '../types';
import type { SavedView } from './snapshots';

// What ends up on screen for a target.
export type Content =
  | { kind: 'site'; page: Page; fragment?: string }
  | { kind: 'nowhere'; address: string; reason: 'missing' | 'outside' | 'invalid' }
  | { kind: 'search'; result: SearchResult }
  | { kind: 'home'; directory: DirectoryEntry[] }
  | { kind: 'history'; items: HistoryItem[]; next: string | null }
  | { kind: 'publish'; address?: string };

/**
 * Fetches what a target should show. With `saved`, rebuilds what was shown
 * last time instead of what's current (see snapshots.ts).
 */
export async function loadContent(
  target: Target,
  person: string,
  saved: SavedView | undefined,
  signal: AbortSignal,
): Promise<Content> {
  switch (target.kind) {
    case 'site': {
      const nowhere = (): Content => ({
        kind: 'nowhere',
        address: target.address,
        reason: nowhereReason(target.address),
      });
      if (saved?.kind === 'nowhere' || !isAddress(target.address)) return nowhere();
      const rev = saved?.kind === 'site' ? saved.rev : undefined;
      try {
        const page = await api.page(target.address, rev, signal);
        return { kind: 'site', page, fragment: target.fragment };
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) {
          // the revision we remembered is gone (a re-seed, say): show what's there now
          if (rev) return loadContent(target, person, undefined, signal);
          return nowhere();
        }
        throw e;
      }
    }
    case 'search':
      if (saved?.kind === 'search') return { kind: 'search', result: saved.result };
      return { kind: 'search', result: await api.search(target.q, signal) };
    case 'home':
      if (saved?.kind === 'home') return { kind: 'home', directory: saved.directory };
      return { kind: 'home', directory: await api.directory(signal) };
    case 'history':
      if (saved?.kind === 'history') return { kind: 'history', items: saved.items, next: saved.next };
      return { kind: 'history', ...(await api.history(person, null, signal)) };
    case 'publish':
      return { kind: 'publish', address: target.address };
  }
}

/** The part of the content worth remembering for when we come back. */
export function toSaved(content: Content): SavedView {
  switch (content.kind) {
    case 'site':
      return { kind: 'site', rev: content.page.rev };
    case 'nowhere':
      return { kind: 'nowhere' };
    case 'search':
      return { kind: 'search', result: content.result };
    case 'home':
      return { kind: 'home', directory: content.directory };
    case 'history':
      return { kind: 'history', items: content.items, next: content.next };
    case 'publish':
      return { kind: 'publish' };
  }
}
