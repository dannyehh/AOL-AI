import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import type { Env } from '../config/env.schema.js';
import {
  predictResponseSchema,
  type PredictBody,
  type PredictResponse,
} from '../predict/predict.schema.js';

/** Bagian dari respons GET /health ml-service yang kita pakai. Field lain diabaikan. */
const mlHealthSchema = z.object({
  ready: z.boolean(),
  versi_model: z.string().optional(),
});

export interface MlHealth {
  /** ml-service bisa dihubungi dan membalas. */
  terhubung: boolean;
  /** Semua model sudah dimuat dan siap menerima /predict. */
  siap: boolean;
  versi_model: string | null;
}

export interface ImageUpload {
  buffer: Uint8Array;
  mimetype: string;
  originalname: string;
}

/**
 * Satu-satunya tempat apps/api berbicara ke apps/ml-service (Python, FastAPI).
 * Komunikasi murni HTTP.
 */
@Injectable()
export class MlServiceClient {
  private readonly logger = new Logger(MlServiceClient.name);
  private readonly baseUrl: string;
  private readonly predictTimeoutMs: number;

  constructor(config: ConfigService<Env, true>) {
    this.baseUrl = config
      .get('ML_SERVICE_URL', { infer: true })
      .replace(/\/+$/, '');
    this.predictTimeoutMs = config.get('ML_TIMEOUT_SECONDS', { infer: true }) * 1000;
  }

  async health(timeoutMs = 3000): Promise<MlHealth> {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/health`, {
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      this.logger.warn(
        `ml-service tidak bisa dihubungi di ${this.baseUrl}: ${errMessage(err)}`,
      );
      return { terhubung: false, siap: false, versi_model: null };
    }

    if (!res.ok) {
      this.logger.warn(`ml-service /health membalas HTTP ${res.status}`);
      return { terhubung: true, siap: false, versi_model: null };
    }

    const body: unknown = await res.json().catch(() => null);
    const parsed = mlHealthSchema.safeParse(body);
    if (!parsed.success) {
      this.logger.warn('ml-service /health membalas format yang tidak dikenal');
      return { terhubung: true, siap: false, versi_model: null };
    }

    return {
      terhubung: true,
      siap: parsed.data.ready,
      versi_model: parsed.data.versi_model ?? null,
    };
  }

  /**
   * Meneruskan foto + metadata ke ml-service dan mengembalikan hasil skrining
   * yang sudah divalidasi dan disaring sesuai kontrak.
   */
  async predict(image: ImageUpload, meta: PredictBody): Promise<PredictResponse> {
    const form = new FormData();
    form.append(
      'image',
      new Blob([new Uint8Array(image.buffer)], { type: image.mimetype }),
      image.originalname || 'foto',
    );
    // Hanya isian yang benar-benar diisi pengguna yang diteruskan.
    if (meta.age !== undefined) form.append('age', String(meta.age));
    if (meta.sex !== undefined) form.append('sex', meta.sex);
    if (meta.localization !== undefined) form.append('localization', meta.localization);

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/predict`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(this.predictTimeoutMs),
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'TimeoutError') {
        this.logger.warn(`ml-service /predict melewati batas ${this.predictTimeoutMs} ms`);
        throw new GatewayTimeoutException(
          'Analisis foto terlalu lama. Silakan coba lagi.',
        );
      }
      this.logger.warn(`ml-service tidak bisa dihubungi: ${errMessage(err)}`);
      throw new ServiceUnavailableException(
        'Layanan analisis sedang tidak tersedia. Silakan coba lagi nanti.',
      );
    }

    const body: unknown = await res.json().catch(() => null);

    if (res.status === 400) {
      // ml-service menolak file (mis. gambar rusak). Detail aslinya hanya dicatat di log,
      // karena bisa berisi pesan error internal Python.
      this.logger.warn(`ml-service menolak foto: ${JSON.stringify(body)}`);
      throw new BadRequestException('File foto rusak atau tidak bisa dibaca.');
    }
    if (!res.ok) {
      this.logger.error(`ml-service /predict membalas HTTP ${res.status}`);
      throw new BadGatewayException('Terjadi kesalahan pada layanan analisis.');
    }

    const parsed = predictResponseSchema.safeParse(body);
    if (!parsed.success) {
      this.logger.error(
        `Respons ml-service /predict tidak sesuai kontrak: ${parsed.error.issues
          .map((i) => `${i.path.join('.')}: ${i.message}`)
          .join('; ')}`,
      );
      throw new BadGatewayException('Terjadi kesalahan pada layanan analisis.');
    }

    // Log tanpa data pribadi: hanya status dan versi model.
    this.logger.log(
      `predict selesai: status=${parsed.data.status} versi_model=${parsed.data.versi_model}`,
    );
    return parsed.data;
  }
}

function errMessage(err: unknown): string {
  if (err instanceof Error) {
    // fetch membungkus error jaringan asli (mis. ECONNREFUSED) di err.cause
    const cause = (err as { cause?: unknown }).cause;
    return cause instanceof Error ? `${err.message} (${cause.message})` : err.message;
  }
  return String(err);
}
