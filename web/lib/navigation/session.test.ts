import { describe, expect, it } from 'vitest';
import type { Target } from '../address';
import { entryFromState, fromUrl, stateFor, urlFor, type Entry } from './entry';
import { memoryKV, Session } from './session';

const site = (address: string): Target => ({ kind: 'site', address });

// A tiny stand-in for the browser's own list, so we can check that our
// bookkeeping agrees with what a real browser does.
class FakeBrowser {
  list: Entry[] = [];
  at = -1;
  constructor(readonly session: Session) {}

  open(address: string) {
    const e = this.session.fresh(site(address), 'ada');
    this.list = [...this.list.slice(0, this.at + 1), e];
    this.at = this.list.length - 1;
    return e;
  }
  follow(address: string) {
    const e = this.session.push(this.list[this.at], site(address), 'ada');
    this.list = [...this.list.slice(0, this.at + 1), e]; // pushState drops what's ahead
    this.at = this.list.length - 1;
    return e;
  }
  move(by: number) {
    const prev = this.list[this.at];
    this.at += by;
    return this.session.arrive(this.list[this.at], prev);
  }
  get here() {
    return this.list[this.at];
  }
  get canBack() {
    return this.session.canGoBack(this.here);
  }
  get canForward() {
    return this.session.canGoForward(this.here);
  }
  // what the browser really allows
  get reallyCanBack() {
    return this.at > 0;
  }
  get reallyCanForward() {
    return this.at < this.list.length - 1;
  }
}

describe('session', () => {
  it('walks a trail four deep, back and forward', () => {
    const b = new FakeBrowser(new Session(memoryKV()));
    b.open('the-index.zz');
    b.follow('tidepool.zz');
    b.follow('kelp-forest.zz');
    b.follow('foghorn.zz');
    expect(b.here.index).toBe(3);
    expect([b.canBack, b.canForward]).toEqual([true, false]);

    expect(b.move(-1)).toBe('back');
    expect(b.move(-1)).toBe('back');
    expect(b.here.target).toEqual(site('tidepool.zz'));
    expect([b.canBack, b.canForward]).toEqual([true, true]);

    expect(b.move(+1)).toBe('forward');
    expect(b.here.target).toEqual(site('kelp-forest.zz'));
  });

  it('loses forward when you go somewhere new from the middle', () => {
    const b = new FakeBrowser(new Session(memoryKV()));
    b.open('a.zz');
    b.follow('b.zz');
    b.follow('c.zz');
    b.move(-1); // on b, c is ahead
    expect(b.canForward).toBe(true);
    b.follow('d.zz'); // c is gone
    expect(b.canForward).toBe(false);
    expect(b.list.map((e) => e.target)).toEqual([site('a.zz'), site('b.zz'), site('d.zz')]);
    b.move(-1);
    expect(b.here.target).toEqual(site('b.zz'));
    expect(b.canForward).toBe(true);
  });

  it('agrees with the browser through a long random walk', () => {
    const b = new FakeBrowser(new Session(memoryKV()));
    b.open('start.zz');
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 500; i++) {
      const r = rand();
      if (r < 0.3 && b.reallyCanBack) b.move(-1);
      else if (r < 0.5 && b.reallyCanForward) b.move(+1);
      else b.follow(`p${i}.zz`);
      expect(b.canBack).toBe(b.reallyCanBack);
      expect(b.canForward).toBe(b.reallyCanForward);
    }
  });

  it('a reload lands on the same entry with nothing changed', () => {
    const kv = memoryKV();
    const b = new FakeBrowser(new Session(kv));
    b.open('a.zz');
    b.follow('b.zz');
    b.move(-1);
    // the tab reloads: new Session, same storage, same entry
    const after = new Session(kv);
    expect(after.arrive(b.here, null)).toBeNull();
    expect(after.canGoForward(b.here)).toBe(true);
  });

  it('a URL typed into the real address bar goes after the current entry', () => {
    const kv = memoryKV();
    const s = new Session(kv);
    const a = s.fresh(site('a.zz'), 'ada');
    const b = s.push(a, site('b.zz'), 'ada');
    const typed = new Session(kv).fresh(site('c.zz'), 'ada');
    expect(typed.index).toBe(b.index + 1);
    expect(s.canGoBack(typed)).toBe(true);
  });
});

describe('entries', () => {
  it('survive the trip through history.state', () => {
    const e: Entry = { id: 'x', index: 2, target: site('tidepool.zz'), person: 'ada' };
    // Next.js adds its own keys to the state object; ours must survive that
    const state = { ...stateFor(e), __NA: true, __PRIVATE_NEXTJS_INTERNALS_TREE: {} };
    expect(entryFromState(state)).toEqual(e);
    expect(entryFromState(null)).toBeNull();
    expect(entryFromState({ __NA: true })).toBeNull();
  });

  it('round-trip through the URL', () => {
    const e: Entry = { id: 'x', index: 0, target: { kind: 'search', q: 'rock pools' }, person: 'bram' };
    const url = urlFor(e);
    expect(fromUrl(url.slice(1))).toEqual({ target: e.target, person: 'bram' });
    expect(fromUrl('')).toEqual({ target: { kind: 'home' }, person: null });
  });
});
