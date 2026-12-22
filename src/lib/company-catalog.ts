/**
 * SERVER-ONLY helper for paginated company catalogs with unified `unstable_cache`
 * and parallel page fetching. Never import this module from a `'use client'` file.
 */
import { unstable_cache } from 'next/cache'
import type { Company, ListCompaniesParams } from '@borsterminal/api-client'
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
const PARALLEL_BATCH_SIZE = 5

async function fetchAllPagesParallel(
  params: Omit<ListCompaniesParams, 'limit' | 'offset' | 'page'>,
  maxPages: number,
  filterFn?: (company: Company) => boolean
): Promise<RawCatalogPayload> {
  const client = getServerApiClient(0)

  // Fetch page 0 first to learn the real total count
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

  // Fetch remaining pages in parallel batches to avoid sequential 2s+ waterfalls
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

// Keep only 3 canonical cached datasets so all Swedish market chips share ONE warm cache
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
