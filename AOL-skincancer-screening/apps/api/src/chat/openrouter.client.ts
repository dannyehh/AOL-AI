import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import type { Env } from '../config/env.schema.js';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

export interface PesanLlm {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export type AlasanGagalLlm = 'timeout' | 'llm_gagal' | 'kuota_habis';

export type HasilLlm =
  | { ok: true; teks: string }
  | { ok: false; alasan: AlasanGagalLlm };

const jawabanSchema = z.object({
  model: z.string().optional(),
  choices: z
    .array(z.object({ message: z.object({ content: z.string().nullable() }) }))
    .min(1),
});

@Injectable()
export class OpenRouterClient {
  private readonly logger = new Logger(OpenRouterClient.name);
  private readonly apiKey: string;
  private readonly models: string[];
  private readonly timeoutMs: number;

  constructor(config: ConfigService<Env, true>) {
    this.apiKey = config.get('OPENROUTER_API_KEY', { infer: true });
    this.models = config
      .get('OPENROUTER_MODEL', { infer: true })
      .split(',')
      .map((m) => m.trim())
      .filter((m) => m !== '');
    this.timeoutMs = config.get('LLM_TIMEOUT_SECONDS', { infer: true }) * 1000;
  }

  get aktif(): boolean {
    return this.apiKey !== '' && this.models.length > 0;
  }

  async tanya(pesan: PesanLlm[]): Promise<HasilLlm> {
    if (!this.aktif) {
      return { ok: false, alasan: 'llm_gagal' };
    }

    let res: Response;
    try {
      res = await fetch(OPENROUTER_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...(this.models.length === 1 ? { model: this.models[0] } : { models: this.models }),
          messages: pesan,
          max_tokens: 1500,
          temperature: 0.3,
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'TimeoutError') {
        this.logger.warn(`OpenRouter melewati batas ${this.timeoutMs} ms`);
        return { ok: false, alasan: 'timeout' };
      }
      this.logger.warn(`OpenRouter tidak bisa dihubungi: ${String(err)}`);
      return { ok: false, alasan: 'llm_gagal' };
    }

    if (res.status === 429 || res.status === 402) {
      this.logger.warn(`OpenRouter: kuota habis (HTTP ${res.status})`);
      return { ok: false, alasan: 'kuota_habis' };
    }
    if (!res.ok) {
      this.logger.warn(`OpenRouter membalas HTTP ${res.status}`);
      return { ok: false, alasan: 'llm_gagal' };
    }

    let body: unknown = null;
    try {
      body = await res.json();
    } catch (err) {
      if (err instanceof Error && err.name === 'TimeoutError') {
        this.logger.warn(`OpenRouter melewati batas ${this.timeoutMs} ms (saat mengirim jawaban)`);
        return { ok: false, alasan: 'timeout' };
      }
    }
    const parsed = jawabanSchema.safeParse(body);
    const teks = parsed.success ? parsed.data.choices[0].message.content?.trim() : undefined;
    if (!teks) {
      this.logger.warn('OpenRouter membalas tanpa isi jawaban');
      return { ok: false, alasan: 'llm_gagal' };
    }
    if (this.models.length > 1) {
      this.logger.log(`OpenRouter: dijawab oleh ${parsed.data?.model ?? 'model tidak diketahui'}`);
    }
    return { ok: true, teks };
  }
}
