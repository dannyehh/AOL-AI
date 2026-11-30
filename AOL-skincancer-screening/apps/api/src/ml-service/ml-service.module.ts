import { Module } from '@nestjs/common';
import { MlServiceClient } from './ml-service.client.js';

@Module({
  providers: [MlServiceClient],
  exports: [MlServiceClient],
})
export class MlServiceModule {}
