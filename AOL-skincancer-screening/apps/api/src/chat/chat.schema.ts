import { z } from 'zod';
import { predictResponseSchema } from '../predict/predict.schema.js';

/** Request POST /chat (kontrak versi 1, docs/architecture.md). */
export const chatRequestSchema = z.object({
  // Divalidasi ulang dengan skema yang sama dengan jawaban /predict.
  hasil_skrining: predictResponseSchema,
  pesan: z
    .string({ error: 'pesan wajib diisi' })
    .trim()
    .min(1, { error: 'pesan tidak boleh kosong' })
    .max(500, { error: 'pesan maksimal 500 karakter' }),
  riwayat: z
    .array(
      z.object({
        peran: z.enum(['pengguna', 'asisten'], {
          error: 'peran harus "pengguna" atau "asisten"',
        }),
        isi: z.string().max(1000, { error: 'isi riwayat maksimal 1000 karakter' }),
      }),
    )
    // Batas longgar untuk mencegah body raksasa; yang dipakai hanya 10 terakhir.
    .max(50, { error: 'riwayat terlalu panjang' })
    .default([]),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

export type AlasanTemplate =
  | 'foto_tidak_valid'
  | 'timeout'
  | 'llm_gagal'
  | 'kuota_habis'
  | 'kontradiksi';

export interface ChatResponse {
  jawaban: string;
  sumber: 'llm' | 'template';
  alasan_template: AlasanTemplate | null;
  disclaimer: string;
}
