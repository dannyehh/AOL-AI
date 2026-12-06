import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.schema.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  app.enableCors({
    origin: config
      .get('CORS_ORIGIN', { infer: true })
      .split(',')
      .map((o) => o.trim()),
  });

  const port = Number(process.env.PORT) || config.get('API_PORT', { infer: true });
  await app.listen(port);
  Logger.log(`API gateway jalan di http://localhost:${port}`, 'Bootstrap');
}
await bootstrap();
