import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { SupabaseAuthGuard } from '../auth/auth.guard.js';
import { VenturesService } from './ventures.service.js';
import { CreateVentureDto } from './dto/create-venture.dto.js';

@Controller('ventures')
@UseGuards(SupabaseAuthGuard)
export class VenturesController {
  constructor(private readonly venturesService: VenturesService) {}

  @Get()
  findAll() {
    return this.venturesService.findAll();
  }

  @Get(':slug')
  findBySlug(@Param('slug') slug: string) {
    return this.venturesService.findBySlug(slug);
  }

  @Post()
  create(@Body() dto: CreateVentureDto) {
    return this.venturesService.create(dto);
  }
}
