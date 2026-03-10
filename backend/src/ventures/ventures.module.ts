import { Module } from '@nestjs/common';
import { VenturesService } from './ventures.service.js';
import { VenturesController } from './ventures.controller.js';

@Module({
  providers: [VenturesService],
  controllers: [VenturesController],
  exports: [VenturesService],
})
export class VenturesModule {}
