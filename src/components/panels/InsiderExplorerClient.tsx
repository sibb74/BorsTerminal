'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type {
  InsiderTransaction,
  InsiderTransactionsResponse,
  ResponseMetaHeaders,
  TransactionType,
} from '@borsterminal/api-client'
import { KeyRound, Loader2, RefreshCw, Search, Zap } from 'lucide-react'
import { ApiInspectButton } from '@/components/inspector/ApiInspectorDrawer'
import { useByok } from '@/lib/byok-context'
import { formatDate, formatNumber, formatSEK, marketShortLabel } from '@/lib/format'
import { cn } from '@/lib/utils'

interface InsiderExplorerClientProps {
  initialTransactions: InsiderTransaction[]
  initialRawData?: InsiderTransactionsResponse
  initialMetaHeaders?: ResponseMetaHeaders | null
  initialEndpoint: string
  initialFilter: string
  dataCutoff?: string | null
  dataDelayDays?: number | null
  unconfigured: boolean
  initialError?: string | null
}

type FilterOption = 'ALL' | 'BUY' | 'SELL' | 'GRANT' | 'EXERCISE'

const FILTER_TABS: { value: FilterOption; label: string }[] = [
  { value: 'ALL', label: 'Alla' },
  { value: 'BUY', label: 'Köp' },
  { value: 'SELL', label: 'Sälj' },
  { value: 'GRANT', label: 'Tilldelning' },
  { value: 'EXERCISE', label: 'Lösen' },
]

function normalizeFilter(val: string): FilterOption {
  const upper = val.toUpperCase()
  if (upper === 'BUY' || upper === 'SELL' || upper === 'GRANT' || upper === 'EXERCISE') {
    return upper
  }
  return 'ALL'
}

function txTypeBadge(type: string): { label: string; className: string } {
  const upper = type.toUpperCase()
  if (upper === 'BUY') {
    return { label: 'KÖP', className: 'border-terminal-emerald/30 bg-terminal-emerald/15 text-terminal-emerald' }
  }
  if (upper === 'SELL') {
    return { label: 'SÄLJ', className: 'border-terminal-rose/30 bg-terminal-rose/15 text-terminal-rose' }
  }
  if (upper === 'GRANT') {
    return { label: 'TILLDELN.', className: 'border-terminal-sky/30 bg-terminal-sky/15 text-terminal-sky' }
  }
  if (upper === 'EXERCISE') {
    return { label: 'LÖSEN', className: 'border-terminal-amber/30 bg-terminal-amber/15 text-terminal-amber' }
  }
  return { label: upper, className: 'border-zinc-700 bg-zinc-800 text-zinc-300' }
}

export function InsiderExplorerClient({
  initialTransactions,
  initialRawData,
  initialMetaHeaders,
  initialEndpoint,
  initialFilter,
  dataCutoff,
  dataDelayDays,
  unconfigured,
  initialError,
}: InsiderExplorerClientProps) {
  const router = useRouter()
  const { isRealtime, getClient, openModal, updateQuotaFromHeaders } = useByok()

  const [filter, setFilter] = useState<FilterOption>(normalizeFilter(initialFilter))
  const [searchTerm, setSearchTerm] = useState('')
  const [transactions, setTransactions] = useState<InsiderTransaction[]>(initialTransactions)
  const [rawData, setRawData] = useState<InsiderTransactionsResponse | undefined>(initialRawData)
  const [metaHeaders, setMetaHeaders] = useState<ResponseMetaHeaders | null>(
    initialMetaHeaders ?? null
  )
  const [endpoint, setEndpoint] = useState(initialEndpoint)
  const [activeCutoff, setActiveCutoff] = useState<string | null>(dataCutoff ?? null)
  const [activeDelay, setActiveDelay] = useState<number | null>(dataDelayDays ?? 30)
  const [isUsingRealtimeData, setIsUsingRealtimeData] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(initialError ?? null)

  // Keep local state in sync when server props change on URL filter navigation
  useEffect(() => {
    if (!isRealtime) {
      setTransactions(initialTransactions)
      setRawData(initialRawData)
      setMetaHeaders(initialMetaHeaders ?? null)
      setEndpoint(initialEndpoint)
      setActiveCutoff(dataCutoff ?? null)
      setActiveDelay(dataDelayDays ?? 30)
      setError(initialError ?? null)
      setIsUsingRealtimeData(false)
    }
    setFilter(normalizeFilter(initialFilter))
  }, [
    initialTransactions,
    initialRawData,
    initialMetaHeaders,
    initialEndpoint,
    initialFilter,
    dataCutoff,
    dataDelayDays,
    initialError,
    isRealtime,
  ])

  const fetchRealtime = useCallback(
    async (nextFilter: FilterOption) => {
      const client = getClient()
      if (!client) return

      setIsLoading(true)
      setError(null)
      try {
        const txType: TransactionType | undefined =
          nextFilter === 'ALL' ? undefined : (nextFilter as TransactionType)
        const res = await client.listInsiderTransactions({
          limit: 100,
          transaction_type: txType,
          order_by: 'transaction_date',
        })
        updateQuotaFromHeaders(res.metaHeaders)
        setTransactions(res.data.data ?? [])
        setRawData(res.data)
        setMetaHeaders(res.metaHeaders)
        setEndpoint(res.endpoint)
        setActiveCutoff(res.metaHeaders.dataCutoff ?? res.data.meta?.data_cutoff ?? null)
        setActiveDelay(res.metaHeaders.dataDelayDays ?? res.data.meta?.data_delay_days ?? 0)
        setIsUsingRealtimeData(true)
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Kunde inte hämta realtidsdata från BörsAPI.'
        )
      } finally {
        setIsLoading(false)
      }
    },
    [getClient, updateQuotaFromHeaders]
  )

  useEffect(() => {
    if (isRealtime) {
      void fetchRealtime(filter)
    }
  }, [isRealtime, filter, fetchRealtime])

  const handleFilterClick = (next: FilterOption) => {
    setFilter(next)
    const href = next === 'ALL' ? '/insynshandel' : `/insynshandel?transaction_type=${next}`
    router.replace(href, { scroll: false })
  }

  const trimmedQuery = searchTerm.trim().toLowerCase()
  const filteredTransactions = trimmedQuery
    ? transactions.filter((tx) => {
        const haystack = [
          tx.ticker,
          tx.company_name,
          tx.pdmr_name,
          tx.pdmr_role,
          tx.related_party_name,
          tx.instrument,
          tx.isin,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return haystack.includes(trimmedQuery)
      })
    : transactions

  const showRealtimeBadge = isUsingRealtimeData || (isRealtime && activeDelay === 0)

  return (
    <div className="space-y-4">
      {/* Toolbar: Freshness badge + Tabs + Search + Inspect */}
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
                onClick={() => void fetchRealtime(filter)}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 rounded border border-terminal-border bg-terminal-surface px-2.5 py-1.5 font-mono text-[11px] text-terminal-text-secondary transition hover:border-zinc-500 hover:text-terminal-text disabled:opacity-50"
              >
                <RefreshCw className={cn('h-3 w-3', isLoading && 'animate-spin')} />
                Uppdatera
              </button>
            ) : null}
            <ApiInspectButton
              endpoint={endpoint}
              title="Insynshandel (FI)"
              mcpToolName="list_insider_transactions"
              data={rawData}
              metaHeaders={metaHeaders}
              size="sm"
            />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 border-t border-terminal-border-subtle pt-3 md:flex-row md:items-center">
          {/* BUY / SELL Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1">
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.value
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => handleFilterClick(tab.value)}
                  className={cn(
                    'rounded border px-2.5 py-1 font-mono text-xs transition',
                    active
                      ? tab.value === 'BUY'
                        ? 'border-terminal-emerald/50 bg-terminal-emerald/15 text-terminal-emerald'
                        : tab.value === 'SELL'
                          ? 'border-terminal-rose/50 bg-terminal-rose/15 text-terminal-rose'
                          : 'border-terminal-emerald/50 bg-terminal-emerald/10 text-terminal-emerald'
                      : 'border-terminal-border bg-terminal-bg text-terminal-text-secondary hover:border-zinc-600 hover:text-terminal-text'
                  )}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          {/* Local quick search */}
          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-terminal-muted" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filtrera ticker, person, instrument…"
              className="h-8 w-full rounded border border-terminal-border bg-terminal-bg pl-8 pr-3 text-xs text-terminal-text placeholder:text-terminal-muted focus:border-terminal-emerald focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* States */}
      {error ? (
        <div className="rounded-lg border border-terminal-rose/40 bg-terminal-rose/10 p-4 text-xs text-terminal-rose">
          Kunde inte hämta insynstransaktioner: {error}
        </div>
      ) : null}

      {unconfigured && !isRealtime ? (
        <div className="rounded-lg border border-terminal-amber/40 bg-terminal-amber/10 p-6 text-center text-xs text-terminal-amber">
          Ingen servernyckel konfigurerad (<code className="font-mono">BORSTERMINAL_SERVICE_KEY</code>
          ). Anslut din egen BörsAPI-nyckel via{' '}
          <button type="button" onClick={openModal} className="underline hover:text-amber-300">
            BYOK (K)
          </button>{' '}
          för att ladda insynstransaktioner direkt i webbläsaren.
        </div>
      ) : filteredTransactions.length === 0 && !isLoading ? (
        <div className="rounded-lg border border-terminal-border bg-terminal-panel p-8 text-center text-xs text-terminal-muted">
          Inga insynstransaktioner matchade aktuellt filter.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
          <div className="flex items-center justify-between border-b border-terminal-border bg-terminal-surface px-4 py-2 font-mono text-[11px] text-terminal-muted">
            <span>
              Visar <span className="tabular-nums text-terminal-text">{filteredTransactions.length}</span>{' '}
              transaktioner
            </span>
            <span>Källa: Finansinspektionens insynsregister</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-terminal-border font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                  <th className="px-3 py-2.5">Datum</th>
                  <th className="px-3 py-2.5">Bolag</th>
                  <th className="px-3 py-2.5">Insynsperson / Roll</th>
                  <th className="px-3 py-2.5">Typ</th>
                  <th className="px-3 py-2.5">Instrument</th>
                  <th className="px-3 py-2.5 text-right">Volym</th>
                  <th className="px-3 py-2.5 text-right">Pris</th>
                  <th className="px-3 py-2.5 text-right">Värde</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-terminal-border-subtle">
                {filteredTransactions.map((tx) => {
                  const badge = txTypeBadge(tx.transaction_type)
                  const href = `/bolag/${encodeURIComponent(tx.ticker || tx.company_isin || tx.isin || tx.company_id)}`
                  return (
                    <tr key={tx.id} className="align-top transition hover:bg-terminal-hover">
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] tabular-nums text-terminal-text-secondary">
                        <div>{formatDate(tx.transaction_date)}</div>
                        {tx.publication_date && tx.publication_date.slice(0, 10) !== tx.transaction_date.slice(0, 10) ? (
                          <div className="text-[10px] text-terminal-muted">
                            pub {formatDate(tx.publication_date)}
                          </div>
                        ) : null}
                      </td>

                      <td className="px-3 py-2.5">
                        <Link href={href} className="group block min-w-[140px]">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-semibold text-terminal-text group-hover:text-terminal-emerald">
                              {tx.ticker || '—'}
                            </span>
                            {tx.market ? (
                              <span className="font-mono text-[10px] text-terminal-muted">
                                {marketShortLabel(tx.market)}
                              </span>
                            ) : null}
                          </div>
                          <div className="max-w-[190px] truncate text-[11px] text-terminal-text-secondary">
                            {tx.company_name || tx.isin || '—'}
                          </div>
                        </Link>
                      </td>

                      <td className="px-3 py-2.5">
                        <div className="max-w-[230px]">
                          <div className="truncate font-medium text-terminal-text">
                            {tx.pdmr_name || '—'}
                          </div>
                          <div className="truncate text-[11px] text-terminal-muted">
                            {tx.pdmr_role || 'Ledande befattningshavare'}
                          </div>
                          {tx.is_related_party && (tx.related_party_name || tx.related_party) ? (
                            <div className="mt-0.5 truncate text-[10px] text-terminal-amber/90">
                              Närstående: {tx.related_party_name || tx.related_party}
                            </div>
                          ) : null}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-3 py-2.5">
                        <span
                          className={cn(
                            'inline-flex rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold',
                            badge.className
                          )}
                        >
                          {badge.label}
                        </span>
                      </td>

                      <td className="px-3 py-2.5">
                        <div className="max-w-[160px] truncate text-[11px] text-terminal-text-secondary">
                          {tx.instrument || '—'}
                        </div>
                        {tx.isin ? (
                          <div className="font-mono text-[10px] text-terminal-muted">{tx.isin}</div>
                        ) : null}
                      </td>

                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-terminal-text">
                        {tx.quantity !== null && tx.quantity !== undefined
                          ? formatNumber(tx.quantity, { maximumFractionDigits: 0 })
                          : '—'}
                      </td>

                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-terminal-text-secondary">
                        {tx.price !== null && tx.price !== undefined
                          ? `${formatNumber(tx.price, { decimals: 2 })} ${tx.currency || ''}`.trim()
                          : '—'}
                      </td>

                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-terminal-text">
                        {tx.total_value !== null && tx.total_value !== undefined
                          ? formatSEK(tx.total_value, {
                              currency: tx.currency || 'SEK',
                              decimals: 0,
                            })
                          : '—'}
                      </td>
                    </tr>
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
