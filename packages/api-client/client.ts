import type {
  ApiResult,
  ApiSnippets,
  BulkReportsResponse,
  CalendarResponse,
  CompaniesResponse,
  CompanyCalendarResponse,
  CompanyDetail,
  CompanyFundOwnershipResponse,
  CompanyReportsResponse,
  CompanyShortPositionsResponse,
  FundDetail,
  FundHoldingsResponse,
  FundNavResponse,
  FundsResponse,
  InsiderTransactionsResponse,
  ListCalendarParams,
  ListBulkReportsParams,
  ListCompaniesParams,
  ListCompanyCalendarParams,
  ListCompanyFundOwnershipParams,
  ListCompanyInsiderTransactionsParams,
  ListCompanyReportsParams,
  ListCompanyShortPositionsParams,
  ListFundNavParams,
  ListFundsParams,
  ListInsiderTransactionsParams,
  ListShortPositionsParams,
  ResponseMetaHeaders,
  ShortPositionsOverviewResponse,
  TestEndpointResponse,
} from './types'

export const DEFAULT_BORSAPI_BASE_URL = 'https://borsapi.se'

export class BorsApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message)
    this.name = 'BorsApiError'
    this.status = status
    this.code = code
  }
}

export interface BorsApiClientConfig {
  baseUrl?: string
  apiKey?: string
  /** Optional extra RequestInit options (e.g. Next.js `{ next: { revalidate: 300 } }`). */
  fetchOptions?: RequestInit & { next?: { revalidate?: number | false; tags?: string[] } }
}

type QueryValue = string | number | boolean | undefined | null
type QueryParams = Record<string, QueryValue>

function buildQueryString(params?: QueryParams): string {
  if (!params) return ''
  const sp = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    sp.set(key, String(value))
  }
  const qs = sp.toString()
  return qs ? `?${qs}` : ''
}

function parseOptionalInt(value: string | null): number | null {
  if (value === null || value === '') return null
  const num = parseInt(value, 10)
  return Number.isNaN(num) ? null : num
}

function parseMetaHeaders(response: Response): ResponseMetaHeaders {
  const raw: Record<string, string> = {}
  const interesting = [
    'x-sandbox',
    'x-ratelimit-limit',
    'x-ratelimit-remaining',
    'x-ratelimit-reset',
    'x-data-delay-days',
    'x-data-cutoff',
    'x-report-count',
    'content-type',
  ]
  for (const key of interesting) {
    const val = response.headers.get(key)
    if (val !== null) raw[key] = val
  }

  return {
    isSandbox: response.headers.get('x-sandbox')?.toLowerCase() === 'true',
    rateLimitLimit: parseOptionalInt(response.headers.get('x-ratelimit-limit')),
    rateLimitRemaining: parseOptionalInt(response.headers.get('x-ratelimit-remaining')),
    rateLimitReset: response.headers.get('x-ratelimit-reset'),
    dataDelayDays: parseOptionalInt(response.headers.get('x-data-delay-days')),
    dataCutoff: response.headers.get('x-data-cutoff'),
    reportCount: parseOptionalInt(response.headers.get('x-report-count')),
    status: response.status,
    raw,
  }
}

export function createBorsApiClient(config: BorsApiClientConfig = {}) {
  const baseUrl = (config.baseUrl || DEFAULT_BORSAPI_BASE_URL).replace(/\/+$/, '')
  const apiKey = config.apiKey?.trim() || ''
  const defaultFetchOptions = config.fetchOptions

  async function request<T>(
    path: string,
    params?: QueryParams,
    overrideOptions?: BorsApiClientConfig['fetchOptions']
  ): Promise<ApiResult<T>> {
    const endpoint = `${path}${buildQueryString(params)}`
    const url = `${baseUrl}${endpoint}`

    const headers = new Headers(defaultFetchOptions?.headers)
    if (overrideOptions?.headers) {
      new Headers(overrideOptions.headers).forEach((value, key) => {
        headers.set(key, value)
      })
    }
    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json')
    }
    if (apiKey && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${apiKey}`)
    }

    const fetchInit: RequestInit & { next?: { revalidate?: number | false; tags?: string[] } } = {
      ...defaultFetchOptions,
      ...overrideOptions,
      method: 'GET',
      headers,
    }

    const response = await fetch(url, fetchInit)
    const metaHeaders = parseMetaHeaders(response)

    if (!response.ok) {
      let message = `HTTP ${response.status} ${response.statusText || 'Error'}`.trim()
      let code = response.status === 404 ? 'NOT_FOUND' : response.status === 401 ? 'UNAUTHORIZED' : 'API_ERROR'
      try {
        const body = (await response.json()) as { error?: string; message?: string; code?: string }
        if (body?.error) message = body.error
        else if (body?.message) message = body.message
        if (body?.code) code = body.code
      } catch {
        // Keep HTTP fallback message
      }
      throw new BorsApiError(message, response.status, code)
    }

    const data = (await response.json()) as T
    return {
      data,
      metaHeaders,
      endpoint,
      url,
    }
  }

  return {
    /** GET /api/v1/companies */
    listCompanies(params?: ListCompaniesParams) {
      return request<CompaniesResponse>('/api/v1/companies', params as QueryParams)
    },

    /** GET /api/v1/companies/:id */
    getCompany(id: string) {
      return request<CompanyDetail>(`/api/v1/companies/${encodeURIComponent(id)}`)
    },

    /** GET /api/v1/reports */
    listReports(params?: ListBulkReportsParams) {
      return request<BulkReportsResponse>('/api/v1/reports', params as QueryParams)
    },

    /** GET /api/v1/companies/:id/reports */
    getCompanyReports(id: string, params?: ListCompanyReportsParams) {
      return request<CompanyReportsResponse>(
        `/api/v1/companies/${encodeURIComponent(id)}/reports`,
        params as QueryParams
      )
    },

    /** GET /api/v1/companies/:id/fund-ownership */
    getCompanyFundOwnership(id: string, params?: ListCompanyFundOwnershipParams) {
      return request<CompanyFundOwnershipResponse>(
        `/api/v1/companies/${encodeURIComponent(id)}/fund-ownership`,
        params as QueryParams
      )
    },

    /** GET /api/v1/companies/:id/insider-transactions */
    getCompanyInsiderTransactions(id: string, params?: ListCompanyInsiderTransactionsParams) {
      return request<InsiderTransactionsResponse>(
        `/api/v1/companies/${encodeURIComponent(id)}/insider-transactions`,
        params as QueryParams
      )
    },

    /** GET /api/v1/insider-transactions */
    listInsiderTransactions(params?: ListInsiderTransactionsParams) {
      return request<InsiderTransactionsResponse>(
        '/api/v1/insider-transactions',
        params as QueryParams
      )
    },

    /** GET /api/v1/companies/:id/short-positions */
    getCompanyShortPositions(id: string, params?: ListCompanyShortPositionsParams) {
      return request<CompanyShortPositionsResponse>(
        `/api/v1/companies/${encodeURIComponent(id)}/short-positions`,
        params as QueryParams
      )
    },

    /** GET /api/v1/short-positions */
    listShortPositions(params?: ListShortPositionsParams) {
      return request<ShortPositionsOverviewResponse>(
        '/api/v1/short-positions',
        params as QueryParams
      )
    },

    /** GET /api/v1/calendar */
    listCalendar(params?: ListCalendarParams) {
      return request<CalendarResponse>('/api/v1/calendar', params as QueryParams)
    },

    /** GET /api/v1/companies/:id/calendar */
    getCompanyCalendar(id: string, params?: ListCompanyCalendarParams) {
      return request<CompanyCalendarResponse>(
        `/api/v1/companies/${encodeURIComponent(id)}/calendar`,
        params as QueryParams
      )
    },

    /** GET /api/v1/funds */
    listFunds(params?: ListFundsParams) {
      return request<FundsResponse>('/api/v1/funds', params as QueryParams)
    },

    /** GET /api/v1/funds/:id */
    getFund(id: string) {
      return request<FundDetail>(`/api/v1/funds/${encodeURIComponent(id)}`)
    },

    /** GET /api/v1/funds/:id/holdings */
    getFundHoldings(id: string, params?: { report_date?: string }) {
      return request<FundHoldingsResponse>(
        `/api/v1/funds/${encodeURIComponent(id)}/holdings`,
        params as QueryParams
      )
    },

    /** GET /api/v1/funds/:id/nav */
    getFundNav(id: string, params?: ListFundNavParams) {
      return request<FundNavResponse>(
        `/api/v1/funds/${encodeURIComponent(id)}/nav`,
        params as QueryParams
      )
    },

    /** GET /api/v1/test */
    testKey() {
      return request<TestEndpointResponse>('/api/v1/test', undefined, { cache: 'no-store' })
    },
  }
}

export type BorsApiClient = ReturnType<typeof createBorsApiClient>

function inferMcpTool(endpointPath: string): string {
  const path = endpointPath.split('?')[0]
  if (/\/companies\/[^/]+\/reports/.test(path)) return 'get_company_reports'
  if (/\/companies\/[^/]+\/fund-ownership/.test(path)) return 'get_company_fund_ownership'
  if (/\/companies\/[^/]+\/insider-transactions/.test(path)) return 'get_company_insider_transactions'
  if (/\/companies\/[^/]+\/short-positions/.test(path)) return 'get_company_short_positions'
  if (/\/companies\/[^/]+\/calendar/.test(path)) return 'get_company_calendar'
  if (/\/companies\/[^/]+$/.test(path)) return 'get_company'
  if (/\/companies/.test(path)) return 'search_companies'
  if (/\/funds\/[^/]+\/holdings/.test(path)) return 'get_fund_holdings'
  if (/\/funds\/[^/]+\/nav/.test(path)) return 'get_fund_nav'
  if (/\/funds\/[^/]+$/.test(path)) return 'get_fund'
  if (/\/funds/.test(path)) return 'search_funds'
  if (/\/insider-transactions/.test(path)) return 'list_insider_transactions'
  if (/\/short-positions/.test(path)) return 'list_short_positions'
  if (/\/calendar/.test(path)) return 'get_report_calendar'
  if (/\/test/.test(path)) return 'test_api_key'
  return 'borsapi_request'
}

function buildMcpArgs(endpointPath: string): Record<string, string | number | boolean> {
  const [pathPart, queryPart] = endpointPath.split('?')
  const args: Record<string, string | number | boolean> = {}

  const companyMatch = pathPart.match(/\/companies\/([^/]+)/)
  if (companyMatch) {
    args.id = decodeURIComponent(companyMatch[1])
  }
  const fundMatch = pathPart.match(/\/funds\/([^/]+)/)
  if (fundMatch) {
    args.id = decodeURIComponent(fundMatch[1])
  }

  if (queryPart) {
    const sp = new URLSearchParams(queryPart)
    sp.forEach((value, key) => {
      if (value === 'true') args[key] = true
      else if (value === 'false') args[key] = false
      else if (/^-?\d+(\.\d+)?$/.test(value)) args[key] = Number(value)
      else args[key] = value
    })
  }
  return args
}

/**
 * Generate ready-to-copy cURL, TypeScript and MCP tool snippets for an endpoint.
 */
export function buildApiSnippets(
  endpointPath: string,
  mcpToolName?: string,
  baseUrl = DEFAULT_BORSAPI_BASE_URL
): ApiSnippets {
  const cleanBase = baseUrl.replace(/\/+$/, '')
  const normalizedPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`
  const fullUrl = `${cleanBase}${normalizedPath}`

  const curl = `curl -X GET "${fullUrl}" \\
  -H "Authorization: Bearer $BORSAPI_API_KEY" \\
  -H "Accept: application/json"`

  const typescript = `const res = await fetch("${fullUrl}", {
  headers: {
    "Authorization": \`Bearer \${process.env.BORSAPI_API_KEY!}\`,
    "Accept": "application/json",
  },
});

if (!res.ok) {
  throw new Error(\`BörsAPI \${res.status}: \${await res.text()}\`);
}

const data = await res.json();
console.log(data);`

  const tool = mcpToolName || inferMcpTool(normalizedPath)
  const args = buildMcpArgs(normalizedPath)
  const mcpTool = `// BörsAPI MCP Server (https://borsapi.se/api/mcp)
{
  "tool": "${tool}",
  "arguments": ${JSON.stringify(args, null, 2).split('\n').join('\n  ')}
}`

  return { curl, typescript, mcpTool }
}
