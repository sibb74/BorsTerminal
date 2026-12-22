/**
 * SERVER-ONLY helper for paginated company & fund catalogs with unified
 * `unstable_cache` and parallel page fetching. Never import from a `'use client'` file.
 */
import { unstable_cache } from 'next/cache'
import type { Company, Fund, ListCompaniesParams } from '@borsterminal/api-client'
import { getServerApiClient, isServerApiConfigured } from './server-api'

export interface CompanyCatalogResult {
  companies: Company[]
  totalFromApi: number
  unconfigured: boolean
  error: string | null
}

/** Sort companies so the richest report coverage appears first, then alphabetically. */
export function sortCompaniesByCoverage(companies: Company[]): Company[] {
  return [...companies].sort((a, b) => {
    const aCount = a.has_reports ? a.report_count || 0 : 0
    const bCount = b.has_reports ? b.report_count || 0 : 0
    if (bCount !== aCount) return bCount - aCount
    return (a.name || '').localeCompare(b.name || '', 'sv')
  })
}

export function hasCompanyReports(company: Company): boolean {
  return Boolean(company.has_reports && (company.report_count ?? 0) > 0)
}

interface RawCatalogPayload {
  companies: Company[]
  totalFromApi: number
}

const PAGE_SIZE = 100
const FUND_PAGE_SIZE = 200
const PARALLEL_BATCH_SIZE = 5

async function fetchAllPagesParallel(
  params: Omit<ListCompaniesParams, 'limit' | 'offset' | 'page'>,
  maxPages: number,
  filterFn?: (company: Company) => boolean
): Promise<RawCatalogPayload> {
  const client = getServerApiClient(0)

  const firstRes = await client.listCompanies({
    ...params,
    limit: PAGE_SIZE,
    offset: 0,
  })

  const firstBatch = firstRes.data.data ?? []
  const totalFromApi = firstRes.data.total ?? firstRes.data.pagination?.total ?? firstBatch.length
  const totalPages = Math.min(maxPages, Math.max(1, Math.ceil(totalFromApi / PAGE_SIZE)))

  const byId = new Map<string, Company>()
  for (const company of firstBatch) {
    if (!filterFn || filterFn(company)) {
      byId.set(company.id, company)
    }
  }

  if (firstBatch.length >= PAGE_SIZE && totalPages > 1) {
    const remainingPages: number[] = []
    for (let page = 1; page < totalPages; page++) {
      remainingPages.push(page)
    }

    for (let i = 0; i < remainingPages.length; i += PARALLEL_BATCH_SIZE) {
      const batchPages = remainingPages.slice(i, i + PARALLEL_BATCH_SIZE)
      const results = await Promise.all(
        batchPages.map((page) =>
          client.listCompanies({
            ...params,
            limit: PAGE_SIZE,
            offset: page * PAGE_SIZE,
          })
        )
      )
      for (const res of results) {
        const items = res.data.data ?? []
        for (const company of items) {
          if (!filterFn || filterFn(company)) {
            byId.set(company.id, company)
          }
        }
      }
    }
  }

  return {
    companies: sortCompaniesByCoverage(Array.from(byId.values())),
    totalFromApi: totalFromApi || byId.size,
  }
}

async function fetchAllFundsParallel(maxPages = 10): Promise<Fund[]> {
  const client = getServerApiClient(0)
  const firstRes = await client.listFunds({ limit: FUND_PAGE_SIZE, offset: 0 })
  const firstBatch = firstRes.data.data ?? []
  const total = firstRes.data.pagination?.total ?? firstBatch.length
  const totalPages = Math.min(maxPages, Math.max(1, Math.ceil(total / FUND_PAGE_SIZE)))

  const byId = new Map<string, Fund>()
  for (const fund of firstBatch) {
    byId.set(fund.id, fund)
  }

  if (firstBatch.length >= FUND_PAGE_SIZE && totalPages > 1) {
    const remainingPages: number[] = []
    for (let page = 1; page < totalPages; page++) {
      remainingPages.push(page)
    }

    for (let i = 0; i < remainingPages.length; i += PARALLEL_BATCH_SIZE) {
      const batchPages = remainingPages.slice(i, i + PARALLEL_BATCH_SIZE)
      const results = await Promise.all(
        batchPages.map((page) =>
          client.listFunds({ limit: FUND_PAGE_SIZE, offset: page * FUND_PAGE_SIZE })
        )
      )
      for (const res of results) {
        for (const fund of res.data.data ?? []) {
          byId.set(fund.id, fund)
        }
      }
    }
  }

  return Array.from(byId.values()).sort((a, b) => (b.aum_sek ?? 0) - (a.aum_sek ?? 0))
}

// Keep canonical cached datasets so market chips and /api/search share warm caches
const getCachedSwedishCompanies = unstable_cache(
  async () => fetchAllPagesParallel({ country: 'SE', market: 'all' }, 12),
  ['borsterminal-catalog-se-v1'],
  { revalidate: 21600 }
)

const getCachedUsCompanies = unstable_cache(
  async () => fetchAllPagesParallel({ country: 'US', market: 'all' }, 8),
  ['borsterminal-catalog-us-v1'],
  { revalidate: 21600 }
)

const getCachedDelistedCompanies = unstable_cache(
  async () =>
    fetchAllPagesParallel(
      { include_delisted: true, only_delisted: true },
      10,
      (c) => !c.is_active
    ),
  ['borsterminal-catalog-delisted-v1'],
  { revalidate: 86400 }
)

const getCachedFunds = unstable_cache(
  async () => fetchAllFundsParallel(10),
  ['borsterminal-catalog-funds-v1'],
  { revalidate: 21600 }
)

async function runCachedCatalog(loader: () => Promise<RawCatalogPayload>): Promise<CompanyCatalogResult> {
  if (!isServerApiConfigured()) {
    return {
      companies: [],
      totalFromApi: 0,
      unconfigured: true,
      error: null,
    }
  }

  try {
    const payload = await loader()
    return {
      companies: payload.companies,
      totalFromApi: payload.totalFromApi,
      unconfigured: false,
      error: null,
    }
  } catch (err) {
    return {
      companies: [],
      totalFromApi: 0,
      unconfigured: false,
      error: err instanceof Error ? err.message : 'Kunde inte hämta bolagskatalogen',
    }
  }
}

export async function getSwedishMarketCatalog(market?: string): Promise<CompanyCatalogResult> {
  const result = await runCachedCatalog(getCachedSwedishCompanies)
  if (!market || result.unconfigured || result.error) return result

  const normalized = market.toUpperCase()
  const filtered = result.companies.filter((c) => (c.market || '').toUpperCase() === normalized)
  return {
    ...result,
    companies: filtered,
  }
}

export async function getUsCatalog(): Promise<CompanyCatalogResult> {
  return runCachedCatalog(getCachedUsCompanies)
}

export async function getDelistedCatalog(search?: string): Promise<CompanyCatalogResult> {
  const result = await runCachedCatalog(getCachedDelistedCompanies)
  const q = (search || '').trim().toLowerCase()
  if (!q || result.unconfigured || result.error) return result

  const filtered = result.companies.filter(
    (c) =>
      (c.name || '').toLowerCase().includes(q) ||
      (c.ticker || '').toLowerCase().includes(q) ||
      (c.isin || '').toLowerCase().includes(q)
  )
  return {
    ...result,
    companies: filtered,
  }
}

function scoreCompanyMatch(company: Company, q: string): number {
  const ticker = (company.ticker || '').toLowerCase()
  const name = (company.name || '').toLowerCase()
  const isin = (company.isin || '').toLowerCase()
  if (ticker === q || isin === q) return 100
  if (ticker.startsWith(q)) return 80
  if (name.startsWith(q)) return 70
  if (ticker.includes(q)) return 50
  if (name.includes(q)) return 40
  if (isin.includes(q)) return 30
  return 0
}

function scoreFundMatch(fund: Fund, q: string): number {
  const isin = (fund.isin || '').toLowerCase()
  const name = (fund.name || '').toLowerCase()
  const manager = (fund.manager_name || '').toLowerCase()
  if (isin === q) return 100
  if (name.startsWith(q)) return 80
  if (name.includes(q)) return 50
  if (manager.includes(q)) return 35
  if (isin.includes(q)) return 30
  return 0
}

/**
 * Search companies and funds purely in-memory against `unstable_cache` catalogs.
 * Protects BörsAPI from uncached query-string DoS amplification.
 */
export async function searchCachedCatalog(
  rawQuery: string,
  options: {
    companyLimit?: number
    fundLimit?: number
    market?: string
    country?: string
    includeDelisted?: boolean
  } = {}
): Promise<{
  companies: Company[]
  funds: Fund[]
  totalCompanies: number
  unconfigured: boolean
}> {
  if (!isServerApiConfigured()) {
    return { companies: [], funds: [], totalCompanies: 0, unconfigured: true }
  }

  const q = rawQuery.trim().slice(0, 64).toLowerCase()
  if (!q) {
    return { companies: [], funds: [], totalCompanies: 0, unconfigured: false }
  }

  const companyLimit = options.companyLimit ?? 8
  const fundLimit = options.fundLimit ?? 5
  const marketFilter = options.market?.toUpperCase()
  const countryFilter = options.country?.toUpperCase()
  const wantSe = !countryFilter || countryFilter === 'SE' || countryFilter === 'ALL'
  const wantUs = !countryFilter || countryFilter === 'US' || countryFilter === 'ALL'
  const wantDelisted = Boolean(options.includeDelisted)
  const wantFunds = fundLimit > 0

  const [seRes, usRes, delRes, fundRes] = await Promise.allSettled([
    wantSe ? getCachedSwedishCompanies() : Promise.resolve({ companies: [] as Company[], totalFromApi: 0 }),
    wantUs ? getCachedUsCompanies() : Promise.resolve({ companies: [] as Company[], totalFromApi: 0 }),
    wantDelisted ? getCachedDelistedCompanies() : Promise.resolve({ companies: [] as Company[], totalFromApi: 0 }),
    wantFunds ? getCachedFunds() : Promise.resolve([] as Fund[]),
  ])

  const companyById = new Map<string, Company>()
  for (const res of [seRes, usRes, delRes]) {
    if (res.status === 'fulfilled') {
      for (const c of res.value.companies) {
        if (marketFilter && (c.market || '').toUpperCase() !== marketFilter) continue
        if (countryFilter && countryFilter !== 'ALL' && (c.country || '').toUpperCase() !== countryFilter) continue
        companyById.set(c.id, c)
      }
    }
  }

  const scoredCompanies: { item: Company; score: number }[] = []
  for (const company of companyById.values()) {
    const score = scoreCompanyMatch(company, q)
    if (score > 0) scoredCompanies.push({ item: company, score })
  }
  scoredCompanies.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    const repDiff = (b.item.has_reports ? b.item.report_count || 0 : 0) - (a.item.has_reports ? a.item.report_count || 0 : 0)
    if (repDiff !== 0) return repDiff
    return (a.item.name || '').localeCompare(b.item.name || '', 'sv')
  })

  const scoredFunds: { item: Fund; score: number }[] = []
  if (wantFunds && fundRes.status === 'fulfilled') {
    for (const fund of fundRes.value) {
      const score = scoreFundMatch(fund, q)
      if (score > 0) scoredFunds.push({ item: fund, score })
    }
    scoredFunds.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      return (b.item.aum_sek ?? 0) - (a.item.aum_sek ?? 0)
    })
  }

  return {
    companies: scoredCompanies.slice(0, companyLimit).map((x) => x.item),
    funds: scoredFunds.slice(0, fundLimit).map((x) => x.item),
    totalCompanies: scoredCompanies.length,
    unconfigured: false,
  }
}
