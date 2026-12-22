import type { Metadata } from 'next'
import Script from 'next/script'
import { Inter, JetBrains_Mono } from 'next/font/google'
import { ByokProvider } from '@/lib/byok-context'
import { ApiInspectorProvider, ApiInspectorDrawer } from '@/components/inspector/ApiInspectorDrawer'
import { TerminalShell } from '@/components/terminal/TerminalShell'
import { CommandPalette } from '@/components/terminal/CommandPalette'
import { ByokModal } from '@/components/terminal/ByokModal'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
})

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
const gaId = process.env.NEXT_PUBLIC_GA_ID?.trim()

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Börsterminal — Öppen källkods-terminal för svensk börsdata',
    template: '%s | Börsterminal',
  },
  description:
    'Snabb, öppen källkods-terminal (MIT) för svenska bolag, finansiella rapporter, fonder, insynshandel, blankning och rapportkalender — driven av BörsAPI.',
  openGraph: {
    type: 'website',
    locale: 'sv_SE',
    siteName: 'Börsterminal',
    title: 'Börsterminal — Öppen källkods-terminal för svensk börsdata',
    description:
      'Utforska svenska bolag, finansiella rapporter, fondinnehav, insynstransaktioner och blankning via BörsAPI.',
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="sv" className={`dark ${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-terminal-bg font-sans text-terminal-text antialiased">
        {gaId ? (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${gaId}');`}
            </Script>
          </>
        ) : null}
        <ByokProvider>
          <ApiInspectorProvider>
            <TerminalShell>{children}</TerminalShell>
            <CommandPalette />
            <ByokModal />
            <ApiInspectorDrawer />
          </ApiInspectorProvider>
        </ByokProvider>
      </body>
    </html>
  )
}
