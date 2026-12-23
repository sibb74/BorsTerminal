'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  DEFAULT_BORSAPI_BASE_URL,
  type CompanyCalendarEvent,
  type CompanyCalendarResponse,
  type CompanyDetail,
  type CompanyFundOwnershipResponse,
  type CompanyShortPositionsResponse,
  type FinancialReport,
  type InsiderTransactionsResponse,
  type ResponseMetaHeaders,
} from '@borsterminal/api-client'
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Calendar,
  Download,
  ExternalLink,
  FileText,
  GitCompareArrows,
  KeyRound,
  Loader2,
  Lock,
  PieChart,
  RefreshCw,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ApiInspectButton } from '@/components/inspector/ApiInspectorDrawer'
import { useByok } from '@/lib/byok-context'
import {
  borsapiUrl,
  formatCompactNumber,
  formatDate,
  formatNumber,
  formatPercent,
  formatSEK,
  isSandboxCompany,
  marketLabel,
  safeExternalUrl,
} from '@/lib/format'
import { cn } from '@/lib/utils'

export interface CompanyTerminalViewProps {
  company: CompanyDetail
  annualReports: FinancialReport[]
  quarterReports: FinancialReport[]
  fundOwnership: CompanyFundOwnershipResponse | null
  insiders: InsiderTransactionsResponse | null
  shorts: CompanyShortPositionsResponse | null
  calendar: CompanyCalendarResponse | null
  metaHeaders: ResponseMetaHeaders | null
  unconfigured?: boolean
}

type TerminalTab = 'reports' | 'ownership' | 'insiders' | 'shorts' | 'calendar'
type PeriodToggle = 'quarter' | 'year'

const TABS: { id: TerminalTab; keyNum: string; label: string }[] = [
  { id: 'reports', keyNum: '1', label: 'Rapporter' },
  { id: 'ownership', keyNum: '2', label: 'Fondägande' },
  { id: 'insiders', keyNum: '3', label: 'Insynshandel' },
  { id: 'shorts', keyNum: '4', label: 'Blankning' },
  { id: 'calendar', keyNum: '5', label: 'Kalender' },
]

interface StatementRowDef {
  key: keyof FinancialReport
  label: string
  emphasize?: boolean
  perShare?: boolean
  section: 'RR' | 'BR' | 'KA'
}

const STATEMENT_ROWS: StatementRowDef[] = [
  // Resultaträkning (RR)
  { section: 'RR', key: 'revenue', label: 'Nettoomsättning', emphasize: true },
  { section: 'RR', key: 'gross_profit', label: 'Bruttoresultat' },
  { section: 'RR', key: 'ebitda', label: 'EBITDA' },
  { section: 'RR', key: 'operating_income', label: 'Rörelseresultat (EBIT)', emphasize: true },
  { section: 'RR', key: 'adjusted_operating_income', label: 'Justerat EBIT' },
  { section: 'RR', key: 'financial_items', label: 'Finansnetto' },
  { section: 'RR', key: 'pre_tax_income', label: 'Resultat före skatt' },
  { section: 'RR', key: 'tax', label: 'Skatt' },
  { section: 'RR', key: 'net_income', label: 'Nettoresultat', emphasize: true },
  { section: 'RR', key: 'eps', label: 'Vinst per aktie (EPS)', perShare: true },
  { section: 'RR', key: 'dividends_per_share', label: 'Utdelning per aktie', perShare: true },

  // Balansräkning (BR)
  { section: 'BR', key: 'goodwill', label: 'Goodwill' },
  { section: 'BR', key: 'intangible_assets', label: 'Immateriella tillgångar' },
  { section: 'BR', key: 'property_plant_equipment', label: 'Materiella anläggningstillgångar' },
  { section: 'BR', key: 'total_non_current_assets', label: 'Anläggningstillgångar' },
  { section: 'BR', key: 'inventory', label: 'Varulager' },
  { section: 'BR', key: 'accounts_receivable', label: 'Kundfordringar' },
  { section: 'BR', key: 'cash_and_equivalents', label: 'Likvida medel', emphasize: true },
  { section: 'BR', key: 'total_current_assets', label: 'Omsättningstillgångar' },
  { section: 'BR', key: 'total_assets', label: 'Summa tillgångar', emphasize: true },
  { section: 'BR', key: 'total_equity', label: 'Eget kapital', emphasize: true },
  { section: 'BR', key: 'long_term_debt', label: 'Långfristiga räntebärande skulder' },
  { section: 'BR', key: 'short_term_debt', label: 'Kortfristiga räntebärande skulder' },
  { section: 'BR', key: 'total_non_current_liabilities', label: 'Långfristiga skulder' },
  { section: 'BR', key: 'total_current_liabilities', label: 'Kortfristiga skulder' },
  { section: 'BR', key: 'total_liabilities', label: 'Summa skulder' },

  // Kassaflöde (KA)
  { section: 'KA', key: 'operating_cash_flow', label: 'Operativt kassaflöde', emphasize: true },
  { section: 'KA', key: 'capex', label: 'Investeringar (CAPEX)' },
  { section: 'KA', key: 'investing_cash_flow', label: 'Investeringsverksamheten' },
  { section: 'KA', key: 'dividends_paid', label: 'Utbetald utdelning' },
  { section: 'KA', key: 'financing_cash_flow', label: 'Finansieringsverksamheten' },
  { section: 'KA', key: 'net_cash_flow', label: 'Periodens kassaflöde' },
  { section: 'KA', key: 'free_cash_flow', label: 'Fritt kassaflöde (FCF)', emphasize: true },
]

const SECTION_TITLES: Record<'RR' | 'BR' | 'KA', string> = {
  RR: 'Resultaträkning (RR)',
  BR: 'Balansräkning (BR)',
  KA: 'Kassaflödesanalys (KA)',
}

function getNumericField(report: FinancialReport, key: keyof FinancialReport): number | null {
  const raw = report[key]
  if (raw === null || raw === undefined) return null
  const num = Number(raw)
  return Number.isFinite(num) ? num : null
}

function formatReportValue(val: number | null, perShare?: boolean): string {
  if (val === null) return '—'
  if (perShare) return formatNumber(val, { decimals: 2 })
  return formatCompactNumber(val, 1)
}

function sortReportsDesc(reports: FinancialReport[]): FinancialReport[] {
  return [...reports].sort((a, b) => {
    const pCmp = (b.period || '').localeCompare(a.period || '')
    if (pCmp !== 0) return pCmp
    return (b.report_date || '').localeCompare(a.report_date || '')
  })
}

function formatShortPeriod(period: string | null | undefined): string {
  if (!period) return '—'
  return period.replace(/^20(\d{2})/, '$1')
}

function eventTypeLabel(eventType: string): { label: string; className: string } {
  const t = eventType.toUpperCase()
  if (t.includes('Q1') || t.includes('Q2') || t.includes('Q3') || t.includes('Q4') || t.includes('QUARTER') || t.includes('INTERIM') || t.includes('DELÅR')) {
    return { label: eventType.replace(/_/g, ' '), className: 'border-terminal-emerald/30 bg-terminal-emerald/10 text-terminal-emerald' }
  }
  if (t.includes('ANNUAL') || t.includes('YEAR') || t.includes('ÅR')) {
    return { label: 'Årsrapport', className: 'border-sky-500/30 bg-sky-500/10 text-sky-400' }
  }
  if (t.includes('DIVIDEND') || t.includes('UTDELNING') || t.includes('EX_DATE')) {
    return { label: 'Utdelning', className: 'border-amber-500/30 bg-amber-500/10 text-amber-400' }
  }
  if (t.includes('AGM') || t.includes('STÄMMA')) {
    return { label: 'Bolagsstämma', className: 'border-zinc-700 bg-zinc-800/80 text-zinc-200' }
  }
  return { label: eventType.replace(/_/g, ' '), className: 'border-zinc-700 bg-zinc-800/60 text-zinc-300' }
}

function transactionTypeBadge(txType: string): { label: string; className: string } {
  const t = txType.toUpperCase()
  if (t === 'BUY' || t === 'KÖP' || t === 'ACQUISITION') {
    return { label: 'KÖP', className: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400' }
  }
  if (t === 'SELL' || t === 'SÄLJ' || t === 'DISPOSAL') {
    return { label: 'SÄLJ', className: 'border-rose-500/30 bg-rose-500/15 text-rose-400' }
  }
  if (t === 'GRANT') {
    return { label: 'TILLDELNING', className: 'border-amber-500/30 bg-amber-500/15 text-amber-400' }
  }
  if (t === 'EXERCISE') {
    return { label: 'LÖSEN', className: 'border-sky-500/30 bg-sky-500/15 text-sky-400' }
  }
  return { label: t || 'ÖVRIGT', className: 'border-zinc-700 bg-zinc-800 text-zinc-300' }
}

function ChartTooltip({
  active,
  payload,
  label,
  currency,
}: {
  active?: boolean
  payload?: Array<{ name?: string; value?: number; color?: string }>
  label?: string
  currency: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded border border-terminal-border bg-zinc-950/95 px-3 py-2 font-mono text-xs shadow-xl">
      <p className="mb-1.5 font-semibold text-zinc-200">{label}</p>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.name}-${idx}`} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-zinc-400">
              <span
                className="inline-block h-2 w-2 rounded-sm"
                style={{ backgroundColor: entry.color || '#10b981' }}
              />
              {entry.name}
            </span>
            <span className="tabular-nums text-zinc-100">
              {typeof entry.value === 'number'
                ? `${formatCompactNumber(entry.value, 1)} ${currency}`
                : '—'}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function pickDefaultPeriod(quarter: FinancialReport[], annual: FinancialReport[]): PeriodToggle {
  if (annual.length > 0) return 'year'
  if (quarter.length > 0) return 'quarter'
  return 'year'
}

function pickDefaultTab(
  annual: FinancialReport[],
  quarter: FinancialReport[],
  ownership: CompanyFundOwnershipResponse | null,
  insiders: InsiderTransactionsResponse | null,
  shorts: CompanyShortPositionsResponse | null,
  calendar: CompanyCalendarResponse | null
): TerminalTab {
  if (annual.length > 0 || quarter.length > 0) return 'reports'
  if ((ownership?.data?.length ?? 0) > 0) return 'ownership'
  if ((insiders?.data?.length ?? 0) > 0) return 'insiders'
  if ((shorts?.data?.length ?? 0) > 0) return 'shorts'
  if ((calendar?.data?.length ?? 0) > 0) return 'calendar'
  return 'reports'
}

export function CompanyTerminalView({
  company,
  annualReports: initialAnnual,
  quarterReports: initialQuarter,
  fundOwnership: initialOwnership,
  insiders: initialInsiders,
  shorts: initialShorts,
  calendar: initialCalendar,
  metaHeaders: initialMetaHeaders,
  unconfigured,
}: CompanyTerminalViewProps) {
  const byok = useByok()
  const identifier = company.ticker || company.isin || company.id
  const isSandbox = isSandboxCompany(company.ticker) || isSandboxCompany(company.isin) || isSandboxCompany(company.id)

  const [activeTab, setActiveTab] = useState<TerminalTab>(() =>
    pickDefaultTab(initialAnnual, initialQuarter, initialOwnership, initialInsiders, initialShorts, initialCalendar)
  )
  const [periodMode, setPeriodMode] = useState<PeriodToggle>(() =>
    pickDefaultPeriod(initialQuarter, initialAnnual)
  )
  const [mounted, setMounted] = useState(false)

  const [annualReports, setAnnualReports] = useState<FinancialReport[]>(initialAnnual)
  const [quarterReports, setQuarterReports] = useState<FinancialReport[]>(initialQuarter)
  const [fundOwnership, setFundOwnership] = useState<CompanyFundOwnershipResponse | null>(initialOwnership)
  const [insiders, setInsiders] = useState<InsiderTransactionsResponse | null>(initialInsiders)
  const [shorts, setShorts] = useState<CompanyShortPositionsResponse | null>(initialShorts)
  const [calendar, setCalendar] = useState<CompanyCalendarResponse | null>(initialCalendar)
  const [metaHeaders, setMetaHeaders] = useState<ResponseMetaHeaders | null>(initialMetaHeaders)

  const [isUpgrading, setIsUpgrading] = useState(false)
  const [upgradedForKey, setUpgradedForKey] = useState<string | null>(null)
  const [upgradeError, setUpgradeError] = useState<string | null>(null)

  const [insiderFilter, setInsiderFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL')
  const [shortFilter, setShortFilter] = useState<'ALL' | 'ACTIVE'>('ALL')

  const [isExporting, setIsExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Reset state if route changes to a different company
  useEffect(() => {
    setAnnualReports(initialAnnual)
    setQuarterReports(initialQuarter)
    setFundOwnership(initialOwnership)
    setInsiders(initialInsiders)
    setShorts(initialShorts)
    setCalendar(initialCalendar)
    setMetaHeaders(initialMetaHeaders)
    setActiveTab(
      pickDefaultTab(initialAnnual, initialQuarter, initialOwnership, initialInsiders, initialShorts, initialCalendar)
    )
    setPeriodMode(pickDefaultPeriod(initialQuarter, initialAnnual))
    setUpgradedForKey(null)
    setUpgradeError(null)
  }, [
    identifier,
    initialAnnual,
    initialQuarter,
    initialOwnership,
    initialInsiders,
    initialShorts,
    initialCalendar,
    initialMetaHeaders,
  ])

  // Keyboard shortcuts 1-5 to switch tabs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target) {
        const tag = target.tagName.toLowerCase()
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable) {
          return
        }
      }
      const match = TABS.find((t) => t.keyNum === e.key)
      if (match) {
        setActiveTab(match.id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // BYOK live real-time upgrade
  useEffect(() => {
    if (!byok.isRealtime || !byok.apiKey || isSandbox) return
    const tokenSignature = `${identifier}:${byok.apiKey}`
    if (upgradedForKey === tokenSignature) return

    const client = byok.getClient()
    if (!client) return

    let cancelled = false
    setIsUpgrading(true)
    setUpgradeError(null)

    Promise.allSettled([
      client.getCompanyReports(identifier, {
        period_type: 'year',
        merge: true,
        limit: 20,
        sort: 'period',
        order: 'desc',
      }),
      client.getCompanyReports(identifier, {
        period_type: 'quarter',
        merge: true,
        limit: 24,
        sort: 'period',
        order: 'desc',
      }),
      client.getCompanyFundOwnership(identifier, { limit: 100, order: 'desc' }),
      client.getCompanyInsiderTransactions(identifier, { limit: 100 }),
      client.getCompanyShortPositions(identifier, { limit: 100 }),
      client.getCompanyCalendar(identifier, { status: 'all', order: 'asc' }),
    ])
      .then((results) => {
        if (cancelled) return
        const [yrRes, qRes, ownRes, insRes, shRes, calRes] = results
        let anySucceeded = false

        if (yrRes.status === 'fulfilled') {
          setAnnualReports(yrRes.value.data.data || [])
          byok.updateQuotaFromHeaders(yrRes.value.metaHeaders)
          setMetaHeaders(yrRes.value.metaHeaders)
          anySucceeded = true
        }
        if (qRes.status === 'fulfilled') {
          setQuarterReports(qRes.value.data.data || [])
          byok.updateQuotaFromHeaders(qRes.value.metaHeaders)
          if (!anySucceeded) setMetaHeaders(qRes.value.metaHeaders)
          anySucceeded = true
        }
        if (ownRes.status === 'fulfilled') {
          setFundOwnership(ownRes.value.data)
          byok.updateQuotaFromHeaders(ownRes.value.metaHeaders)
          anySucceeded = true
        }
        if (insRes.status === 'fulfilled') {
          setInsiders(insRes.value.data)
          byok.updateQuotaFromHeaders(insRes.value.metaHeaders)
          anySucceeded = true
        }
        if (shRes.status === 'fulfilled') {
          setShorts(shRes.value.data)
          byok.updateQuotaFromHeaders(shRes.value.metaHeaders)
          anySucceeded = true
        }
        if (calRes.status === 'fulfilled') {
          setCalendar(calRes.value.data)
          byok.updateQuotaFromHeaders(calRes.value.metaHeaders)
          anySucceeded = true
        }

        if (!anySucceeded) {
          setUpgradeError('Kunde inte hämta realtidsdata med din BYOK-nyckel.')
        }
        setUpgradedForKey(tokenSignature)
      })
      .finally(() => {
        if (!cancelled) setIsUpgrading(false)
      })

    return () => {
      cancelled = true
    }
  }, [byok, identifier, isSandbox, upgradedForKey])

  const reports = useMemo(() => {
    const src = periodMode === 'year' ? annualReports : quarterReports
    return sortReportsDesc(src)
  }, [periodMode, annualReports, quarterReports])

  const tableReports = useMemo(() => reports.slice(0, 10), [reports])
  const latestReport = reports[0] ?? null
  const reportCurrency = latestReport?.currency || (company.country === 'US' ? 'USD' : 'SEK')

  const chartData = useMemo(() => {
    return [...reports]
      .slice(0, periodMode === 'year' ? 10 : 12)
      .reverse()
      .map((r) => ({
        period: formatShortPeriod(r.period),
        fullPeriod: r.period,
        revenue: getNumericField(r, 'revenue'),
        ebit: getNumericField(r, 'operating_income'),
        fcf: getNumericField(r, 'free_cash_flow'),
        ocf: getNumericField(r, 'operating_cash_flow'),
      }))
  }, [reports, periodMode])

  const latestMargin = useMemo(() => {
    if (!latestReport) return null
    const rev = getNumericField(latestReport, 'revenue')
    const ebit = getNumericField(latestReport, 'operating_income')
    if (rev === null || ebit === null || rev === 0) return null
    return (ebit / rev) * 100
  }, [latestReport])

  const filteredInsiders = useMemo(() => {
    const list = insiders?.data ?? []
    if (insiderFilter === 'ALL') return list
    return list.filter((tx) => {
      const t = (tx.transaction_type || '').toUpperCase()
      if (insiderFilter === 'BUY') return t === 'BUY' || t === 'KÖP' || t === 'ACQUISITION'
      return t === 'SELL' || t === 'SÄLJ' || t === 'DISPOSAL'
    })
  }, [insiders, insiderFilter])

  const filteredShorts = useMemo(() => {
    const list = shorts?.data ?? []
    if (shortFilter === 'ALL') return list
    return list.filter((p) => p.is_active)
  }, [shorts, shortFilter])

  const totalActiveShortPct = useMemo(() => {
    return (shorts?.data ?? [])
      .filter((p) => p.is_active)
      .reduce((acc, p) => acc + (Number(p.percentage) || 0), 0)
  }, [shorts])

  const { upcomingEvents, pastEvents } = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10)
    const all: CompanyCalendarEvent[] = calendar?.data ?? []
    const upcoming: CompanyCalendarEvent[] = []
    const past: CompanyCalendarEvent[] = []
    for (const ev of all) {
      if ((ev.event_date || '').slice(0, 10) >= today) upcoming.push(ev)
      else past.push(ev)
    }
    upcoming.sort((a, b) => (a.event_date || '').localeCompare(b.event_date || ''))
    past.sort((a, b) => (b.event_date || '').localeCompare(a.event_date || ''))
    return { upcomingEvents: upcoming, pastEvents: past }
  }, [calendar])

  const isLiveRealtime = isSandbox || (byok.isRealtime && upgradedForKey === `${identifier}:${byok.apiKey}`)
  const cutoff =
    metaHeaders?.dataCutoff ||
    insiders?.meta?.data_cutoff ||
    shorts?.meta?.data_cutoff ||
    fundOwnership?.meta?.data_cutoff ||
    null

  const canExportCsv = isSandbox || byok.isRealtime

  const handleExportCsv = useCallback(async () => {
    if (!canExportCsv) {
      byok.openModal()
      return
    }

    setIsExporting(true)
    setExportError(null)
    try {
      const baseUrl = (process.env.NEXT_PUBLIC_BORSAPI_BASE_URL || DEFAULT_BORSAPI_BASE_URL).replace(/\/+$/, '')
      const url = `${baseUrl}/api/v1/companies/${encodeURIComponent(identifier)}/reports/export?period_type=${periodMode}`
      const headers: HeadersInit = { Accept: 'text/csv' }
      if (byok.apiKey) {
        headers.Authorization = `Bearer ${byok.apiKey}`
      }
      const res = await fetch(url, { headers })
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setExportError('CSV-export kräver Sandbox-bolag eller aktiv BYOK Hobby/Pro-nyckel.')
          return
        }
        throw new Error(`HTTP ${res.status}`)
      }
      const blob = await res.blob()
      const downloadUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = downloadUrl
      a.download = `${identifier}-${periodMode === 'year' ? 'helar' : 'kvartal'}.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(downloadUrl)
    } catch {
      setExportError('Kunde inte exportera CSV från BörsAPI just nu.')
    } finally {
      setIsExporting(false)
    }
  }, [canExportCsv, byok, identifier, periodMode])

  const reportsEndpoint = `/api/v1/companies/${encodeURIComponent(identifier)}/reports?period_type=${periodMode}&merge=true&limit=${periodMode === 'year' ? 20 : 24}&sort=period&order=desc`
  const ownershipEndpoint = `/api/v1/companies/${encodeURIComponent(identifier)}/fund-ownership?limit=100&order=desc`
  const insidersEndpoint = `/api/v1/companies/${encodeURIComponent(identifier)}/insider-transactions?limit=100`
  const shortsEndpoint = `/api/v1/companies/${encodeURIComponent(identifier)}/short-positions?limit=100`
  const calendarEndpoint = `/api/v1/companies/${encodeURIComponent(identifier)}/calendar?status=all&order=asc`

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Breadcrumb */}
      <nav aria-label="Brödsmulor" className="mb-4 flex items-center gap-2 font-mono text-xs text-terminal-muted">
        <Link
          href={company.is_active ? '/bolag' : '/avnoterade'}
          className="inline-flex items-center gap-1 transition hover:text-terminal-text"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {company.is_active ? 'Bolag' : 'Avnoterade bolag'}
        </Link>
        <span>/</span>
        <span className="text-terminal-text-secondary">{company.ticker || company.isin || company.name}</span>
      </nav>

      {/* Delisted banner */}
      {!company.is_active ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
          <div className="flex items-start gap-2.5">
            <Archive className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="font-semibold text-amber-300">
                Avnoterat bolag — historisk data utan survivorship bias
              </p>
              <p className="mt-0.5 text-xs text-amber-200/80">
                {company.delisted_at
                  ? `Avnoterat datum: ${formatDate(company.delisted_at)}. `
                  : ''}
                Historiska rapporter, insynshandel och ägarunderlag bevaras i BörsAPI för kvantitativ backtesting.
              </p>
            </div>
          </div>
          <Link
            href="/avnoterade"
            className="rounded border border-amber-500/40 bg-zinc-950/60 px-2.5 py-1 font-mono text-[11px] text-amber-300 transition hover:bg-zinc-900"
          >
            Visa alla avnoterade →
          </Link>
        </div>
      ) : null}

      {/* Header */}
      <header className="rounded-lg border border-terminal-border bg-terminal-panel p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-terminal-text sm:text-3xl">
                {company.name}
              </h1>
              {company.ticker ? (
                <span className="rounded border border-terminal-border bg-zinc-900 px-2 py-0.5 font-mono text-sm font-semibold text-terminal-emerald">
                  {company.ticker}
                </span>
              ) : null}
              <span
                className={cn(
                  'rounded border px-2 py-0.5 font-mono text-[11px] font-medium',
                  company.is_active
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                    : 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                )}
              >
                {company.is_active ? 'AKTIVT' : 'AVNOTERAT'}
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-xs text-terminal-text-secondary">
              {company.isin ? (
                <span>
                  ISIN: <span className="text-zinc-200">{company.isin}</span>
                </span>
              ) : null}
              <span>
                Lista: <span className="text-zinc-200">{marketLabel(company.market)}</span>
              </span>
              <span>
                Land: <span className="text-zinc-200">{company.country}</span>
              </span>
              {company.sector ? (
                <span>
                  Sektor: <span className="text-zinc-200">{company.sector}</span>
                </span>
              ) : null}
              {company.shares_outstanding ? (
                <span className="tabular-nums">
                  Aktier: <span className="text-zinc-200">{formatCompactNumber(company.shares_outstanding, 1)}</span>
                </span>
              ) : null}
            </div>

            {/* Historical aliases */}
            {company.aliases && company.aliases.length > 0 ? (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                  Historiska alias:
                </span>
                {company.aliases.map((alias, idx) => (
                  <span
                    key={`${alias.type}-${alias.value}-${idx}`}
                    className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900/80 px-2 py-0.5 font-mono text-[11px] text-zinc-300"
                  >
                    <span className="text-terminal-muted">{alias.type}:</span>
                    <span>{alias.value}</span>
                    {alias.valid_until ? (
                      <span className="text-[10px] text-terminal-muted">
                        (t.o.m. {formatDate(alias.valid_until)})
                      </span>
                    ) : null}
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/jamfor?t=${encodeURIComponent(identifier)},${identifier.toUpperCase() === 'VOLV-B' ? 'SKF-B' : 'VOLV-B'}`}
              className="inline-flex items-center gap-1.5 rounded border border-terminal-border bg-zinc-900 px-2.5 py-1.5 font-mono text-xs text-zinc-200 transition hover:border-terminal-emerald/50 hover:text-terminal-emerald"
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
              <span>Jämför</span>
            </Link>
            <ApiInspectButton
              endpoint={`/api/v1/companies/${encodeURIComponent(identifier)}`}
              title={`${company.name} — Bolagsinfo`}
              mcpToolName="get_company"
              data={company}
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

          <div className="flex items-center gap-3 font-mono text-[11px] text-terminal-muted">
            <span className="hidden sm:inline">Genvägar: [1–5] Byt flik</span>
            {upgradeError ? <span className="text-rose-400">{upgradeError}</span> : null}
            {unconfigured ? (
              <span className="text-amber-400">Saknar server-nyckel (demo-läge)</span>
            ) : null}
          </div>
        </div>
      </header>

      {/* Tabs */}
      {(() => {
        const tabCounts: Record<TerminalTab, number> = {
          reports: annualReports.length + quarterReports.length,
          ownership: fundOwnership?.pagination?.total ?? fundOwnership?.data?.length ?? 0,
          insiders: insiders?.pagination?.total ?? insiders?.data?.length ?? 0,
          shorts: shorts?.pagination?.total ?? shorts?.data?.length ?? 0,
          calendar: calendar?.total ?? calendar?.data?.length ?? 0,
        }
        return (
          <div className="mt-5 flex items-center justify-between gap-2 overflow-x-auto border-b border-terminal-border">
            <div className="flex items-center gap-1" role="tablist" aria-label="Bolagssektioner">
              {TABS.map((tab) => {
                const isActive = activeTab === tab.id
                const count = tabCounts[tab.id]
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      'inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-medium transition',
                      isActive
                        ? 'border-terminal-emerald text-terminal-text'
                        : count === 0
                          ? 'border-transparent text-terminal-muted opacity-60 hover:border-zinc-700 hover:text-terminal-text-secondary hover:opacity-100'
                          : 'border-transparent text-terminal-text-secondary hover:border-zinc-700 hover:text-terminal-text'
                    )}
                  >
                    <kbd
                      className={cn(
                        'rounded border px-1 py-0.5 font-mono text-[10px]',
                        isActive
                          ? 'border-terminal-emerald/40 bg-terminal-emerald/10 text-terminal-emerald'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-500'
                      )}
                    >
                      {tab.keyNum}
                    </kbd>
                    <span>{tab.label}</span>
                    <span
                      className={cn(
                        'rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums',
                        isActive
                          ? 'bg-terminal-emerald/15 text-terminal-emerald'
                          : count > 0
                            ? 'bg-zinc-900 text-zinc-400'
                            : 'bg-zinc-900/50 text-zinc-600'
                      )}
                    >
                      {count}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })()}

      {/* TAB 1: RAPPORTER */}
      {activeTab === 'reports' ? (
        <section className="mt-5 space-y-5" role="tabpanel">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-md border border-terminal-border bg-terminal-panel p-0.5">
              <button
                type="button"
                onClick={() => setPeriodMode('year')}
                className={cn(
                  'rounded px-3 py-1.5 font-mono text-xs font-medium transition',
                  periodMode === 'year'
                    ? 'bg-zinc-800 text-terminal-emerald'
                    : 'text-terminal-text-secondary hover:text-terminal-text'
                )}
              >
                Helår ({annualReports.length})
              </button>
              <button
                type="button"
                onClick={() => setPeriodMode('quarter')}
                className={cn(
                  'rounded px-3 py-1.5 font-mono text-xs font-medium transition',
                  periodMode === 'quarter'
                    ? 'bg-zinc-800 text-terminal-emerald'
                    : 'text-terminal-text-secondary hover:text-terminal-text'
                )}
              >
                Kvartal ({quarterReports.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {exportError ? (
                <span className="font-mono text-[11px] text-rose-400">{exportError}</span>
              ) : null}
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={isExporting}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 font-mono text-xs transition',
                  canExportCsv
                    ? 'border-terminal-border bg-terminal-panel text-zinc-200 hover:border-terminal-emerald/50 hover:text-terminal-emerald'
                    : 'border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                )}
                title={
                  canExportCsv
                    ? 'Exportera rapporter som CSV'
                    : 'Kräver Sandbox-bolag eller aktiv BYOK Hobby/Pro-nyckel'
                }
              >
                {isExporting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : canExportCsv ? (
                  <Download className="h-3.5 w-3.5" />
                ) : (
                  <Lock className="h-3.5 w-3.5" />
                )}
                <span>Exportera CSV</span>
              </button>
              <ApiInspectButton
                endpoint={reportsEndpoint}
                title={`${company.ticker || company.name} — Finansiella rapporter`}
                mcpToolName="get_company_reports"
                data={reports.slice(0, 5)}
                metaHeaders={metaHeaders}
                size="sm"
              />
            </div>
          </div>

          {!canExportCsv ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-zinc-800 bg-zinc-900/50 px-3.5 py-2 text-xs text-terminal-text-secondary">
              <span>
                CSV-export av historiska rapporter är upplåst för Sandbox-bolag (<span className="font-mono text-zinc-300">VOLV-A/B</span>, <span className="font-mono text-zinc-300">SKF-A/B</span>) eller med BYOK Hobby/Pro.
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={byok.openModal}
                  className="font-mono text-[11px] font-medium text-amber-400 hover:underline"
                >
                  Anslut API-nyckel
                </button>
                <a
                  href={borsapiUrl('/#priser', 'csv_export', 'borsterminal')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-terminal-emerald hover:underline"
                >
                  Se planer <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ) : null}

          {reports.length === 0 ? (
            (() => {
              const otherTabsWithData = (
                [
                  { id: 'ownership' as const, label: 'Fondägande', count: fundOwnership?.pagination?.total ?? fundOwnership?.data?.length ?? 0 },
                  { id: 'insiders' as const, label: 'Insynshandel', count: insiders?.pagination?.total ?? insiders?.data?.length ?? 0 },
                  { id: 'shorts' as const, label: 'Blankning', count: shorts?.pagination?.total ?? shorts?.data?.length ?? 0 },
                  { id: 'calendar' as const, label: 'Kalender', count: calendar?.total ?? calendar?.data?.length ?? 0 },
                ]
              ).filter((t) => t.count > 0)
              const hasOtherPeriod =
                periodMode === 'quarter' ? annualReports.length > 0 : quarterReports.length > 0
              return (
                <div className="rounded-lg border border-terminal-border bg-terminal-panel p-8 text-center">
                  <FileText className="mx-auto h-6 w-6 text-terminal-muted" />
                  <p className="mt-2 text-sm font-medium text-zinc-200">
                    {annualReports.length === 0 && quarterReports.length === 0
                      ? 'Inga strukturerade finansiella rapporter är indexerade för detta bolag ännu.'
                      : `Inga ${periodMode === 'year' ? 'helårsrapporter' : 'kvartalsrapporter'} tillgängliga för denna vy.`}
                  </p>
                  <p className="mx-auto mt-1 max-w-lg text-xs text-terminal-muted">
                    {hasOtherPeriod
                      ? 'Det finns rapporter i det andra periodvalet — klicka nedan för att växla.'
                      : 'Övriga datamängder (fondägande, insyn, blankning, kalender) visas i flikarna nedan om data finns.'}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {hasOtherPeriod ? (
                      <button
                        type="button"
                        onClick={() => setPeriodMode(periodMode === 'quarter' ? 'year' : 'quarter')}
                        className="rounded border border-terminal-emerald/40 bg-terminal-emerald/10 px-3 py-1.5 font-mono text-xs text-terminal-emerald transition hover:bg-terminal-emerald/20"
                      >
                        Visa {periodMode === 'quarter' ? `Helår (${annualReports.length})` : `Kvartal (${quarterReports.length})`}
                      </button>
                    ) : null}
                    {otherTabsWithData.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveTab(t.id)}
                        className="rounded border border-terminal-border bg-zinc-900 px-3 py-1.5 font-mono text-xs text-zinc-200 transition hover:border-terminal-emerald/40 hover:text-terminal-emerald"
                      >
                        {t.label} ({t.count})
                      </button>
                    ))}
                  </div>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-4 border-t border-terminal-border pt-4 font-mono text-[11px]">
                    <Link href="/bolag" className="text-zinc-300 hover:text-terminal-emerald hover:underline">
                      ← Utforska bolag med full täckning
                    </Link>
                    <a
                      href={borsapiUrl('/dashboard', 'coverage_request', 'borsterminal')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-terminal-emerald hover:underline"
                    >
                      Önska rapporttäckning på BörsAPI <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              )
            })()
          ) : (
            <>
              {/* Summary KPIs from latest report */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-lg border border-terminal-border bg-terminal-panel p-3.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                    Period
                  </p>
                  <p className="mt-1 font-mono text-base font-semibold text-terminal-text">
                    {latestReport?.period || '—'}
                  </p>
                  <p className="font-mono text-[10px] text-terminal-muted">
                    {formatDate(latestReport?.report_date)} · {reportCurrency}
                  </p>
                </div>
                <div className="rounded-lg border border-terminal-border bg-terminal-panel p-3.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                    Omsättning
                  </p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums text-terminal-text">
                    {formatCompactNumber(getNumericField(latestReport!, 'revenue'), 1)}
                  </p>
                  <p className="font-mono text-[10px] text-terminal-muted">{reportCurrency}</p>
                </div>
                <div className="rounded-lg border border-terminal-border bg-terminal-panel p-3.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                    EBIT
                  </p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums text-terminal-text">
                    {formatCompactNumber(getNumericField(latestReport!, 'operating_income'), 1)}
                  </p>
                  <p className="font-mono text-[10px] text-terminal-muted">{reportCurrency}</p>
                </div>
                <div className="rounded-lg border border-terminal-border bg-terminal-panel p-3.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                    Rörelsemarginal
                  </p>
                  <p
                    className={cn(
                      'mt-1 font-mono text-base font-semibold tabular-nums',
                      latestMargin !== null && latestMargin < 0
                        ? 'text-rose-400'
                        : 'text-emerald-400'
                    )}
                  >
                    {latestMargin !== null ? formatPercent(latestMargin, { decimals: 1 }) : '—'}
                  </p>
                  <p className="font-mono text-[10px] text-terminal-muted">EBIT / Omsättning</p>
                </div>
                <div className="rounded-lg border border-terminal-border bg-terminal-panel p-3.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                    Nettoresultat
                  </p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums text-terminal-text">
                    {formatCompactNumber(getNumericField(latestReport!, 'net_income'), 1)}
                  </p>
                  <p className="font-mono text-[10px] text-terminal-muted">
                    EPS: {formatNumber(getNumericField(latestReport!, 'eps'), { decimals: 2 })}
                  </p>
                </div>
                <div className="rounded-lg border border-terminal-border bg-terminal-panel p-3.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                    Fritt kassaflöde
                  </p>
                  <p
                    className={cn(
                      'mt-1 font-mono text-base font-semibold tabular-nums',
                      (getNumericField(latestReport!, 'free_cash_flow') ?? 0) < 0
                        ? 'text-rose-400'
                        : 'text-emerald-400'
                    )}
                  >
                    {formatCompactNumber(getNumericField(latestReport!, 'free_cash_flow'), 1)}
                  </p>
                  <p className="font-mono text-[10px] text-terminal-muted">{reportCurrency}</p>
                </div>
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-lg border border-terminal-border bg-terminal-panel p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-terminal-text">
                        Omsättning & Rörelseresultat (EBIT)
                      </h2>
                      <p className="font-mono text-[11px] text-terminal-muted">
                        {periodMode === 'year' ? 'Helår' : 'Kvartal'} · {reportCurrency}
                      </p>
                    </div>
                  </div>
                  <div className="h-64 w-full">
                    {mounted ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                          <CartesianGrid stroke="#27272a" strokeDasharray="3 3" vertical={false} />
                          <XAxis
                            dataKey="period"
                            stroke="#71717a"
                            tick={{ fill: '#a1a1aa', fontSize: 11, fontFamily: 'monospace' }}
                            tickLine={false}
                            axisLine={{ stroke: '#27272a' }}
                          />
                          <YAxis
                            stroke="#71717a"
                            tick={{ fill: '#a1a1aa', fontSize: 11, fontFamily: 'monospace' }}
                            tickLine={false}
                            axisLine={false}
                            width={58}
                            tickFormatter={(v: number) => formatCompactNumber(v, 0)}
                          />
                          <Tooltip
                            content={<ChartTooltip currency={reportCurrency} />}
                            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                          />
                          <Bar dataKey="revenue" name="Omsättning" fill="#3f3f46" radius={[2, 2, 0, 0]} />
                          <Bar dataKey="ebit" name="EBIT" fill="#10b981" radius={[2, 2, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full w-full animate-pulse rounded bg-zinc-900/60" />
                    )}
                  </div>
                </div>

                <div className="rounded-lg border border-terminal-border bg-terminal-panel p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-terminal-text">
                        Fritt & Operativt kassaflöde
                      </h2>
                      <p className="font-mono text-[11px] text-terminal-muted">
                        {periodMode === 'year' ? 'Helår' : 'Kvartal'} · {reportCurrency}
                      </p>
                    </div>
                  </div>
                  <div className="h-64 w-full">
                    {mounted ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                          <CartesianGrid stroke="#27272a" strokeDasharray="3 3" vertical={false} />
                          <XAxis
                            dataKey="period"
                            stroke="#71717a"
                            tick={{ fill: '#a1a1aa', fontSize: 11, fontFamily: 'monospace' }}
                            tickLine={false}
                            axisLine={{ stroke: '#27272a' }}
                          />
                          <YAxis
                            stroke="#71717a"
                            tick={{ fill: '#a1a1aa', fontSize: 11, fontFamily: 'monospace' }}
                            tickLine={false}
                            axisLine={false}
                            width={58}
                            tickFormatter={(v: number) => formatCompactNumber(v, 0)}
                          />
                          <Tooltip
                            content={<ChartTooltip currency={reportCurrency} />}
                            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                          />
                          <Bar dataKey="fcf" name="Fritt kassaflöde" fill="#10b981" radius={[2, 2, 0, 0]} />
                          <Line
                            type="monotone"
                            dataKey="ocf"
                            name="Operativt kassaflöde"
                            stroke="#f59e0b"
                            strokeWidth={2}
                            dot={{ r: 2.5, fill: '#f59e0b' }}
                            connectNulls
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full w-full animate-pulse rounded bg-zinc-900/60" />
                    )}
                  </div>
                </div>
              </div>

              {/* Dense RR / BR / KA Table */}
              <div className="overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
                <div className="flex items-center justify-between border-b border-terminal-border px-4 py-3">
                  <h2 className="text-sm font-semibold text-terminal-text">
                    Finansiella rapporter — RR / BR / KA
                  </h2>
                  <span className="font-mono text-[11px] text-terminal-muted">
                    Belopp i {reportCurrency} · Senaste {tableReports.length} perioder
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-terminal-border bg-zinc-950/60 font-mono text-[11px] text-terminal-muted">
                        <th className="sticky left-0 z-10 min-w-[210px] border-r border-terminal-border bg-zinc-950 px-3 py-2.5 font-medium">
                          Nyckeltal
                        </th>
                        {tableReports.map((r) => (
                          <th
                            key={`${r.period}-${r.report_date}`}
                            className="whitespace-nowrap px-3 py-2.5 text-right font-medium text-zinc-200"
                          >
                            <div className="flex flex-col items-end gap-0.5">
                              <span>{r.period}</span>
                              {(() => {
                                const safeUrl = safeExternalUrl(r.downloaded_url)
                                return safeUrl ? (
                                  <a
                                    href={safeUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-0.5 text-[10px] font-normal text-terminal-emerald hover:underline"
                                    title="Öppna källrapport"
                                  >
                                    PDF <ExternalLink className="h-2.5 w-2.5" />
                                  </a>
                                ) : (
                                  <span className="text-[10px] font-normal text-terminal-muted">
                                    {formatDate(r.report_date).slice(2)}
                                  </span>
                                )
                              })()}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-terminal-border-subtle">
                      {(['RR', 'BR', 'KA'] as const).map((section) => {
                        const sectionRows = STATEMENT_ROWS.filter((row) => row.section === section).filter(
                          (row) => tableReports.some((r) => getNumericField(r, row.key) !== null)
                        )
                        if (sectionRows.length === 0) return null
                        return (
                          <SectionBlock
                            key={section}
                            title={SECTION_TITLES[section]}
                            rows={sectionRows}
                            reports={tableReports}
                          />
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </section>
      ) : null}

      {/* TAB 2: FONDÄGANDE */}
      {activeTab === 'ownership' ? (
        <section className="mt-5 space-y-5" role="tabpanel">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-terminal-text">Svenskt fondägande</h2>
              <p className="text-xs text-terminal-muted">
                Baserat på officiella fondinnehav rapporterade till Finansinspektionen.
              </p>
            </div>
            <ApiInspectButton
              endpoint={ownershipEndpoint}
              title={`${company.ticker || company.name} — Fondägande`}
              mcpToolName="get_company_fund_ownership"
              data={fundOwnership}
              metaHeaders={metaHeaders}
              size="sm"
            />
          </div>

          {fundOwnership?.summary ? (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-lg border border-terminal-border bg-terminal-panel p-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                  Antal fonder
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-terminal-text">
                  {formatNumber(fundOwnership.summary.total_funds, { decimals: 0 })}
                </p>
              </div>
              <div className="rounded-lg border border-terminal-border bg-terminal-panel p-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                  Genomsnittlig vikt
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-terminal-emerald">
                  {formatPercent(fundOwnership.summary.average_weight_percent, { decimals: 2 })}
                </p>
              </div>
              <div className="rounded-lg border border-terminal-border bg-terminal-panel p-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                  Högsta fondvikt
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-terminal-text">
                  {formatPercent(fundOwnership.summary.max_weight_percent, { decimals: 2 })}
                </p>
              </div>
              <div className="rounded-lg border border-terminal-border bg-terminal-panel p-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                  Uppskattat värde
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-terminal-text">
                  {formatSEK(fundOwnership.summary.estimated_total_value_sek, { compact: true })}
                </p>
              </div>
            </div>
          ) : null}

          {!fundOwnership || fundOwnership.data.length === 0 ? (
            <div className="rounded-lg border border-terminal-border bg-terminal-panel p-8 text-center">
              <PieChart className="mx-auto h-6 w-6 text-terminal-muted" />
              <p className="mt-2 text-sm text-zinc-200">Inga registrerade fondinnehav hittades.</p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-terminal-border bg-zinc-950/60 font-mono text-[11px] text-terminal-muted">
                      <th className="px-3.5 py-2.5 font-medium">Fond</th>
                      <th className="px-3 py-2.5 font-medium">Förvaltare</th>
                      <th className="px-3 py-2.5 font-medium">Kategori</th>
                      <th className="px-3 py-2.5 text-right font-medium">Vikt i fond</th>
                      <th className="px-3 py-2.5 text-right font-medium">Uppsk. värde</th>
                      <th className="px-3 py-2.5 text-right font-medium">Fond AUM</th>
                      <th className="px-3.5 py-2.5 text-right font-medium">Rapportdatum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-terminal-border-subtle">
                    {fundOwnership.data.map((item, idx) => (
                      <tr
                        key={`${item.fund_id}-${item.report_date}-${idx}`}
                        className="transition hover:bg-terminal-hover"
                      >
                        <td className="px-3.5 py-2.5">
                          <Link
                            href={`/fonder/${encodeURIComponent(item.isin)}`}
                            className="font-medium text-zinc-100 transition hover:text-terminal-emerald"
                          >
                            {item.fund_name}
                          </Link>
                          <div className="font-mono text-[10px] text-terminal-muted">{item.isin}</div>
                        </td>
                        <td className="px-3 py-2.5 text-terminal-text-secondary">{item.manager_name}</td>
                        <td className="px-3 py-2.5 text-terminal-muted">{item.category || '—'}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-terminal-emerald">
                          <div className="flex items-center justify-end gap-2">
                            <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-zinc-800 sm:block">
                              <div
                                className="h-full rounded-full bg-terminal-emerald"
                                style={{
                                  width: `${Math.min(100, Math.max(4, (Number(item.weight_percent) || 0) * 8))}%`,
                                }}
                              />
                            </div>
                            <span>{formatPercent(item.weight_percent, { decimals: 2 })}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-zinc-200">
                          {formatSEK(item.estimated_position_value_sek, { compact: true })}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-terminal-text-secondary">
                          {formatSEK(item.aum_sek, { compact: true })}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-terminal-muted">
                          {formatDate(item.report_date)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      ) : null}

      {/* TAB 3: INSYNHANDEL */}
      {activeTab === 'insiders' ? (
        <section className="mt-5 space-y-5" role="tabpanel">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <h2 className="text-base font-semibold text-terminal-text">Insynshandel (PDMR)</h2>
                <p className="text-xs text-terminal-muted">
                  Rapporterade insynstransaktioner från Finansinspektionens insynsregister.
                </p>
              </div>
              <div className="inline-flex rounded-md border border-terminal-border bg-terminal-panel p-0.5 font-mono text-[11px]">
                {(['ALL', 'BUY', 'SELL'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setInsiderFilter(mode)}
                    className={cn(
                      'rounded px-2.5 py-1 transition',
                      insiderFilter === mode
                        ? 'bg-zinc-800 text-terminal-text'
                        : 'text-terminal-muted hover:text-zinc-200'
                    )}
                  >
                    {mode === 'ALL' ? 'Alla' : mode === 'BUY' ? 'Köp' : 'Sälj'}
                  </button>
                ))}
              </div>
            </div>
            <ApiInspectButton
              endpoint={insidersEndpoint}
              title={`${company.ticker || company.name} — Insynshandel`}
              mcpToolName="get_company_insider_transactions"
              data={insiders}
              metaHeaders={metaHeaders}
              size="sm"
            />
          </div>

          {filteredInsiders.length === 0 ? (
            <div className="rounded-lg border border-terminal-border bg-terminal-panel p-8 text-center">
              <Users className="mx-auto h-6 w-6 text-terminal-muted" />
              <p className="mt-2 text-sm text-zinc-200">Inga insynstransaktioner matchar filtret.</p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-terminal-border bg-zinc-950/60 font-mono text-[11px] text-terminal-muted">
                      <th className="px-3.5 py-2.5 font-medium">Datum</th>
                      <th className="px-3 py-2.5 font-medium">Person / Roll</th>
                      <th className="px-3 py-2.5 font-medium">Typ</th>
                      <th className="px-3 py-2.5 font-medium">Instrument</th>
                      <th className="px-3 py-2.5 text-right font-medium">Antal</th>
                      <th className="px-3 py-2.5 text-right font-medium">Pris</th>
                      <th className="px-3.5 py-2.5 text-right font-medium">Totalt värde</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-terminal-border-subtle">
                    {filteredInsiders.map((tx) => {
                      const badge = transactionTypeBadge(tx.transaction_type)
                      return (
                        <tr key={tx.id} className="transition hover:bg-terminal-hover">
                          <td className="whitespace-nowrap px-3.5 py-2.5 font-mono tabular-nums text-zinc-200">
                            <div>{formatDate(tx.transaction_date)}</div>
                            {tx.publication_date && tx.publication_date !== tx.transaction_date ? (
                              <div className="text-[10px] text-terminal-muted">
                                Publ. {formatDate(tx.publication_date)}
                              </div>
                            ) : null}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-medium text-zinc-100">
                                {tx.pdmr_name || tx.related_party_name || '—'}
                              </span>
                              {tx.is_related_party ? (
                                <span
                                  className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-400"
                                  title={tx.related_party_name ? `Närstående: ${tx.related_party_name}` : 'Närstående transaktion'}
                                >
                                  Närstående
                                </span>
                              ) : null}
                            </div>
                            <div className="text-[11px] text-terminal-muted">
                              {tx.pdmr_role || tx.related_party || '—'}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={cn(
                                'inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold',
                                badge.className
                              )}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-terminal-text-secondary">
                            {tx.instrument || '—'}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-zinc-200">
                            {formatNumber(tx.quantity, { decimals: 0 })}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-terminal-text-secondary">
                            {tx.price !== null
                              ? `${formatNumber(tx.price, { decimals: 2 })} ${tx.currency || ''}`.trim()
                              : '—'}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono font-medium tabular-nums text-zinc-100">
                            {tx.total_value !== null
                              ? formatSEK(tx.total_value, {
                                  compact: Math.abs(tx.total_value) >= 1_000_000,
                                  currency: tx.currency || 'SEK',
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
        </section>
      ) : null}

      {/* TAB 4: BLANKNING */}
      {activeTab === 'shorts' ? (
        <section className="mt-5 space-y-5" role="tabpanel">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <h2 className="text-base font-semibold text-terminal-text">Blankningspositioner</h2>
                <p className="text-xs text-terminal-muted">
                  Publika korta nettopositioner (&ge; 0,5 %) rapporterade till Finansinspektionen.
                </p>
              </div>
              <div className="inline-flex rounded-md border border-terminal-border bg-terminal-panel p-0.5 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => setShortFilter('ALL')}
                  className={cn(
                    'rounded px-2.5 py-1 transition',
                    shortFilter === 'ALL'
                      ? 'bg-zinc-800 text-terminal-text'
                      : 'text-terminal-muted hover:text-zinc-200'
                  )}
                >
                  Alla ({shorts?.data?.length ?? 0})
                </button>
                <button
                  type="button"
                  onClick={() => setShortFilter('ACTIVE')}
                  className={cn(
                    'rounded px-2.5 py-1 transition',
                    shortFilter === 'ACTIVE'
                      ? 'bg-zinc-800 text-terminal-text'
                      : 'text-terminal-muted hover:text-zinc-200'
                  )}
                >
                  Aktiva ({(shorts?.data ?? []).filter((p) => p.is_active).length})
                </button>
              </div>
            </div>
            <ApiInspectButton
              endpoint={shortsEndpoint}
              title={`${company.ticker || company.name} — Blankning`}
              mcpToolName="get_company_short_positions"
              data={shorts}
              metaHeaders={metaHeaders}
              size="sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <div className="rounded-lg border border-terminal-border bg-terminal-panel p-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                Total aktiv blankning
              </p>
              <p
                className={cn(
                  'mt-1 font-mono text-2xl font-semibold tabular-nums',
                  totalActiveShortPct > 0 ? 'text-rose-400' : 'text-terminal-text'
                )}
              >
                {formatPercent(totalActiveShortPct, { decimals: 2 })}
              </p>
            </div>
            <div className="rounded-lg border border-terminal-border bg-terminal-panel p-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                Aktiva blankare
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-terminal-text">
                {(shorts?.data ?? []).filter((p) => p.is_active).length}
              </p>
            </div>
          </div>

          {filteredShorts.length === 0 ? (
            <div className="rounded-lg border border-terminal-border bg-terminal-panel p-8 text-center">
              <ShieldAlert className="mx-auto h-6 w-6 text-terminal-muted" />
              <p className="mt-2 text-sm text-zinc-200">
                Inga {shortFilter === 'ACTIVE' ? 'aktiva ' : ''}blankningspositioner registrerade.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-terminal-border bg-zinc-950/60 font-mono text-[11px] text-terminal-muted">
                      <th className="px-3.5 py-2.5 font-medium">Blankare</th>
                      <th className="px-3 py-2.5 text-right font-medium">Position (%)</th>
                      <th className="px-3 py-2.5 text-right font-medium">Positionsdatum</th>
                      <th className="px-3.5 py-2.5 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-terminal-border-subtle">
                    {filteredShorts.map((pos) => (
                      <tr key={pos.id} className="transition hover:bg-terminal-hover">
                        <td className="px-3.5 py-2.5 font-medium text-zinc-100">{pos.holder_name}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-rose-400">
                          {formatPercent(pos.percentage, { decimals: 2 })}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-terminal-text-secondary">
                          {formatDate(pos.position_date)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <span
                            className={cn(
                              'inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10px] font-semibold',
                              pos.is_active
                                ? 'border-rose-500/30 bg-rose-500/10 text-rose-400'
                                : 'border-zinc-700 bg-zinc-800 text-zinc-400'
                            )}
                          >
                            {pos.is_active ? 'AKTIV' : 'STÄNGD'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      ) : null}

      {/* TAB 5: KALENDER */}
      {activeTab === 'calendar' ? (
        <section className="mt-5 space-y-5" role="tabpanel">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-terminal-text">Finansiell kalender</h2>
                <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-400">
                  ALLTID REALTID
                </span>
              </div>
              <p className="text-xs text-terminal-muted">
                Kommande och historiska rapport-, utdelnings- och stämmodatum.
              </p>
            </div>
            <ApiInspectButton
              endpoint={calendarEndpoint}
              title={`${company.ticker || company.name} — Kalender`}
              mcpToolName="get_company_calendar"
              data={calendar}
              metaHeaders={metaHeaders}
              size="sm"
            />
          </div>

          {upcomingEvents.length === 0 && pastEvents.length === 0 ? (
            <div className="rounded-lg border border-terminal-border bg-terminal-panel p-8 text-center">
              <Calendar className="mx-auto h-6 w-6 text-terminal-muted" />
              <p className="mt-2 text-sm text-zinc-200">Inga kalenderhändelser registrerade ännu.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {/* Upcoming */}
              <div className="rounded-lg border border-terminal-border bg-terminal-panel">
                <div className="flex items-center justify-between border-b border-terminal-border px-4 py-3">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-terminal-text">
                    <TrendingUp className="h-4 w-4 text-terminal-emerald" />
                    Kommande händelser ({upcomingEvents.length})
                  </h3>
                </div>
                {upcomingEvents.length === 0 ? (
                  <p className="p-4 text-xs text-terminal-muted">Inga kommande händelser inlagda.</p>
                ) : (
                  <ul className="divide-y divide-terminal-border-subtle">
                    {upcomingEvents.map((ev) => {
                      const badge = eventTypeLabel(ev.event_type)
                      return (
                        <li
                          key={ev.id}
                          className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-terminal-hover"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  'rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase',
                                  badge.className
                                )}
                              >
                                {badge.label}
                              </span>
                              {ev.period ? (
                                <span className="font-mono text-xs text-zinc-200">{ev.period}</span>
                              ) : null}
                            </div>
                            <p className="mt-1 font-mono text-[11px] text-terminal-muted">
                              {ev.is_confirmed === true
                                ? 'Bekräftat datum'
                                : ev.is_confirmed === false
                                  ? 'Preliminärt datum'
                                  : 'Datum'}
                            </p>
                          </div>
                          <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-terminal-emerald">
                            {formatDate(ev.event_date)}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>

              {/* Past */}
              <div className="rounded-lg border border-terminal-border bg-terminal-panel">
                <div className="flex items-center justify-between border-b border-terminal-border px-4 py-3">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-terminal-text">
                    <TrendingDown className="h-4 w-4 text-terminal-muted" />
                    Historiska händelser ({pastEvents.length})
                  </h3>
                </div>
                {pastEvents.length === 0 ? (
                  <p className="p-4 text-xs text-terminal-muted">Inga historiska händelser registrerade.</p>
                ) : (
                  <ul className="divide-y divide-terminal-border-subtle">
                    {pastEvents.slice(0, 20).map((ev) => {
                      const badge = eventTypeLabel(ev.event_type)
                      return (
                        <li
                          key={ev.id}
                          className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-terminal-hover"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  'rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase',
                                  badge.className
                                )}
                              >
                                {badge.label}
                              </span>
                              {ev.period ? (
                                <span className="font-mono text-xs text-zinc-300">{ev.period}</span>
                              ) : null}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-xs tabular-nums text-terminal-muted">
                            {formatDate(ev.event_date)}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>
      ) : null}

      {/* Subtle footer attribution */}
      <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-terminal-border pt-4 font-mono text-[11px] text-terminal-muted">
        <div className="flex items-center gap-2">
          <RefreshCw className="h-3 w-3 text-terminal-emerald" />
          <span>Data från BörsAPI — strukturerade PDF/iXBRL-rapporter & FI-register</span>
        </div>
        <a
          href={borsapiUrl('/', 'company_footer', 'borsterminal')}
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

function SectionBlock({
  title,
  rows,
  reports,
}: {
  title: string
  rows: StatementRowDef[]
  reports: FinancialReport[]
}) {
  return (
    <>
      <tr className="bg-zinc-900/70">
        <td
          colSpan={reports.length + 1}
          className="px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-terminal-emerald"
        >
          {title}
        </td>
      </tr>
      {rows.map((row) => (
        <tr
          key={`${row.section}-${String(row.key)}`}
          className={cn(
            'transition hover:bg-terminal-hover',
            row.emphasize && 'bg-zinc-900/30 font-semibold text-zinc-100'
          )}
        >
          <td
            className={cn(
              'sticky left-0 z-10 border-r border-terminal-border bg-terminal-panel px-3 py-2',
              row.emphasize ? 'bg-zinc-900/90 text-zinc-100' : 'text-terminal-text-secondary'
            )}
          >
            {row.label}
          </td>
          {reports.map((r) => {
            const val = getNumericField(r, row.key)
            return (
              <td
                key={`${r.period}-${r.report_date}-${String(row.key)}`}
                className={cn(
                  'whitespace-nowrap px-3 py-2 text-right font-mono tabular-nums',
                  val === null
                    ? 'text-zinc-600'
                    : val < 0
                      ? 'text-rose-400'
                      : row.emphasize
                        ? 'text-zinc-100'
                        : 'text-zinc-300'
                )}
              >
                {formatReportValue(val, row.perShare)}
              </td>
            )
          })}
        </tr>
      ))}
    </>
  )
}
