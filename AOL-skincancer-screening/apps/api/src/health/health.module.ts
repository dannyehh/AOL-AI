import { Module } from '@nestjs/common';
import { MlServiceModule } from '../ml-service/ml-service.module.js';
import { HealthController } from './health.controller.js';

@Module({
  imports: [MlServiceModule],
  controllers: [HealthController],
})
export class HealthModule {}
