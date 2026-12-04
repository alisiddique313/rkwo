import type { NextConfig } from 'next'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const workspaceEnv = resolve(process.cwd(), '../../.env.development.local')
if (process.env.NODE_ENV === 'development' && existsSync(workspaceEnv)) process.loadEnvFile(workspaceEnv)

const config: NextConfig = {
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ] }]
  },
}
export default config
