/**
 * Sandbox target identifiers (0 quota consumption on BörsAPI).
 */
export interface SandboxTarget {
  label: string
  sublabel: string
  href: string
  identifier: string
  type: 'company' | 'fund'
}

export const SANDBOX_COMPANY_IDENTIFIERS = new Set([
  'VOLV-A',
  'VOLV-B',
  'VOLVA',
  'VOLVB',
  'SKF-A',
  'SKF-B',
  'SKFA',
  'SKFB',
  'SE0000115446',
  'SE0000115420',
  'SE0000108227',
  'SE0000108201',
  '4ab76fca-5a61-4de0-a5fe-0c1505374888',
  '7c420d8a-0262-4cb5-8776-8477ea725c1b',
  '1ba7146f-d9ff-45a1-9d6a-d1475331287c',
  'c2f608f9-9c6d-4106-9671-56c97a5a5934',
])

export const SANDBOX_FUND_ISINS = new Set([
  'SE0004297927', // Spiltan Aktiefond Investmentbolag
  'SE0000429821', // Legacy alias
])

export const SANDBOX_TARGETS: SandboxTarget[] = [
  {
    label: 'VOLV-B',
    sublabel: 'Volvo B · Sandbox',
    href: '/bolag/VOLV-B',
    identifier: 'VOLV-B',
    type: 'company',
  },
  {
    label: 'VOLV-A',
    sublabel: 'Volvo A · Sandbox',
    href: '/bolag/VOLV-A',
    identifier: 'VOLV-A',
    type: 'company',
  },
  {
    label: 'SKF-B',
    sublabel: 'SKF B · Sandbox',
    href: '/bolag/SKF-B',
    identifier: 'SKF-B',
    type: 'company',
  },
  {
    label: 'SKF-A',
    sublabel: 'SKF A · Sandbox',
    href: '/bolag/SKF-A',
    identifier: 'SKF-A',
    type: 'company',
  },
  {
    label: 'Spiltan Aktiefond Investmentbolag',
    sublabel: 'SE0004297927 · Sandbox-fond',
    href: '/fonder/SE0004297927',
    identifier: 'SE0004297927',
    type: 'fund',
  },
]

function normalizeIdentifier(identifier: string | null | undefined): string {
  if (!identifier) return ''
  return identifier.trim().toUpperCase().replace(/\.(ST|STX|XSTO)$/i, '').replace(/[._/ ]+/g, '-')
}

export function isSandboxCompany(identifier: string | null | undefined): boolean {
  if (!identifier) return false
  const raw = identifier.trim()
  if (SANDBOX_COMPANY_IDENTIFIERS.has(raw.toLowerCase())) return true
  const upper = raw.toUpperCase()
  if (SANDBOX_COMPANY_IDENTIFIERS.has(upper)) return true
  return SANDBOX_COMPANY_IDENTIFIERS.has(normalizeIdentifier(raw))
}

export function isSandboxFund(isinOrId: string | null | undefined): boolean {
  if (!isinOrId) return false
  return SANDBOX_FUND_ISINS.has(isinOrId.trim().toUpperCase())
}

const MARKET_LABELS: Record<string, string> = {
  XSTO: 'Nasdaq Stockholm',
  FNSE: 'Nasdaq First North',
  XSAT: 'Spotlight Stock Market',
  NSME: 'NGM Nordic SME',
  NGM: 'NGM Nordic SME',
  XHEL: 'Nasdaq Helsinki',
  XCSE: 'Nasdaq Copenhagen',
  XOSL: 'Oslo Børs',
  XNAS: 'Nasdaq (US)',
  XNYS: 'NYSE (US)',
}

const MARKET_SHORT_LABELS: Record<string, string> = {
  XSTO: 'STO',
  FNSE: 'FN',
  XSAT: 'SPOT',
  NSME: 'SME',
  NGM: 'NGM',
  XHEL: 'HEL',
  XCSE: 'CSE',
  XOSL: 'OSL',
  XNAS: 'NAS',
  XNYS: 'NYSE',
}

export function marketLabel(market: string | null | undefined): string {
  if (!market) return 'Okänd lista'
  return MARKET_LABELS[market.toUpperCase()] ?? market.toUpperCase()
}

export function marketShortLabel(market: string | null | undefined): string {
  if (!market) return '—'
  return MARKET_SHORT_LABELS[market.toUpperCase()] ?? market.toUpperCase()
}

export function formatNumber(
  value: number | null | undefined,
  options?: { decimals?: number; maximumFractionDigits?: number; minimumFractionDigits?: number }
): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return '—'
  }
  const num = Number(value)
  const decimals = options?.decimals
  return new Intl.NumberFormat('sv-SE', {
    minimumFractionDigits: decimals ?? options?.minimumFractionDigits ?? 0,
    maximumFractionDigits: decimals ?? options?.maximumFractionDigits ?? 2,
  }).format(num)
}

export function formatSEK(
  value: number | null | undefined,
  options?: { compact?: boolean; decimals?: number; currency?: string }
): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return '—'
  }
  const num = Number(value)
  const currency = options?.currency ?? 'SEK'
  if (options?.compact) {
    return `${formatCompactNumber(num, options?.decimals ?? 1)} ${currency}`
  }
  return `${new Intl.NumberFormat('sv-SE', {
    minimumFractionDigits: options?.decimals ?? 0,
    maximumFractionDigits: options?.decimals ?? 0,
  }).format(num)} ${currency}`
}

export function formatCompactNumber(
  value: number | null | undefined,
  decimals = 1
): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return '—'
  }
  const num = Number(value)
  const abs = Math.abs(num)
  const sign = num < 0 ? '−' : ''
  const fmt = (n: number, d = decimals) =>
    new Intl.NumberFormat('sv-SE', {
      minimumFractionDigits: 0,
      maximumFractionDigits: d,
    }).format(n)

  if (abs >= 1e12) return `${sign}${fmt(abs / 1e12)} bn`
  if (abs >= 1e9) return `${sign}${fmt(abs / 1e9)} md`
  if (abs >= 1e6) return `${sign}${fmt(abs / 1e6)} mn`
  if (abs >= 1e3) return `${sign}${fmt(abs / 1e3, 0)} t`
  return `${sign}${fmt(abs, 0)}`
}

export function formatPercent(
  value: number | null | undefined,
  options?: { decimals?: number; signed?: boolean }
): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return '—'
  }
  const num = Number(value)
  const decimals = options?.decimals ?? 2
  const prefix = options?.signed && num > 0 ? '+' : ''
  const formatted = new Intl.NumberFormat('sv-SE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num)
  return `${prefix}${formatted} %`
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const datePart = value.slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
    const parsed = new Date(value)
    if (Number.isNaN(parsed.getTime())) return value
    return parsed.toISOString().slice(0, 10)
  }
  return datePart
}

/**
 * Build a BörsAPI URL with UTM tracking parameters for Börsterminal attribution.
 */
export function borsapiUrl(
  path = '/',
  medium = 'app',
  campaign = 'borsterminal'
): string {
  const base = (process.env.NEXT_PUBLIC_BORSAPI_BASE_URL || 'https://borsapi.se').replace(/\/+$/, '')
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const url = new URL(`${base}${normalizedPath}`)
  url.searchParams.set('utm_source', 'borsterminal')
  url.searchParams.set('utm_medium', medium)
  url.searchParams.set('utm_campaign', campaign)
  return url.toString()
}

/**
 * Serialize JSON-LD safely for inline `<script>` tags by escaping `<`.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

/**
 * Validate external URLs before placing them in anchor `href` attributes.
 */
export function safeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null
  try {
    const parsed = new URL(raw.trim())
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}
