import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { SupabaseAuthGuard } from '../auth/auth.guard.js';
import { LeaderboardService } from './leaderboard.service.js';
import type { LeaderboardEntryResponse } from '../common/types/index.js';

@Controller('leaderboard')
@UseGuards(SupabaseAuthGuard)
export class LeaderboardController {
  constructor(private readonly leaderboardService: LeaderboardService) {}

  @Get()
  async getLeaderboard(
    @Query('month') month?: string,
    @Query('venture') venture_slug?: string,
  ): Promise<LeaderboardEntryResponse[]> {
    return this.leaderboardService.getLeaderboard({ month, venture_slug });
  }
}
