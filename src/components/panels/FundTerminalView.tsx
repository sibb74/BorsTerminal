'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import type {
  FundDetail,
  FundHoldingsResponse,
  FundNavResponse,
  ResponseMetaHeaders,
} from '@borsterminal/api-client'
import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  PieChart,
  Search,
  TrendingUp,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ApiInspectButton } from '@/components/inspector/ApiInspectorDrawer'
import { useByok } from '@/lib/byok-context'
import {
  borsapiUrl,
  formatDate,
  formatNumber,
  formatPercent,
  formatSEK,
  isSandboxFund,
  marketShortLabel,
  safeExternalUrl,
} from '@/lib/format'
import { cn } from '@/lib/utils'

export interface FundTerminalViewProps {
  fund: FundDetail
  holdings: FundHoldingsResponse | null
  nav: FundNavResponse | null
  metaHeaders: ResponseMetaHeaders | null
}

function NavTooltip({
  active,
  payload,
  currency,
}: {
  active?: boolean
  payload?: Array<{ value?: number; payload?: { date?: string } }>
  currency: string
}) {
  if (!active || !payload?.length) return null
  const pt = payload[0]
  return (
    <div className="rounded border border-terminal-border bg-zinc-950/95 px-3 py-2 font-mono text-xs shadow-xl">
      <p className="text-[11px] text-terminal-muted">{formatDate(pt.payload?.date)}</p>
      <p className="mt-0.5 font-semibold tabular-nums text-terminal-emerald">
        {formatNumber(pt.value, { decimals: 2 })} {currency}
      </p>
    </div>
  )
}

export function FundTerminalView({
  fund: initialFund,
  holdings,
  nav: initialNav,
  metaHeaders: initialMetaHeaders,
}: FundTerminalViewProps) {
  const byok = useByok()
  const isSandbox = isSandboxFund(initialFund.isin)

  const [fund, setFund] = useState<FundDetail>(initialFund)
  const [nav, setNav] = useState<FundNavResponse | null>(initialNav)
  const [metaHeaders, setMetaHeaders] = useState<ResponseMetaHeaders | null>(initialMetaHeaders)
  const [isUpgrading, setIsUpgrading] = useState(false)
  const [upgradedForKey, setUpgradedForKey] = useState<string | null>(null)
  const [upgradeError, setUpgradeError] = useState<string | null>(null)
  const [holdingSearch, setHoldingSearch] = useState('')
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    setFund(initialFund)
    setNav(initialNav)
    setMetaHeaders(initialMetaHeaders)
    setUpgradedForKey(null)
    setUpgradeError(null)
  }, [initialFund, initialNav, initialMetaHeaders])

  // BYOK live upgrade for non-sandbox funds
  useEffect(() => {
    if (!byok.isRealtime || !byok.apiKey || isSandbox) return
    const sig = `${initialFund.isin}:${byok.apiKey}`
    if (upgradedForKey === sig) return

    const client = byok.getClient()
    if (!client) return

    let cancelled = false
    setIsUpgrading(true)
    setUpgradeError(null)

    Promise.allSettled([
      client.getFund(initialFund.isin),
      client.getFundNav(initialFund.isin, { limit: 500, order: 'asc' }),
    ])
      .then(([fundRes, navRes]) => {
        if (cancelled) return
        let anyOk = false
        if (fundRes.status === 'fulfilled') {
          setFund(fundRes.value.data)
          byok.updateQuotaFromHeaders(fundRes.value.metaHeaders)
          setMetaHeaders(fundRes.value.metaHeaders)
          anyOk = true
        }
        if (navRes.status === 'fulfilled') {
          setNav(navRes.value.data)
          byok.updateQuotaFromHeaders(navRes.value.metaHeaders)
          anyOk = true
        }
        if (!anyOk) {
          setUpgradeError('Kunde inte hämta realtidsdata för fonden med din BYOK-nyckel.')
        }
        setUpgradedForKey(sig)
      })
      .finally(() => {
        if (!cancelled) setIsUpgrading(false)
      })

    return () => {
      cancelled = true
    }
  }, [byok, initialFund.isin, isSandbox, upgradedForKey])

  const isLiveRealtime = isSandbox || (byok.isRealtime && upgradedForKey === `${initialFund.isin}:${byok.apiKey}`)
  const cutoff = metaHeaders?.dataCutoff || fund.data_cutoff || nav?.meta?.data_cutoff || null

  const navSeries = useMemo(() => {
    const raw = nav?.data ?? []
    return [...raw]
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
      .map((pt) => ({
        date: pt.date,
        label: pt.date.slice(2, 10),
        nav: Number(pt.nav),
      }))
      .filter((pt) => Number.isFinite(pt.nav))
  }, [nav])

  const filteredHoldings = useMemo(() => {
    const list = holdings?.holdings ?? []
    const q = holdingSearch.trim().toLowerCase()
    const sorted = [...list].sort((a, b) => (Number(b.weight_percent) || 0) - (Number(a.weight_percent) || 0))
    if (!q) return sorted
    return sorted.filter(
      (h) =>
        (h.holding_name || '').toLowerCase().includes(q) ||
        (h.holding_isin || '').toLowerCase().includes(q) ||
        (h.companies?.ticker || '').toLowerCase().includes(q)
    )
  }, [holdings, holdingSearch])

  const maxWeight = useMemo(() => {
    const list = holdings?.holdings ?? []
    if (list.length === 0) return 10
    return Math.max(1, ...list.map((h) => Number(h.weight_percent) || 0))
  }, [holdings])

  const returnItems: { label: string; value: number | null }[] = [
    { label: '1 mån', value: fund.return_1m },
    { label: '3 mån', value: fund.return_3m },
    { label: '6 mån', value: fund.return_6m },
    { label: 'i år (YTD)', value: fund.return_ytd },
    { label: '1 år', value: fund.return_1y },
    { label: '3 år', value: fund.return_3y },
    { label: '5 år snitt', value: fund.return_5y_avg },
  ]

  const isPublicDelayed = !isSandbox && !isLiveRealtime

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Breadcrumb */}
      <nav aria-label="Brödsmulor" className="mb-4 flex items-center gap-2 font-mono text-xs text-terminal-muted">
        <Link href="/fonder" className="inline-flex items-center gap-1 transition hover:text-terminal-text">
          <ArrowLeft className="h-3.5 w-3.5" />
          Fonder
        </Link>
        <span>/</span>
        <span className="text-terminal-text-secondary">{fund.isin}</span>
      </nav>

      {/* Header */}
      <header className="rounded-lg border border-terminal-border bg-terminal-panel p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-terminal-text sm:text-3xl">
                {fund.name}
              </h1>
              <span className="rounded border border-terminal-border bg-zinc-900 px-2 py-0.5 font-mono text-xs font-semibold text-terminal-emerald">
                {fund.isin}
              </span>
              {!fund.is_active ? (
                <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-400">
                  INAKTIV
                </span>
              ) : null}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-xs text-terminal-text-secondary">
              <span>
                Förvaltare: <span className="text-zinc-200">{fund.manager_name}</span>
              </span>
              {fund.category ? (
                <span>
                  Kategori: <span className="text-zinc-200">{fund.category}</span>
                </span>
              ) : null}
              {fund.benchmark_index ? (
                <span>
                  Jämförelseindex: <span className="text-zinc-200">{fund.benchmark_index}</span>
                </span>
              ) : null}
              <span>
                Valuta: <span className="text-zinc-200">{fund.currency}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {safeExternalUrl(fund.kid_url) ? (
              <a
                href={safeExternalUrl(fund.kid_url)!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded border border-terminal-border bg-zinc-900 px-3 py-1.5 font-mono text-xs font-medium text-zinc-200 transition hover:border-terminal-emerald/50 hover:text-terminal-emerald"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>KID / PRIIP (PDF)</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null}
            <ApiInspectButton
              endpoint={`/api/v1/funds/${encodeURIComponent(fund.isin)}`}
              title={`${fund.name} — Fonddata`}
              mcpToolName="get_fund"
              data={fund}
              metaHeaders={metaHeaders}
              size="sm"
              label="Inspektera API"
            />
          </div>
        </div>

        {/* Data freshness strip */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-terminal-border pt-3.5">
          {isSandbox ? (
            <div className="inline-flex items-center gap-2 rounded border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              SANDBOX · 100 % REALTID · 0 KVOT
            </div>
          ) : byok.isRealtime ? (
            <div className="inline-flex items-center gap-2 rounded border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-400">
              {isUpgrading ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              )}
              BYOK · REALTID ({(byok.tier || 'PRO').toUpperCase()})
              {isUpgrading ? ' · Uppdaterar...' : isLiveRealtime ? ' · Synkad' : ''}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-amber-400">
                <AlertTriangle className="h-3 w-3" />
                30 DAGARS FÖRDRÖJNING{cutoff ? ` (t.o.m. ${formatDate(cutoff)})` : ''}
              </span>
              <button
                type="button"
                onClick={byok.openModal}
                className="inline-flex items-center gap-1.5 rounded border border-amber-500/40 bg-zinc-900 px-2.5 py-1 font-mono text-[11px] font-medium text-amber-300 transition hover:border-amber-400 hover:bg-zinc-800"
              >
                <KeyRound className="h-3 w-3" />
                Lås upp realtid
              </button>
            </div>
          )}

          {upgradeError ? <span className="font-mono text-[11px] text-rose-400">{upgradeError}</span> : null}
        </div>
      </header>

      {/* Key metrics grid */}
      <section className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <MetricCard
          label="Senaste NAV"
          value={fund.latest_nav !== null ? `${formatNumber(fund.latest_nav, { decimals: 2 })} ${fund.currency}` : '—'}
          sub={fund.latest_nav_date ? formatDate(fund.latest_nav_date) : undefined}
          locked={isPublicDelayed && fund.latest_nav === null}
          onUnlock={byok.openModal}
        />
        <MetricCard
          label="Total avgift"
          value={fund.total_fee_percent !== null ? formatPercent(fund.total_fee_percent, { decimals: 2 }) : '—'}
        />
        <MetricCard
          label="Förvaltningsavgift"
          value={fund.mgmt_fee_percent !== null ? formatPercent(fund.mgmt_fee_percent, { decimals: 2 }) : '—'}
        />
        <MetricCard
          label="Fondförmögenhet"
          value={fund.aum_sek !== null ? formatSEK(fund.aum_sek, { compact: true }) : '—'}
        />
        <MetricCard
          label="Std-avvikelse 24m"
          value={fund.std_dev_24m !== null ? formatPercent(fund.std_dev_24m, { decimals: 2 }) : '—'}
        />
        <MetricCard
          label="Aktiv risk"
          value={fund.active_risk !== null ? formatPercent(fund.active_risk, { decimals: 2 }) : '—'}
        />
      </section>

      {/* Return metrics */}
      <section className="mt-4 rounded-lg border border-terminal-border bg-terminal-panel p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-terminal-text">
            <TrendingUp className="h-4 w-4 text-terminal-emerald" />
            Avkastning
          </h2>
          {isPublicDelayed && returnItems.some((i) => i.value === null) ? (
            <button
              type="button"
              onClick={byok.openModal}
              className="inline-flex items-center gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300 transition hover:bg-amber-500/20"
            >
              <Lock className="h-2.5 w-2.5" />
              Lås upp med BYOK
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {returnItems.map((item) => (
            <div
              key={item.label}
              className="rounded border border-terminal-border-subtle bg-zinc-950/60 p-3"
            >
              <p className="font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                {item.label}
              </p>
              {item.value !== null ? (
                <p
                  className={cn(
                    'mt-1 font-mono text-base font-semibold tabular-nums',
                    item.value > 0
                      ? 'text-emerald-400'
                      : item.value < 0
                        ? 'text-rose-400'
                        : 'text-zinc-200'
                  )}
                >
                  {formatPercent(item.value, { decimals: 2, signed: true })}
                </p>
              ) : isPublicDelayed ? (
                <button
                  type="button"
                  onClick={byok.openModal}
                  className="mt-1.5 inline-flex items-center gap-1 font-mono text-[11px] text-amber-400 hover:underline"
                >
                  <Lock className="h-3 w-3" />
                  Lås upp
                </button>
              ) : (
                <p className="mt-1 font-mono text-base text-zinc-600">—</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* NAV Chart */}
      <section className="mt-5 rounded-lg border border-terminal-border bg-terminal-panel p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-terminal-text">NAV-utveckling</h2>
            <p className="font-mono text-[11px] text-terminal-muted">
              {navSeries.length > 0
                ? `${formatDate(navSeries[0].date)} — ${formatDate(navSeries[navSeries.length - 1].date)} · ${navSeries.length} datapunkter`
                : 'Ingen NAV-historik tillgänglig'}
            </p>
          </div>
          <ApiInspectButton
            endpoint={`/api/v1/funds/${encodeURIComponent(fund.isin)}/nav?limit=500&order=asc`}
            title={`${fund.name} — NAV-historik`}
            mcpToolName="get_fund_nav"
            data={nav ? { ...nav, data: nav.data.slice(-20) } : null}
            metaHeaders={metaHeaders}
            size="sm"
          />
        </div>

        {navSeries.length === 0 ? (
          <div className="flex h-48 items-center justify-center rounded border border-dashed border-zinc-800 font-mono text-xs text-terminal-muted">
            Ingen NAV-historik att visa för denna fond.
          </div>
        ) : (
          <div className="h-72 w-full">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={navSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="navFillEmerald" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#27272a" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke="#71717a"
                    tick={{ fill: '#a1a1aa', fontSize: 11, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: '#27272a' }}
                    minTickGap={32}
                  />
                  <YAxis
                    stroke="#71717a"
                    tick={{ fill: '#a1a1aa', fontSize: 11, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={false}
                    width={58}
                    domain={['auto', 'auto']}
                    tickFormatter={(v: number) => formatNumber(v, { decimals: 0 })}
                  />
                  <Tooltip content={<NavTooltip currency={fund.currency} />} />
                  <Area
                    type="monotone"
                    dataKey="nav"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="url(#navFillEmerald)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full animate-pulse rounded bg-zinc-900/60" />
            )}
          </div>
        )}
      </section>

      {/* Holdings Table */}
      <section className="mt-5 overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-terminal-border px-4 py-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-terminal-text">
              <PieChart className="h-4 w-4 text-terminal-emerald" />
              Fondinnehav ({holdings?.holdings?.length ?? 0})
            </h2>
            <p className="font-mono text-[11px] text-terminal-muted">
              Rapportdatum: {formatDate(holdings?.report_date || fund.holdings_report_date)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-terminal-muted" />
              <input
                type="search"
                value={holdingSearch}
                onChange={(e) => setHoldingSearch(e.target.value)}
                placeholder="Filtrera innehav..."
                className="w-44 rounded border border-terminal-border bg-zinc-950 py-1 pl-8 pr-2.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-terminal-emerald focus:outline-none sm:w-52"
              />
            </div>
            <ApiInspectButton
              endpoint={`/api/v1/funds/${encodeURIComponent(fund.isin)}/holdings`}
              title={`${fund.name} — Innehav`}
              mcpToolName="get_fund_holdings"
              data={holdings}
              metaHeaders={metaHeaders}
              size="sm"
            />
          </div>
        </div>

        {filteredHoldings.length === 0 ? (
          <div className="p-8 text-center font-mono text-xs text-terminal-muted">
            {holdings?.holdings?.length ? 'Inga innehav matchar filtret.' : 'Inga rapporterade innehav tillgängliga.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-terminal-border bg-zinc-950/60 font-mono text-[11px] text-terminal-muted">
                  <th className="w-10 px-3 py-2.5 text-right font-medium">#</th>
                  <th className="px-3 py-2.5 font-medium">Innehav</th>
                  <th className="px-3 py-2.5 font-medium">Ticker / Lista</th>
                  <th className="px-3 py-2.5 font-medium">ISIN</th>
                  <th className="w-56 px-3.5 py-2.5 text-right font-medium">Vikt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-terminal-border-subtle">
                {filteredHoldings.map((h, idx) => {
                  const pct = Number(h.weight_percent) || 0
                  const barWidth = Math.min(100, Math.max(2, (pct / maxWeight) * 100))
                  const ticker = h.companies?.ticker || null
                  return (
                    <tr key={h.id} className="transition hover:bg-terminal-hover">
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-terminal-muted">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        {ticker ? (
                          <Link
                            href={`/bolag/${encodeURIComponent(ticker)}`}
                            className="font-medium text-zinc-100 transition hover:text-terminal-emerald"
                          >
                            {h.holding_name}
                          </Link>
                        ) : (
                          <span className="text-zinc-200">{h.holding_name}</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono">
                        {ticker ? (
                          <Link
                            href={`/bolag/${encodeURIComponent(ticker)}`}
                            className="inline-flex items-center gap-1.5 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-medium text-emerald-400 transition hover:bg-emerald-500/20"
                          >
                            <span>{ticker}</span>
                            {h.companies?.market ? (
                              <span className="text-[10px] text-emerald-300/70">
                                {marketShortLabel(h.companies.market)}
                              </span>
                            ) : null}
                          </Link>
                        ) : (
                          <span className="text-terminal-muted">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-terminal-text-secondary">
                        {h.holding_isin || h.companies?.isin || '—'}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="flex items-center justify-end gap-2.5">
                          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-zinc-800">
                            <div
                              className="h-full rounded-full bg-terminal-emerald"
                              style={{ width: `${barWidth}%` }}
                            />
                          </div>
                          <span className="w-16 text-right font-mono font-medium tabular-nums text-zinc-100">
                            {formatPercent(pct, { decimals: 2 })}
                          </span>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-terminal-border pt-4 font-mono text-[11px] text-terminal-muted">
        <span>Fonddata, NAV och innehav drivs av BörsAPI (Finansinspektionen-källor).</span>
        <a
          href={borsapiUrl('/', 'fund_footer', 'borsterminal')}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-terminal-emerald hover:underline"
        >
          borsapi.se <ExternalLink className="h-3 w-3" />
        </a>
      </footer>
    </div>
  )
}

function MetricCard({
  label,
  value,
  sub,
  locked,
  onUnlock,
}: {
  label: string
  value: string
  sub?: string
  locked?: boolean
  onUnlock?: () => void
}) {
  return (
    <div className="rounded-lg border border-terminal-border bg-terminal-panel p-3.5">
      <p className="font-mono text-[10px] uppercase tracking-wider text-terminal-muted">{label}</p>
      {locked ? (
        <button
          type="button"
          onClick={onUnlock}
          className="mt-1.5 inline-flex items-center gap-1 font-mono text-xs font-medium text-amber-400 hover:underline"
        >
          <Lock className="h-3 w-3" />
          Lås upp med BYOK
        </button>
      ) : (
        <p className="mt-1 font-mono text-base font-semibold tabular-nums text-terminal-text">
          {value}
        </p>
      )}
      {sub ? <p className="mt-0.5 font-mono text-[10px] text-terminal-muted">{sub}</p> : null}
    </div>
  )
}
