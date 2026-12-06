import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ChatModule } from './chat/chat.module.js';
import { HttpErrorFilter } from './common/http-error.filter.js';
import { RateLimitGuard } from './common/rate-limit.guard.js';
import { validateEnv } from './config/env.schema.js';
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
    HealthModule,
    PredictModule,
    ChatModule,
  ],
  providers: [
    // Rate limit per IP ke SEMUA endpoint (batas di config/rate-limit.ts);
    // endpoint tertentu bisa mengatur (@RateLimit) atau melewatinya (@SkipRateLimit).
    { provide: APP_GUARD, useClass: RateLimitGuard },
    // Semua error diseragamkan jadi { statusCode, error, message, detail }.
    { provide: APP_FILTER, useClass: HttpErrorFilter },
  ],
})
export class AppModule {}
