'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { ExternalLink, Github, KeyRound, Search, Terminal } from 'lucide-react'
import { useByok } from '@/lib/byok-context'
import { borsapiUrl } from '@/lib/format'
import { cn } from '@/lib/utils'
import { openCommandPalette } from './CommandPalette'

const NAV_LINKS = [
  { href: '/bolag', label: 'Bolag' },
  { href: '/screener', label: 'Screener' },
  { href: '/jamfor', label: 'Jämför' },
  { href: '/avnoterade', label: 'Avnoterade' },
  { href: '/fonder', label: 'Fonder' },
  { href: '/kalender', label: 'Kalender' },
  { href: '/insynshandel', label: 'Insyn' },
  { href: '/blankning', label: 'Blankning' },
  { href: '/om', label: 'Om' },
]

export function TerminalShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const { isValid, tier, isRealtime, openModal } = useByok()

  return (
    <div className="flex min-h-screen flex-col bg-terminal-bg text-terminal-text">
      {/* Dense top bar */}
      <header className="sticky top-0 z-40 border-b border-terminal-border bg-terminal-bg/95 backdrop-blur">
        <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-3 px-3 sm:px-5">
          {/* Brand + Nav */}
          <div className="flex min-w-0 items-center gap-4">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2 font-mono text-xs font-bold tracking-[0.14em] text-terminal-text transition hover:text-terminal-emerald"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded border border-terminal-emerald/40 bg-terminal-emerald/10 text-terminal-emerald">
                <Terminal className="h-3.5 w-3.5" />
              </span>
              <span>BÖRSTERMINAL</span>
            </Link>

            <nav
              aria-label="Huvudnavigering"
              className="hidden items-center gap-1 lg:flex"
            >
              {NAV_LINKS.map((link) => {
                const active =
                  pathname === link.href || pathname.startsWith(`${link.href}/`)
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      'rounded px-2.5 py-1 text-xs font-medium transition',
                      active
                        ? 'bg-terminal-panel text-terminal-emerald'
                        : 'text-terminal-text-secondary hover:bg-terminal-panel hover:text-terminal-text'
                    )}
                  >
                    {link.label}
                  </Link>
                )
              })}
            </nav>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            {/* Cmd+K Search button */}
            <button
              type="button"
              onClick={openCommandPalette}
              className="inline-flex h-7 items-center gap-2 rounded border border-terminal-border bg-terminal-panel px-2.5 text-xs text-terminal-text-secondary transition hover:border-terminal-emerald/50 hover:text-terminal-text"
              aria-label="Öppna snabbsök (Cmd+K)"
            >
              <Search className="h-3.5 w-3.5 text-terminal-muted" />
              <span className="hidden sm:inline">Sök…</span>
              <kbd className="hidden rounded border border-terminal-border bg-terminal-bg px-1 py-0.5 font-mono text-[10px] leading-none text-terminal-muted md:inline">
                ⌘K
              </kbd>
            </button>

            {/* BYOK Status Pill */}
            <button
              type="button"
              onClick={openModal}
              className={cn(
                'inline-flex h-7 items-center gap-1.5 rounded border px-2 font-mono text-[11px] transition',
                isValid
                  ? isRealtime
                    ? 'border-terminal-emerald/40 bg-terminal-emerald/10 text-terminal-emerald hover:bg-terminal-emerald/20'
                    : 'border-terminal-amber/40 bg-terminal-amber/10 text-terminal-amber hover:bg-terminal-amber/20'
                  : 'border-terminal-border bg-terminal-panel text-terminal-text-secondary hover:border-terminal-emerald/40 hover:text-terminal-text'
              )}
              title="Hantera din BörsAPI-nyckel (K)"
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  isValid
                    ? isRealtime
                      ? 'bg-terminal-emerald'
                      : 'bg-terminal-amber'
                    : 'bg-terminal-muted'
                )}
              />
              <KeyRound className="h-3 w-3 sm:hidden" />
              <span className="hidden sm:inline">
                {isValid
                  ? `${(tier || 'BYOK').toUpperCase()}${isRealtime ? ' · RT' : ' · 30d'}`
                  : 'BYOK'}
              </span>
            </button>

            {/* GitHub Link */}
            <a
              href="https://github.com/sibb74/BorsTerminal"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Börsterminal på GitHub"
              className="hidden h-7 w-7 items-center justify-center rounded border border-terminal-border bg-terminal-panel text-terminal-text-secondary transition hover:border-zinc-500 hover:text-terminal-text sm:inline-flex"
            >
              <Github className="h-3.5 w-3.5" />
            </a>

            {/* Primary CTA */}
            <a
              href={borsapiUrl('/#priser', 'topbar', 'borsterminal')}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden h-7 items-center gap-1 rounded bg-terminal-emerald px-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 md:inline-flex"
            >
              Skaffa API-nyckel
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* Mobile sub-nav */}
        <nav
          aria-label="Mobilnavigering"
          className="flex items-center gap-1 overflow-x-auto border-t border-terminal-border-subtle px-3 py-1.5 lg:hidden"
        >
          {NAV_LINKS.map((link) => {
            const active =
              pathname === link.href || pathname.startsWith(`${link.href}/`)
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'whitespace-nowrap rounded px-2 py-1 text-[11px] font-medium transition',
                  active
                    ? 'bg-terminal-panel text-terminal-emerald'
                    : 'text-terminal-text-secondary hover:text-terminal-text'
                )}
              >
                {link.label}
              </Link>
            )
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 py-5 sm:px-5">
        {children}
      </main>

      {/* Compact Terminal Footer */}
      <footer className="border-t border-terminal-border bg-terminal-panel/50">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-3 py-3 text-[11px] text-terminal-muted sm:px-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              Öppen källkod (<span className="font-mono text-terminal-text-secondary">MIT</span>)
            </span>
            <span className="text-terminal-border">·</span>
            <span>
              Driven av{' '}
              <a
                href={borsapiUrl('/', 'footer', 'borsterminal')}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-terminal-text-secondary underline decoration-terminal-border underline-offset-2 transition hover:text-terminal-emerald"
              >
                BörsAPI
              </a>
            </span>
            <span className="text-terminal-border">·</span>
            <Link
              href="/om"
              className="transition hover:text-terminal-text"
            >
              Om Börsterminal
            </Link>
            <span className="text-terminal-border">·</span>
            <a
              href={borsapiUrl('/documentation', 'footer', 'borsterminal')}
              target="_blank"
              rel="noopener noreferrer"
              className="transition hover:text-terminal-text"
            >
              API-dokumentation
            </a>
          </div>

          <div className="hidden items-center gap-2 font-mono text-[10px] md:flex">
            <span className="rounded border border-terminal-border bg-terminal-bg px-1.5 py-0.5 text-terminal-text-secondary">
              /
            </span>
            <span>sök</span>
            <span className="rounded border border-terminal-border bg-terminal-bg px-1.5 py-0.5 text-terminal-text-secondary">
              K
            </span>
            <span>nyckel</span>
            <span className="rounded border border-terminal-border bg-terminal-bg px-1.5 py-0.5 text-terminal-text-secondary">
              G B
            </span>
            <span>bolag</span>
            <span className="rounded border border-terminal-border bg-terminal-bg px-1.5 py-0.5 text-terminal-text-secondary">
              G F
            </span>
            <span>fonder</span>
            <span className="rounded border border-terminal-border bg-terminal-bg px-1.5 py-0.5 text-terminal-text-secondary">
              G K
            </span>
            <span>kalender</span>
            <span className="rounded border border-terminal-border bg-terminal-bg px-1.5 py-0.5 text-terminal-text-secondary">
              G I
            </span>
            <span>insyn</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
