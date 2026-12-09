import { isAddress, normalizeAddress } from './address.js';

describe('address', () => {
  it('normalizes what people actually type', () => {
    expect(normalizeAddress('  TidePool.ZZ/ ')).toBe('tidepool.zz');
    expect(normalizeAddress('zz://tidepool.zz')).toBe('tidepool.zz');
    expect(normalizeAddress('tidepool.zz#rockpools')).toBe('tidepool.zz');
  });

  it('accepts .zz hostnames only', () => {
    expect(isAddress('tidepool.zz')).toBe(true);
    expect(isAddress('notes.wren.zz')).toBe(true);
    expect(isAddress('moth-watch.zz')).toBe(true);
    expect(isAddress('tidepool')).toBe(false);
    expect(isAddress('tidepool.com')).toBe(false);
    expect(isAddress('-bad.zz')).toBe(false);
    expect(isAddress('http://tidepool.zz')).toBe(false);
    expect(isAddress('two words.zz')).toBe(false);
  });
});
