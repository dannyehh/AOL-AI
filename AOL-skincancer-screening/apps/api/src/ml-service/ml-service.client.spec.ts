import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { MlServiceClient } from './ml-service.client.js';

function makeClient(url = 'http://ml:8000/') {
  const values: Partial<Env> = { ML_SERVICE_URL: url, ML_TIMEOUT_SECONDS: 60 };
  const config = {
    get: (key: keyof Env) => values[key],
  } as unknown as ConfigService<Env, true>;
  return new MlServiceClient(config);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('MlServiceClient.health', () => {
  it('siap: meneruskan ready dan versi_model, tanpa garis miring ganda di URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        status: 'ok',
        ready: true,
        device: 'cpu',
        versi_model: 'effnet-b2-5fold_xgb-5fold_lr-v1.1',
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(makeClient().health()).resolves.toEqual({
      terhubung: true,
      siap: true,
      versi_model: 'effnet-b2-5fold_xgb-5fold_lr-v1.1',
    });
    expect(fetchMock.mock.calls[0][0]).toBe('http://ml:8000/health');
  });

  it('ml-service mati: terhubung=false', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    await expect(makeClient().health()).resolves.toEqual({
      terhubung: false,
      siap: false,
      versi_model: null,
    });
  });

  it('HTTP error: terhubung tapi tidak siap', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 500)));

    await expect(makeClient().health()).resolves.toEqual({
      terhubung: true,
      siap: false,
      versi_model: null,
    });
  });

  it('format respons tidak dikenal: dianggap tidak siap', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('bukan json', { status: 200 })),
    );

    await expect(makeClient().health()).resolves.toEqual({
      terhubung: true,
      siap: false,
      versi_model: null,
    });
  });
});

describe('MlServiceClient.predict', () => {
  const image = {
    buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
    mimetype: 'image/jpeg',
    originalname: 'lesi.jpg',
  };

  const hasilMl = {
    status: 'RISIKO_RENDAH',
    kelas_teratas: 'nv',
    nama_kelas: 'Nevus melanositik (tahi lalat)',
    kategori: 'jinak',
    probabilitas: { akiec: 0.005, bcc: 0.008, bkl: 0.03, df: 0.004, mel: 0.03, nv: 0.92, vasc: 0.003 },
    risiko_ganas: 0.043,
    tingkat_keyakinan: 'tinggi',
    saran: 'Kemungkinan besar lesi jinak.',
    alasan_tidak_valid: null,
    disclaimer: 'Alat bantu skrining, bukan diagnosis.',
    versi_model: 'effnet-b2-5fold_xgb-5fold_lr-v1.1',
    top_3_kelas: [{ kelas: 'nv', nama_kelas: 'Nevus', kategori: 'jinak', probabilitas: 0.92 }],
    validasi_metadata: [],
    mode_inferensi: 'LR 14f',
    detail_validasi_foto: { clip: 'lesi_kulit' },
    metadata_terpakai: { age: 45 },
    waktu_ms: { total_ms: 1234 },
  };

  it('meneruskan hanya metadata yang diisi, dan membuang field internal', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(hasilMl));
    vi.stubGlobal('fetch', fetchMock);

    const r = await makeClient().predict(image, { age: 45, sex: 'male' });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://ml:8000/predict');
    const form = init.body as FormData;
    expect(form.get('age')).toBe('45');
    expect(form.get('sex')).toBe('male');
    expect(form.has('localization')).toBe(false);
    expect(form.get('image')).toBeInstanceOf(Blob);

    expect(r.status).toBe('RISIKO_RENDAH');
    expect(r.top_3_kelas).toHaveLength(1);
    expect(r).not.toHaveProperty('detail_validasi_foto');
    expect(r).not.toHaveProperty('metadata_terpakai');
    expect(r).not.toHaveProperty('waktu_ms');
  });

  it('ml-service mati → 503', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await expect(makeClient().predict(image, {})).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('ml-service terlalu lama → 504', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new DOMException('timeout', 'TimeoutError')),
    );
    await expect(makeClient().predict(image, {})).rejects.toBeInstanceOf(
      GatewayTimeoutException,
    );
  });

  it('ml-service menolak foto (400) → 400 dengan pesan umum, bukan error Python', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({ detail: 'File bukan gambar yang valid: cannot identify image file' }, 400),
      ),
    );
    const err = await makeClient().predict(image, {}).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect((err as BadRequestException).message).toBe('File foto rusak atau tidak bisa dibaca.');
  });

  it('ml-service error 500 → 502', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 500)));
    await expect(makeClient().predict(image, {})).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('respons ml-service tidak sesuai kontrak → 502', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ ...hasilMl, status: 'STATUS_ANEH' })),
    );
    await expect(makeClient().predict(image, {})).rejects.toBeInstanceOf(BadGatewayException);
  });
});
