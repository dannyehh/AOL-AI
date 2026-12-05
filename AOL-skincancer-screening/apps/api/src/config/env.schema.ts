import { z } from 'zod';

/**
 * Skema environment variable untuk apps/api.
 * Divalidasi sekali saat server start: kalau ada yang salah, server langsung
 * berhenti dengan pesan jelas, bukan error aneh di tengah request.
 */
export const envSchema = z.object({
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  ML_SERVICE_URL: z.url().default('http://localhost:8000'),
  // Batas waktu menunggu ml-service untuk /predict (inferensi 5 EfficientNet + CLIP di CPU).
  ML_TIMEOUT_SECONDS: z.coerce.number().positive().default(60),
  // Origin frontend yang boleh memanggil API (CORS). Pisahkan dengan koma kalau lebih dari satu.
  CORS_ORIGIN: z.string().default('http://localhost:5173'),

  // Chatbot (OpenRouter). Boleh kosong: /chat tetap jalan dengan jawaban template.
  OPENROUTER_API_KEY: z.string().optional().default(''),
  OPENROUTER_MODEL: z.string().optional().default(''),
  // 30 detik: model cadangan Nemotron butuh 6–27 detik (disepakati tim, sebelumnya 15).
  LLM_TIMEOUT_SECONDS: z.coerce.number().positive().default(30),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const detail = result.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Environment variable tidak valid:\n${detail}`);
  }
  return result.data;
}
