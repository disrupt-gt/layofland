import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { SupabaseAuthGuard } from '../auth/auth.guard.js';
import { EngineersService } from './engineers.service.js';
import type { EngineerProfileResponse } from '../common/types/index.js';

@Controller('engineers')
@UseGuards(SupabaseAuthGuard)
export class EngineersController {
  constructor(private readonly engineersService: EngineersService) {}

  @Get(':username')
  async getProfile(
    @Param('username') username: string,
  ): Promise<EngineerProfileResponse> {
    return this.engineersService.getProfile(username);
  }
}
