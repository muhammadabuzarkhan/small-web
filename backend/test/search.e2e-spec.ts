import { startApp, type TestApp } from './helpers.js';

describe('search (e2e)', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await startApp();
    const pages = [
      // "kelp" only in the body
      { address: 'tidepool.zz', html: '<h1>Tidepool</h1><p>Past the gully the kelp begins, brown and swaying.</p>' },
      // "kelp" in the title
      { address: 'kelp.zz', html: '<h1>Kelp</h1><p>A brown alga with a holdfast.</p>' },
      { address: 'bread.zz', html: '<h1>Bread</h1><p>Flour, water, salt and patience.</p><style>.kelp{color:green}</style>' },
    ];
    for (const p of pages) {
      await t.api().post('/sites').send({ ...p, authorId: 'wren' }).expect(201);
    }
  });
  afterAll(() => t?.close());

  const search = (q: string) => t.api().get('/search').query({ q }).expect(200);

  it('finds pages by what is written in them, not just titles', async () => {
    const res = await search('gully');
    expect(res.body.hits.map((h: { address: string }) => h.address)).toEqual(['tidepool.zz']);
    expect(res.body.hits[0].snippet).toContain('gully');
  });

  it('ranks a title match above a body match', async () => {
    const res = await search('kelp');
    expect(res.body.hits.map((h: { address: string }) => h.address)).toEqual(['kelp.zz', 'tidepool.zz']);
  });

  it('ignores CSS and markup', async () => {
    // bread.zz has ".kelp" in a <style> block, which nobody can read
    const res = await search('kelp');
    expect(res.body.hits.map((h: { address: string }) => h.address)).not.toContain('bread.zz');
  });

  it('matches word forms ("swayed" finds "swaying")', async () => {
    const res = await search('swayed');
    expect(res.body.hits.map((h: { address: string }) => h.address)).toEqual(['tidepool.zz']);
  });

  it('returns nothing for an empty query', async () => {
    expect((await search('   ')).body.hits).toEqual([]);
    expect((await search('')).body.hits).toEqual([]);
  });

  it('follows edits: new words are found, old ones are not', async () => {
    await t.api()
      .post('/sites')
      .send({ address: 'bread.zz', authorId: 'wren', html: '<h1>Bread</h1><p>Rye and caraway.</p>' })
      .expect(201);
    expect((await search('caraway')).body.hits).toHaveLength(1);
    expect((await search('patience')).body.hits).toHaveLength(0);
  });
});
