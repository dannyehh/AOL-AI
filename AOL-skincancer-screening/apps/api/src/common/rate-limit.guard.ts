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

export interface RateLimitConfig {
  ttl: number;
  limit: number;
}

const KEY_LIMIT = 'rate_limit:config';
const KEY_SKIP = 'rate_limit:skip';

export const RateLimit = (config: RateLimitConfig) => SetMetadata(KEY_LIMIT, config);

export const SkipRateLimit = () => SetMetadata(KEY_SKIP, true);

const BATAS_CATATAN = 10_000;

@Injectable()
export class RateLimitGuard implements CanActivate {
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
