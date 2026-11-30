import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { MlServiceClient } from '../src/ml-service/ml-service.client.js';
import { MAX_IMAGE_BYTES } from '../src/predict/predict.schema.js';

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)]);

describe('POST /predict (e2e, ml-service dipalsukan)', () => {
  let app: INestApplication;
  const predictMock = vi.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MlServiceClient)
      .useValue({ predict: predictMock, health: vi.fn() })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    predictMock.mockReset();
    predictMock.mockResolvedValue({ status: 'RISIKO_RENDAH' });
  });

  it('foto JPG + metadata valid → 200, diteruskan ke ml-service', async () => {
    const res = await request(app.getHttpServer())
      .post('/predict')
      .attach('image', JPEG, 'lesi.jpg')
      .field('age', '45')
      .field('sex', 'female')
      .field('localization', 'back');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'RISIKO_RENDAH' });
    const [image, meta] = predictMock.mock.calls[0];
    expect(image.mimetype).toBe('image/jpeg');
    expect(meta).toEqual({ age: 45, sex: 'female', localization: 'back' });
  });

  it('tanpa metadata → tetap 200, metadata kosong', async () => {
    const res = await request(app.getHttpServer())
      .post('/predict')
      .attach('image', JPEG, 'lesi.jpg');
    expect(res.status).toBe(200);
    expect(predictMock.mock.calls[0][1]).toEqual({});
  });

  it('tanpa foto → 400', async () => {
    const res = await request(app.getHttpServer()).post('/predict').field('age', '45');
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('image');
    expect(predictMock).not.toHaveBeenCalled();
  });

  it('file teks yang dinamai .jpg → 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/predict')
      .attach('image', Buffer.from('bukan gambar'), 'palsu.jpg');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Format foto harus JPG atau PNG.');
    expect(predictMock).not.toHaveBeenCalled();
  });

  it('metadata tidak valid → 400 dengan daftar pesan', async () => {
    const res = await request(app.getHttpServer())
      .post('/predict')
      .attach('image', JPEG, 'lesi.jpg')
      .field('age', '150')
      .field('sex', 'pria');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Isian tidak valid.');
    expect(res.body.detail).toEqual(
      expect.arrayContaining([expect.stringContaining('age'), expect.stringContaining('sex')]),
    );
    expect(predictMock).not.toHaveBeenCalled();
  });

  it('foto lebih dari 15 MB → 413', async () => {
    const besar = Buffer.concat([JPEG, Buffer.alloc(MAX_IMAGE_BYTES)]);
    const res = await request(app.getHttpServer())
      .post('/predict')
      .attach('image', besar, 'besar.jpg');
    expect(res.status).toBe(413);
    expect(res.body.message).toBe('Ukuran foto maksimal 15 MB.');
    expect(predictMock).not.toHaveBeenCalled();
  });
});
