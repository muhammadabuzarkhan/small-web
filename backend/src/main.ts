import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';
import { config } from './config.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  app.enableCors({ origin: config.webOrigin });
  // zod schemas on @Body/@Query/@Param are checked here
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  await app.listen(config.port);
  console.log(`API listening on http://localhost:${config.port}`);
}
await bootstrap();
