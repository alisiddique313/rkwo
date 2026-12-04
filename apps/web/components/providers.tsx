'use client'

import { useState } from 'react'
import { ThemeProvider, createTheme } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const theme = createTheme({
  palette: { primary: { main: '#a51d2d' }, background: { default: '#ffffff', paper: '#ffffff' }, text: { primary: '#222628', secondary: '#687174' } },
  typography: { fontFamily: 'var(--font-geist), Arial, sans-serif', button: { textTransform: 'none', fontWeight: 650 } },
  shape: { borderRadius: 8 },
})
export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient())
  return <QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><CssBaseline />{children}</ThemeProvider></QueryClientProvider>
}
