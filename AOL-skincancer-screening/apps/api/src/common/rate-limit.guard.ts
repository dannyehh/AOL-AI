import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { PESAN_RATE_LIMIT, RATE_LIMIT_DEFAULT } from '../config/rate-limit.js';

/**
 * Rate limit per IP, dicatat di memori server (hilang kalau server restart; cukup untuk prototipe).
 *
 * Pengganti @nestjs/throttler: paket itu masih CommonJS dan memuat @nestjs/common 12 (ESM-only)
 * lewat require(). Node 24 di laptop bisa, tetapi runtime Vercel menolaknya (ERR_REQUIRE_ESM),
 * sehingga seluruh API gagal start.
 */
export interface RateLimitConfig {
  /** Panjang jendela waktu, dalam milidetik. */
  ttl: number;
  /** Jumlah request maksimal per IP dalam satu jendela. */
  limit: number;
}

const KEY_LIMIT = 'rate_limit:config';
const KEY_SKIP = 'rate_limit:skip';

/** Atur batas khusus untuk satu endpoint atau controller. */
export const RateLimit = (config: RateLimitConfig) => SetMetadata(KEY_LIMIT, config);

/** Lewati rate limit untuk satu endpoint atau controller. */
export const SkipRateLimit = () => SetMetadata(KEY_SKIP, true);

/** Kalau catatan sebanyak ini, catatan yang sudah kedaluwarsa dibersihkan. */
const BATAS_CATATAN = 10_000;

@Injectable()
export class RateLimitGuard implements CanActivate {
  /** kunci (endpoint + IP) → jumlah request dan kapan jendelanya selesai. */
  private readonly catatan = new Map<string, { jumlah: number; selesai: number }>();

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const target = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(KEY_SKIP, target)) {
      return true;
    }
    const { ttl, limit } =
      this.reflector.getAllAndOverride<RateLimitConfig>(KEY_LIMIT, target) ?? RATE_LIMIT_DEFAULT;

    const req = context.switchToHttp().getRequest<Request>();
    const kunci = `${context.getClass().name}.${context.getHandler().name}:${req.ip ?? ''}`;
    const sekarang = Date.now();
    this.bersihkan(sekarang);

    let entri = this.catatan.get(kunci);
    if (!entri || entri.selesai <= sekarang) {
      entri = { jumlah: 0, selesai: sekarang + ttl };
      this.catatan.set(kunci, entri);
    }
    entri.jumlah++;

    if (entri.jumlah > limit) {
      const res = context.switchToHttp().getResponse<Response>();
      res.setHeader('Retry-After', Math.ceil((entri.selesai - sekarang) / 1000));
      throw new HttpException(PESAN_RATE_LIMIT, HttpStatus.TOO_MANY_REQUESTS);
    }
    return true;
  }

  private bersihkan(sekarang: number): void {
    if (this.catatan.size < BATAS_CATATAN) return;
    for (const [kunci, entri] of this.catatan) {
      if (entri.selesai <= sekarang) this.catatan.delete(kunci);
    }
  }
}
