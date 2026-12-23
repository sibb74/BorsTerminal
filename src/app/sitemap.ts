import type { MetadataRoute } from 'next'
import type { Company, Fund } from '@borsterminal/api-client'
import { getServerApiClient, isServerApiConfigured } from '@/lib/server-api'

const STATIC_ROUTES = [
  { path: '/', priority: 1.0, changeFrequency: 'daily' as const },
  { path: '/bolag', priority: 0.9, changeFrequency: 'daily' as const },
  { path: '/screener', priority: 0.9, changeFrequency: 'daily' as const },
  { path: '/jamfor', priority: 0.85, changeFrequency: 'weekly' as const },
  { path: '/avnoterade', priority: 0.85, changeFrequency: 'weekly' as const },
  { path: '/fonder', priority: 0.9, changeFrequency: 'daily' as const },
  { path: '/kalender', priority: 0.9, changeFrequency: 'daily' as const },
  { path: '/insynshandel', priority: 0.85, changeFrequency: 'daily' as const },
  { path: '/blankning', priority: 0.85, changeFrequency: 'daily' as const },
  { path: '/om', priority: 0.7, changeFrequency: 'monthly' as const },
]

export async function generateSitemaps() {
  return [
    { id: 'static' },
    { id: 'companies-se' },
    { id: 'companies-us' },
    { id: 'companies-delisted' },
    { id: 'funds' },
  ]
}

async function fetchPaginatedCompanies(
  params: {
    country?: string
    market?: string
    include_delisted?: boolean
    only_delisted?: boolean
  },
  maxPages: number,
  filterFn?: (company: Company) => boolean
): Promise<Company[]> {
  const client = getServerApiClient(86400)
  const limit = 100
  const collected: Company[] = []

  try {
    for (let page = 0; page < maxPages; page++) {
      const offset = page * limit
      const res = await client.listCompanies({
        ...params,
        limit,
        offset,
      })
      const batch = res.data.data ?? []
      if (batch.length === 0) break

      for (const company of batch) {
        if (!filterFn || filterFn(company)) {
          collected.push(company)
        }
      }

      const total = res.data.pagination?.total ?? res.data.total ?? 0
      const hasMore = res.data.pagination?.has_more
      if (hasMore === false || (total > 0 && offset + batch.length >= total) || batch.length < limit) {
        break
      }
    }
  } catch {
    // Return whatever entries were accumulated before the error
  }

  return collected
}

async function fetchPaginatedFunds(maxPages: number): Promise<Fund[]> {
  const client = getServerApiClient(86400)
  const limit = 200
  const collected: Fund[] = []

  try {
    for (let page = 0; page < maxPages; page++) {
      const offset = page * limit
      const res = await client.listFunds({
        limit,
        offset,
      })
      const batch = res.data.data ?? []
      if (batch.length === 0) break

      collected.push(...batch)

      const total = res.data.pagination?.total ?? 0
      const hasMore = res.data.pagination?.has_more
      if (hasMore === false || (total > 0 && offset + batch.length >= total) || batch.length < limit) {
        break
      }
    }
  } catch {
    // Return whatever entries were accumulated before the error
  }

  return collected
}

export default async function sitemap({
  id,
}: {
  id: string
}): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://borsterminal.se').replace(/\/+$/, '')
  const now = new Date()

  if (id === 'static') {
    return STATIC_ROUTES.map((route) => ({
      url: `${siteUrl}${route.path}`,
      lastModified: now,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    }))
  }

  if (!isServerApiConfigured()) {
    return []
  }

  if (id === 'companies-se') {
    const companies = await fetchPaginatedCompanies(
      { country: 'SE', market: 'all' },
      25,
      (c) => Boolean(c.has_reports && (c.report_count ?? 0) > 0)
    )
    return companies
      .filter((c) => c.ticker || c.isin)
      .map((c) => ({
        url: `${siteUrl}/bolag/${encodeURIComponent(c.ticker || c.isin!)}`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.8,
      }))
  }

  if (id === 'companies-us') {
    const companies = await fetchPaginatedCompanies(
      { country: 'US', market: 'all' },
      10,
      (c) => Boolean(c.has_reports && (c.report_count ?? 0) > 0)
    )
    return companies
      .filter((c) => c.ticker || c.isin)
      .map((c) => ({
        url: `${siteUrl}/bolag/${encodeURIComponent(c.ticker || c.isin!)}`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.7,
      }))
  }

  if (id === 'companies-delisted') {
    const companies = await fetchPaginatedCompanies(
      { include_delisted: true, only_delisted: true },
      20,
      (c) => !c.is_active && Boolean(c.has_reports && (c.report_count ?? 0) > 0)
    )
    return companies
      .filter((c) => c.ticker || c.isin)
      .map((c) => ({
        url: `${siteUrl}/bolag/${encodeURIComponent(c.ticker || c.isin!)}`,
        lastModified: c.delisted_at ? new Date(c.delisted_at) : now,
        changeFrequency: 'monthly',
        priority: 0.5,
      }))
  }

  if (id === 'funds') {
    const funds = await fetchPaginatedFunds(15)
    return funds
      .filter((f) => Boolean(f.isin))
      .map((f) => ({
        url: `${siteUrl}/fonder/${encodeURIComponent(f.isin)}`,
        lastModified: f.latest_nav_date ? new Date(f.latest_nav_date) : now,
        changeFrequency: 'weekly',
        priority: 0.75,
      }))
  }

  return []
}
