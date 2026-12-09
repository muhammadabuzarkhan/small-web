// npm run seed            -> put the seeded web back the way it ships
// npm run seed -- --fresh -> also delete everything people published or visited
//
// Safe to run as often as you like. People and sites are upserted by id and
// address, revision 1 of every seeded site is reset to the file on disk, and
// seeded visits are replaced, never added to.

import mongoose from 'mongoose';
import { config } from '../src/config.js';
import { Person, PersonSchema } from '../src/people/person.schema.js';
import { containHtml } from '../src/sites/containment.js';
import { pageText, pageTitle } from '../src/sites/page-text.js';
import { Revision, RevisionSchema } from '../src/sites/revision.schema.js';
import { Site, SiteSchema } from '../src/sites/site.schema.js';
import { Visit, VisitSchema } from '../src/visits/visit.schema.js';
import { HOUR_START, generateHistory, linksIn } from './history.js';
import { PEOPLE } from './people.js';
import { loadSites } from './sites.js';

// all seeded pages are "published" a week before the browsing hour
const PUBLISHED_AT = new Date(HOUR_START - 7 * 24 * 60 * 60 * 1000);

async function main() {
  const fresh = process.argv.includes('--fresh');
  await mongoose.connect(config.mongoUri);

  const People = mongoose.model(Person.name, PersonSchema);
  const Sites = mongoose.model(Site.name, SiteSchema);
  const Revisions = mongoose.model(Revision.name, RevisionSchema);
  const Visits = mongoose.model(Visit.name, VisitSchema);
  await Promise.all([People, Sites, Revisions, Visits].map((m) => m.syncIndexes()));

  if (fresh) {
    await Promise.all([
      People.deleteMany({}),
      Sites.deleteMany({}),
      Revisions.deleteMany({}),
      Visits.deleteMany({}),
    ]);
  }

  await People.bulkWrite(
    PEOPLE.map((p) => ({
      updateOne: { filter: { _id: p._id }, update: { $set: { name: p.name } }, upsert: true },
    })),
  );

  const sites = loadSites();
  const pages = new Map<string, { title: string; links: string[] }>();

  for (const s of sites) {
    const title = pageTitle(s.html) ?? s.address;
    pages.set(s.address, { title, links: linksIn(s.html) });

    // later revisions someone made by hand go, so the seeded page is current again
    await Revisions.deleteMany({ address: s.address, rev: { $gt: 1 } });
    await Revisions.updateOne(
      { address: s.address, rev: 1 },
      { $set: { authorId: s.authorId, title, html: s.html, publishedAt: PUBLISHED_AT } },
      { upsert: true },
    );
    await Sites.updateOne(
      { address: s.address },
      {
        $set: {
          authorId: s.authorId,
          title,
          text: pageText(containHtml(s.html)),
          currentRev: 1,
          createdAt: PUBLISHED_AT,
          updatedAt: PUBLISHED_AT,
        },
      },
      { upsert: true, timestamps: false },
    );
  }

  const visits = generateHistory(pages);
  await Visits.deleteMany({ seeded: true });
  await Visits.insertMany(visits);

  // a quick report, so it's obvious what you've got
  const byPerson = new Map<string, Set<string>>();
  for (const v of visits) {
    if (!byPerson.has(v.personId)) byPerson.set(v.personId, new Set());
    if (v.found) byPerson.get(v.personId)!.add(v.address);
  }
  const counts = {
    people: await People.countDocuments(),
    sites: await Sites.countDocuments(),
    revisions: await Revisions.countDocuments(),
    visits: await Visits.countDocuments(),
  };
  console.log(`Seeded ${fresh ? '(fresh) ' : ''}into ${config.mongoUri}`);
  console.log(`  ${counts.people} people, ${counts.sites} sites, ${counts.revisions} revisions, ${counts.visits} visits`);
  console.log(`  seeded visits: ${visits.length}, ${visits[0].at.toISOString()} -> ${visits.at(-1)!.at.toISOString()}`);
  for (const [person, seen] of [...byPerson].sort()) {
    const n = visits.filter((v) => v.personId === person).length;
    console.log(`  ${person.padEnd(7)} ${String(n).padStart(3)} visits, ${seen.size}/${sites.length} sites`);
  }

  await mongoose.disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await mongoose.disconnect();
  process.exit(1);
});
