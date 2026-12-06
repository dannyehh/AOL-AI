import { z } from 'zod';

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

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

const emptyToUndefined = (v: unknown) =>
  typeof v === 'string' && v.trim() === '' ? undefined : v;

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
