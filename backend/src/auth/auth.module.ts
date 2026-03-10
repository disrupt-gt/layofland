import { Module } from '@nestjs/common';
import { SupabaseAuthGuard } from './auth.guard.js';
import { ApiKeyGuard } from './api-key.guard.js';

@Module({
  providers: [SupabaseAuthGuard, ApiKeyGuard],
  exports: [SupabaseAuthGuard, ApiKeyGuard],
})
export class AuthModule {}
