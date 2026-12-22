import { NextRequest, NextResponse } from 'next/server'
import { searchCachedCatalog } from '@/lib/company-catalog'
import { isServerApiConfigured } from '@/lib/server-api'

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get('q') || '').trim().slice(0, 64)

  const cacheHeaders = {
    'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
  }

  if (q.length < 1) {
    return NextResponse.json(
      { companies: [], funds: [], unconfigured: !isServerApiConfigured() },
      { headers: cacheHeaders }
    )
  }

  const res = await searchCachedCatalog(q, {
    companyLimit: 8,
    fundLimit: 5,
    includeDelisted: true,
  })

  return NextResponse.json(
    {
      companies: res.companies,
      funds: res.funds,
      unconfigured: res.unconfigured,
    },
    { headers: cacheHeaders }
  )
}
