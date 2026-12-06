import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import type { Response } from 'express';
import { SkipRateLimit } from '../common/rate-limit.guard.js';
import { MlServiceClient, type MlHealth } from '../ml-service/ml-service.client.js';

export interface HealthResponse {
  /** "ok" hanya kalau seluruh jalur skrining siap dipakai. */
  status: 'ok' | 'tidak_siap';
  api: 'ok';
  ml_service: MlHealth;
}

@Controller('health')
@SkipRateLimit() // ringan dan sering dipanggil frontend/hosting, jadi tidak dibatasi
export class HealthController {
  constructor(private readonly mlService: MlServiceClient) {}

  /**
   * 200 kalau ml-service siap, 503 kalau tidak.
   * Frontend bisa memakainya untuk memberi tahu pengguna sebelum mereka mengunggah foto.
   */
  @Get()
  async check(
    @Res({ passthrough: true }) res: Response,
  ): Promise<HealthResponse> {
    const ml = await this.mlService.health();
    res.status(ml.siap ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return {
      status: ml.siap ? 'ok' : 'tidak_siap',
      api: 'ok',
      ml_service: ml,
    };
  }
}
