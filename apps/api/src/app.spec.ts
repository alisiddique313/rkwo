import 'reflect-metadata'
import { describe, expect, it } from 'vitest'
import { HealthController } from './app.module'

describe('health endpoint', () => {
  it('reports that the API process is running', () => {
    expect(new HealthController().check()).toEqual({ status: 'ok' })
  })
})
