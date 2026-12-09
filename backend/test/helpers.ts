import type { NestExpressApplication } from '@nestjs/platform-express';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { Connection } from 'mongoose';
import request from 'supertest';

// Each test file gets its own throwaway MongoDB and its own app.
export async function startApp() {
  const mongo = await MongoMemoryServer.create();
  // config.ts reads the env when it's first imported, so set it before
  // importing anything from src
  process.env.MONGODB_URI = mongo.getUri('smallweb-test');
  const { AppModule } = await import('../src/app.module.js');
  const { configureApp } = await import('../src/setup.js');

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = configureApp(moduleRef.createNestApplication<NestExpressApplication>());
  await app.init();

  const conn = app.get<Connection>(getConnectionToken());
  // search needs the text index to exist before the first query
  await Promise.all(Object.values(conn.models).map((m) => m.syncIndexes()));
  await conn.model('Person').insertMany([
    { _id: 'ada', name: 'Ada Okafor' },
    { _id: 'bram', name: 'Bram de Vries' },
    { _id: 'wren', name: 'Wren Halloway' },
  ]);

  const api = () => request(app.getHttpServer());
  return {
    app,
    api,
    conn,
    async close() {
      await app.close();
      await mongo.stop();
    },
  };
}

export type TestApp = Awaited<ReturnType<typeof startApp>>;
