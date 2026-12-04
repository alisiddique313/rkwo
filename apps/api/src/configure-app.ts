import type { INestApplication } from '@nestjs/common'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import helmet from 'helmet'

export function configureApp(app: INestApplication) {
  app.use(helmet())
  const config = new DocumentBuilder().setTitle('RKWO API').setDescription('RKWO foundation API').setVersion('0.1').build()
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config))
}
