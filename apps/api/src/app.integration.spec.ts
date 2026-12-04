import 'reflect-metadata'
import type { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { AppModule } from './app.module'
import { configureApp } from './configure-app'

describe('API HTTP integration', () => {
  let app: INestApplication

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile()
    app = module.createNestApplication()
    configureApp(app)
    await app.init()
  })

  afterAll(async () => {
    await app?.close()
  })

  it('serves the health response over HTTP', async () => {
    await request(app.getHttpServer())
      .get('/health')
      .expect('Content-Type', /json/)
      .expect(200, { status: 'ok' })
  })

  it('rejects unsupported methods and unknown routes', async () => {
    await request(app.getHttpServer()).post('/health').expect(404)
    await request(app.getHttpServer()).get('/does-not-exist').expect(404)
  })

  it('sets baseline security headers on API responses', async () => {
    const response = await request(app.getHttpServer()).get('/health').expect(200)
    expect(response.headers['x-content-type-options']).toBe('nosniff')
    expect(response.headers['x-frame-options']).toBe('SAMEORIGIN')
    expect(response.headers['content-security-policy']).toContain("default-src 'self'")
  })

  it('serves Swagger UI and a document describing the health endpoint', async () => {
    const ui = await request(app.getHttpServer()).get('/docs').expect(200)
    expect(ui.text).toContain('Swagger UI')
    const document = await request(app.getHttpServer()).get('/docs-json').expect(200)
    expect(document.body.info.title).toBe('RKWO API')
    expect(document.body.paths['/health'].get).toBeDefined()
  })
})
