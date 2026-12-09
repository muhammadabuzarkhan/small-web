import { StandardSchemaValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { config } from './config.js';

// Shared by main.ts and the e2e tests, so tests run the same pipeline.
export function configureApp(app: NestExpressApplication) {
  app.enableCors({ origin: config.webOrigin });
  // Express stops at 100kb by default, below the 200k characters a page may
  // have. Let the body through and let the schema decide.
  app.useBodyParser('json', { limit: '1mb' });
  // zod schemas on @Body/@Query/@Param are checked here
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  return app;
}
