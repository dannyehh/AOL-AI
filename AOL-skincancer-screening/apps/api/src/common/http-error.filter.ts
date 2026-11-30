import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { STATUS_CODES } from 'node:http';

/** Bentuk SEMUA error dari apps/api (kontrak: docs/architecture.md, "Format error"). */
export interface ErrorBody {
  statusCode: number;
  /** Nama status HTTP standar, mis. "Bad Request". */
  error: string;
  /** Selalu satu teks bahasa Indonesia, siap ditampilkan ke pengguna. */
  message: string;
  /** Rincian per isian yang salah (untuk error validasi). Selalu ada, boleh kosong. */
  detail: string[];
}

/**
 * Pesan untuk error upload dari multer, berdasarkan KODE error-nya
 * (teks pesan multer bisa berubah antar versi, kodenya tidak).
 */
const PESAN_MULTER: Record<string, string> = {
  LIMIT_FILE_SIZE: 'Ukuran foto maksimal 15 MB.',
  LIMIT_FILE_COUNT: 'Hanya boleh mengirim satu foto.',
  LIMIT_UNEXPECTED_FILE: 'Foto harus dikirim di field bernama "image", dan hanya satu foto.',
  LIMIT_FIELD_COUNT: 'Terlalu banyak isian dalam permintaan.',
};

/** Pesan cadangan per kode status, untuk error dari library yang tidak dikenali. */
const PESAN_UMUM: Partial<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: 'Format permintaan tidak valid.',
  [HttpStatus.NOT_FOUND]: 'Alamat tidak ditemukan.',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'Ukuran permintaan terlalu besar.',
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: 'Foto harus dikirim sebagai multipart/form-data.',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'Terjadi kesalahan pada server.',
};

/**
 * Menyeragamkan semua error jadi { statusCode, error, message, detail }.
 * Tanpa filter ini, NestJS kadang mengirim message berupa teks, kadang daftar,
 * dan error dari library (upload, JSON rusak) tetap berbahasa Inggris.
 */
@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    const body = this.toBody(exception);
    res.status(body.statusCode).json(body);
  }

  private toBody(exception: unknown): ErrorBody {
    if (!(exception instanceof HttpException)) {
      // Error tak terduga: detail hanya ke log server, tidak pernah ke pengguna.
      this.logger.error(
        'Error tak terduga',
        exception instanceof Error ? exception.stack : String(exception),
      );
      return buat(HttpStatus.INTERNAL_SERVER_ERROR, PESAN_UMUM[500]!, []);
    }

    const statusCode = exception.getStatus();

    // HttpException yang membawa `cause` berasal dari library (multer, body-parser);
    // pesannya bahasa Inggris dan bisa memuat detail teknis, jadi diganti.
    if (exception.cause !== undefined) {
      return buat(statusCode, pesanLibrary(exception.cause, statusCode), []);
    }

    // Selain itu, pesan dibuat sendiri di apps/api (sudah bahasa Indonesia).
    const raw = ambilMessage(exception.getResponse());
    if (Array.isArray(raw)) {
      // Daftar pesan = error validasi isian (dari controller /predict dan /chat).
      return buat(statusCode, 'Isian tidak valid.', raw.map(String));
    }
    if (typeof raw === 'string' && raw !== '') {
      return buat(statusCode, raw, []);
    }
    return buat(statusCode, PESAN_UMUM[statusCode] ?? namaStatus(statusCode), []);
  }
}

function pesanLibrary(cause: unknown, statusCode: number): string {
  const c = cause as { code?: unknown };
  if (typeof c.code === 'string' && PESAN_MULTER[c.code]) {
    return PESAN_MULTER[c.code];
  }
  if (cause instanceof SyntaxError) {
    return 'Isi permintaan harus JSON yang valid.';
  }
  return PESAN_UMUM[statusCode] ?? namaStatus(statusCode);
}

function ambilMessage(response: string | object): unknown {
  return typeof response === 'string' ? response : (response as { message?: unknown }).message;
}

function namaStatus(statusCode: number): string {
  return STATUS_CODES[statusCode] ?? 'Error';
}

function buat(statusCode: number, message: string, detail: string[]): ErrorBody {
  return { statusCode, error: namaStatus(statusCode), message, detail };
}
