/**
 * SERVER-ONLY helper for calling BörsAPI from Server Components and Route Handlers.
 * Never import this module from a `'use client'` file — `BORSTERMINAL_SERVICE_KEY`
 * must stay strictly on the server.
 */
import {
  BorsApiError,
  createBorsApiClient,
  DEFAULT_BORSAPI_BASE_URL,
  type ApiResult,
  type BorsApiClient,
} from '@borsterminal/api-client'

export interface SafeApiCallResult<T> {
  result: ApiResult<T> | null
  unconfigured: boolean
  error: string | null
  status: number | null
}

function getServiceKey(): string {
  return (process.env.BORSTERMINAL_SERVICE_KEY || process.env.BORSAPI_API_KEY || '').trim()
}

export function getServerBaseUrl(): string {
  return (process.env.BORSAPI_BASE_URL || DEFAULT_BORSAPI_BASE_URL).replace(/\/+$/, '')
}

export function isServerApiConfigured(): boolean {
  return getServiceKey().length > 0
}

export function getServerApiClient(revalidateSeconds = 300): BorsApiClient {
  return createBorsApiClient({
    baseUrl: getServerBaseUrl(),
    apiKey: getServiceKey(),
    fetchOptions:
      revalidateSeconds === 0
        ? { cache: 'no-store' }
        : { next: { revalidate: revalidateSeconds } },
  })
}

/**
 * Execute a server-side BörsAPI call safely so builds and pages never crash
 * when `BORSTERMINAL_SERVICE_KEY` is missing or the upstream API returns an error.
 */
export async function safeServerApiCall<T>(
  fn: (client: BorsApiClient) => Promise<ApiResult<T>>,
  revalidateSeconds = 300
): Promise<SafeApiCallResult<T>> {
  if (!isServerApiConfigured()) {
    return {
      result: null,
      unconfigured: true,
      error: null,
      status: null,
    }
  }

  try {
    const client = getServerApiClient(revalidateSeconds)
    const result = await fn(client)
    return {
      result,
      unconfigured: false,
      error: null,
      status: result.metaHeaders.status,
    }
  } catch (err) {
    if (err instanceof BorsApiError) {
      return {
        result: null,
        unconfigured: false,
        error: err.message,
        status: err.status,
      }
    }
    return {
      result: null,
      unconfigured: false,
      error: err instanceof Error ? err.message : 'Kunde inte hämta data från BörsAPI',
      status: null,
    }
  }
}
