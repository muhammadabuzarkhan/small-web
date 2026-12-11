// The API the browser tests run against: a throwaway MongoDB, freshly seeded,
// and the compiled API on its own port. Nothing here touches your dev data.
// Started by web/playwright.config.ts; run `npm run build` first.
import { spawn, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';

const root = resolve(import.meta.dirname, '..');
const port = process.env.PORT ?? '4100';
const webOrigin = process.env.WEB_ORIGIN ?? 'http://localhost:3100';

const mongo = await MongoMemoryServer.create();
const env = { ...process.env, MONGODB_URI: mongo.getUri('smallweb-e2e'), PORT: port, WEB_ORIGIN: webOrigin };

const seed = spawnSync(process.execPath, ['--import', 'tsx', 'seed/seed.ts', '--fresh'], {
  cwd: root,
  env,
  stdio: 'inherit',
});
if (seed.status !== 0) {
  await mongo.stop();
  process.exit(seed.status ?? 1);
}

const api = spawn(process.execPath, ['dist/main.js'], { cwd: root, env, stdio: 'inherit' });

let stopping = false;
const stop = async (code = 0) => {
  if (stopping) return;
  stopping = true;
  api.kill();
  await mongo.stop();
  process.exit(code);
};
api.on('exit', (code) => void stop(code ?? 0));
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());
