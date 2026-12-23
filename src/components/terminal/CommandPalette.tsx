'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Command } from 'cmdk'
import type { Company, Fund } from '@borsterminal/api-client'
import {
  Activity,
  Archive,
  Building2,
  Calendar,
  GitCompareArrows,
  Info,
  KeyRound,
  Loader2,
  PieChart,
  Search,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
} from 'lucide-react'
import { useByok } from '@/lib/byok-context'
import { marketShortLabel, SANDBOX_TARGETS } from '@/lib/format'

const OPEN_EVENT = 'borsterminal:open-command-palette'

export function openCommandPalette() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_EVENT))
  }
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (target.isContentEditable) return true
  return false
}

const NAV_COMMANDS = [
  { label: 'Bolagslistan', href: '/bolag', shortcut: 'G B', icon: Building2 },
  { label: 'Aktiescreener', href: '/screener', shortcut: 'G S', icon: SlidersHorizontal },
  { label: 'Jämför bolag', href: '/jamfor', shortcut: 'G J', icon: GitCompareArrows },
  { label: 'Avnoterade bolag', href: '/avnoterade', shortcut: 'G A', icon: Archive },
  { label: 'Fonder & innehav', href: '/fonder', shortcut: 'G F', icon: PieChart },
  { label: 'Rapportkalender', href: '/kalender', shortcut: 'G K', icon: Calendar },
  { label: 'Insynshandel', href: '/insynshandel', shortcut: 'G I', icon: Activity },
  { label: 'Blankning', href: '/blankning', shortcut: 'G C', icon: TrendingDown },
  { label: 'Om Börsterminal', href: '/om', shortcut: 'G O', icon: Info },
]

export function CommandPalette() {
  const router = useRouter()
  const { getClient, updateQuotaFromHeaders, openModal: openByokModal } = useByok()

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [companies, setCompanies] = useState<Company[]>([])
  const [funds, setFunds] = useState<Fund[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [unconfigured, setUnconfigured] = useState(false)
  const chordRef = useRef<{ key: string; ts: number } | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const close = useCallback(() => {
    setOpen(false)
    setQuery('')
  }, [])

  const navigate = useCallback(
    (href: string) => {
      close()
      router.push(href)
    },
    [close, router]
  )

  // Listen to custom open event (triggered by topbar button)
  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_EVENT, onOpen)
  }, [])

  // Global keyboard shortcuts (Cmd+K, Ctrl+K, /, K, G <key>)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((prev) => !prev)
        return
      }

      if (e.key === 'Escape' && open) {
        e.preventDefault()
        close()
        return
      }

      if (open || isEditableElement(e.target) || e.metaKey || e.ctrlKey || e.altKey) {
        return
      }

      const key = e.key.toLowerCase()

      if (key === '/') {
        e.preventDefault()
        setOpen(true)
        return
      }

      const now = Date.now()
      const chord = chordRef.current
      if (chord && chord.key === 'g' && now - chord.ts < 1200) {
        chordRef.current = null
        const routes: Record<string, string> = {
          k: '/kalender',
          b: '/bolag',
          s: '/screener',
          j: '/jamfor',
          i: '/insynshandel',
          f: '/fonder',
          a: '/avnoterade',
          c: '/blankning',
          o: '/om',
        }
        const dest = routes[key]
        if (dest) {
          e.preventDefault()
          router.push(dest)
          return
        }
      }

      if (key === 'g') {
        chordRef.current = { key: 'g', ts: now }
        return
      }

      if (key === 'k') {
        e.preventDefault()
        openByokModal()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, close, router, openByokModal])

  // Debounced live search via BYOK direct CORS client or /api/search server proxy
  useEffect(() => {
    if (!open) return
    const trimmed = query.trim()

    if (!trimmed) {
      setCompanies([])
      setFunds([])
      setIsLoading(false)
      setUnconfigured(false)
      return
    }

    const timer = window.setTimeout(async () => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      setIsLoading(true)
      setUnconfigured(false)

      try {
        const byokClient = getClient()
        if (byokClient) {
          const [compRes, fundRes] = await Promise.all([
            byokClient.listCompanies({
              search: trimmed,
              include_delisted: true,
              market: 'all',
              limit: 8,
            }),
            byokClient.listFunds({
              search: trimmed,
              limit: 5,
            }),
          ])
          if (controller.signal.aborted) return
          updateQuotaFromHeaders(compRes.metaHeaders)
          setCompanies(compRes.data.data ?? [])
          setFunds(fundRes.data.data ?? [])
        } else {
          const res = await fetch(
            `/api/search?q=${encodeURIComponent(trimmed)}`,
            { signal: controller.signal }
          )
          if (!res.ok) throw new Error('Search failed')
          const json = (await res.json()) as {
            companies?: Company[]
            funds?: Fund[]
            unconfigured?: boolean
          }
          if (controller.signal.aborted) return
          setCompanies(json.companies ?? [])
          setFunds(json.funds ?? [])
          setUnconfigured(Boolean(json.unconfigured))
        }
      } catch {
        if (!controller.signal.aborted) {
          setCompanies([])
          setFunds([])
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }, 180)

    return () => {
      window.clearTimeout(timer)
      abortRef.current?.abort()
    }
  }, [query, open, getClient, updateQuotaFromHeaders])

  if (!open) return null

  const trimmed = query.trim()

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Snabbsök & kommandon"
    >
      <button
        type="button"
        aria-label="Stäng snabbsök"
        className="absolute inset-0 bg-black/75 backdrop-blur-[2px]"
        onClick={close}
      />

      <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel shadow-2xl">
        <Command label="Börsterminal snabbsök" shouldFilter={!trimmed}>
          <div className="flex items-center gap-2.5 border-b border-terminal-border px-3.5">
            <Search className="h-4 w-4 shrink-0 text-terminal-muted" />
            <Command.Input
              autoFocus
              value={query}
              onValueChange={setQuery}
              placeholder="Sök bolag, ticker, ISIN eller fond…"
              className="h-12 w-full bg-transparent text-sm text-terminal-text placeholder:text-terminal-muted focus:outline-none"
            />
            {isLoading ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-terminal-emerald" />
            ) : (
              <kbd className="rounded border border-terminal-border bg-terminal-bg px-1.5 py-0.5 font-mono text-[10px] text-terminal-muted">
                ESC
              </kbd>
            )}
          </div>

          <Command.List className="max-h-[60vh] overflow-y-auto p-2">
            {!trimmed ? (
              <>
                <Command.Group heading="Sandbox-favoriter (0 kvot)">
                  {SANDBOX_TARGETS.map((item) => (
                    <Command.Item
                      key={item.identifier}
                      value={`${item.label} ${item.sublabel}`}
                      onSelect={() => navigate(item.href)}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-xs text-terminal-text-secondary"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Sparkles className="h-3.5 w-3.5 shrink-0 text-terminal-emerald" />
                        <span className="truncate font-mono font-semibold text-terminal-text">
                          {item.label}
                        </span>
                        <span className="truncate text-terminal-muted">{item.sublabel}</span>
                      </div>
                      <span className="shrink-0 rounded bg-terminal-emerald/15 px-1.5 py-0.5 font-mono text-[10px] text-terminal-emerald">
                        {item.type === 'fund' ? 'FOND' : 'BOLAG'}
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>

                <Command.Group heading="Navigering">
                  {NAV_COMMANDS.map((cmd) => {
                    const Icon = cmd.icon
                    return (
                      <Command.Item
                        key={cmd.href}
                        value={cmd.label}
                        onSelect={() => navigate(cmd.href)}
                        className="flex cursor-pointer items-center justify-between rounded-md px-3 py-2 text-xs text-terminal-text-secondary"
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon className="h-3.5 w-3.5 text-terminal-muted" />
                          <span className="text-terminal-text">{cmd.label}</span>
                        </div>
                        <kbd className="rounded border border-terminal-border bg-terminal-bg px-1.5 py-0.5 font-mono text-[10px] text-terminal-muted">
                          {cmd.shortcut}
                        </kbd>
                      </Command.Item>
                    )
                  })}
                  <Command.Item
                    value="Anslut API-nyckel BYOK"
                    onSelect={() => {
                      close()
                      openByokModal()
                    }}
                    className="flex cursor-pointer items-center justify-between rounded-md px-3 py-2 text-xs text-terminal-text-secondary"
                  >
                    <div className="flex items-center gap-2.5">
                      <KeyRound className="h-3.5 w-3.5 text-terminal-amber" />
                      <span className="text-terminal-text">Anslut / hantera BörsAPI-nyckel (BYOK)</span>
                    </div>
                    <kbd className="rounded border border-terminal-border bg-terminal-bg px-1.5 py-0.5 font-mono text-[10px] text-terminal-muted">
                      K
                    </kbd>
                  </Command.Item>
                </Command.Group>
              </>
            ) : (
              <>
                {unconfigured ? (
                  <div className="rounded-md border border-terminal-amber/30 bg-terminal-amber/10 p-3 text-xs text-terminal-amber">
                    Ingen servernyckel är konfigurerad. Anslut din egen BörsAPI-nyckel via{' '}
                    <button
                      type="button"
                      onClick={() => {
                        close()
                        openByokModal()
                      }}
                      className="underline hover:text-amber-300"
                    >
                      BYOK-modalen (K)
                    </button>{' '}
                    för livesökning.
                  </div>
                ) : null}

                {!isLoading && !unconfigured && companies.length === 0 && funds.length === 0 ? (
                  <Command.Empty className="py-8 text-center text-xs text-terminal-muted">
                    Inga bolag eller fonder matchade &ldquo;{trimmed}&rdquo;.
                  </Command.Empty>
                ) : null}

                {companies.length > 0 ? (
                  <Command.Group heading="Bolag">
                    {companies.map((c) => (
                      <Command.Item
                        key={c.id}
                        value={`${c.ticker} ${c.name} ${c.isin ?? ''}`}
                        onSelect={() => navigate(`/bolag/${encodeURIComponent(c.ticker || c.isin || c.id)}`)}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-terminal-muted" />
                          <span className="shrink-0 font-mono font-semibold text-terminal-text">
                            {c.ticker}
                          </span>
                          <span className="truncate text-terminal-text-secondary">{c.name}</span>
                          {!c.is_active ? (
                            <span className="shrink-0 rounded bg-terminal-amber/15 px-1.5 py-0.5 font-mono text-[10px] text-terminal-amber">
                              AVNOTERAD
                            </span>
                          ) : null}
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-terminal-muted">
                          {marketShortLabel(c.market)}
                        </span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                ) : null}

                {funds.length > 0 ? (
                  <Command.Group heading="Fonder">
                    {funds.map((f) => (
                      <Command.Item
                        key={f.id}
                        value={`${f.name} ${f.isin} ${f.manager_name}`}
                        onSelect={() => navigate(`/fonder/${encodeURIComponent(f.isin)}`)}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PieChart className="h-3.5 w-3.5 shrink-0 text-terminal-muted" />
                          <span className="truncate text-terminal-text">{f.name}</span>
                          <span className="hidden truncate text-terminal-muted sm:inline">
                            {f.manager_name}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-terminal-muted">
                          {f.isin}
                        </span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                ) : null}
              </>
            )}
          </Command.List>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-terminal-border bg-terminal-bg/80 px-3.5 py-2 font-mono text-[10px] text-terminal-muted">
            <div className="flex items-center gap-3">
              <span>↑↓ navigera</span>
              <span>↵ öppna</span>
              <span>/ sök</span>
              <span>G+B bolag</span>
              <span>G+F fonder</span>
            </div>
            <span>BörsAPI</span>
          </div>
        </Command>
      </div>
    </div>
  )
}
