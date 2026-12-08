import { headers } from 'next/headers'
import type { ReactNode } from 'react'
import { readSmartCookie } from '@smart-state/react/server'
import { readSmartCookie as readLegacy } from 'smart-state/server'
import { ThemeToggle, type Theme } from './theme'

export const dynamic = 'force-dynamic'

export default async function RootLayout({ children }: { children: ReactNode }) {
  const cookie = (await headers()).get('cookie')
  const theme = readSmartCookie<Theme>(cookie, 'theme') ?? readLegacy<Theme>(cookie, 'theme') ?? 'light'
  return (
    <html lang="en" className={theme}>
      <body>
        <ThemeToggle initial={theme} />
        {children}
      </body>
    </html>
  )
}
