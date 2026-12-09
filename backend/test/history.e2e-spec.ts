import { startApp, type TestApp } from './helpers.js';

describe('visits and history (e2e)', () => {
  let t: TestApp;
  beforeAll(async () => (t = await startApp()));
  afterAll(() => t?.close());

  const visit = (body: object) =>
    t.api().post('/visits').send({ found: true, rev: 1, title: 'A page', via: 'link', ...body });

  const history = (person: string, query: Record<string, string | number> = {}) =>
    t.api().get(`/people/${person}/history`).query(query).expect(200);

  it('records a visit', async () => {
    const res = await visit({ personId: 'ada', address: 'tidepool.zz', via: 'typed' }).expect(201);
    expect(res.body.id).toMatch(/^[0-9a-f]{24}$/);
  });

  it('records a visit to nowhere', async () => {
    await visit({ personId: 'ada', address: 'wrecks.zz', found: false, rev: null, title: null }).expect(201);
  });

  it('rejects unknown people and made-up ways of arriving', async () => {
    await visit({ personId: 'nobody', address: 'tidepool.zz' }).expect(400);
    await visit({ personId: 'ada', address: 'tidepool.zz', via: 'teleport' }).expect(400);
  });

  it('shows history newest first, and only your own', async () => {
    await visit({ personId: 'bram', address: 'slow-radio.zz' }).expect(201);
    const ada = await history('ada');
    expect(ada.body.items.map((v: { address: string }) => v.address)).toEqual(['wrecks.zz', 'tidepool.zz']);
    expect(ada.body.items[0]).toMatchObject({ found: false, rev: null, via: 'link' });
    expect(ada.body.items[1]).toMatchObject({ found: true, rev: 1, via: 'typed' });
    expect(ada.body.next).toBeNull();

    const bram = await history('bram');
    expect(bram.body.items.map((v: { address: string }) => v.address)).toEqual(['slow-radio.zz']);
  });

  it('pages through a long history with no gaps or repeats', async () => {
    // fired together, so many share a millisecond: the _id tie-break matters
    await Promise.all(
      Array.from({ length: 25 }, (_, i) => visit({ personId: 'wren', address: `p${i}.zz` }).expect(201)),
    );

    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const res = await history('wren', cursor ? { limit: 10, before: cursor } : { limit: 10 });
      seen.push(...res.body.items.map((v: { id: string }) => v.id));
      cursor = res.body.next;
      pages++;
    } while (cursor);

    expect(pages).toBe(3);
    expect(seen).toHaveLength(25);
    expect(new Set(seen).size).toBe(25);

    // same order as one big page
    const all = await history('wren', { limit: 100 });
    expect(seen).toEqual(all.body.items.map((v: { id: string }) => v.id));
  });

  it('a new visit while someone is scrolling does not shift the pages', async () => {
    const first = await history('wren', { limit: 10 });
    await visit({ personId: 'wren', address: 'new.zz' }).expect(201);
    const second = await history('wren', { limit: 10, before: first.body.next });
    const overlap = second.body.items.filter((v: { id: string }) =>
      first.body.items.some((f: { id: string }) => f.id === v.id),
    );
    expect(overlap).toEqual([]);
  });

  it('rejects a broken cursor', async () => {
    await t.api().get('/people/ada/history').query({ before: 'garbage' }).expect(400);
  });
});
