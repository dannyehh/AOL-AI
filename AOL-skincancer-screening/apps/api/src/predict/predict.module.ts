import { Module } from '@nestjs/common';
import { MlServiceModule } from '../ml-service/ml-service.module.js';
import { PredictController } from './predict.controller.js';

@Module({
  imports: [MlServiceModule],
  controllers: [PredictController],
})
export class PredictModule {}
