import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Every seeded site, and who wrote it. The HTML lives next to this file in
// sites/<address>.html so it can be edited like a normal web page.
const AUTHORS: Record<string, string> = {
  'the-index.zz': 'ada',
  'tidepool.zz': 'wren',
  'kelp-forest.zz': 'wren',
  'moth-watch.zz': 'wren',
  'lighthouse.zz': 'otis',
  'foghorn.zz': 'otis',
  'sourdough.zz': 'chioma',
  'allotment.zz': 'dev',
  'tram-lines.zz': 'emil',
  'slow-radio.zz': 'bram',
  'escape-room.zz': 'bram',
};

export interface SeedSite {
  address: string;
  authorId: string;
  html: string;
}

export function loadSites(): SeedSite[] {
  return Object.entries(AUTHORS)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([address, authorId]) => ({
      address,
      authorId,
      html: readFileSync(join(import.meta.dirname, 'sites', `${address}.html`), 'utf8'),
    }));
}
