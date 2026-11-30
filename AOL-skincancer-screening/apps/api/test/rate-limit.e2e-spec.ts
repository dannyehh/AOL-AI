import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PESAN_RATE_LIMIT, RATE_LIMIT_PREDICT } from '../src/config/rate-limit.js';
import { MlServiceClient } from '../src/ml-service/ml-service.client.js';

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)]);

describe('Rate limit (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    // App baru per tes supaya hitungan rate limit mulai dari nol.
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MlServiceClient)
      .useValue({
        predict: vi.fn().mockResolvedValue({ status: 'RISIKO_RENDAH' }),
        health: vi.fn().mockResolvedValue({ terhubung: true, siap: true, versi_model: 'v' }),
      })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it(`/predict: ${RATE_LIMIT_PREDICT.limit} request per menit lolos, berikutnya 429`, async () => {
    const server = app.getHttpServer();
    for (let i = 0; i < RATE_LIMIT_PREDICT.limit; i++) {
      const res = await request(server).post('/predict').attach('image', JPEG, 'a.jpg');
      expect(res.status).toBe(200);
    }
    const res = await request(server).post('/predict').attach('image', JPEG, 'a.jpg');
    expect(res.status).toBe(429);
    expect(res.body.message).toBe(PESAN_RATE_LIMIT);
  });

  it('/health tidak dibatasi', async () => {
    const server = app.getHttpServer();
    for (let i = 0; i < 100; i++) {
      const res = await request(server).get('/health');
      expect(res.status).toBe(200);
    }
  });
});
