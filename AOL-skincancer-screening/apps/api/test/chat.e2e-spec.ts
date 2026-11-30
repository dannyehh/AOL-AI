import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { OpenRouterClient } from '../src/chat/openrouter.client.js';

const HASIL = {
  status: 'RISIKO_RENDAH',
  kelas_teratas: 'nv',
  nama_kelas: 'Nevus melanositik (tahi lalat)',
  kategori: 'jinak',
  probabilitas: { nv: 0.92 },
  risiko_ganas: 0.043,
  tingkat_keyakinan: 'tinggi',
  saran: 'Kemungkinan besar lesi jinak.',
  alasan_tidak_valid: null,
  disclaimer: 'Alat bantu skrining, bukan diagnosis.',
  versi_model: 'v1.1',
};

describe('POST /chat (e2e, OpenRouter dipalsukan)', () => {
  let app: INestApplication;
  const tanya = vi.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(OpenRouterClient)
      .useValue({ tanya })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    tanya.mockReset();
    tanya.mockResolvedValue({ ok: true, teks: 'Kemungkinan jinak, pantau ya dan cek ke dokter kalau berubah.' });
  });

  it('request valid → 200 dengan bentuk sesuai kontrak', async () => {
    const res = await request(app.getHttpServer())
      .post('/chat')
      .send({ hasil_skrining: HASIL, pesan: 'Ini bahaya nggak?' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      jawaban: 'Kemungkinan jinak, pantau ya dan cek ke dokter kalau berubah.',
      sumber: 'llm',
      alasan_template: null,
      disclaimer: 'Alat bantu skrining, bukan diagnosis. Konsultasikan dengan dokter.',
    });
  });

  it('LLM gagal tetap 200, bukan error', async () => {
    tanya.mockResolvedValue({ ok: false, alasan: 'kuota_habis' });
    const res = await request(app.getHttpServer())
      .post('/chat')
      .send({ hasil_skrining: HASIL, pesan: 'halo' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ sumber: 'template', alasan_template: 'kuota_habis' });
  });

  it.each([
    ['tanpa hasil_skrining', { pesan: 'halo' }],
    ['status tidak dikenal', { hasil_skrining: { ...HASIL, status: 'AMAN' }, pesan: 'halo' }],
    ['pesan kosong', { hasil_skrining: HASIL, pesan: '   ' }],
    ['pesan > 500 karakter', { hasil_skrining: HASIL, pesan: 'a'.repeat(501) }],
    [
      'peran riwayat salah',
      { hasil_skrining: HASIL, pesan: 'halo', riwayat: [{ peran: 'dokter', isi: 'x' }] },
    ],
  ])('%s → 400', async (_nama, body) => {
    const res = await request(app.getHttpServer()).post('/chat').send(body);
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Isian tidak valid.');
    expect(res.body.detail.length).toBeGreaterThan(0);
    expect(tanya).not.toHaveBeenCalled();
  });
});
