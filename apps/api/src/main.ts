import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
import { configureApp } from './configure-app'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  configureApp(app)
  const port = Number(process.env.PORT ?? 3001)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port')
  await app.listen(port, '0.0.0.0')
}
void bootstrap()
