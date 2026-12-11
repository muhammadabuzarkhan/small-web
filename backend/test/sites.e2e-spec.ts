import { startApp, type TestApp } from './helpers.js';

describe('sites (e2e)', () => {
  let t: TestApp;
  beforeAll(async () => (t = await startApp()));
  afterAll(() => t?.close());

  const publish = (body: object) => t.api().post('/sites').send(body);

  it('publishes a new site as revision 1, title taken from the HTML', async () => {
    const res = await publish({
      address: 'Tidepool.ZZ',
      authorId: 'wren',
      html: '<title>Tidepool</title><h1>Rock pools</h1><p>Anemones at low tide.</p>',
    }).expect(201);
    expect(res.body).toEqual({ address: 'tidepool.zz', rev: 1, title: 'Tidepool' });
  });

  it('serves it contained, with the author name', async () => {
    await publish({
      address: 'sneaky.zz',
      authorId: 'bram',
      html: '<h1>Hi</h1><script>top.location="x"</script><p onclick="x()">p</p><a href="tidepool.zz">t</a>',
    }).expect(201);
    const res = await t.api().get('/sites/sneaky.zz').expect(200);
    expect(res.body).toMatchObject({ address: 'sneaky.zz', rev: 1, latestRev: 1, title: 'Hi' });
    expect(res.body.author).toEqual({ id: 'bram', name: 'Bram de Vries' });
    expect(res.body.html).not.toMatch(/<script|onclick|top\.location/);
    expect(res.body.html).toContain('data-sw-href="tidepool.zz"');
  });

  it('finds a page however the address is typed', async () => {
    await t.api().get('/sites/TIDEPOOL.zz').expect(200);
  });

  it('says 404 for an address nobody has published at', async () => {
    const res = await t.api().get('/sites/wrecks.zz').expect(404);
    expect(res.body.address).toBe('wrecks.zz');
    await t.api().get('/sites/not%20an%20address').expect(404);
  });

  it('an edit adds a revision, and the old one can still be fetched', async () => {
    const res = await publish({
      address: 'tidepool.zz',
      authorId: 'wren',
      html: '<title>Tidepool (winter)</title><p>Storms brought kelp.</p>',
    }).expect(201);
    expect(res.body.rev).toBe(2);

    const latest = await t.api().get('/sites/tidepool.zz').expect(200);
    expect(latest.body).toMatchObject({ rev: 2, latestRev: 2, title: 'Tidepool (winter)' });

    const old = await t.api().get('/sites/tidepool.zz?rev=1').expect(200);
    expect(old.body).toMatchObject({ rev: 1, latestRev: 2, title: 'Tidepool' });
    expect(old.body.html).toContain('Anemones');

    await t.api().get('/sites/tidepool.zz?rev=9').expect(404);
  });

  it("won't let someone else publish over an address", async () => {
    await publish({ address: 'tidepool.zz', authorId: 'ada', html: '<p>mine now</p>' }).expect(409);
    const res = await t.api().get('/sites/tidepool.zz').expect(200);
    expect(res.body.author.id).toBe('wren');
  });

  it('rejects bad input', async () => {
    await publish({ address: 'no-tld', authorId: 'wren', html: '<p>x</p>' }).expect(400);
    await publish({ address: 'x.zz', authorId: 'nobody', html: '<p>x</p>' }).expect(400);
    await publish({ address: 'x.zz', authorId: 'wren' }).expect(400);
    await publish({ address: 'x.zz', authorId: 'wren', html: 'x'.repeat(200_001) }).expect(400);
  });

  it('two people racing for the same new address: exactly one wins', async () => {
    const [a, b] = await Promise.all([
      publish({ address: 'race.zz', authorId: 'ada', html: '<p>ada</p>' }),
      publish({ address: 'race.zz', authorId: 'bram', html: '<p>bram</p>' }),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const revisions = await t.conn.model('Revision').countDocuments({ address: 'race.zz' });
    expect(revisions).toBe(1);
  });

  it('lists every site in the directory', async () => {
    const res = await t.api().get('/sites').expect(200);
    const addresses = res.body.map((s: { address: string }) => s.address);
    expect(addresses).toEqual(['race.zz', 'sneaky.zz', 'tidepool.zz']);
    const tide = res.body.find((s: { address: string }) => s.address === 'tidepool.zz');
    expect(tide).toMatchObject({ rev: 2, author: { id: 'wren', name: 'Wren Halloway' } });
  });

  it('counts sites per person', async () => {
    const res = await t.api().get('/people').expect(200);
    const wren = res.body.find((p: { id: string }) => p.id === 'wren');
    expect(wren).toEqual({ id: 'wren', name: 'Wren Halloway', sites: 1 });
  });

  it('gives back the raw source of the latest revision, for editing', async () => {
    const res = await t.api().get('/sites/sneaky.zz/source').expect(200);
    expect(res.body).toMatchObject({ address: 'sneaky.zz', rev: 1, authorId: 'bram' });
    expect(res.body.html).toContain('<script>'); // as written; the browser never renders it
    await t.api().get('/sites/wrecks.zz/source').expect(404);
  });

  it('previews through the same containment, without storing anything', async () => {
    const res = await t
      .api()
      .post('/preview')
      .send({ html: '<title>Draft</title><h1>Hi</h1><script>alert(1)</script><a href="tidepool.zz">t</a>' })
      .expect(200);
    expect(res.body.title).toBe('Draft');
    expect(res.body.html).not.toContain('<script');
    expect(res.body.html).toContain('data-sw-href="tidepool.zz"');
    const dir = await t.api().get('/sites').expect(200);
    expect(dir.body.map((s: { title: string }) => s.title)).not.toContain('Draft');
  });
});
