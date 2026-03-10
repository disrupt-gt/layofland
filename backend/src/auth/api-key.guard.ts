import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Record<string, unknown>>();
    const headers = request['headers'] as Record<string, string | undefined>;
    const apiKey = headers['x-api-key'];

    if (!apiKey) {
      throw new UnauthorizedException('Missing x-api-key header');
    }

    const venture = await this.prisma.ventures.findUnique({
      where: { api_key: apiKey },
    });

    if (!venture) {
      throw new UnauthorizedException('Invalid API key');
    }

    request['venture'] = venture;
    return true;
  }
}
