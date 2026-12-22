/**
 * SERVER-ONLY helper for paginated company catalogs with ISR caching.
 * Never import this module from a `'use client'` file.
 */
import type { Company, ListCompaniesParams } from '@borsterminal/api-client'
import { safeServerApiCall } from './server-api'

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

export async function fetchCompanyCatalog(
  params: Omit<ListCompaniesParams, 'limit' | 'offset' | 'page'>,
  options: { maxPages?: number; revalidate?: number; filterFn?: (company: Company) => boolean } = {}
): Promise<CompanyCatalogResult> {
  const maxPages = options.maxPages ?? 10
  const revalidate = options.revalidate ?? 21600
  const pageSize = 100

  const byId = new Map<string, Company>()
  let totalFromApi = 0
  let unconfigured = false
  let error: string | null = null

  for (let page = 0; page < maxPages; page++) {
    const offset = page * pageSize
    const res = await safeServerApiCall(
      (client) =>
        client.listCompanies({
          ...params,
          limit: pageSize,
          offset,
        }),
      revalidate
    )

    if (res.unconfigured) {
      unconfigured = true
      break
    }

    if (res.error || !res.result) {
      if (page === 0) error = res.error || 'Kunde inte hämta bolagskatalogen'
      break
    }

    const batch = res.result.data.data ?? []
    totalFromApi = res.result.data.total ?? res.result.data.pagination?.total ?? totalFromApi

    for (const company of batch) {
      if (!options.filterFn || options.filterFn(company)) {
        byId.set(company.id, company)
      }
    }

    if (batch.length < pageSize || (totalFromApi > 0 && offset + batch.length >= totalFromApi)) {
      break
    }
  }

  return {
    companies: sortCompaniesByCoverage(Array.from(byId.values())),
    totalFromApi: totalFromApi || byId.size,
    unconfigured,
    error,
  }
}
