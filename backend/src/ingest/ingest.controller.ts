import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { IngestService } from './ingest.service.js';
import { ApiKeyGuard } from '../auth/api-key.guard.js';
import {
  IngestPayloadDto,
  RegisterVentureDto,
} from './dto/ingest-payload.dto.js';
import type { Request } from 'express';
import type {
  IngestResultResponse,
  RegisterVentureResponse,
} from '../common/types/index.js';

@Controller()
export class IngestController {
  constructor(private readonly ingestService: IngestService) {}

  @Post('ingest')
  @UseGuards(ApiKeyGuard)
  async ingest(
    @Req() req: Request,
    @Body() payload: IngestPayloadDto,
  ): Promise<IngestResultResponse> {
    const venture = (req as unknown as Record<string, unknown>)['venture'] as {
      id: string;
    };
    return this.ingestService.processIngest(venture.id, payload);
  }

  @Post('ventures/register')
  async register(
    @Body() body: RegisterVentureDto,
  ): Promise<RegisterVentureResponse> {
    return this.ingestService.registerVenture(body);
  }
}
