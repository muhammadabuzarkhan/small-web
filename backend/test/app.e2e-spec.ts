import { startApp, type TestApp } from './helpers.js';

describe('health (e2e)', () => {
  let t: TestApp;
  beforeAll(async () => (t = await startApp()));
  afterAll(() => t?.close());

  it('GET / says it is up', () =>
    t.api().get('/').expect(200).expect({ ok: true, service: 'small-web api' }));
});
