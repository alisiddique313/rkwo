import { Controller, Get } from '@nestjs/common';
import { CommunityService } from '../community/community.service';

@Controller('health')
export class HealthController {
  constructor(private readonly community: CommunityService) {}

  @Get()
  health() {
    return { status: 'ok', service: 'rkwo-api' };
  }

  @Get('supabase')
  async supabaseHealth() {
    return this.community.databaseHealth();
  }
}
