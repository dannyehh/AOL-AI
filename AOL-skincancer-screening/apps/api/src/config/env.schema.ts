import { z } from 'zod';

export const envSchema = z.object({
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  ML_SERVICE_URL: z.url().default('http://localhost:8000'),
  ML_TIMEOUT_SECONDS: z.coerce.number().positive().default(60),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),

  OPENROUTER_API_KEY: z.string().optional().default(''),
  OPENROUTER_MODEL: z.string().optional().default(''),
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
