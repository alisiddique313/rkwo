import type { Metadata } from 'next';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'RKWO | Community Welfare & Blood Donor Network',
  description: 'RKWO is a community-focused welfare organization in Gilgit-Baltistan, Pakistan. Connect with our blood donor network and volunteer community.',
  icons: { icon: '/rkwo-mark.svg' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><Providers>{children}</Providers></body></html>;
}
