'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { Company, FinancialReport } from '@borsterminal/api-client'
import {
  AlertTriangle,
  Check,
  ExternalLink,
  GitCompareArrows,
  Loader2,
  Plus,
  Search,
  Share2,
  Terminal,
  X,
} from 'lucide-react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ApiInspectButton } from '@/components/inspector/ApiInspectorDrawer'
import {
  borsapiUrl,
  formatCompactNumber,
  formatNumber,
  formatPercent,
  marketLabel,
  marketShortLabel,
} from '@/lib/format'
import type { CompareCompanyBundle } from '@/lib/screener-data'
import { cn } from '@/lib/utils'

export interface CompareClientProps {
  bundles: CompareCompanyBundle[]
  missingTickers: string[]
  unconfigured: boolean
}

const SERIES_COLORS = ['#10b981', '#38bdf8', '#f59e0b', '#a78bfa'] as const
const MAX_COMPANIES = 4

interface PresetComparison {
  label: string
  tickers: string[]
  sandbox?: boolean
}

const PRESET_COMPARISONS: PresetComparison[] = [
  { label: 'VOLV-B vs SKF-B', tickers: ['VOLV-B', 'SKF-B'], sandbox: true },
  { label: 'INVE-B vs INDU-C', tickers: ['INVE-B', 'INDU-C'] },
  { label: 'ATCO-A vs SAND', tickers: ['ATCO-A', 'SAND'] },
  { label: 'AAPL vs MSFT', tickers: ['AAPL', 'MSFT'] },
]

function toNum(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null
  const n = Number(val)
  return Number.isFinite(n) ? n : null
}

function parseFiscalYear(period: string | null | undefined): number | null {
  if (!period) return null
  const match = String(period).match(/\b((?:19|20)\d{2})\b/)
  return match ? Number.parseInt(match[1], 10) : null
}

function getTicker(bundle: CompareCompanyBundle): string {
  return bundle.company.ticker || bundle.company.isin || bundle.company.id
}

function buildYearMap(reports: FinancialReport[]): Map<number, FinancialReport> {
  const map = new Map<number, FinancialReport>()
  for (const r of reports) {
    const yr = parseFiscalYear(r.period)
    if (!yr) continue
    const existing = map.get(yr)
    if (!existing) {
      map.set(yr, r)
      continue
    }
    const existingConsolidated = existing.entity_type?.toUpperCase() === 'CONSOLIDATED'
    const currentConsolidated = r.entity_type?.toUpperCase() === 'CONSOLIDATED'
    if (currentConsolidated && !existingConsolidated) {
      map.set(yr, r)
    } else if (currentConsolidated === existingConsolidated && toNum(existing.revenue) === null && toNum(r.revenue) !== null) {
      map.set(yr, r)
    }
  }
  return map
}

interface CompanyMetrics {
  ticker: string
  name: string
  market: string | null
  country: string
  sector: string | null
  isSandbox: boolean
  color: string
  latestYear: number | null
  latestPeriod: string | null
  currency: string
  revenue: number | null
  revenueGrowthYoy: number | null
  operatingIncome: number | null
  ebitMargin: number | null
  netIncome: number | null
  netMargin: number | null
  operatingCashFlow: number | null
  freeCashFlow: number | null
  fcfMargin: number | null
  equityRatio: number | null
  fundCount: number | null
  activeShortPct: number
  insiderBuys: number
  insiderSells: number
  yearMap: Map<number, FinancialReport>
}

function computeMetrics(bundle: CompareCompanyBundle, color: string): CompanyMetrics {
  const yearMap = buildYearMap(bundle.annualReports)
  const yearsDesc = Array.from(yearMap.keys()).sort((a, b) => b - a)
  const latestYear = yearsDesc[0] ?? null
  const latestReport = latestYear !== null ? yearMap.get(latestYear) ?? null : null
  const prevReport = latestYear !== null ? yearMap.get(latestYear - 1) ?? null : null

  const revenue = toNum(latestReport?.revenue)
  const prevRevenue = toNum(prevReport?.revenue)
  const operatingIncome = toNum(latestReport?.operating_income)
  const netIncome = toNum(latestReport?.net_income)
  const operatingCashFlow = toNum(latestReport?.operating_cash_flow)
  const freeCashFlow = toNum(latestReport?.free_cash_flow)
  const totalEquity = toNum(latestReport?.total_equity)
  const totalAssets = toNum(latestReport?.total_assets)

  const revenueGrowthYoy =
    revenue !== null && prevRevenue !== null && prevRevenue > 0
      ? ((revenue - prevRevenue) / prevRevenue) * 100
      : null

  const ebitMargin =
    operatingIncome !== null && revenue !== null && revenue > 0
      ? (operatingIncome / revenue) * 100
      : null

  const netMargin =
    netIncome !== null && revenue !== null && revenue > 0
      ? (netIncome / revenue) * 100
      : null

  const fcfMargin =
    freeCashFlow !== null && revenue !== null && revenue > 0
      ? (freeCashFlow / revenue) * 100
      : null

  const equityRatio =
    totalEquity !== null && totalAssets !== null && totalAssets > 0
      ? (totalEquity / totalAssets) * 100
      : null

  const totalFundsRaw = bundle.fundOwnership?.summary?.total_funds
  const fundCount =
    typeof totalFundsRaw === 'number' && Number.isFinite(totalFundsRaw) ? totalFundsRaw : null

  const activeShortPct = bundle.activeShorts.reduce((sum, pos) => {
    const p = toNum(pos.percentage)
    return sum + (p ?? 0)
  }, 0)

  let insiderBuys = 0
  let insiderSells = 0
  for (const tx of bundle.insiders) {
    const t = (tx.transaction_type || '').toUpperCase()
    if (t === 'BUY' || t === 'KÖP' || t === 'ACQUISITION') {
      insiderBuys += 1
    } else if (t === 'SELL' || t === 'SÄLJ' || t === 'DISPOSAL') {
      insiderSells += 1
    }
  }

  const country =
    bundle.company.country ||
    (['XNAS', 'XNYS'].includes(bundle.company.market || '') ? 'US' : 'SE')

  return {
    ticker: getTicker(bundle),
    name: bundle.company.name,
    market: bundle.company.market,
    country,
    sector: bundle.company.sector,
    isSandbox: bundle.isSandbox,
    color,
    latestYear,
    latestPeriod: latestReport?.period || (latestYear ? String(latestYear) : null),
    currency: latestReport?.currency || (country === 'US' ? 'USD' : 'SEK'),
    revenue,
    revenueGrowthYoy,
    operatingIncome,
    ebitMargin,
    netIncome,
    netMargin,
    operatingCashFlow,
    freeCashFlow,
    fcfMargin,
    equityRatio,
    fundCount,
    activeShortPct,
    insiderBuys,
    insiderSells,
    yearMap,
  }
}

function getBestIndices(
  values: Array<number | null>,
  direction: 'higher' | 'lower'
): Set<number> {
  const valid = values
    .map((v, i) => ({ v, i }))
    .filter((entry): entry is { v: number; i: number } => entry.v !== null && Number.isFinite(entry.v))

  if (valid.length < 2) return new Set()

  const nums = valid.map((e) => e.v)
  const min = Math.min(...nums)
  const max = Math.max(...nums)
  if (min === max) return new Set()

  const target = direction === 'higher' ? max : min
  const winners = new Set<number>()
  for (const entry of valid) {
    if (entry.v === target) winners.add(entry.i)
  }
  return winners
}

interface ChartPoint {
  year: string
  [ticker: string]: number | string | null
}

function CompareTooltip({
  active,
  payload,
  label,
  valueFormatter,
  baseYearNote,
}: {
  active?: boolean
  payload?: Array<{ dataKey?: string; value?: number | null; color?: string }>
  label?: string
  valueFormatter: (value: number) => string
  baseYearNote?: Record<string, number>
}) {
  if (!active || !payload?.length) return null
  const valid = payload.filter((entry) => typeof entry.value === 'number' && Number.isFinite(entry.value))
  if (valid.length === 0) return null

  return (
    <div className="rounded border border-terminal-border bg-zinc-950/95 px-3 py-2 font-mono text-xs shadow-xl">
      <p className="mb-1.5 font-semibold text-zinc-200">{label}</p>
      <div className="space-y-1">
        {valid.map((entry) => {
          const key = String(entry.dataKey ?? '')
          const baseYr = baseYearNote?.[key]
          return (
            <div key={key} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-zinc-300">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: entry.color || '#10b981' }}
                />
                <span>{key}</span>
                {baseYr ? <span className="text-[10px] text-zinc-500">(bas {baseYr})</span> : null}
              </span>
              <span className="tabular-nums font-medium text-zinc-100">
                {valueFormatter(entry.value as number)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function CompareClient({
  bundles,
  missingTickers,
  unconfigured,
}: CompareClientProps) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [copiedUrl, setCopiedUrl] = useState(false)

  // Live company search state
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searchResults, setSearchResults] = useState<Company[]>([])
  const searchBoxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Close search dropdown on outside click
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [])

  // Debounced /api/search?q=... call
  useEffect(() => {
    const trimmed = query.trim()
    if (!trimmed) {
      setSearchResults([])
      setSearching(false)
      return
    }

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setSearching(true)
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        })
        if (!res.ok) return
        const data = (await res.json()) as { companies?: Company[] }
        setSearchResults(data.companies ?? [])
      } catch {
        // Ignore aborted or failed search requests
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false)
        }
      }
    }, 200)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  const metrics = useMemo(
    () =>
      bundles.map((bundle, idx) =>
        computeMetrics(bundle, SERIES_COLORS[idx % SERIES_COLORS.length])
      ),
    [bundles]
  )

  const activeTickers = useMemo(() => metrics.map((m) => m.ticker), [metrics])
  const activeTickersUpper = useMemo(
    () => new Set(activeTickers.map((t) => t.toUpperCase())),
    [activeTickers]
  )

  const uniqueCurrencies = useMemo(
    () => Array.from(new Set(metrics.map((m) => m.currency.toUpperCase()))),
    [metrics]
  )
  const hasMixedCurrencies = uniqueCurrencies.length > 1

  const navigateWithTickers = (nextTickers: string[]) => {
    const deduped: string[] = []
    const seen = new Set<string>()
    for (const raw of nextTickers) {
      const clean = raw.trim().toUpperCase()
      if (!clean || seen.has(clean)) continue
      seen.add(clean)
      deduped.push(clean)
      if (deduped.length >= MAX_COMPANIES) break
    }
    if (deduped.length === 0) return
    router.push(`/jamfor?t=${deduped.map((t) => encodeURIComponent(t)).join(',')}`)
  }

  const handleAddCompany = (company: Company) => {
    const nextTicker = company.ticker || company.isin || company.id
    if (activeTickersUpper.has(nextTicker.toUpperCase())) {
      setQuery('')
      setSearchOpen(false)
      return
    }
    setQuery('')
    setSearchOpen(false)
    setSearchResults([])
    navigateWithTickers([...activeTickers, nextTicker])
  }

  const handleRemoveTicker = (ticker: string) => {
    if (metrics.length <= 1) return
    const next = activeTickers.filter((t) => t.toUpperCase() !== ticker.toUpperCase())
    navigateWithTickers(next)
  }

  const handleShare = async () => {
    try {
      const shareUrl = window.location.href
      await navigator.clipboard.writeText(shareUrl)
      setCopiedUrl(true)
      window.setTimeout(() => setCopiedUrl(false), 2000)
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  }

  const isPresetActive = (presetTickers: string[]) => {
    if (presetTickers.length !== activeTickers.length) return false
    return presetTickers.every((t, i) => t.toUpperCase() === activeTickers[i]?.toUpperCase())
  }

  // Build union of fiscal years sorted ascending for charts
  const allYears = useMemo(() => {
    const set = new Set<number>()
    for (const m of metrics) {
      for (const yr of m.yearMap.keys()) {
        set.add(yr)
      }
    }
    return Array.from(set).sort((a, b) => a - b)
  }, [metrics])

  const ebitMarginData = useMemo<ChartPoint[]>(() => {
    return allYears
      .map((yr) => {
        const point: ChartPoint = { year: String(yr) }
        let hasAny = false
        for (const m of metrics) {
          const r = m.yearMap.get(yr)
          const rev = toNum(r?.revenue)
          const ebit = toNum(r?.operating_income)
          const val = rev !== null && rev > 0 && ebit !== null ? (ebit / rev) * 100 : null
          point[m.ticker] = val !== null ? Number(val.toFixed(2)) : null
          if (val !== null) hasAny = true
        }
        return hasAny ? point : null
      })
      .filter((p): p is ChartPoint => p !== null)
  }, [allYears, metrics])

  const fcfMarginData = useMemo<ChartPoint[]>(() => {
    return allYears
      .map((yr) => {
        const point: ChartPoint = { year: String(yr) }
        let hasAny = false
        for (const m of metrics) {
          const r = m.yearMap.get(yr)
          const rev = toNum(r?.revenue)
          const fcf = toNum(r?.free_cash_flow)
          const val = rev !== null && rev > 0 && fcf !== null ? (fcf / rev) * 100 : null
          point[m.ticker] = val !== null ? Number(val.toFixed(2)) : null
          if (val !== null) hasAny = true
        }
        return hasAny ? point : null
      })
      .filter((p): p is ChartPoint => p !== null)
  }, [allYears, metrics])

  const { revenueIndexData, commonBaseYear, perTickerBaseYear, usedFallbackBase } = useMemo(() => {
    const revByYear = new Map<number, number>()
    for (const yr of allYears) {
      let count = 0
      for (const m of metrics) {
        const rev = toNum(m.yearMap.get(yr)?.revenue)
        if (rev !== null && rev > 0) count += 1
      }
      if (count > 0) revByYear.set(yr, count)
    }

    const commonYear =
      metrics.length > 0
        ? allYears.find((yr) => revByYear.get(yr) === metrics.length) ?? null
        : null

    const baseYearMap: Record<string, number> = {}
    const baseRevenueMap: Record<string, number> = {}

    for (const m of metrics) {
      if (commonYear !== null) {
        const rev = toNum(m.yearMap.get(commonYear)?.revenue)
        if (rev !== null && rev > 0) {
          baseYearMap[m.ticker] = commonYear
          baseRevenueMap[m.ticker] = rev
          continue
        }
      }
      // Fallback: earliest year with positive revenue for this series
      const ownEarliest = allYears.find((yr) => {
        const rev = toNum(m.yearMap.get(yr)?.revenue)
        return rev !== null && rev > 0
      })
      if (ownEarliest !== undefined) {
        const rev = toNum(m.yearMap.get(ownEarliest)?.revenue)
        if (rev !== null && rev > 0) {
          baseYearMap[m.ticker] = ownEarliest
          baseRevenueMap[m.ticker] = rev
        }
      }
    }

    const data: ChartPoint[] = []
    for (const yr of allYears) {
      const point: ChartPoint = { year: String(yr) }
      let hasAny = false
      for (const m of metrics) {
        const baseRev = baseRevenueMap[m.ticker]
        const baseYr = baseYearMap[m.ticker]
        const rev = toNum(m.yearMap.get(yr)?.revenue)
        if (baseRev !== undefined && baseYr !== undefined && yr >= baseYr && rev !== null && rev > 0) {
          point[m.ticker] = Number(((rev / baseRev) * 100).toFixed(1))
          hasAny = true
        } else {
          point[m.ticker] = null
        }
      }
      if (hasAny) data.push(point)
    }

    return {
      revenueIndexData: data,
      commonBaseYear: commonYear,
      perTickerBaseYear: baseYearMap,
      usedFallbackBase: commonYear === null && Object.keys(baseYearMap).length > 0,
    }
  }, [allYears, metrics])

  const firstTicker = activeTickers[0] || 'VOLV-B'
  const inspectEndpoint = `/api/v1/companies/${encodeURIComponent(firstTicker)}/reports?period_type=year&merge=true`

  // Precompute best-value highlight sets for KPI rows
  const highlights = useMemo(() => {
    const canCompareCurrency = !hasMixedCurrencies
    return {
      revenue: canCompareCurrency ? getBestIndices(metrics.map((m) => m.revenue), 'higher') : new Set<number>(),
      revenueGrowthYoy: getBestIndices(metrics.map((m) => m.revenueGrowthYoy), 'higher'),
      operatingIncome: canCompareCurrency ? getBestIndices(metrics.map((m) => m.operatingIncome), 'higher') : new Set<number>(),
      ebitMargin: getBestIndices(metrics.map((m) => m.ebitMargin), 'higher'),
      netIncome: canCompareCurrency ? getBestIndices(metrics.map((m) => m.netIncome), 'higher') : new Set<number>(),
      netMargin: getBestIndices(metrics.map((m) => m.netMargin), 'higher'),
      operatingCashFlow: canCompareCurrency ? getBestIndices(metrics.map((m) => m.operatingCashFlow), 'higher') : new Set<number>(),
      freeCashFlow: canCompareCurrency ? getBestIndices(metrics.map((m) => m.freeCashFlow), 'higher') : new Set<number>(),
      fcfMargin: getBestIndices(metrics.map((m) => m.fcfMargin), 'higher'),
      equityRatio: getBestIndices(metrics.map((m) => m.equityRatio), 'higher'),
      fundCount: getBestIndices(metrics.map((m) => m.fundCount), 'higher'),
      activeShortPct: getBestIndices(metrics.map((m) => m.activeShortPct), 'lower'),
      insiderBuys: getBestIndices(
        metrics.map((m) => (m.insiderBuys > 0 || m.insiderSells > 0 ? m.insiderBuys : null)),
        'higher'
      ),
    }
  }, [metrics, hasMixedCurrencies])

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Page Header */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-1.5 flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-terminal-emerald">
            <GitCompareArrows className="h-3.5 w-3.5" />
            <span>Sid-vid-sid jämförelse</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-terminal-text">
            Jämför bolag
          </h1>
          <p className="mt-1 text-sm text-terminal-text-secondary">
            Jämför upp till 4 bolag över nyckeltal, marginaler, kassaflöde, fondägande, blankning och insynshandel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded border border-terminal-border bg-terminal-panel px-2.5 py-1.5 font-mono text-xs text-terminal-text-secondary transition hover:border-terminal-emerald/50 hover:text-terminal-text"
          >
            {copiedUrl ? (
              <>
                <Check className="h-3.5 w-3.5 text-terminal-emerald" />
                <span className="text-terminal-emerald">Kopierad!</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                <span>Dela jämförelse</span>
              </>
            )}
          </button>
          <ApiInspectButton
            endpoint={inspectEndpoint}
            title={`Årsrapporter (sammanslagna) — ${firstTicker}`}
            size="sm"
          />
        </div>
      </div>

      {/* Unconfigured notice */}
      {unconfigured ? (
        <div className="mb-5 rounded-lg border border-amber-500/35 bg-terminal-panel p-6">
          <div className="flex items-center gap-2 font-mono text-xs text-terminal-amber">
            <Terminal className="h-4 w-4" />
            <span>API-KONFIGURATION SAKNAS</span>
          </div>
          <h2 className="mt-2 text-lg font-semibold text-terminal-text">
            Kunde inte hämta jämförelsedata
          </h2>
          <p className="mt-1.5 text-sm text-terminal-text-secondary">
            Server-miljön saknar{' '}
            <code className="rounded bg-zinc-950 px-1.5 py-0.5 font-mono text-amber-300">
              BORSTERMINAL_SERVICE_KEY
            </code>
            . Lägg till din BörsAPI-nyckel i{' '}
            <code className="rounded bg-zinc-950 px-1.5 py-0.5 font-mono">.env.local</code>{' '}
            och starta om servern för att ladda bolag för jämförelse.
          </p>
          <a
            href={borsapiUrl('/', 'unconfigured_compare', 'borsterminal')}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-1.5 rounded bg-terminal-emerald px-3 py-1.5 font-mono text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
          >
            Skaffa BörsAPI-nyckel
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      ) : null}

      {/* Interactive Ticker Bar */}
      <div className="mb-5 rounded-lg border border-terminal-border bg-terminal-panel p-4">
        <div className="flex flex-wrap items-center gap-2">
          {metrics.map((m) => (
            <div
              key={m.ticker}
              className="inline-flex items-center gap-2 rounded-md border border-terminal-border bg-terminal-bg px-2.5 py-1.5 font-mono text-xs"
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: m.color }}
                aria-hidden="true"
              />
              <Link
                href={`/bolag/${encodeURIComponent(m.ticker)}`}
                className="font-semibold text-terminal-text transition hover:text-terminal-emerald"
                title={`Öppna ${m.name}`}
              >
                {m.ticker}
              </Link>
              <span className="hidden max-w-[140px] truncate text-[11px] text-terminal-muted sm:inline">
                {m.name}
              </span>
              {m.isSandbox ? (
                <span className="rounded bg-emerald-500/15 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-emerald-400">
                  Sandbox
                </span>
              ) : null}
              {metrics.length > 1 ? (
                <button
                  type="button"
                  onClick={() => handleRemoveTicker(m.ticker)}
                  aria-label={`Ta bort ${m.ticker}`}
                  className="rounded p-0.5 text-terminal-muted transition hover:bg-zinc-800 hover:text-terminal-text"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          ))}

          {/* Add company live search when < 4 selected */}
          {metrics.length < MAX_COMPANIES ? (
            <div ref={searchBoxRef} className="relative min-w-[210px] flex-1 sm:max-w-xs">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-terminal-muted" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setSearchOpen(true)
                  }}
                  onFocus={() => setSearchOpen(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setSearchOpen(false)
                  }}
                  placeholder={`Lägg till bolag (${metrics.length}/${MAX_COMPANIES})...`}
                  aria-label="Lägg till bolag i jämförelsen"
                  className="w-full rounded-md border border-terminal-border bg-terminal-bg py-1.5 pl-8 pr-8 font-mono text-xs text-terminal-text placeholder:text-terminal-muted focus:border-terminal-emerald/60 focus:outline-none"
                />
                {searching ? (
                  <Loader2 className="absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-terminal-muted" />
                ) : null}
              </div>

              {searchOpen && query.trim().length > 0 ? (
                <div className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-md border border-terminal-border bg-zinc-950 p-1 shadow-2xl">
                  {searching && searchResults.length === 0 ? (
                    <div className="px-3 py-2.5 font-mono text-xs text-terminal-muted">
                      Söker...
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="px-3 py-2.5 font-mono text-xs text-terminal-muted">
                      Inga bolag matchade &ldquo;{query.trim()}&rdquo;
                    </div>
                  ) : (
                    searchResults.map((company) => {
                      const ticker = company.ticker || company.isin || company.id
                      const alreadySelected = activeTickersUpper.has(ticker.toUpperCase())
                      return (
                        <button
                          key={company.id}
                          type="button"
                          disabled={alreadySelected}
                          onClick={() => handleAddCompany(company)}
                          className={cn(
                            'flex w-full items-center justify-between gap-2 rounded px-2.5 py-2 text-left transition',
                            alreadySelected
                              ? 'cursor-default opacity-50'
                              : 'hover:bg-zinc-900'
                          )}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs font-semibold text-terminal-text">
                                {ticker}
                              </span>
                              <span className="rounded bg-zinc-800 px-1 py-0.5 font-mono text-[10px] text-terminal-text-secondary">
                                {marketShortLabel(company.market)}
                              </span>
                            </div>
                            <p className="truncate text-[11px] text-terminal-muted">
                              {company.name}
                            </p>
                          </div>
                          {alreadySelected ? (
                            <span className="font-mono text-[10px] text-terminal-emerald">
                              Vald
                            </span>
                          ) : (
                            <Plus className="h-3.5 w-3.5 shrink-0 text-terminal-muted" />
                          )}
                        </button>
                      )
                    })
                  )}
                </div>
              ) : null}
            </div>
          ) : (
            <span className="rounded border border-terminal-border bg-terminal-bg px-2 py-1 font-mono text-[11px] text-terminal-muted">
              Max {MAX_COMPANIES} bolag valda
            </span>
          )}
        </div>

        {/* One-click Presets */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-terminal-border-subtle pt-3">
          <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
            Snabbval:
          </span>
          {PRESET_COMPARISONS.map((preset) => {
            const active = isPresetActive(preset.tickers)
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => navigateWithTickers(preset.tickers)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded border px-2 py-1 font-mono text-[11px] transition',
                  active
                    ? 'border-terminal-emerald/50 bg-terminal-emerald/10 text-terminal-emerald'
                    : 'border-terminal-border bg-terminal-bg text-terminal-text-secondary hover:border-zinc-600 hover:text-terminal-text'
                )}
              >
                <span>{preset.label}</span>
                {preset.sandbox ? (
                  <span className="rounded bg-emerald-500/15 px-1 py-0.2 text-[9px] font-semibold uppercase tracking-wide text-emerald-400">
                    SANDBOX
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
      </div>

      {/* Missing tickers warning banner */}
      {missingTickers.length > 0 && !unconfigured ? (
        <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-terminal-amber" />
          <div>
            <span className="font-mono font-semibold text-terminal-amber">
              Bolag hittades inte:
            </span>{' '}
            <span className="font-mono">{missingTickers.join(', ')}</span>. Kontrollera att tickern
            är korrekt formaterad (t.ex. <code className="font-mono">VOLV-B</code>).
          </div>
        </div>
      ) : null}

      {/* Mixed currency notice */}
      {hasMixedCurrencies && metrics.length >= 2 ? (
        <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
          <div>
            Valda bolag rapporterar i olika valutor (
            <span className="font-mono font-semibold">{uniqueCurrencies.join(', ')}</span>).
            Belopp i tabellen markeras därför inte som bäst — endast nyckeltal, marginaler,
            procentandelar och antal jämförs direkt. Omsättningsgrafen indexeras till basår 100.
          </div>
        </div>
      ) : null}

      {metrics.length > 0 ? (
        <>
          {/* Side-by-side KPI Table */}
          <div className="mb-6 overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-terminal-border px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-terminal-text">
                  Nyckeltal — senaste årsrapport &amp; ägardata
                </h2>
                <p className="mt-0.5 font-mono text-[11px] text-terminal-muted">
                  Grönt värde markerar bästa jämförbara utfall per rad
                  {hasMixedCurrencies ? ' (ej absoluta belopp vid blandade valutor)' : ''}.
                </p>
              </div>
              <span className="font-mono text-[11px] text-terminal-muted">
                {metrics.length} bolag
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-terminal-border bg-terminal-bg/60">
                    <th className="w-48 px-4 py-3 font-mono text-[11px] font-medium uppercase tracking-wider text-terminal-muted">
                      Nyckeltal
                    </th>
                    {metrics.map((m) => (
                      <th key={m.ticker} className="px-4 py-3 text-right">
                        <Link
                          href={`/bolag/${encodeURIComponent(m.ticker)}`}
                          className="inline-flex items-center justify-end gap-1.5 font-mono text-xs font-semibold text-terminal-text transition hover:text-terminal-emerald"
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: m.color }}
                          />
                          <span>{m.ticker}</span>
                        </Link>
                        <div className="truncate font-normal text-[11px] text-terminal-muted">
                          {m.name}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-terminal-border-subtle">
                  {/* Lista */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 text-terminal-text-secondary">Lista</td>
                    {metrics.map((m) => (
                      <td
                        key={m.ticker}
                        className="px-4 py-2.5 text-right font-mono text-terminal-text-secondary"
                      >
                        {marketLabel(m.market)}
                      </td>
                    ))}
                  </tr>

                  {/* Sektor */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 text-terminal-text-secondary">Sektor</td>
                    {metrics.map((m) => (
                      <td
                        key={m.ticker}
                        className="px-4 py-2.5 text-right text-terminal-text-secondary"
                      >
                        {m.sector || '—'}
                      </td>
                    ))}
                  </tr>

                  {/* Senaste år */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 text-terminal-text-secondary">Senaste år</td>
                    {metrics.map((m) => (
                      <td
                        key={m.ticker}
                        className="px-4 py-2.5 text-right font-mono tabular-nums text-terminal-text"
                      >
                        {m.latestPeriod || '—'}
                      </td>
                    ))}
                  </tr>

                  {/* Valuta */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 text-terminal-text-secondary">Valuta</td>
                    {metrics.map((m) => (
                      <td
                        key={m.ticker}
                        className="px-4 py-2.5 text-right font-mono text-terminal-text-secondary"
                      >
                        {m.currency}
                      </td>
                    ))}
                  </tr>

                  {/* Omsättning */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 font-medium text-terminal-text">Omsättning</td>
                    {metrics.map((m, idx) => (
                      <td
                        key={m.ticker}
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums',
                          highlights.revenue.has(idx)
                            ? 'font-semibold text-emerald-400'
                            : 'text-terminal-text'
                        )}
                      >
                        {m.revenue !== null
                          ? `${formatCompactNumber(m.revenue, 1)} ${m.currency}`
                          : '—'}
                      </td>
                    ))}
                  </tr>

                  {/* Tillväxt YoY % */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 text-terminal-text-secondary">Tillväxt YoY %</td>
                    {metrics.map((m, idx) => (
                      <td
                        key={m.ticker}
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums',
                          highlights.revenueGrowthYoy.has(idx)
                            ? 'font-semibold text-emerald-400'
                            : 'text-terminal-text'
                        )}
                      >
                        {formatPercent(m.revenueGrowthYoy, { decimals: 1, signed: true })}
                      </td>
                    ))}
                  </tr>

                  {/* Rörelseresultat (EBIT) */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 font-medium text-terminal-text">
                      Rörelseresultat (EBIT)
                    </td>
                    {metrics.map((m, idx) => (
                      <td
                        key={m.ticker}
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums',
                          highlights.operatingIncome.has(idx)
                            ? 'font-semibold text-emerald-400'
                            : 'text-terminal-text'
                        )}
                      >
                        {m.operatingIncome !== null
                          ? `${formatCompactNumber(m.operatingIncome, 1)} ${m.currency}`
                          : '—'}
                      </td>
                    ))}
                  </tr>

                  {/* EBIT-marginal % */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 text-terminal-text-secondary">EBIT-marginal %</td>
                    {metrics.map((m, idx) => (
                      <td
                        key={m.ticker}
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums',
                          highlights.ebitMargin.has(idx)
                            ? 'font-semibold text-emerald-400'
                            : 'text-terminal-text'
                        )}
                      >
                        {formatPercent(m.ebitMargin, { decimals: 1 })}
                      </td>
                    ))}
                  </tr>

                  {/* Nettoresultat */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 font-medium text-terminal-text">Nettoresultat</td>
                    {metrics.map((m, idx) => (
                      <td
                        key={m.ticker}
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums',
                          highlights.netIncome.has(idx)
                            ? 'font-semibold text-emerald-400'
                            : 'text-terminal-text'
                        )}
                      >
                        {m.netIncome !== null
                          ? `${formatCompactNumber(m.netIncome, 1)} ${m.currency}`
                          : '—'}
                      </td>
                    ))}
                  </tr>

                  {/* Vinstmarginal % */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 text-terminal-text-secondary">Vinstmarginal %</td>
                    {metrics.map((m, idx) => (
                      <td
                        key={m.ticker}
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums',
                          highlights.netMargin.has(idx)
                            ? 'font-semibold text-emerald-400'
                            : 'text-terminal-text'
                        )}
                      >
                        {formatPercent(m.netMargin, { decimals: 1 })}
                      </td>
                    ))}
                  </tr>

                  {/* Operativt kassaflöde */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 text-terminal-text-secondary">
                      Operativt kassaflöde
                    </td>
                    {metrics.map((m, idx) => (
                      <td
                        key={m.ticker}
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums',
                          highlights.operatingCashFlow.has(idx)
                            ? 'font-semibold text-emerald-400'
                            : 'text-terminal-text'
                        )}
                      >
                        {m.operatingCashFlow !== null
                          ? `${formatCompactNumber(m.operatingCashFlow, 1)} ${m.currency}`
                          : '—'}
                      </td>
                    ))}
                  </tr>

                  {/* Fritt kassaflöde (FCF) */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 font-medium text-terminal-text">
                      Fritt kassaflöde (FCF)
                    </td>
                    {metrics.map((m, idx) => (
                      <td
                        key={m.ticker}
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums',
                          highlights.freeCashFlow.has(idx)
                            ? 'font-semibold text-emerald-400'
                            : 'text-terminal-text'
                        )}
                      >
                        {m.freeCashFlow !== null
                          ? `${formatCompactNumber(m.freeCashFlow, 1)} ${m.currency}`
                          : '—'}
                      </td>
                    ))}
                  </tr>

                  {/* FCF-marginal % */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 text-terminal-text-secondary">FCF-marginal %</td>
                    {metrics.map((m, idx) => (
                      <td
                        key={m.ticker}
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums',
                          highlights.fcfMargin.has(idx)
                            ? 'font-semibold text-emerald-400'
                            : 'text-terminal-text'
                        )}
                      >
                        {formatPercent(m.fcfMargin, { decimals: 1 })}
                      </td>
                    ))}
                  </tr>

                  {/* Soliditet (%) */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 text-terminal-text-secondary">Soliditet (%)</td>
                    {metrics.map((m, idx) => (
                      <td
                        key={m.ticker}
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums',
                          highlights.equityRatio.has(idx)
                            ? 'font-semibold text-emerald-400'
                            : 'text-terminal-text'
                        )}
                      >
                        {formatPercent(m.equityRatio, { decimals: 1 })}
                      </td>
                    ))}
                  </tr>

                  {/* Antal fonder */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 text-terminal-text-secondary">Antal fonder</td>
                    {metrics.map((m, idx) => (
                      <td
                        key={m.ticker}
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums',
                          highlights.fundCount.has(idx)
                            ? 'font-semibold text-emerald-400'
                            : 'text-terminal-text'
                        )}
                      >
                        {m.fundCount !== null ? formatNumber(m.fundCount, { decimals: 0 }) : '—'}
                      </td>
                    ))}
                  </tr>

                  {/* Aktiv blankning % */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 text-terminal-text-secondary">Aktiv blankning %</td>
                    {metrics.map((m, idx) => (
                      <td
                        key={m.ticker}
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums',
                          highlights.activeShortPct.has(idx)
                            ? 'font-semibold text-emerald-400'
                            : 'text-terminal-text'
                        )}
                      >
                        {formatPercent(m.activeShortPct, { decimals: 2 })}
                      </td>
                    ))}
                  </tr>

                  {/* Insynsköp / sälj */}
                  <tr className="hover:bg-terminal-hover/40">
                    <td className="px-4 py-2.5 text-terminal-text-secondary">Insynsköp / sälj</td>
                    {metrics.map((m, idx) => (
                      <td
                        key={m.ticker}
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums',
                          highlights.insiderBuys.has(idx)
                            ? 'font-semibold text-emerald-400'
                            : 'text-terminal-text'
                        )}
                      >
                        <span>{m.insiderBuys}</span>
                        <span className="text-terminal-muted"> / </span>
                        <span className="text-terminal-text-secondary">{m.insiderSells}</span>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* 3 Recharts Multi-Series Line Charts */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Chart 1: EBIT-marginal (%) */}
            <div className="rounded-lg border border-terminal-border bg-terminal-panel p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-terminal-text">EBIT-marginal (%)</h3>
                  <p className="font-mono text-[11px] text-terminal-muted">
                    Rörelsemarginal över rapporterade räkenskapsår
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {metrics.map((m) => (
                    <span
                      key={m.ticker}
                      className="inline-flex items-center gap-1 font-mono text-[10px] text-terminal-text-secondary"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: m.color }}
                      />
                      {m.ticker}
                    </span>
                  ))}
                </div>
              </div>
              <div className="h-64 w-full">
                {!mounted ? (
                  <div className="h-full w-full animate-pulse rounded bg-zinc-900/60" />
                ) : ebitMarginData.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded border border-dashed border-terminal-border font-mono text-xs text-terminal-muted">
                    Ingen EBIT-marginaldata tillgänglig
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={ebitMarginData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                      <CartesianGrid stroke="#27272a" strokeDasharray="3 3" vertical={false} />
                      <XAxis
                        dataKey="year"
                        tick={{ fill: '#71717a', fontSize: 11, fontFamily: 'monospace' }}
                        axisLine={{ stroke: '#27272a' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: '#71717a', fontSize: 11, fontFamily: 'monospace' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <ReferenceLine y={0} stroke="#3f3f46" strokeDasharray="2 2" />
                      <Tooltip
                        content={
                          <CompareTooltip
                            valueFormatter={(v) => formatPercent(v, { decimals: 1 })}
                          />
                        }
                      />
                      {metrics.map((m) => (
                        <Line
                          key={m.ticker}
                          type="monotone"
                          dataKey={m.ticker}
                          stroke={m.color}
                          strokeWidth={2}
                          dot={{ r: 3, fill: m.color, strokeWidth: 0 }}
                          activeDot={{ r: 5 }}
                          connectNulls={false}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Chart 2: FCF-marginal (%) */}
            <div className="rounded-lg border border-terminal-border bg-terminal-panel p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-terminal-text">FCF-marginal (%)</h3>
                  <p className="font-mono text-[11px] text-terminal-muted">
                    Fritt kassaflöde i procent av omsättning
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {metrics.map((m) => (
                    <span
                      key={m.ticker}
                      className="inline-flex items-center gap-1 font-mono text-[10px] text-terminal-text-secondary"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: m.color }}
                      />
                      {m.ticker}
                    </span>
                  ))}
                </div>
              </div>
              <div className="h-64 w-full">
                {!mounted ? (
                  <div className="h-full w-full animate-pulse rounded bg-zinc-900/60" />
                ) : fcfMarginData.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded border border-dashed border-terminal-border font-mono text-xs text-terminal-muted">
                    Ingen FCF-marginaldata tillgänglig
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={fcfMarginData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                      <CartesianGrid stroke="#27272a" strokeDasharray="3 3" vertical={false} />
                      <XAxis
                        dataKey="year"
                        tick={{ fill: '#71717a', fontSize: 11, fontFamily: 'monospace' }}
                        axisLine={{ stroke: '#27272a' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: '#71717a', fontSize: 11, fontFamily: 'monospace' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <ReferenceLine y={0} stroke="#3f3f46" strokeDasharray="2 2" />
                      <Tooltip
                        content={
                          <CompareTooltip
                            valueFormatter={(v) => formatPercent(v, { decimals: 1 })}
                          />
                        }
                      />
                      {metrics.map((m) => (
                        <Line
                          key={m.ticker}
                          type="monotone"
                          dataKey={m.ticker}
                          stroke={m.color}
                          strokeWidth={2}
                          dot={{ r: 3, fill: m.color, strokeWidth: 0 }}
                          activeDot={{ r: 5 }}
                          connectNulls={false}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Chart 3: Omsättning — Index (basår = 100) */}
            <div className="rounded-lg border border-terminal-border bg-terminal-panel p-4 lg:col-span-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-terminal-text">
                    Omsättning — Index (basår = 100)
                  </h3>
                  <p className="font-mono text-[11px] text-terminal-muted">
                    {commonBaseYear !== null
                      ? `Normaliserad till 100 för gemensamt basår ${commonBaseYear} — jämförbar oavsett valuta.`
                      : usedFallbackBase
                        ? 'Inget gemensamt basår hittades — varje bolag indexeras från sitt tidigaste rapporterade år.'
                        : 'Normaliserad omsättningstillväxt över räkenskapsår.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-3">
                  {metrics.map((m) => (
                    <span
                      key={m.ticker}
                      className="inline-flex items-center gap-1.5 font-mono text-[10px] text-terminal-text-secondary"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: m.color }}
                      />
                      <span>{m.ticker}</span>
                      {usedFallbackBase && perTickerBaseYear[m.ticker] ? (
                        <span className="text-terminal-muted">
                          (bas {perTickerBaseYear[m.ticker]})
                        </span>
                      ) : null}
                    </span>
                  ))}
                </div>
              </div>
              <div className="h-72 w-full">
                {!mounted ? (
                  <div className="h-full w-full animate-pulse rounded bg-zinc-900/60" />
                ) : revenueIndexData.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded border border-dashed border-terminal-border font-mono text-xs text-terminal-muted">
                    Ingen omsättningshistorik tillgänglig för indexering
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={revenueIndexData} margin={{ top: 8, right: 12, left: -4, bottom: 0 }}>
                      <CartesianGrid stroke="#27272a" strokeDasharray="3 3" vertical={false} />
                      <XAxis
                        dataKey="year"
                        tick={{ fill: '#71717a', fontSize: 11, fontFamily: 'monospace' }}
                        axisLine={{ stroke: '#27272a' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: '#71717a', fontSize: 11, fontFamily: 'monospace' }}
                        axisLine={false}
                        tickLine={false}
                        domain={['auto', 'auto']}
                      />
                      <ReferenceLine y={100} stroke="#52525b" strokeDasharray="4 4" />
                      <Tooltip
                        content={
                          <CompareTooltip
                            valueFormatter={(v) => formatNumber(v, { decimals: 1 })}
                            baseYearNote={usedFallbackBase ? perTickerBaseYear : undefined}
                          />
                        }
                      />
                      {metrics.map((m) => (
                        <Line
                          key={m.ticker}
                          type="monotone"
                          dataKey={m.ticker}
                          stroke={m.color}
                          strokeWidth={2}
                          dot={{ r: 3, fill: m.color, strokeWidth: 0 }}
                          activeDot={{ r: 5 }}
                          connectNulls={false}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>
        </>
      ) : !unconfigured ? (
        <div className="rounded-lg border border-terminal-border bg-terminal-panel p-8 text-center">
          <p className="font-mono text-xs text-terminal-muted">
            Inga bolag kunde laddas för den valda jämförelsen.
          </p>
          <button
            type="button"
            onClick={() => navigateWithTickers(['VOLV-B', 'SKF-B'])}
            className="mt-4 inline-flex items-center gap-1.5 rounded bg-terminal-emerald px-3 py-1.5 font-mono text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
          >
            Ladda VOLV-B vs SKF-B (Sandbox)
          </button>
        </div>
      ) : null}
    </div>
  )
}
