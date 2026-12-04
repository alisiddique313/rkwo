import type { Metadata } from 'next'
import { Geist } from 'next/font/google'
import { AppRouterCacheProvider } from '@mui/material-nextjs/v15-appRouter'
import { Providers } from '@/components/providers'
import './globals.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' })
export const metadata: Metadata = {
  title: 'RKWO | Together for a healthier community',
  description: 'RKWO is building a stronger, more caring community in Gilgit-Baltistan.',
}
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className={geist.variable}><body><AppRouterCacheProvider><Providers>{children}</Providers></AppRouterCacheProvider></body></html>
}
