import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import helmet from 'helmet'
import { AppModule } from './app.module'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  app.use(helmet())
  const config = new DocumentBuilder().setTitle('RKWO API').setDescription('RKWO foundation API').setVersion('0.1').build()
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config))
  const port = Number(process.env.PORT ?? 3001)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port')
  await app.listen(port, '0.0.0.0')
}
void bootstrap()
