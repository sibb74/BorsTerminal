import { NextRequest, NextResponse } from 'next/server'
import { isServerApiConfigured, safeServerApiCall } from '@/lib/server-api'

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q')?.trim() || ''

  const cacheHeaders = {
    'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
  }

  if (q.length < 1) {
    return NextResponse.json(
      { companies: [], funds: [], unconfigured: !isServerApiConfigured() },
      { headers: cacheHeaders }
    )
  }

  if (!isServerApiConfigured()) {
    return NextResponse.json(
      { companies: [], funds: [], unconfigured: true },
      { headers: cacheHeaders }
    )
  }

  const [companiesRes, fundsRes] = await Promise.all([
    safeServerApiCall(
      (client) =>
        client.listCompanies({
          search: q,
          include_delisted: true,
          market: 'all',
          limit: 8,
        }),
      300
    ),
    safeServerApiCall(
      (client) =>
        client.listFunds({
          search: q,
          limit: 5,
        }),
      300
    ),
  ])

  return NextResponse.json(
    {
      companies: companiesRes.result?.data.data ?? [],
      funds: fundsRes.result?.data.data ?? [],
      unconfigured: companiesRes.unconfigured && fundsRes.unconfigured,
    },
    { headers: cacheHeaders }
  )
}
