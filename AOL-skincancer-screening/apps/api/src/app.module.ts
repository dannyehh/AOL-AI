import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ChatModule } from './chat/chat.module.js';
import { HttpErrorFilter } from './common/http-error.filter.js';
import { validateEnv } from './config/env.schema.js';
import { PESAN_RATE_LIMIT, RATE_LIMIT_DEFAULT } from './config/rate-limit.js';
import { HealthModule } from './health/health.module.js';
import { PredictModule } from './predict/predict.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // .env utama ada di root repo (satu file untuk web, api, ml-service).
      // apps/api/.env (kalau ada) menimpa nilai root.
      envFilePath: ['.env', '../../.env'],
      validate: validateEnv,
    }),
    // Rate limit per IP, dicatat di memori server (hilang kalau server restart; cukup untuk prototipe).
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ...RATE_LIMIT_DEFAULT }],
      errorMessage: PESAN_RATE_LIMIT,
    }),
    HealthModule,
    PredictModule,
    ChatModule,
  ],
  providers: [
    // Pasang rate limit ke SEMUA endpoint; endpoint tertentu bisa mengatur/melewatinya sendiri.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    // Semua error diseragamkan jadi { statusCode, error, message, detail }.
    { provide: APP_FILTER, useClass: HttpErrorFilter },
  ],
})
export class AppModule {}
