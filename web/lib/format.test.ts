import { describe, expect, it } from 'vitest';
import { ago, groupHistory, highlight } from './format';
import type { HistoryItem } from './types';

describe('highlight', () => {
  const hits = (text: string, terms: string[]) =>
    highlight(text, terms)
      .filter((p) => p.hit)
      .map((p) => p.text);

  it('marks whole words that start with a term', () => {
    expect(hits('Beadlet anemones sit in the pool', ['anemone'])).toEqual(['anemones']);
    expect(hits('Kelp, kelp and KELP', ['kelp'])).toEqual(['Kelp', 'kelp', 'KELP']);
  });

  it("doesn't match inside a word", () => {
    expect(hits('the spoolwell', ['pool'])).toEqual([]);
  });

  it('keeps all the text', () => {
    const text = 'Rock pools at low tide (mostly).';
    expect(
      highlight(text, ['pool', 'tide'])
        .map((p) => p.text)
        .join(''),
    ).toBe(text);
  });

  it('treats terms as text, not patterns', () => {
    expect(hits('a.b and axb', ['a.b'])).toEqual(['a.b']);
  });
});

describe('groupHistory', () => {
  const item = (at: Date, address = 'x.zz'): HistoryItem => ({
    id: at.toISOString(),
    address,
    title: null,
    found: true,
    rev: 1,
    via: 'link',
    at: at.toISOString(),
  });

  it('groups by hour, keeping the order', () => {
    const now = new Date(2026, 11, 8, 21, 0);
    const groups = groupHistory(
      [item(new Date(2026, 11, 8, 20, 5)), item(new Date(2026, 11, 8, 19, 50)), item(new Date(2026, 11, 8, 19, 1))],
      now,
    );
    expect(groups.map((g) => g.items.length)).toEqual([1, 2]);
    expect(groups[0].label).toBe('Today, 20:00');
    expect(groups[1].label).toBe('Today, 19:00');
  });

  it('names older days', () => {
    const now = new Date(2026, 11, 10, 9, 0);
    const [y, older] = groupHistory([item(new Date(2026, 11, 9, 8, 0)), item(new Date(2026, 11, 8, 19, 0))], now);
    expect(y.label).toBe('Yesterday, 08:00');
    expect(older.label).toMatch(/8 Dec, 19:00$/);
  });
});

describe('ago', () => {
  it('speaks plainly', () => {
    const now = Date.parse('2026-12-10T12:00:00Z');
    expect(ago('2026-12-10T11:59:40Z', now)).toBe('just now');
    expect(ago('2026-12-10T09:00:00Z', now)).toBe('3 hours ago');
    expect(ago('2026-12-03T12:00:00Z', now)).toBe('last week');
  });
});
