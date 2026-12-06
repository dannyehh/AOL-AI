import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { RateLimit } from '../common/rate-limit.guard.js';
import { RATE_LIMIT_CHAT } from '../config/rate-limit.js';
import { chatRequestSchema, type ChatResponse } from './chat.schema.js';
import { ChatService } from './chat.service.js';

@Controller('chat')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  /**
   * POST /chat (application/json): { hasil_skrining, pesan, riwayat? }
   * Kegagalan LLM bukan error: tetap 200 dengan sumber "template".
   */
  @Post()
  @HttpCode(HttpStatus.OK)
  @RateLimit(RATE_LIMIT_CHAT)
  async kirim(@Body() body: unknown): Promise<ChatResponse> {
    const parsed = chatRequestSchema.safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException(
        parsed.error.issues.map((i) =>
          i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message,
        ),
      );
    }
    return this.chat.jawab(parsed.data);
  }
}
