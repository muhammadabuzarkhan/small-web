// Local MongoDB for people who don't have one installed.
// mongodb-memory-server downloads a real mongod binary the first time and we
// point it at a folder on disk, so data survives restarts. If you already run
// MongoDB (or `docker compose up`), you don't need this at all.
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';

const port = Number(process.env.MONGO_PORT ?? 27017);
const dbPath = resolve(import.meta.dirname, '..', '.mongo-data');
mkdirSync(dbPath, { recursive: true });

const server = await MongoMemoryServer.create({
  instance: { port, dbPath, storageEngine: 'wiredTiger' },
});

console.log(`MongoDB running at ${server.getUri()} (data in ${dbPath})`);
console.log('Ctrl+C to stop.');

const stop = async () => {
  await server.stop({ doCleanup: false });
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
