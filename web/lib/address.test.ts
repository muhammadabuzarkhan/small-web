import { describe, expect, it } from 'vitest';
import { nowhereReason, parseInput, resolveLink, targetToString, type Target } from './address';

describe('address bar input', () => {
  it('goes to addresses', () => {
    expect(parseInput('Tidepool.zz')).toEqual({ kind: 'site', address: 'tidepool.zz' });
    expect(parseInput('zz://kelp-forest.zz/')).toEqual({ kind: 'site', address: 'kelp-forest.zz' });
    expect(parseInput('tidepool.zz#night')).toEqual({ kind: 'site', address: 'tidepool.zz', fragment: 'night' });
  });

  it('searches for words', () => {
    expect(parseInput('rock pools')).toEqual({ kind: 'search', q: 'rock pools' });
    expect(parseInput('kelp')).toEqual({ kind: 'search', q: 'kelp' });
  });

  it('tries hostnames outside the small web, so they can fail properly', () => {
    expect(parseInput('example.com')).toEqual({ kind: 'site', address: 'example.com' });
    expect(parseInput('https://example.com/x')).toEqual({ kind: 'site', address: 'https://example.com/x' });
  });

  it("knows the browser's own pages", () => {
    expect(parseInput('about:history')).toEqual({ kind: 'history' });
    expect(parseInput('about:')).toEqual({ kind: 'home' });
    expect(parseInput('about:search?q=tide%20pools')).toEqual({ kind: 'search', q: 'tide pools' });
    expect(parseInput('about:publish?address=new.zz')).toEqual({ kind: 'publish', address: 'new.zz' });
  });

  it('ignores blank input', () => {
    expect(parseInput('   ')).toBeNull();
  });

  it('round-trips every kind of target', () => {
    const targets: Target[] = [
      { kind: 'site', address: 'tidepool.zz' },
      { kind: 'site', address: 'tidepool.zz', fragment: 'deep' },
      { kind: 'home' },
      { kind: 'history' },
      { kind: 'search', q: 'tides & time?' },
      { kind: 'publish' },
      { kind: 'publish', address: 'new.zz' },
    ];
    for (const t of targets) expect(parseInput(targetToString(t))).toEqual(t);
  });
});

describe('links', () => {
  it('never turn into a search, even when broken', () => {
    expect(resolveLink('Not A Real Address')).toEqual({ kind: 'site', address: 'Not A Real Address' });
    expect(resolveLink('wrecks.zz')).toEqual({ kind: 'site', address: 'wrecks.zz' });
  });

  it('explain why they lead nowhere', () => {
    expect(nowhereReason('wrecks.zz')).toBe('missing');
    expect(nowhereReason('https://trams.example.com/timetables')).toBe('outside');
    expect(nowhereReason('example.com')).toBe('outside');
    expect(nowhereReason('Not A Real Address')).toBe('invalid');
  });
});
