import { type INestApplication, ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { OpenRouterClient } from '../src/chat/openrouter.client.js';
import { MlServiceClient } from '../src/ml-service/ml-service.client.js';

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)]);

/** Semua error harus berbentuk { statusCode, error, message: string, detail: string[] }. */
function cekBentuk(body: unknown, statusCode: number) {
  expect(body).toEqual({
    statusCode,
    error: expect.any(String),
    message: expect.any(String),
    detail: expect.any(Array),
  });
}

describe('Format error seragam (e2e)', () => {
  let app: INestApplication;
  const predict = vi.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MlServiceClient)
      .useValue({ predict, health: vi.fn() })
      .overrideProvider(OpenRouterClient)
      .useValue({ tanya: vi.fn() })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('400 satu kesalahan: message teks, detail kosong', async () => {
    const res = await request(app.getHttpServer())
      .post('/predict')
      .attach('image', Buffer.from('bukan gambar'), 'a.jpg');
    cekBentuk(res.body, 400);
    expect(res.body).toMatchObject({ message: 'Format foto harus JPG atau PNG.', detail: [] });
  });

  it('400 validasi: message umum, rincian di detail', async () => {
    const res = await request(app.getHttpServer())
      .post('/predict')
      .attach('image', JPEG, 'a.jpg')
      .field('age', 'abc');
    cekBentuk(res.body, 400);
    expect(res.body).toMatchObject({
      message: 'Isian tidak valid.',
      detail: ['age harus berupa angka'],
    });
  });

  it('nama field foto salah → pesan bahasa Indonesia', async () => {
    const res = await request(app.getHttpServer())
      .post('/predict')
      .attach('foto', JPEG, 'a.jpg');
    cekBentuk(res.body, 400);
    expect(res.body.message).toContain('"image"');
  });

  it('JSON rusak di /chat → 400 bahasa Indonesia', async () => {
    const res = await request(app.getHttpServer())
      .post('/chat')
      .set('Content-Type', 'application/json')
      .send('{"pesan": ');
    cekBentuk(res.body, 400);
    expect(res.body.message).toBe('Isi permintaan harus JSON yang valid.');
  });

  it('alamat tidak ada → 404 dengan bentuk sama', async () => {
    const res = await request(app.getHttpServer()).get('/tidak-ada');
    cekBentuk(res.body, 404);
  });

  it('error dari ml-service (503) ikut diseragamkan', async () => {
    predict.mockRejectedValueOnce(
      new ServiceUnavailableException('Layanan analisis sedang tidak tersedia. Silakan coba lagi nanti.'),
    );
    const res = await request(app.getHttpServer()).post('/predict').attach('image', JPEG, 'a.jpg');
    cekBentuk(res.body, 503);
    expect(res.body.error).toBe('Service Unavailable');
  });

  it('error tak terduga → 500 tanpa membocorkan detail', async () => {
    predict.mockRejectedValueOnce(new Error('rahasia internal: koneksi db gagal'));
    const res = await request(app.getHttpServer()).post('/predict').attach('image', JPEG, 'a.jpg');
    cekBentuk(res.body, 500);
    expect(res.body.message).toBe('Terjadi kesalahan pada server.');
    expect(JSON.stringify(res.body)).not.toContain('rahasia');
  });
});
