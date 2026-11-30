import { detectImageType } from './image-type.js';
import { predictBodySchema, predictResponseSchema } from './predict.schema.js';

describe('predictBodySchema (metadata form)', () => {
  it('menerima isian lengkap dan mengubah age jadi angka', () => {
    const r = predictBodySchema.parse({ age: '45', sex: 'male', localization: 'upper extremity' });
    expect(r).toEqual({ age: 45, sex: 'male', localization: 'upper extremity' });
  });

  it('isian kosong dianggap tidak diisi (tanpa default)', () => {
    expect(predictBodySchema.parse({ age: '', sex: ' ', localization: '' })).toEqual({});
    expect(predictBodySchema.parse({})).toEqual({});
  });

  it.each([
    [{ age: 'abc' }, 'age harus berupa angka'],
    [{ age: '45.5' }, 'age harus bilangan bulat'],
    [{ age: '101' }, 'age maksimal 100'],
    [{ age: '-1' }, 'age minimal 0'],
    [{ sex: 'pria' }, 'sex harus salah satu dari'],
    [{ localization: 'kaki' }, 'localization harus salah satu dari'],
  ])('menolak %j', (input, pesan) => {
    const r = predictBodySchema.safeParse(input);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toContain(pesan);
  });
});

describe('predictResponseSchema', () => {
  it('membuang field internal ml-service', () => {
    const r = predictResponseSchema.parse({
      status: 'FOTO_TIDAK_VALID',
      kelas_teratas: null,
      nama_kelas: null,
      kategori: null,
      probabilitas: {},
      risiko_ganas: null,
      tingkat_keyakinan: null,
      saran: 'Foto ulang',
      alasan_tidak_valid: 'blur',
      disclaimer: 'Bukan diagnosis',
      versi_model: 'v1',
      top_3_kelas: [],
      validasi_metadata: [],
      detail_validasi_foto: { laplacian: 3 },
      waktu_ms: { total_ms: 10 },
      mode_inferensi: null,
    });
    expect(r).not.toHaveProperty('detail_validasi_foto');
    expect(r).not.toHaveProperty('waktu_ms');
    expect(r).not.toHaveProperty('mode_inferensi');
    expect(r.alasan_tidak_valid).toBe('blur');
  });
});

describe('detectImageType', () => {
  it('mengenali JPG dan PNG dari isi file', () => {
    expect(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]))).toBe('jpeg');
    expect(
      detectImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])),
    ).toBe('png');
  });

  it('menolak file lain walau namanya .jpg', () => {
    expect(detectImageType(Buffer.from('ini file teks biasa'))).toBeNull();
    expect(detectImageType(Buffer.from('GIF89a'))).toBeNull();
    expect(detectImageType(Buffer.alloc(0))).toBeNull();
  });
});
