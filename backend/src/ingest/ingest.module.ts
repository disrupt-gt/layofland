import { Module } from '@nestjs/common';
import { IngestService } from './ingest.service.js';
import { IngestController } from './ingest.controller.js';
import { ScoringService } from './scoring.service.js';

@Module({
  providers: [IngestService, ScoringService],
  controllers: [IngestController],
  exports: [IngestService, ScoringService],
})
export class IngestModule {}
