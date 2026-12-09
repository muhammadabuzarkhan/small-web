import { pageTitle } from '../src/sites/page-text.js';
import { HOUR_START, generateHistory, linksIn } from './history.js';
import { loadSites } from './sites.js';

const sites = loadSites();
const pages = new Map(sites.map((s) => [s.address, { title: pageTitle(s.html)!, links: linksIn(s.html) }]));

describe('seed history', () => {
  const visits = generateHistory(pages);

  it('is the same every time', () => {
    expect(generateHistory(pages)).toEqual(visits);
  });

  it('fits inside one hour', () => {
    for (const v of visits) {
      expect(v.at.getTime()).toBeGreaterThanOrEqual(HOUR_START);
      expect(v.at.getTime()).toBeLessThan(HOUR_START + 60 * 60 * 1000);
    }
  });

  it('only follows links that are really on the page', () => {
    const byPerson = new Map<string, typeof visits>();
    for (const v of visits) byPerson.set(v.personId, [...(byPerson.get(v.personId) ?? []), v]);
    for (const list of byPerson.values()) {
      for (let i = 1; i < list.length; i++) {
        if (list[i].via !== 'link') continue;
        expect(pages.get(list[i - 1].address)?.links).toContain(list[i].address);
      }
    }
  });

  it('has someone who has been nearly everywhere, and some dead ends', () => {
    const ada = new Set(visits.filter((v) => v.personId === 'ada' && v.found).map((v) => v.address));
    expect(ada.size).toBeGreaterThanOrEqual(sites.length - 1);
    expect(visits.some((v) => !v.found)).toBe(true);
  });

  it('links to plenty of addresses that never existed', () => {
    const dead = new Set([...pages.values()].flatMap((p) => p.links).filter((l) => !pages.has(l)));
    expect(dead.size).toBeGreaterThanOrEqual(5);
  });
});
