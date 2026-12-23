/**
 * SERVER-ONLY data loaders for `/screener` and `/jamfor`.
 * Never import this module from a `'use client'` file.
 */
import { unstable_cache } from 'next/cache'
import type {
  Company,
  CompanyDetail,
  CompanyFundOwnershipResponse,
  CompanyShortPosition,
  FinancialReport,
  InsiderTransaction,
} from '@borsterminal/api-client'
import { getSwedishMarketCatalog, getUsCatalog } from './company-catalog'
import { isSandboxCompany } from './format'
import { getServerApiClient, isServerApiConfigured, safeServerApiCall } from './server-api'

export interface ScreenerRow {
  id: string
  ticker: string
  name: string
  isin: string | null
  market: string | null
  country: string
  sector: string | null
  report_count: number
  period: string | null
  currency: string
  revenue: number | null
  revenue_growth_yoy: number | null
  operating_income: number | null
  ebit_margin: number | null
  net_income: number | null
  free_cash_flow: number | null
  fcf_margin: number | null
  short_percent: number
  recent_insider_buys: number
  recent_insider_sells: number
}

export interface ScreenerDataResult {
  rows: ScreenerRow[]
  unconfigured: boolean
  error: string | null
}

export interface CompareCompanyBundle {
  company: CompanyDetail
  annualReports: FinancialReport[]
  fundOwnership: CompanyFundOwnershipResponse | null
  activeShorts: CompanyShortPosition[]
  insiders: InsiderTransaction[]
  isSandbox: boolean
}

export interface CompareCompaniesResult {
  bundles: CompareCompanyBundle[]
  missingTickers: string[]
  unconfigured: boolean
}

const REPORT_PAGE_SIZE = 100
const PARALLEL_BATCH_SIZE = 6

function toFiniteNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null
  const num = Number(val)
  return Number.isFinite(num) ? num : null
}

function parseFiscalYear(period: string | null | undefined): number | null {
  if (!period) return null
  const m = String(period).match(/\b(20\d{2})\b/)
  return m ? Number.parseInt(m[1], 10) : null
}

async function fetchBulkAnnualReports(
  reportType: 'RR' | 'KA',
  fromYear: number,
  maxPages: number
): Promise<FinancialReport[]> {
  const client = getServerApiClient(0)
  const firstRes = await client.listReports({
    period_type: 'year',
    report_type: reportType,
    from_year: fromYear,
    limit: REPORT_PAGE_SIZE,
    offset: 0,
    sort: 'period',
    order: 'desc',
  })

  const firstBatch = firstRes.data.data ?? []
  const total = firstRes.data.pagination?.total ?? firstBatch.length
  const totalPages = Math.min(maxPages, Math.max(1, Math.ceil(total / REPORT_PAGE_SIZE)))

  const all: FinancialReport[] = [...firstBatch]

  if (firstBatch.length >= REPORT_PAGE_SIZE && totalPages > 1) {
    const pages: number[] = []
    for (let p = 1; p < totalPages; p++) pages.push(p)

    for (let i = 0; i < pages.length; i += PARALLEL_BATCH_SIZE) {
      const slice = pages.slice(i, i + PARALLEL_BATCH_SIZE)
      const results = await Promise.all(
        slice.map((page) =>
          client.listReports({
            period_type: 'year',
            report_type: reportType,
            from_year: fromYear,
            limit: REPORT_PAGE_SIZE,
            offset: page * REPORT_PAGE_SIZE,
            sort: 'period',
            order: 'desc',
          })
        )
      )
      for (const res of results) {
        all.push(...(res.data.data ?? []))
      }
    }
  }

  return all
}

const getCachedScreenerRows = unstable_cache(
  async (): Promise<ScreenerRow[]> => {
    const client = getServerApiClient(0)

    const [seCat, usCat, rrReports, kaReports, shortsRes, insidersRes] = await Promise.all([
      getSwedishMarketCatalog(),
      getUsCatalog(),
      fetchBulkAnnualReports('RR', 2024, 35),
      fetchBulkAnnualReports('KA', 2025, 20),
      client.listShortPositions({ limit: 100 }).catch(() => null),
      client.listInsiderTransactions({ limit: 250 }).catch(() => null),
    ])

    const companyMap = new Map<string, Company>()
    for (const c of [...seCat.companies, ...usCat.companies]) {
      companyMap.set(c.id, c)
    }

    // Group RR rows by company_id & year
    const rrByCompany = new Map<string, Map<number, FinancialReport>>()
    for (const row of rrReports) {
      const cid = row.company_id
      const yr = parseFiscalYear(row.period)
      if (!cid || !yr) continue
      let yearMap = rrByCompany.get(cid)
      if (!yearMap) {
        yearMap = new Map<number, FinancialReport>()
        rrByCompany.set(cid, yearMap)
      }
      if (!yearMap.has(yr)) {
        yearMap.set(yr, row)
      }
    }

    // Group KA rows by company_id & year
    const kaByCompany = new Map<string, Map<number, FinancialReport>>()
    for (const row of kaReports) {
      const cid = row.company_id
      const yr = parseFiscalYear(row.period)
      if (!cid || !yr) continue
      let yearMap = kaByCompany.get(cid)
      if (!yearMap) {
        yearMap = new Map<number, FinancialReport>()
        kaByCompany.set(cid, yearMap)
      }
      if (!yearMap.has(yr)) {
        yearMap.set(yr, row)
      }
    }

    // Short interest map by company_id
    const shortsByCompany = new Map<string, number>()
    for (const item of shortsRes?.data.data ?? []) {
      const cid = item.company?.id
      if (!cid) continue
      shortsByCompany.set(cid, Number(item.total_short_percentage) || 0)
    }

    // Recent insider buys/sells by company_id
    const buysByCompany = new Map<string, number>()
    const sellsByCompany = new Map<string, number>()
    for (const tx of insidersRes?.data.data ?? []) {
      const cid = tx.company_id
      if (!cid) continue
      const t = (tx.transaction_type || '').toUpperCase()
      if (t === 'BUY' || t === 'KÖP' || t === 'ACQUISITION') {
        buysByCompany.set(cid, (buysByCompany.get(cid) ?? 0) + 1)
      } else if (t === 'SELL' || t === 'SÄLJ' || t === 'DISPOSAL') {
        sellsByCompany.set(cid, (sellsByCompany.get(cid) ?? 0) + 1)
      }
    }

    const rows: ScreenerRow[] = []
    for (const company of companyMap.values()) {
      const rrYears = rrByCompany.get(company.id)
      const kaYears = kaByCompany.get(company.id)
      const shortPct = shortsByCompany.get(company.id) ?? 0
      const buys = buysByCompany.get(company.id) ?? 0
      const sells = sellsByCompany.get(company.id) ?? 0

      // Keep companies that have either financial reports or short/insider signals
      if (!rrYears && !kaYears && shortPct <= 0 && buys === 0 && sells === 0) {
        continue
      }

      const sortedRrYears = rrYears ? Array.from(rrYears.keys()).sort((a, b) => b - a) : []
      const latestYear = sortedRrYears[0] ?? (kaYears ? Array.from(kaYears.keys()).sort((a, b) => b - a)[0] ?? null : null)
      const latestRr = latestYear && rrYears ? rrYears.get(latestYear) ?? null : null
      const prevRr = latestYear && rrYears ? rrYears.get(latestYear - 1) ?? null : null
      const latestKa = latestYear && kaYears ? kaYears.get(latestYear) ?? null : null

      const revenue = toFiniteNumber(latestRr?.revenue)
      const prevRevenue = toFiniteNumber(prevRr?.revenue)
      const operatingIncome = toFiniteNumber(latestRr?.operating_income)
      const netIncome = toFiniteNumber(latestRr?.net_income)
      const fcf = toFiniteNumber(latestKa?.free_cash_flow)

      const revenueGrowthYoy =
        revenue !== null && prevRevenue !== null && prevRevenue > 0
          ? ((revenue - prevRevenue) / prevRevenue) * 100
          : null

      const ebitMargin =
        operatingIncome !== null && revenue !== null && revenue > 0
          ? (operatingIncome / revenue) * 100
          : null

      const fcfMargin =
        fcf !== null && revenue !== null && revenue > 0
          ? (fcf / revenue) * 100
          : null

      rows.push({
        id: company.id,
        ticker: company.ticker || company.isin || company.id,
        name: company.name,
        isin: company.isin,
        market: company.market,
        country: company.country || (['XNAS', 'XNYS'].includes(company.market || '') ? 'US' : 'SE'),
        sector: company.sector,
        report_count: company.report_count ?? 0,
        period: latestRr?.period || latestKa?.period || (latestYear ? String(latestYear) : null),
        currency: latestRr?.currency || latestKa?.currency || (company.country === 'US' ? 'USD' : 'SEK'),
        revenue,
        revenue_growth_yoy: revenueGrowthYoy,
        operating_income: operatingIncome,
        ebit_margin: ebitMargin,
        net_income: netIncome,
        free_cash_flow: fcf,
        fcf_margin: fcfMargin,
        short_percent: shortPct,
        recent_insider_buys: buys,
        recent_insider_sells: sells,
      })
    }

    rows.sort((a, b) => (b.revenue ?? -Infinity) - (a.revenue ?? -Infinity))
    return rows
  },
  ['borsterminal-screener-v1'],
  { revalidate: 43200 }
)

export async function getScreenerData(): Promise<ScreenerDataResult> {
  if (!isServerApiConfigured()) {
    return { rows: [], unconfigured: true, error: null }
  }

  try {
    const rows = await getCachedScreenerRows()
    return { rows, unconfigured: false, error: null }
  } catch (err) {
    return {
      rows: [],
      unconfigured: false,
      error: err instanceof Error ? err.message : 'Kunde inte bygga aktiescreenern',
    }
  }
}

export async function getCompareCompaniesData(rawTickers: string[]): Promise<CompareCompaniesResult> {
  if (!isServerApiConfigured()) {
    return { bundles: [], missingTickers: [], unconfigured: true }
  }

  const seen = new Set<string>()
  const tickers: string[] = []
  for (const raw of rawTickers) {
    const clean = raw.trim().toUpperCase()
    if (!clean || seen.has(clean)) continue
    seen.add(clean)
    tickers.push(clean)
    if (tickers.length >= 4) break
  }

  if (tickers.length === 0) {
    tickers.push('VOLV-B', 'SKF-B')
  }

  const results = await Promise.all(
    tickers.map(async (ticker) => {
      const [companyRes, reportsRes, ownershipRes, shortsRes, insidersRes] = await Promise.all([
        safeServerApiCall((c) => c.getCompany(ticker), 21600),
        safeServerApiCall(
          (c) =>
            c.getCompanyReports(ticker, {
              period_type: 'year',
              merge: true,
              limit: 8,
              sort: 'period',
              order: 'desc',
            }),
          21600
        ),
        safeServerApiCall((c) => c.getCompanyFundOwnership(ticker, { limit: 10 }), 21600),
        safeServerApiCall((c) => c.getCompanyShortPositions(ticker, { is_active: true, limit: 50 }), 7200),
        safeServerApiCall((c) => c.getCompanyInsiderTransactions(ticker, { limit: 50 }), 7200),
      ])

      const company = companyRes.result?.data ?? null
      if (!company) return { ticker, bundle: null }

      const bundle: CompareCompanyBundle = {
        company,
        annualReports: reportsRes.result?.data.data ?? [],
        fundOwnership: ownershipRes.result?.data ?? null,
        activeShorts: shortsRes.result?.data.data ?? [],
        insiders: insidersRes.result?.data.data ?? [],
        isSandbox:
          isSandboxCompany(company.ticker) ||
          isSandboxCompany(company.isin) ||
          isSandboxCompany(company.id),
      }
      return { ticker, bundle }
    })
  )

  const bundles: CompareCompanyBundle[] = []
  const missingTickers: string[] = []
  for (const r of results) {
    if (r.bundle) bundles.push(r.bundle)
    else missingTickers.push(r.ticker)
  }

  return { bundles, missingTickers, unconfigured: false }
}
