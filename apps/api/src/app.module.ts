import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { CommunityModule } from './community/community.module';
import { FundraisingModule } from './fundraising/fundraising.module';

@Module({ imports: [CommunityModule, FundraisingModule], controllers: [HealthController] })
export class AppModule {}
