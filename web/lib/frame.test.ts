import { describe, expect, it } from 'vitest';
import { buildSrcdoc, csp, readFrameMessage } from './frame';

describe('buildSrcdoc', () => {
  const doc = buildSrcdoc({ html: '<h1>Tide</h1><a href="#" data-sw-href="kelp-forest.zz">kelp</a>', nonce: 'abc123' });

  it('puts the CSP before anything else can run', () => {
    const cspAt = doc.indexOf('Content-Security-Policy');
    expect(cspAt).toBeGreaterThan(0);
    expect(cspAt).toBeLessThan(doc.indexOf('<script'));
    expect(cspAt).toBeLessThan(doc.indexOf('<h1>'));
  });

  it('locks everything down except inline styles and our script', () => {
    const policy = csp('abc123');
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("script-src 'nonce-abc123'");
    expect(policy).toContain("form-action 'none'");
    expect(policy).toContain("base-uri 'none'");
    expect(policy).not.toContain('unsafe-eval');
    expect(policy).not.toMatch(/script-src[^;]*unsafe-inline/);
  });

  it('has exactly one script, ours, with the nonce', () => {
    expect(doc.match(/<script/g)).toHaveLength(1);
    expect(doc).toContain('<script nonce="abc123">');
  });

  it('keeps the page markup as given', () => {
    expect(doc).toContain('<a href="#" data-sw-href="kelp-forest.zz">kelp</a>');
  });

  it("a fragment can't break out of the script", () => {
    const evil = buildSrcdoc({ html: '', fragment: '#</script><script>alert(1)</script>$&', nonce: 'n' });
    expect(evil.match(/<script/g)).toHaveLength(1);
    expect(evil.match(/<\/script>/g)).toHaveLength(1);
    expect(evil).toContain('$&');
  });

  it('uses a fresh nonce each time', () => {
    const a = buildSrcdoc({ html: '' }).match(/nonce="(\w+)"/)![1];
    const b = buildSrcdoc({ html: '' }).match(/nonce="(\w+)"/)![1];
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(32);
  });
});

describe('readFrameMessage', () => {
  const from = 'small-web-frame';

  it('accepts our messages', () => {
    expect(readFrameMessage({ from, type: 'navigate', href: 'tidepool.zz' })).toEqual({
      type: 'navigate',
      href: 'tidepool.zz',
    });
    expect(readFrameMessage({ from, type: 'hover', href: null })).toEqual({ type: 'hover', href: null });
    expect(readFrameMessage({ from, type: 'scroll', y: 120.4 })).toEqual({ type: 'scroll', y: 120 });
  });

  it('ignores anything else', () => {
    expect(readFrameMessage(null)).toBeNull();
    expect(readFrameMessage('navigate')).toBeNull();
    expect(readFrameMessage({ type: 'navigate', href: 'x.zz' })).toBeNull();
    expect(readFrameMessage({ from, type: 'navigate', href: 42 })).toBeNull();
    expect(readFrameMessage({ from, type: 'navigate', href: 'a'.repeat(5000) })).toBeNull();
    expect(readFrameMessage({ from, type: 'scroll', y: -1 })).toBeNull();
    expect(readFrameMessage({ from, type: 'scroll', y: Infinity })).toBeNull();
    expect(readFrameMessage({ from, type: 'eval', code: '1' })).toBeNull();
  });
});
