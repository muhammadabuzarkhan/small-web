import type { HistoryItem, Via } from './types';

// Small helpers for the browser's own pages.

/** Splits text into plain and matching parts. A term matches the start of a word, so "anemone" finds "anemones". */
export function highlight(text: string, terms: string[]): { text: string; hit: boolean }[] {
  const words = [...new Set(terms.map((t) => t.toLowerCase()).filter((t) => t.length > 1))];
  if (!words.length) return [{ text, hit: false }];
  const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(${escaped.join('|')})[\\p{L}\\p{N}']*`, 'giu');
  const parts: { text: string; hit: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index), hit: false });
    parts.push({ text: m[0], hit: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), hit: false });
  return parts;
}

export const VIA_LABEL: Record<Via, string> = {
  typed: 'typed',
  link: 'link',
  back: 'back',
  forward: 'forward',
  history: 'from history',
  search: 'from search',
};

export interface HistoryGroup {
  key: string; // stable id for jumping to it
  label: string; // "Tue 8 Dec, 19:00"
  items: HistoryItem[];
}

/**
 * Groups visits (newest first) by local day and hour. An hour is small enough
 * to jump around in and big enough that a session doesn't become a wall.
 */
export function groupHistory(items: HistoryItem[], now = new Date()): HistoryGroup[] {
  const groups: HistoryGroup[] = [];
  for (const item of items) {
    const at = new Date(item.at);
    const key = `${at.getFullYear()}-${at.getMonth() + 1}-${at.getDate()}-${at.getHours()}`;
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) {
      group = { key, label: `${dayLabel(at, now)}, ${String(at.getHours()).padStart(2, '0')}:00`, items: [] };
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function dayLabel(at: Date, now = new Date()): string {
  if (sameDay(at, now)) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(at, yesterday)) return 'Yesterday';
  return at.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: at.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

export function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export function ago(iso: string, now = Date.now()): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
  ];
  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return 'just now';
}
