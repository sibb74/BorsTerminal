'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Filter,
  GitCompareArrows,
  Info,
  RotateCcw,
  Search,
  X,
} from 'lucide-react'
import { ApiInspectButton } from '@/components/inspector/ApiInspectorDrawer'
import type { ScreenerRow } from '@/lib/screener-data'
import {
  borsapiUrl,
  formatCompactNumber,
  formatNumber,
  formatPercent,
  isSandboxCompany,
  marketLabel,
  marketShortLabel,
} from '@/lib/format'
import { cn } from '@/lib/utils'

interface ScreenerClientProps {
  rows: ScreenerRow[]
  unconfigured: boolean
  error: string | null
}

type PresetId =
  | 'all'
  | 'high-margin'
  | 'growth'
  | 'fcf'
  | 'shorted'
  | 'short-insider'

type MarketFilter = 'ALL' | 'XSTO' | 'FNSE' | 'XSAT' | 'NSME' | 'US'

type SortKey =
  | 'ticker'
  | 'name'
  | 'market'
  | 'period'
  | 'revenue'
  | 'revenue_growth_yoy'
  | 'ebit_margin'
  | 'free_cash_flow'
  | 'fcf_margin'
  | 'short_percent'
  | 'insider'

type SortOrder = 'asc' | 'desc'

interface PresetConfig {
  id: PresetId
  label: string
  description: string
  minEbitMargin?: string
  minGrowth?: string
  minFcfMargin?: string
  minShort?: string
  onlyPositiveFcf?: boolean
  onlyInsiderBuys?: boolean
  sort: SortKey
  order: SortOrder
}

const PRESETS: PresetConfig[] = [
  {
    id: 'all',
    label: 'Alla bolag',
    description: 'Fullt universum sorterat på omsättning',
    sort: 'revenue',
    order: 'desc',
  },
  {
    id: 'high-margin',
    label: 'Hög rörelsemarginal (>15 %)',
    description: 'EBIT-marginal över 15 %',
    minEbitMargin: '15',
    sort: 'ebit_margin',
    order: 'desc',
  },
  {
    id: 'growth',
    label: 'Snabbväxare (>15 % YoY)',
    description: 'Omsättningstillväxt över 15 %',
    minGrowth: '15',
    sort: 'revenue_growth_yoy',
    order: 'desc',
  },
  {
    id: 'fcf',
    label: 'Kassaflödesmaskiner (FCF >10 %)',
    description: 'Fritt kassaflöde över 10 % av omsättning',
    minFcfMargin: '10',
    sort: 'fcf_margin',
    order: 'desc',
  },
  {
    id: 'shorted',
    label: 'Mest blankade (>1 %)',
    description: 'Korta nettopositioner över 1 %',
    minShort: '1',
    sort: 'short_percent',
    order: 'desc',
  },
  {
    id: 'short-insider',
    label: 'Blankade + insynsköp',
    description: 'Blankade ≥ 0,5 % med registrerade insynsköp',
    minShort: '0.5',
    onlyInsiderBuys: true,
    sort: 'short_percent',
    order: 'desc',
  },
]

const MARKET_CHIPS: { id: MarketFilter; label: string }[] = [
  { id: 'ALL', label: 'Alla' },
  { id: 'XSTO', label: 'Nasdaq Stockholm' },
  { id: 'FNSE', label: 'First North' },
  { id: 'XSAT', label: 'Spotlight' },
  { id: 'NSME', label: 'Nordic SME' },
  { id: 'US', label: 'S&P 500 / US' },
]

const VALID_PRESETS = new Set<string>(PRESETS.map((p) => p.id))
const VALID_MARKETS = new Set<string>(MARKET_CHIPS.map((m) => m.id))
const VALID_SORTS = new Set<string>([
  'ticker',
  'name',
  'market',
  'period',
  'revenue',
  'revenue_growth_yoy',
  'ebit_margin',
  'free_cash_flow',
  'fcf_margin',
  'short_percent',
  'insider',
])

const PAGE_SIZE = 50
const MAX_COMPARE = 4

function parseMinNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.')
  if (!trimmed) return null
  const num = Number(trimmed)
  return Number.isFinite(num) ? num : null
}

function getPresetById(id: string | null): PresetConfig | null {
  if (!id || !VALID_PRESETS.has(id)) return null
  return PRESETS.find((p) => p.id === id) ?? null
}

function parsePeriodRank(period: string | null): number | null {
  if (!period) return null
  const match = period.match(/\b(20\d{2})\b/)
  return match ? Number.parseInt(match[1], 10) : null
}

function getInsiderScore(row: ScreenerRow): number | null {
  if (row.recent_insider_buys === 0 && row.recent_insider_sells === 0) return null
  return row.recent_insider_buys - row.recent_insider_sells
}

function getSortValue(row: ScreenerRow, key: SortKey): string | number | null {
  switch (key) {
    case 'ticker':
      return row.ticker
    case 'name':
      return row.name
    case 'market':
      return row.market || null
    case 'period':
      return parsePeriodRank(row.period)
    case 'revenue':
      return row.revenue
    case 'revenue_growth_yoy':
      return row.revenue_growth_yoy
    case 'ebit_margin':
      return row.ebit_margin
    case 'free_cash_flow':
      return row.free_cash_flow
    case 'fcf_margin':
      return row.fcf_margin
    case 'short_percent':
      return row.short_percent > 0 ? row.short_percent : null
    case 'insider':
      return getInsiderScore(row)
  }
}

export function ScreenerClient({ rows, unconfigured, error }: ScreenerClientProps) {
  const searchParams = useSearchParams()

  const [preset, setPreset] = useState<PresetId>(() => {
    const p = searchParams.get('preset')
    return p && VALID_PRESETS.has(p) ? (p as PresetId) : 'all'
  })

  const initialPreset = getPresetById(searchParams.get('preset'))

  const [market, setMarket] = useState<MarketFilter>(() => {
    const m = (searchParams.get('market') || '').toUpperCase()
    return VALID_MARKETS.has(m) ? (m as MarketFilter) : 'ALL'
  })

  const [sector, setSector] = useState<string>(() => searchParams.get('sector') ?? '')

  const [minEbitMargin, setMinEbitMargin] = useState<string>(
    () => searchParams.get('minEbitMargin') ?? initialPreset?.minEbitMargin ?? ''
  )
  const [minGrowth, setMinGrowth] = useState<string>(
    () => searchParams.get('minGrowth') ?? initialPreset?.minGrowth ?? ''
  )
  const [minFcfMargin, setMinFcfMargin] = useState<string>(
    () => searchParams.get('minFcfMargin') ?? initialPreset?.minFcfMargin ?? ''
  )
  const [minShort, setMinShort] = useState<string>(
    () => searchParams.get('minShort') ?? initialPreset?.minShort ?? ''
  )
  const [onlyPositiveFcf, setOnlyPositiveFcf] = useState<boolean>(() => {
    const param = searchParams.get('onlyPositiveFcf')
    if (param !== null) return param === '1' || param === 'true'
    return Boolean(initialPreset?.onlyPositiveFcf)
  })
  const [onlyInsiderBuys, setOnlyInsiderBuys] = useState<boolean>(() => {
    const param = searchParams.get('onlyInsiderBuys')
    if (param !== null) return param === '1' || param === 'true'
    return Boolean(initialPreset?.onlyInsiderBuys)
  })

  const [searchTerm, setSearchTerm] = useState<string>(() => searchParams.get('q') ?? '')

  const [sortKey, setSortKey] = useState<SortKey>(() => {
    const s = searchParams.get('sort')
    if (s && VALID_SORTS.has(s)) return s as SortKey
    return initialPreset?.sort ?? 'revenue'
  })

  const [sortOrder, setSortOrder] = useState<SortOrder>(() => {
    const o = searchParams.get('order')
    if (o === 'asc' || o === 'desc') return o
    return initialPreset?.order ?? 'desc'
  })

  const [page, setPage] = useState<number>(() => {
    const p = Number.parseInt(searchParams.get('page') || '1', 10)
    return Number.isFinite(p) && p > 0 ? p : 1
  })

  const [selectedTickers, setSelectedTickers] = useState<string[]>([])

  // Build sorted Swedish sector list dynamically from rows
  const sectors = useMemo(() => {
    const set = new Set<string>()
    for (const row of rows) {
      if (row.sector && row.sector.trim()) {
        set.add(row.sector.trim())
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'sv'))
  }, [rows])

  // Sync filter state to URL without triggering Next.js server navigation
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams()
    if (preset !== 'all') params.set('preset', preset)
    if (market !== 'ALL') params.set('market', market)
    if (sector) params.set('sector', sector)
    if (minEbitMargin.trim()) params.set('minEbitMargin', minEbitMargin.trim())
    if (minGrowth.trim()) params.set('minGrowth', minGrowth.trim())
    if (minFcfMargin.trim()) params.set('minFcfMargin', minFcfMargin.trim())
    if (minShort.trim()) params.set('minShort', minShort.trim())
    if (onlyPositiveFcf) params.set('onlyPositiveFcf', '1')
    if (onlyInsiderBuys) params.set('onlyInsiderBuys', '1')
    if (searchTerm.trim()) params.set('q', searchTerm.trim())
    if (sortKey !== 'revenue') params.set('sort', sortKey)
    if (sortOrder !== 'desc') params.set('order', sortOrder)
    if (page > 1) params.set('page', String(page))

    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    const currentUrl = `${window.location.pathname}${window.location.search}`
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, '', nextUrl)
    }
  }, [
    preset,
    market,
    sector,
    minEbitMargin,
    minGrowth,
    minFcfMargin,
    minShort,
    onlyPositiveFcf,
    onlyInsiderBuys,
    searchTerm,
    sortKey,
    sortOrder,
    page,
  ])

  const applyPreset = useCallback((config: PresetConfig) => {
    setPreset(config.id)
    setMinEbitMargin(config.minEbitMargin ?? '')
    setMinGrowth(config.minGrowth ?? '')
    setMinFcfMargin(config.minFcfMargin ?? '')
    setMinShort(config.minShort ?? '')
    setOnlyPositiveFcf(Boolean(config.onlyPositiveFcf))
    setOnlyInsiderBuys(Boolean(config.onlyInsiderBuys))
    setSortKey(config.sort)
    setSortOrder(config.order)
    setPage(1)
  }, [])

  const resetFilters = useCallback(() => {
    setPreset('all')
    setMarket('ALL')
    setSector('')
    setMinEbitMargin('')
    setMinGrowth('')
    setMinFcfMargin('')
    setMinShort('')
    setOnlyPositiveFcf(false)
    setOnlyInsiderBuys(false)
    setSearchTerm('')
    setSortKey('revenue')
    setSortOrder('desc')
    setPage(1)
  }, [])

  const handleSort = useCallback(
    (key: SortKey) => {
      if (sortKey === key) {
        setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))
      } else {
        setSortKey(key)
        setSortOrder(key === 'ticker' || key === 'name' || key === 'market' ? 'asc' : 'desc')
      }
      setPage(1)
    },
    [sortKey]
  )

  const toggleTickerSelection = useCallback((ticker: string) => {
    setSelectedTickers((prev) => {
      if (prev.includes(ticker)) {
        return prev.filter((t) => t !== ticker)
      }
      if (prev.length >= MAX_COMPARE) return prev
      return [...prev, ticker]
    })
  }, [])

  // Filter + sort rows client-side
  const filteredRows = useMemo(() => {
    const ebitThreshold = parseMinNumber(minEbitMargin)
    const growthThreshold = parseMinNumber(minGrowth)
    const fcfThreshold = parseMinNumber(minFcfMargin)
    const shortThreshold = parseMinNumber(minShort)
    const q = searchTerm.trim().toLowerCase()

    const matched = rows.filter((row) => {
      if (market === 'US') {
        if (row.country.toUpperCase() !== 'US') return false
      } else if (market !== 'ALL') {
        if ((row.market || '').toUpperCase() !== market) return false
      }

      if (sector && (row.sector || '').trim() !== sector) return false

      if (ebitThreshold !== null) {
        if (row.ebit_margin === null || row.ebit_margin < ebitThreshold) return false
      }

      if (growthThreshold !== null) {
        if (row.revenue_growth_yoy === null || row.revenue_growth_yoy < growthThreshold) {
          return false
        }
      }

      if (fcfThreshold !== null) {
        if (row.fcf_margin === null || row.fcf_margin < fcfThreshold) return false
      }

      if (shortThreshold !== null) {
        if (row.short_percent < shortThreshold) return false
      }

      if (onlyPositiveFcf) {
        if (row.free_cash_flow === null || row.free_cash_flow <= 0) return false
      }

      if (onlyInsiderBuys) {
        if (row.recent_insider_buys <= 0) return false
      }

      if (q) {
        const haystack = [row.ticker, row.name, row.isin, row.sector]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }

      return true
    })

    const dir = sortOrder === 'asc' ? 1 : -1

    matched.sort((a, b) => {
      const av = getSortValue(a, sortKey)
      const bv = getSortValue(b, sortKey)

      if (av === null && bv === null) return 0
      if (av === null) return 1
      if (bv === null) return -1

      if (typeof av === 'string' && typeof bv === 'string') {
        const cmp = av.localeCompare(bv, 'sv')
        if (cmp !== 0) return cmp * dir
      } else if (typeof av === 'number' && typeof bv === 'number') {
        if (av !== bv) return (av - bv) * dir
      }

      // Deterministic secondary tie-breaker by revenue descending
      return (b.revenue ?? -Infinity) - (a.revenue ?? -Infinity)
    })

    return matched
  }, [
    rows,
    market,
    sector,
    minEbitMargin,
    minGrowth,
    minFcfMargin,
    minShort,
    onlyPositiveFcf,
    onlyInsiderBuys,
    searchTerm,
    sortKey,
    sortOrder,
  ])

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const offset = (safePage - 1) * PAGE_SIZE
  const visibleRows = filteredRows.slice(offset, offset + PAGE_SIZE)

  const hasActiveFilters =
    preset !== 'all' ||
    market !== 'ALL' ||
    Boolean(sector) ||
    Boolean(minEbitMargin.trim()) ||
    Boolean(minGrowth.trim()) ||
    Boolean(minFcfMargin.trim()) ||
    Boolean(minShort.trim()) ||
    onlyPositiveFcf ||
    onlyInsiderBuys ||
    Boolean(searchTerm.trim())

  // Quick KPI counts across the filtered set
  const summaryStats = useMemo(() => {
    let shortedCount = 0
    let insiderBuyCount = 0
    let sandboxCount = 0
    for (const r of filteredRows) {
      if (r.short_percent > 0) shortedCount++
      if (r.recent_insider_buys > 0) insiderBuyCount++
      if (isSandboxCompany(r.ticker) || isSandboxCompany(r.isin)) sandboxCount++
    }
    return { shortedCount, insiderBuyCount, sandboxCount }
  }, [filteredRows])

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3 w-3 shrink-0 opacity-35" />
    }
    return sortOrder === 'asc' ? (
      <ArrowUp className="h-3 w-3 shrink-0 text-terminal-emerald" />
    ) : (
      <ArrowDown className="h-3 w-3 shrink-0 text-terminal-emerald" />
    )
  }

  return (
    <div className={cn('space-y-4', selectedTickers.length > 0 && 'pb-24')}>
      {/* Header row with title + API Inspect */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-terminal-border pb-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-terminal-emerald">
              <Filter className="h-3.5 w-3.5" />
              AKTIESCREENER
            </span>
            <span className="rounded border border-terminal-border bg-terminal-surface px-2 py-0.5 font-mono text-[10px] text-terminal-text-secondary">
              {formatNumber(rows.length, { decimals: 0 })} BOLAG · SE &amp; US
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-terminal-text">
            Fundamental aktiescreener
          </h1>
          <p className="max-w-3xl text-xs leading-relaxed text-terminal-text-secondary sm:text-sm">
            Filtrera svenska och amerikanska börsbolag på rörelsemarginal, omsättningstillväxt,
            fritt kassaflöde, blankning och insynsköp. Markera upp till {MAX_COMPARE} bolag för att
            jämföra dem sida vid sida.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <ApiInspectButton
            endpoint="/api/v1/reports?period_type=year&report_type=RR&from_year=2024"
            title="Bulk-rapporter för Screener"
            mcpToolName="list_reports"
            data={filteredRows.slice(0, 10)}
            size="sm"
          />
        </div>
      </header>

      {/* Preset bar */}
      <section aria-label="Snabbfilter" className="flex flex-wrap items-center gap-1.5">
        {PRESETS.map((p) => {
          const active = preset === p.id
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p)}
              title={p.description}
              className={cn(
                'rounded border px-2.5 py-1.5 font-mono text-[11px] font-medium transition',
                active
                  ? 'border-terminal-emerald/60 bg-terminal-emerald/15 text-terminal-emerald'
                  : 'border-terminal-border bg-terminal-panel text-terminal-text-secondary hover:border-zinc-600 hover:bg-terminal-hover hover:text-terminal-text'
              )}
            >
              {p.label}
            </button>
          )
        })}
      </section>

      {/* Controls bar */}
      <section className="space-y-3 rounded-lg border border-terminal-border bg-terminal-panel p-3.5 sm:p-4">
        {/* Top row: Market chips + Search */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {MARKET_CHIPS.map((chip) => {
              const active = market === chip.id
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setMarket(chip.id)
                    setPage(1)
                  }}
                  className={cn(
                    'rounded border px-2.5 py-1 font-mono text-[11px] transition',
                    active
                      ? 'border-terminal-emerald/50 bg-terminal-emerald/15 text-terminal-emerald'
                      : 'border-terminal-border bg-terminal-bg text-terminal-text-secondary hover:border-zinc-600 hover:text-terminal-text'
                  )}
                >
                  {chip.label}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64 sm:flex-none">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-terminal-muted" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value)
                  setPage(1)
                }}
                placeholder="Sök ticker, bolag, ISIN…"
                aria-label="Sök ticker, bolagsnamn eller ISIN"
                className="h-8 w-full rounded border border-terminal-border bg-terminal-bg pl-8 pr-3 font-mono text-xs text-terminal-text placeholder:text-terminal-muted focus:border-terminal-emerald focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              className={cn(
                'inline-flex h-8 shrink-0 items-center gap-1.5 rounded border px-2.5 font-mono text-[11px] transition',
                hasActiveFilters
                  ? 'border-terminal-border bg-terminal-surface text-terminal-text-secondary hover:border-zinc-500 hover:text-terminal-text'
                  : 'cursor-not-allowed border-terminal-border-subtle bg-terminal-bg text-terminal-muted opacity-50'
              )}
            >
              <RotateCcw className="h-3 w-3" />
              <span>Rensa filter</span>
            </button>
          </div>
        </div>

        {/* Bottom row: Sector, numeric thresholds, toggles */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 border-t border-terminal-border-subtle pt-3">
          <label className="flex items-center gap-1.5 text-[11px] text-terminal-muted">
            <span className="font-mono uppercase tracking-wider">Sektor</span>
            <select
              value={sector}
              onChange={(e) => {
                setSector(e.target.value)
                setPage(1)
              }}
              className="h-7 max-w-[190px] rounded border border-terminal-border bg-terminal-bg px-2 font-mono text-[11px] text-terminal-text focus:border-terminal-emerald focus:outline-none"
            >
              <option value="">Alla sektorer</option>
              {sectors.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5 font-mono text-[11px] text-terminal-muted">
            <span>Min EBIT %</span>
            <input
              type="number"
              step="1"
              inputMode="decimal"
              value={minEbitMargin}
              onChange={(e) => {
                setMinEbitMargin(e.target.value)
                setPreset('all')
                setPage(1)
              }}
              placeholder="—"
              className="h-7 w-16 rounded border border-terminal-border bg-terminal-bg px-2 font-mono text-[11px] tabular-nums text-terminal-text placeholder:text-terminal-muted focus:border-terminal-emerald focus:outline-none"
            />
          </label>

          <label className="flex items-center gap-1.5 font-mono text-[11px] text-terminal-muted">
            <span>Min tillväxt %</span>
            <input
              type="number"
              step="1"
              inputMode="decimal"
              value={minGrowth}
              onChange={(e) => {
                setMinGrowth(e.target.value)
                setPreset('all')
                setPage(1)
              }}
              placeholder="—"
              className="h-7 w-16 rounded border border-terminal-border bg-terminal-bg px-2 font-mono text-[11px] tabular-nums text-terminal-text placeholder:text-terminal-muted focus:border-terminal-emerald focus:outline-none"
            />
          </label>

          <label className="flex items-center gap-1.5 font-mono text-[11px] text-terminal-muted">
            <span>Min FCF %</span>
            <input
              type="number"
              step="1"
              inputMode="decimal"
              value={minFcfMargin}
              onChange={(e) => {
                setMinFcfMargin(e.target.value)
                setPreset('all')
                setPage(1)
              }}
              placeholder="—"
              className="h-7 w-16 rounded border border-terminal-border bg-terminal-bg px-2 font-mono text-[11px] tabular-nums text-terminal-text placeholder:text-terminal-muted focus:border-terminal-emerald focus:outline-none"
            />
          </label>

          <label className="flex items-center gap-1.5 font-mono text-[11px] text-terminal-muted">
            <span>Min blankn. %</span>
            <input
              type="number"
              step="0.5"
              min="0"
              inputMode="decimal"
              value={minShort}
              onChange={(e) => {
                setMinShort(e.target.value)
                setPreset('all')
                setPage(1)
              }}
              placeholder="—"
              className="h-7 w-16 rounded border border-terminal-border bg-terminal-bg px-2 font-mono text-[11px] tabular-nums text-terminal-text placeholder:text-terminal-muted focus:border-terminal-emerald focus:outline-none"
            />
          </label>

          <div className="flex items-center gap-3 sm:ml-auto">
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[11px] text-terminal-text-secondary select-none hover:text-terminal-text">
              <input
                type="checkbox"
                checked={onlyPositiveFcf}
                onChange={(e) => {
                  setOnlyPositiveFcf(e.target.checked)
                  setPage(1)
                }}
                className="h-3.5 w-3.5 rounded border-terminal-border bg-terminal-bg accent-emerald-500"
              />
              <span>Positivt FCF</span>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[11px] text-terminal-text-secondary select-none hover:text-terminal-text">
              <input
                type="checkbox"
                checked={onlyInsiderBuys}
                onChange={(e) => {
                  setOnlyInsiderBuys(e.target.checked)
                  setPage(1)
                }}
                className="h-3.5 w-3.5 rounded border-terminal-border bg-terminal-bg accent-emerald-500"
              />
              <span>Insynsköp</span>
            </label>
          </div>
        </div>
      </section>

      {/* Banners */}
      {unconfigured ? (
        <div className="rounded-lg border border-terminal-amber/40 bg-terminal-amber/10 p-5 text-xs text-terminal-amber">
          <p className="font-semibold">Ingen servernyckel konfigurerad</p>
          <p className="mt-1 text-amber-200/80">
            Ange{' '}
            <code className="rounded bg-terminal-bg px-1.5 py-0.5 font-mono">
              BORSTERMINAL_SERVICE_KEY
            </code>{' '}
            i miljövariablerna för att ladda screener-data. Du kan alltid inspektera de kvotfria
            sandbox-bolagen{' '}
            <Link href="/bolag/VOLV-B" className="font-mono text-terminal-emerald underline">
              VOLV-B
            </Link>{' '}
            och{' '}
            <Link href="/bolag/SKF-B" className="font-mono text-terminal-emerald underline">
              SKF-B
            </Link>
            .
          </p>
        </div>
      ) : error ? (
        <div className="rounded-lg border border-terminal-rose/40 bg-terminal-rose/10 p-4 text-xs text-terminal-rose">
          <p className="font-semibold">Kunde inte ladda aktiescreenern</p>
          <p className="mt-1 font-mono text-[11px] opacity-90">{error}</p>
        </div>
      ) : null}

      {/* Data caveat note */}
      <div className="flex items-start gap-2 rounded-md border border-terminal-border-subtle bg-terminal-panel/60 px-3 py-2 text-[11px] text-terminal-muted">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-terminal-amber" />
        <p className="leading-relaxed">
          Nyckeltalen baseras på senast tillgängliga <span className="text-terminal-text-secondary">årsrapporter</span>{' '}
          (30 dagars publik fördröjning utanför Sandbox). Amerikanska bolag (S&amp;P 500) redovisas
          i <span className="font-mono text-terminal-text-secondary">USD</span> medan svenska bolag
          primärt redovisas i <span className="font-mono text-terminal-text-secondary">SEK</span>.
          Blankning och insynshandel visar senast registrerade positioner/transaktioner.
        </p>
      </div>

      {/* Table panel */}
      <section className="overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-terminal-border bg-terminal-surface px-4 py-2 font-mono text-[11px] text-terminal-muted">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              Visar{' '}
              <span className="tabular-nums text-terminal-text">
                {visibleRows.length > 0 ? `${offset + 1}–${offset + visibleRows.length}` : '0'}
              </span>{' '}
              av{' '}
              <span className="tabular-nums text-terminal-text">
                {formatNumber(filteredRows.length, { decimals: 0 })}
              </span>{' '}
              bolag
            </span>
            <span className="hidden text-terminal-border sm:inline">·</span>
            <span className="hidden sm:inline">
              {formatNumber(summaryStats.shortedCount, { decimals: 0 })} blankade
            </span>
            <span className="hidden text-terminal-border sm:inline">·</span>
            <span className="hidden sm:inline">
              {formatNumber(summaryStats.insiderBuyCount, { decimals: 0 })} med insynsköp
            </span>
          </div>

          <div className="flex items-center gap-3">
            {selectedTickers.length > 0 ? (
              <span className="text-terminal-emerald">
                Valda för jämförelse: {selectedTickers.length}/{MAX_COMPARE}
              </span>
            ) : null}
            <span>
              Sida <span className="tabular-nums text-terminal-text">{safePage}</span> /{' '}
              <span className="tabular-nums text-terminal-text">{totalPages}</span>
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-terminal-border bg-zinc-950/60 font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                <th className="w-9 px-3 py-2.5 text-center" aria-label="Välj för jämförelse">
                  <GitCompareArrows className="mx-auto h-3.5 w-3.5 opacity-60" />
                </th>
                <th className="px-2.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => handleSort('ticker')}
                    className="inline-flex items-center gap-1 hover:text-terminal-text"
                  >
                    <span>Ticker</span>
                    {renderSortIcon('ticker')}
                  </button>
                </th>
                <th className="px-2.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-terminal-text"
                  >
                    <span>Bolag</span>
                    {renderSortIcon('name')}
                  </button>
                </th>
                <th className="px-2 py-2.5">
                  <button
                    type="button"
                    onClick={() => handleSort('market')}
                    className="inline-flex items-center gap-1 hover:text-terminal-text"
                  >
                    <span>Lista</span>
                    {renderSortIcon('market')}
                  </button>
                </th>
                <th className="px-2 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('period')}
                    className="inline-flex items-center justify-end gap-1 hover:text-terminal-text"
                  >
                    <span>År</span>
                    {renderSortIcon('period')}
                  </button>
                </th>
                <th className="px-2.5 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('revenue')}
                    className="inline-flex items-center justify-end gap-1 hover:text-terminal-text"
                  >
                    <span>Omsättning</span>
                    {renderSortIcon('revenue')}
                  </button>
                </th>
                <th className="px-2.5 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('revenue_growth_yoy')}
                    className="inline-flex items-center justify-end gap-1 hover:text-terminal-text"
                  >
                    <span>Tillväxt</span>
                    {renderSortIcon('revenue_growth_yoy')}
                  </button>
                </th>
                <th className="px-2.5 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('ebit_margin')}
                    className="inline-flex items-center justify-end gap-1 hover:text-terminal-text"
                  >
                    <span>EBIT-m.</span>
                    {renderSortIcon('ebit_margin')}
                  </button>
                </th>
                <th className="px-2.5 py-2.5 text-right">
                  <div className="inline-flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        handleSort(sortKey === 'fcf_margin' ? 'fcf_margin' : 'free_cash_flow')
                      }
                      className="inline-flex items-center justify-end gap-1 hover:text-terminal-text"
                    >
                      <span>{sortKey === 'fcf_margin' ? 'FCF / m.' : 'FCF'}</span>
                      {renderSortIcon(sortKey === 'fcf_margin' ? 'fcf_margin' : 'free_cash_flow')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSort('fcf_margin')}
                      title="Sortera på FCF-marginal (%)"
                      className={cn(
                        'rounded px-1 py-0.5 text-[9px] transition',
                        sortKey === 'fcf_margin'
                          ? 'bg-terminal-emerald/15 text-terminal-emerald'
                          : 'text-terminal-muted hover:text-terminal-text'
                      )}
                    >
                      %
                    </button>
                  </div>
                </th>
                <th className="px-2.5 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('short_percent')}
                    className="inline-flex items-center justify-end gap-1 hover:text-terminal-text"
                  >
                    <span>Blankn.</span>
                    {renderSortIcon('short_percent')}
                  </button>
                </th>
                <th className="px-3 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('insider')}
                    className="inline-flex items-center justify-end gap-1 hover:text-terminal-text"
                  >
                    <span>Insyn</span>
                    {renderSortIcon('insider')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-terminal-border-subtle">
              {visibleRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    className="px-4 py-12 text-center font-mono text-xs text-terminal-muted"
                  >
                    {unconfigured
                      ? 'Konfigurera API-nyckel för att visa aktiescreenern.'
                      : 'Inga bolag matchade dina filter. Prova att sänka tröskelvärdena eller klicka på "Rensa filter".'}
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => {
                  const isSelected = selectedTickers.includes(row.ticker)
                  const selectionDisabled =
                    !isSelected && selectedTickers.length >= MAX_COMPARE
                  const sandbox = isSandboxCompany(row.ticker) || isSandboxCompany(row.isin)
                  const href = `/bolag/${encodeURIComponent(row.ticker)}`

                  return (
                    <tr
                      key={row.id}
                      className={cn(
                        'transition hover:bg-terminal-hover',
                        isSelected && 'bg-terminal-emerald/[0.06]'
                      )}
                    >
                      <td className="px-3 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={selectionDisabled}
                          onChange={() => toggleTickerSelection(row.ticker)}
                          aria-label={`Välj ${row.ticker} för jämförelse`}
                          title={
                            selectionDisabled
                              ? `Du kan välja max ${MAX_COMPARE} bolag`
                              : isSelected
                                ? `Ta bort ${row.ticker} från jämförelse`
                                : `Lägg till ${row.ticker} i jämförelse`
                          }
                          className="h-3.5 w-3.5 cursor-pointer rounded border-terminal-border bg-terminal-bg accent-emerald-500 disabled:cursor-not-allowed disabled:opacity-35"
                        />
                      </td>

                      <td className="whitespace-nowrap px-2.5 py-2 font-mono">
                        <Link
                          href={href}
                          className="inline-flex items-center gap-1.5 font-semibold text-terminal-emerald hover:underline"
                        >
                          <span>{row.ticker}</span>
                          {sandbox ? (
                            <span className="rounded border border-terminal-emerald/40 bg-terminal-emerald/15 px-1 py-0.5 text-[9px] font-semibold leading-none text-emerald-300">
                              SANDBOX
                            </span>
                          ) : null}
                        </Link>
                      </td>

                      <td className="max-w-[240px] px-2.5 py-2" title={row.sector || row.name}>
                        <Link
                          href={href}
                          className="block truncate font-medium text-terminal-text transition hover:text-terminal-emerald"
                        >
                          {row.name}
                        </Link>
                        {row.sector ? (
                          <div className="truncate text-[10px] text-terminal-muted sm:hidden">
                            {row.sector}
                          </div>
                        ) : null}
                      </td>

                      <td className="whitespace-nowrap px-2 py-2">
                        <span
                          className="rounded border border-terminal-border bg-terminal-bg px-1.5 py-0.5 font-mono text-[10px] text-terminal-text-secondary"
                          title={marketLabel(row.market)}
                        >
                          {marketShortLabel(row.market)}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-2 py-2 text-right font-mono text-[11px] tabular-nums text-terminal-text-secondary">
                        {row.period || '—'}
                      </td>

                      <td className="whitespace-nowrap px-2.5 py-2 text-right font-mono tabular-nums text-terminal-text">
                        {row.revenue !== null ? (
                          <>
                            <span>{formatCompactNumber(row.revenue, 1)}</span>
                            <span className="ml-1 text-[10px] text-terminal-muted">
                              {row.currency}
                            </span>
                          </>
                        ) : (
                          <span className="text-terminal-muted">—</span>
                        )}
                      </td>

                      <td
                        className={cn(
                          'whitespace-nowrap px-2.5 py-2 text-right font-mono tabular-nums',
                          row.revenue_growth_yoy === null
                            ? 'text-terminal-muted'
                            : row.revenue_growth_yoy > 0
                              ? 'text-terminal-emerald'
                              : row.revenue_growth_yoy < 0
                                ? 'text-terminal-rose'
                                : 'text-terminal-text-secondary'
                        )}
                      >
                        {formatPercent(row.revenue_growth_yoy, { decimals: 1, signed: true })}
                      </td>

                      <td
                        className={cn(
                          'whitespace-nowrap px-2.5 py-2 text-right font-mono tabular-nums',
                          row.ebit_margin === null
                            ? 'text-terminal-muted'
                            : row.ebit_margin > 0
                              ? 'text-terminal-emerald'
                              : row.ebit_margin < 0
                                ? 'text-terminal-rose'
                                : 'text-terminal-text-secondary'
                        )}
                      >
                        {formatPercent(row.ebit_margin, { decimals: 1 })}
                      </td>

                      <td
                        className="whitespace-nowrap px-2.5 py-2 text-right font-mono tabular-nums"
                        title={
                          row.fcf_margin !== null
                            ? `FCF-marginal: ${formatPercent(row.fcf_margin, { decimals: 1 })}`
                            : undefined
                        }
                      >
                        <div
                          className={cn(
                            row.free_cash_flow === null
                              ? 'text-terminal-muted'
                              : row.free_cash_flow > 0
                                ? 'text-terminal-emerald'
                                : row.free_cash_flow < 0
                                  ? 'text-terminal-rose'
                                  : 'text-terminal-text-secondary'
                          )}
                        >
                          {formatCompactNumber(row.free_cash_flow, 1)}
                        </div>
                        {sortKey === 'fcf_margin' && row.fcf_margin !== null ? (
                          <div className="text-[10px] text-terminal-muted">
                            {formatPercent(row.fcf_margin, { decimals: 1 })}
                          </div>
                        ) : null}
                      </td>

                      <td
                        className={cn(
                          'whitespace-nowrap px-2.5 py-2 text-right font-mono tabular-nums',
                          row.short_percent >= 2
                            ? 'font-semibold text-terminal-rose'
                            : row.short_percent > 0
                              ? 'text-terminal-amber'
                              : 'text-terminal-muted'
                        )}
                      >
                        {row.short_percent > 0
                          ? formatPercent(row.short_percent, { decimals: 2 })
                          : '—'}
                      </td>

                      <td className="whitespace-nowrap px-3 py-2 text-right font-mono">
                        {row.recent_insider_buys > 0 || row.recent_insider_sells > 0 ? (
                          <div className="inline-flex items-center justify-end gap-1">
                            {row.recent_insider_buys > 0 ? (
                              <span
                                title={`${row.recent_insider_buys} insynsköp`}
                                className="rounded border border-terminal-emerald/35 bg-terminal-emerald/10 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-terminal-emerald"
                              >
                                K{row.recent_insider_buys > 1 ? ` ${row.recent_insider_buys}` : ''}
                              </span>
                            ) : null}
                            {row.recent_insider_sells > 0 ? (
                              <span
                                title={`${row.recent_insider_sells} insynssälj`}
                                className="rounded border border-terminal-rose/35 bg-terminal-rose/10 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-terminal-rose"
                              >
                                S{row.recent_insider_sells > 1 ? ` ${row.recent_insider_sells}` : ''}
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-terminal-muted">—</span>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-terminal-border px-4 py-3 font-mono text-xs">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="inline-flex items-center gap-1 rounded border border-terminal-border bg-terminal-bg px-3 py-1.5 text-terminal-text-secondary transition hover:border-terminal-emerald/50 hover:text-terminal-emerald disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Föregående
            </button>

            <span className="text-terminal-muted">
              Sida <span className="tabular-nums text-terminal-text">{safePage}</span> av{' '}
              <span className="tabular-nums text-terminal-text">{totalPages}</span>
            </span>

            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="inline-flex items-center gap-1 rounded border border-terminal-border bg-terminal-bg px-3 py-1.5 text-terminal-text-secondary transition hover:border-terminal-emerald/50 hover:text-terminal-emerald disabled:cursor-not-allowed disabled:opacity-40"
            >
              Nästa
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}
      </section>

      {/* Subtle footer note */}
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-terminal-muted">
        <span>
          Tips: klicka på en kolumnrubrik för att sortera, eller välj 2–4 bolag för sid-vid-sid-jämförelse.
        </span>
        <a
          href={borsapiUrl('/documentation', 'screener', 'borsterminal')}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-terminal-emerald hover:underline"
        >
          API-dokumentation <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {/* Sticky bottom compare bar */}
      {selectedTickers.length > 0 ? (
        <div
          role="region"
          aria-label="Jämför valda bolag"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-terminal-border bg-terminal-panel/95 shadow-2xl backdrop-blur"
        >
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-terminal-muted">
                <GitCompareArrows className="h-3.5 w-3.5 text-terminal-emerald" />
                <span>
                  {selectedTickers.length}/{MAX_COMPARE} valda
                </span>
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                {selectedTickers.map((ticker) => (
                  <span
                    key={ticker}
                    className="inline-flex items-center gap-1 rounded border border-terminal-emerald/40 bg-terminal-emerald/10 px-2 py-0.5 font-mono text-xs font-semibold text-terminal-emerald"
                  >
                    {ticker}
                    <button
                      type="button"
                      onClick={() => toggleTickerSelection(ticker)}
                      aria-label={`Ta bort ${ticker}`}
                      className="ml-0.5 rounded p-0.5 text-emerald-300/80 transition hover:bg-terminal-emerald/20 hover:text-terminal-text"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>

              {selectedTickers.length === 1 ? (
                <span className="text-xs italic text-terminal-muted">
                  Välj minst 1 bolag till
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedTickers([])}
                className="rounded border border-terminal-border bg-terminal-bg px-3 py-1.5 font-mono text-xs text-terminal-text-secondary transition hover:border-zinc-500 hover:text-terminal-text"
              >
                Rensa
              </button>

              {selectedTickers.length >= 2 ? (
                <Link
                  href={`/jamfor?t=${selectedTickers.map(encodeURIComponent).join(',')}`}
                  className="inline-flex items-center gap-1.5 rounded bg-terminal-emerald px-3.5 py-1.5 font-mono text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
                >
                  <span>Jämför valda ({selectedTickers.length})</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
