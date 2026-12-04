import { Controller, Get, Module } from '@nestjs/common'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'

@ApiTags('health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOkResponse({ description: 'The API process is running.' })
  check() { return { status: 'ok' } }
}

@Module({ controllers: [HealthController] })
export class AppModule {}
