import { z } from 'zod';

/** Batas ukuran foto (keputusan tim: 15 MB). */
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

/** Nilai yang diterima, sama persis dengan data latih XGBoost (metadata_features.json). */
export const SEX_VALUES = ['male', 'female', 'unknown'] as const;
export const LOCALIZATION_VALUES = [
  'scalp',
  'face',
  'ear',
  'neck',
  'chest',
  'abdomen',
  'back',
  'trunk',
  'genital',
  'upper extremity',
  'hand',
  'lower extremity',
  'foot',
  'acral',
  'unknown',
] as const;

/** Isian form yang kosong ("") dianggap tidak diisi. */
const emptyToUndefined = (v: unknown) =>
  typeof v === 'string' && v.trim() === '' ? undefined : v;

/**
 * Metadata dari form website (multipart/form-data, jadi semuanya datang sebagai teks).
 * Semua opsional. Yang tidak diisi TIDAK diberi nilai default di sini: ml-service sendiri
 * yang memutuskan memakai fallback "EfficientNet saja" kalau metadata kosong.
 */
export const predictBodySchema = z.object({
  age: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: 'age harus berupa angka' })
      .int({ error: 'age harus bilangan bulat' })
      .min(0, { error: 'age minimal 0' })
      .max(100, { error: 'age maksimal 100' })
      .optional(),
  ),
  sex: z.preprocess(
    emptyToUndefined,
    z
      .enum(SEX_VALUES, { error: `sex harus salah satu dari: ${SEX_VALUES.join(', ')}` })
      .optional(),
  ),
  localization: z.preprocess(
    emptyToUndefined,
    z
      .enum(LOCALIZATION_VALUES, {
        error: `localization harus salah satu dari: ${LOCALIZATION_VALUES.join(', ')}`,
      })
      .optional(),
  ),
});

export type PredictBody = z.infer<typeof predictBodySchema>;

const STATUS_VALUES = [
  'FOTO_TIDAK_VALID',
  'RISIKO_TINGGI',
  'PERLU_PEMERIKSAAN',
  'TIDAK_PASTI',
  'RISIKO_RENDAH',
] as const;

const kategoriSchema = z.enum(['ganas', 'jinak']);

/**
 * Jawaban /predict yang dikirim ke frontend = field kontrak API + top_3_kelas + validasi_metadata
 * (keputusan tim). Field lain dari ml-service (detail_validasi_foto, waktu_ms, mode_inferensi,
 * metadata_terpakai, catatan_kelas_teratas) otomatis dibuang oleh z.object.
 */
export const predictResponseSchema = z.object({
  status: z.enum(STATUS_VALUES),
  kelas_teratas: z.string().nullable(),
  nama_kelas: z.string().nullable(),
  kategori: kategoriSchema.nullable(),
  probabilitas: z.record(z.string(), z.number()),
  risiko_ganas: z.number().nullable(),
  tingkat_keyakinan: z.enum(['tinggi', 'sedang', 'rendah']).nullable(),
  saran: z.string(),
  alasan_tidak_valid: z.string().nullable(),
  disclaimer: z.string(),
  versi_model: z.string(),
  top_3_kelas: z
    .array(
      z.object({
        kelas: z.string(),
        nama_kelas: z.string(),
        kategori: kategoriSchema,
        probabilitas: z.number(),
      }),
    )
    .default([]),
  validasi_metadata: z.array(z.string()).default([]),
});

export type PredictResponse = z.infer<typeof predictResponseSchema>;
