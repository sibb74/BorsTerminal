'use client'

import { Fragment, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import type {
  ResponseMetaHeaders,
  ShortPositionOverview,
  ShortPositionsOverviewResponse,
} from '@borsterminal/api-client'
import {
  ChevronDown,
  ChevronRight,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  Zap,
} from 'lucide-react'
import { ApiInspectButton } from '@/components/inspector/ApiInspectorDrawer'
import { useByok } from '@/lib/byok-context'
import { formatDate, formatPercent, marketShortLabel } from '@/lib/format'
import { cn } from '@/lib/utils'

interface ShortsExplorerClientProps {
  initialItems: ShortPositionOverview[]
  initialRawData?: ShortPositionsOverviewResponse
  initialMetaHeaders?: ResponseMetaHeaders | null
  initialEndpoint: string
  dataCutoff?: string | null
  dataDelayDays?: number | null
  unconfigured: boolean
  initialError?: string | null
}

export function ShortsExplorerClient({
  initialItems,
  initialRawData,
  initialMetaHeaders,
  initialEndpoint,
  dataCutoff,
  dataDelayDays,
  unconfigured,
  initialError,
}: ShortsExplorerClientProps) {
  const { isRealtime, getClient, openModal, updateQuotaFromHeaders } = useByok()

  const [items, setItems] = useState<ShortPositionOverview[]>(initialItems)
  const [rawData, setRawData] = useState<ShortPositionsOverviewResponse | undefined>(initialRawData)
  const [metaHeaders, setMetaHeaders] = useState<ResponseMetaHeaders | null>(
    initialMetaHeaders ?? null
  )
  const [endpoint, setEndpoint] = useState(initialEndpoint)
  const [activeCutoff, setActiveCutoff] = useState<string | null>(dataCutoff ?? null)
  const [activeDelay, setActiveDelay] = useState<number | null>(dataDelayDays ?? 30)
  const [isUsingRealtimeData, setIsUsingRealtimeData] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(initialError ?? null)
  const [searchTerm, setSearchTerm] = useState('')
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set())

  const fetchRealtime = useCallback(async () => {
    const client = getClient()
    if (!client) return

    setIsLoading(true)
    setError(null)
    try {
      const res = await client.listShortPositions({ limit: 100 })
      updateQuotaFromHeaders(res.metaHeaders)
      setItems(res.data.data ?? [])
      setRawData(res.data)
      setMetaHeaders(res.metaHeaders)
      setEndpoint(res.endpoint)
      setActiveCutoff(res.metaHeaders.dataCutoff ?? res.data.meta?.data_cutoff ?? null)
      setActiveDelay(res.metaHeaders.dataDelayDays ?? res.data.meta?.data_delay_days ?? 0)
      setIsUsingRealtimeData(true)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Kunde inte hämta realtidsdata för blankning.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [getClient, updateQuotaFromHeaders])

  useEffect(() => {
    if (isRealtime) {
      void fetchRealtime()
    }
  }, [isRealtime, fetchRealtime])

  const toggleExpand = (companyId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(companyId)) next.delete(companyId)
      else next.add(companyId)
      return next
    })
  }

  const trimmedQuery = searchTerm.trim().toLowerCase()
  const filteredItems = trimmedQuery
    ? items.filter((item) => {
        const holderNames = item.positions.map((p) => p.holder_name).join(' ')
        const haystack = [
          item.company.ticker,
          item.company.name,
          item.company.isin,
          holderNames,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return haystack.includes(trimmedQuery)
      })
    : items

  const maxPct = Math.max(
    1,
    ...items.map((i) => Number(i.total_short_percentage) || 0)
  )

  const showRealtimeBadge = isUsingRealtimeData || (isRealtime && activeDelay === 0)

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-terminal-border bg-terminal-panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {showRealtimeBadge ? (
              <span className="inline-flex items-center gap-1.5 rounded border border-terminal-emerald/40 bg-terminal-emerald/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-terminal-emerald">
                <Zap className="h-3 w-3" />
                BYOK · REALTID
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded border border-terminal-amber/40 bg-terminal-amber/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-terminal-amber">
                  <span className="h-1.5 w-1.5 rounded-full bg-terminal-amber" />
                  {activeDelay ? `${activeDelay}D FÖRDRÖJNING` : '30D FÖRDRÖJNING'}
                  {activeCutoff ? (
                    <span className="font-normal text-amber-200/80">
                      · t.o.m. {formatDate(activeCutoff)}
                    </span>
                  ) : null}
                </span>
                <button
                  type="button"
                  onClick={openModal}
                  className="inline-flex items-center gap-1.5 rounded border border-terminal-emerald/40 bg-terminal-emerald/10 px-2.5 py-1 font-mono text-[11px] font-medium text-terminal-emerald transition hover:bg-terminal-emerald/20"
                >
                  <KeyRound className="h-3 w-3" />
                  Lås upp realtid (BYOK)
                </button>
              </div>
            )}

            {isLoading ? (
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-terminal-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-terminal-emerald" />
                Hämtar realtid…
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {isRealtime ? (
              <button
                type="button"
                onClick={() => void fetchRealtime()}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 rounded border border-terminal-border bg-terminal-surface px-2.5 py-1.5 font-mono text-[11px] text-terminal-text-secondary transition hover:border-zinc-500 hover:text-terminal-text disabled:opacity-50"
              >
                <RefreshCw className={cn('h-3 w-3', isLoading && 'animate-spin')} />
                Uppdatera
              </button>
            ) : null}
            <ApiInspectButton
              endpoint={endpoint}
              title="Blankningspositioner (FI)"
              mcpToolName="list_short_positions"
              data={rawData}
              metaHeaders={metaHeaders}
              size="sm"
            />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 border-t border-terminal-border-subtle pt-3 sm:flex-row sm:items-center">
          <div className="font-mono text-[11px] text-terminal-muted">
            Klicka på en rad för att expandera enskilda blankare (tröskelvärde ≥ 0,5 % enligt FI).
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-terminal-muted" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filtrera ticker, bolag, blankare…"
              className="h-8 w-full rounded border border-terminal-border bg-terminal-bg pl-8 pr-3 text-xs text-terminal-text placeholder:text-terminal-muted focus:border-terminal-emerald focus:outline-none"
            />
          </div>
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-terminal-rose/40 bg-terminal-rose/10 p-4 text-xs text-terminal-rose">
          Kunde inte hämta blankningsdata: {error}
        </div>
      ) : null}

      {unconfigured && !isRealtime ? (
        <div className="rounded-lg border border-terminal-amber/40 bg-terminal-amber/10 p-6 text-center text-xs text-terminal-amber">
          Ingen servernyckel konfigurerad (<code className="font-mono">BORSTERMINAL_SERVICE_KEY</code>
          ). Anslut din egen BörsAPI-nyckel via{' '}
          <button type="button" onClick={openModal} className="underline hover:text-amber-300">
            BYOK (K)
          </button>{' '}
          för att hämta blankningslistan direkt i webbläsaren.
        </div>
      ) : filteredItems.length === 0 && !isLoading ? (
        <div className="rounded-lg border border-terminal-border bg-terminal-panel p-8 text-center text-xs text-terminal-muted">
          Inga blankade bolag matchade din sökning.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
          <div className="flex items-center justify-between border-b border-terminal-border bg-terminal-surface px-4 py-2 font-mono text-[11px] text-terminal-muted">
            <span>
              Visar <span className="tabular-nums text-terminal-text">{filteredItems.length}</span>{' '}
              blankade bolag
            </span>
            <span>Sorterat efter total % blankat</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-terminal-border font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                  <th className="w-8 px-3 py-2.5" aria-label="Expandera" />
                  <th className="w-10 px-2 py-2.5 text-right">#</th>
                  <th className="px-3 py-2.5">Bolag</th>
                  <th className="px-3 py-2.5">Lista</th>
                  <th className="min-w-[200px] px-3 py-2.5">Blankad andel</th>
                  <th className="px-3 py-2.5 text-right">Positioner</th>
                  <th className="px-3 py-2.5">Största blankare</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-terminal-border-subtle">
                {filteredItems.map((item, idx) => {
                  const pct = Number(item.total_short_percentage) || 0
                  const barWidth = Math.max(3, Math.min(100, (pct / maxPct) * 100))
                  const expanded = expandedIds.has(item.company.id)
                  const href = `/bolag/${encodeURIComponent(
                    item.company.ticker || item.company.isin || item.company.id
                  )}`
                  const topHolder = item.positions[0]

                  return (
                    <Fragment key={item.company.id}>
                      <tr className="transition hover:bg-terminal-hover">
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => toggleExpand(item.company.id)}
                            aria-expanded={expanded}
                            aria-label={`${expanded ? 'Dölj' : 'Visa'} blankare i ${item.company.name}`}
                            className="flex h-6 w-6 items-center justify-center rounded border border-transparent text-terminal-muted transition hover:border-terminal-border hover:text-terminal-text"
                          >
                            {expanded ? (
                              <ChevronDown className="h-3.5 w-3.5 text-terminal-emerald" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </td>

                        <td className="px-2 py-2.5 text-right font-mono text-[11px] tabular-nums text-terminal-muted">
                          {idx + 1}
                        </td>

                        <td className="px-3 py-2.5">
                          <Link href={href} className="group block">
                            <span className="font-mono font-semibold text-terminal-text group-hover:text-terminal-emerald">
                              {item.company.ticker}
                            </span>
                            <div className="max-w-[220px] truncate text-[11px] text-terminal-text-secondary">
                              {item.company.name}
                            </div>
                          </Link>
                        </td>

                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-terminal-muted">
                          {marketShortLabel(item.company.market)}
                        </td>

                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-3">
                            <span className="w-16 shrink-0 font-mono font-semibold tabular-nums text-terminal-rose">
                              {formatPercent(pct)}
                            </span>
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-900">
                              <div
                                className="h-full rounded-full bg-terminal-rose/85 transition-all"
                                style={{ width: `${barWidth}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-terminal-text-secondary">
                          {item.active_positions_count}
                        </td>

                        <td className="px-3 py-2.5">
                          {topHolder ? (
                            <button
                              type="button"
                              onClick={() => toggleExpand(item.company.id)}
                              className="flex max-w-[260px] items-center gap-2 text-left text-[11px] text-terminal-text-secondary transition hover:text-terminal-text"
                            >
                              <span className="truncate">{topHolder.holder_name}</span>
                              <span className="shrink-0 font-mono tabular-nums text-terminal-muted">
                                ({formatPercent(topHolder.percentage)})
                              </span>
                            </button>
                          ) : (
                            <span className="text-terminal-muted">—</span>
                          )}
                        </td>
                      </tr>

                      {expanded ? (
                        <tr className="bg-terminal-bg/60">
                          <td colSpan={7} className="px-4 py-3 sm:px-10">
                            <div className="rounded border border-terminal-border bg-terminal-panel p-3">
                              <div className="mb-2 flex items-center justify-between gap-2">
                                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-terminal-muted">
                                  Aktiva blankningspositioner i {item.company.ticker}
                                </span>
                                <Link
                                  href={href}
                                  className="font-mono text-[11px] text-terminal-emerald hover:underline"
                                >
                                  Öppna bolagsterminal →
                                </Link>
                              </div>
                              {item.positions.length > 0 ? (
                                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                                  {item.positions.map((pos, posIdx) => (
                                    <div
                                      key={`${pos.holder_name}-${pos.position_date}-${posIdx}`}
                                      className="flex items-center justify-between gap-3 rounded border border-terminal-border-subtle bg-terminal-surface px-2.5 py-1.5 text-[11px]"
                                    >
                                      <div className="min-w-0">
                                        <div className="truncate text-terminal-text">
                                          {pos.holder_name}
                                        </div>
                                        <div className="font-mono text-[10px] text-terminal-muted">
                                          {formatDate(pos.position_date)}
                                        </div>
                                      </div>
                                      <span className="shrink-0 font-mono font-semibold tabular-nums text-terminal-rose">
                                        {formatPercent(pos.percentage)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-[11px] text-terminal-muted">
                                  Inga detaljerade innehavare returnerades.
                                </p>
                              )}
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
