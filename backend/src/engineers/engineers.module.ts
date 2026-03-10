import { Module } from '@nestjs/common';
import { EngineersService } from './engineers.service.js';
import { EngineersController } from './engineers.controller.js';

@Module({
  providers: [EngineersService],
  controllers: [EngineersController],
})
export class EngineersModule {}
