import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { RateLimit } from '../common/rate-limit.guard.js';
import { RATE_LIMIT_PREDICT } from '../config/rate-limit.js';
import { MlServiceClient } from '../ml-service/ml-service.client.js';
import { detectImageType } from './image-type.js';
import {
  MAX_IMAGE_BYTES,
  predictBodySchema,
  type PredictResponse,
} from './predict.schema.js';

const MIME_BY_TYPE = { jpeg: 'image/jpeg', png: 'image/png' } as const;

@Controller('predict')
export class PredictController {
  constructor(private readonly mlService: MlServiceClient) {}

  /**
   * POST /predict (multipart/form-data): image (wajib), age?, sex?, localization?
   * Urutan pemeriksaan: ukuran file → ada file? → benar JPG/PNG? → metadata valid? → ml-service.
   */
  @Post()
  @HttpCode(HttpStatus.OK)
  @RateLimit(RATE_LIMIT_PREDICT)
  @UseInterceptors(
    FileInterceptor('image', {
      // Foto disimpan di memori (tidak pernah ditulis ke disk) dan dibatasi 15 MB.
      // Lewat batas → 413 Payload Too Large.
      limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 10 },
    }),
  )
  async predict(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() body: Record<string, unknown> | undefined,
  ): Promise<PredictResponse> {
    if (!file) {
      throw new BadRequestException('Field "image" wajib berisi file foto.');
    }

    const type = detectImageType(file.buffer);
    if (!type) {
      throw new BadRequestException('Format foto harus JPG atau PNG.');
    }

    const meta = predictBodySchema.safeParse(body ?? {});
    if (!meta.success) {
      throw new BadRequestException(meta.error.issues.map((i) => i.message));
    }

    return this.mlService.predict(
      {
        buffer: file.buffer,
        // Pakai tipe hasil deteksi isi file, bukan klaim dari browser.
        mimetype: MIME_BY_TYPE[type],
        originalname: file.originalname,
      },
      meta.data,
    );
  }
}
