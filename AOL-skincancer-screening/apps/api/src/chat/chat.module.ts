import { Module } from '@nestjs/common';
import { ChatController } from './chat.controller.js';
import { ChatService } from './chat.service.js';
import { OpenRouterClient } from './openrouter.client.js';

@Module({
  controllers: [ChatController],
  providers: [ChatService, OpenRouterClient],
})
export class ChatModule {}
