import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module.js';
import { HealthModule } from './health/health.module.js';
import { AuthModule } from './auth/auth.module.js';
import { VenturesModule } from './ventures/ventures.module.js';
import { IngestModule } from './ingest/ingest.module.js';
import { LeaderboardModule } from './leaderboard/leaderboard.module.js';
import { EngineersModule } from './engineers/engineers.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    HealthModule,
    AuthModule,
    VenturesModule,
    IngestModule,
    LeaderboardModule,
    EngineersModule,
  ],
})
export class AppModule {}
