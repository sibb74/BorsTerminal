import type { Metadata } from 'next'
import Link from 'next/link'
import { Archive, Building2, ChevronLeft, ChevronRight, ExternalLink, Search } from 'lucide-react'
import { ApiInspectButton } from '@/components/inspector/ApiInspectorDrawer'
import {
  fetchCompanyCatalog,
  hasCompanyReports,
  sortCompaniesByCoverage,
} from '@/lib/company-catalog'
import {
  borsapiUrl,
  formatNumber,
  isSandboxCompany,
  marketLabel,
  marketShortLabel,
} from '@/lib/format'
import { safeServerApiCall } from '@/lib/server-api'
import { cn } from '@/lib/utils'

export const revalidate = 21600

export const metadata: Metadata = {
  title: 'Bolagskatalog — Svenska & S&P 500-bolag',
  description:
    'Utforska svenska börsbolag på Nasdaq Stockholm, First North, Spotlight, NGM Nordic SME samt S&P 500. Sök på namn, ticker eller ISIN med direktåtkomst till rapporter, fondägande, insynshandel och blankning.',
  alternates: {
    canonical: 'https://borsterminal.se/bolag',
  },
}

interface BolagPageProps {
  searchParams: Promise<{
    q?: string
    market?: string
    country?: string
    page?: string
    all?: string
  }>
}

interface FilterChip {
  label: string
  href: string
  active: boolean
}

const PAGE_SIZE = 50

export default async function BolagPage({ searchParams }: BolagPageProps) {
  const sp = await searchParams
  const q = (sp.q || '').trim()
  const market = (sp.market || '').trim().toUpperCase()
  const country = (sp.country || '').trim().toUpperCase()
  const showAll = sp.all === '1'
  const rawPage = Number.parseInt(sp.page || '1', 10)
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1
  const offset = (page - 1) * PAGE_SIZE

  // Default to Nasdaq Stockholm (XSTO) when browsing without explicit filters (~97% report coverage)
  const hasExplicitScope = Boolean(q || market || country)
  const effectiveMarket = market || (!hasExplicitScope ? 'XSTO' : undefined)
  const effectiveCountry = effectiveMarket ? undefined : country || (q ? undefined : 'SE')

  let companies = [] as Awaited<ReturnType<typeof fetchCompanyCatalog>>['companies']
  let total = 0
  let totalInScope = 0
  let coveredInScope = 0
  let unconfigured = false
  let error: string | null = null
  let inspectData: unknown = null
  let inspectMetaHeaders = null

  if (q) {
    const res = await safeServerApiCall(
      (client) =>
        client.listCompanies({
          search: q,
          market: effectiveMarket,
          country: effectiveCountry,
          limit: PAGE_SIZE,
          offset,
        }),
      revalidate
    )
    const raw = res.result?.data.data ?? []
    companies = sortCompaniesByCoverage(raw)
    total = res.result?.data.total ?? res.result?.data.pagination?.total ?? raw.length
    totalInScope = total
    coveredInScope = raw.filter(hasCompanyReports).length
    unconfigured = res.unconfigured
    error = res.error
    inspectData = res.result ? { ...res.result.data, data: companies.slice(0, 10) } : null
    inspectMetaHeaders = res.result?.metaHeaders ?? null
  } else {
    const maxPages = effectiveCountry === 'SE' || effectiveCountry === 'US' ? 10 : 5
    const catalog = await fetchCompanyCatalog(
      {
        market: effectiveMarket,
        country: effectiveCountry,
      },
      { maxPages, revalidate }
    )
    unconfigured = catalog.unconfigured
    error = catalog.error
    totalInScope = catalog.companies.length
    const covered = catalog.companies.filter(hasCompanyReports)
    coveredInScope = covered.length

    const filtered = showAll ? catalog.companies : covered
    total = filtered.length
    companies = filtered.slice(offset, offset + PAGE_SIZE)
    inspectData = {
      data: companies.slice(0, 10),
      total: catalog.totalFromApi,
      filtered_total: total,
      sorted_by: 'report_count_desc',
    }
  }

  const missingReportsCount = Math.max(0, totalInScope - coveredInScope)
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const qsForApi = new URLSearchParams()
  if (q) qsForApi.set('search', q)
  if (effectiveMarket) qsForApi.set('market', effectiveMarket)
  if (effectiveCountry) qsForApi.set('country', effectiveCountry)
  qsForApi.set('limit', String(PAGE_SIZE))
  qsForApi.set('offset', String(offset))
  const inspectEndpoint = `/api/v1/companies?${qsForApi.toString()}`

  const makeFilterHref = (nextMarket?: string, nextCountry?: string, nextAll?: boolean) => {
    const p = new URLSearchParams()
    if (q) p.set('q', q)
    if (nextMarket) p.set('market', nextMarket)
    if (nextCountry) p.set('country', nextCountry)
    if (nextAll) p.set('all', '1')
    const str = p.toString()
    return str ? `/bolag?${str}` : '/bolag'
  }

  const makePageHref = (targetPage: number) => {
    const p = new URLSearchParams()
    if (q) p.set('q', q)
    if (market) p.set('market', market)
    if (country) p.set('country', country)
    if (showAll) p.set('all', '1')
    if (targetPage > 1) p.set('page', String(targetPage))
    const str = p.toString()
    return str ? `/bolag?${str}` : '/bolag'
  }

  const chips: FilterChip[] = [
    {
      label: 'Nasdaq Stockholm',
      href: makeFilterHref('XSTO', undefined, showAll),
      active: effectiveMarket === 'XSTO',
    },
    {
      label: 'First North',
      href: makeFilterHref('FNSE', undefined, showAll),
      active: effectiveMarket === 'FNSE',
    },
    {
      label: 'Spotlight',
      href: makeFilterHref('XSAT', undefined, showAll),
      active: effectiveMarket === 'XSAT',
    },
    {
      label: 'Nordic SME',
      href: makeFilterHref('NSME', undefined, showAll),
      active: effectiveMarket === 'NSME',
    },
    {
      label: 'Alla SE',
      href: makeFilterHref(undefined, 'SE', showAll),
      active: !effectiveMarket && effectiveCountry === 'SE',
    },
    {
      label: 'S&P 500 / US',
      href: makeFilterHref(undefined, 'US', showAll),
      active: !effectiveMarket && effectiveCountry === 'US',
    },
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-terminal-border pb-5">
        <div>
          <div className="mb-1.5 flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-terminal-emerald">
            <Building2 className="h-3.5 w-3.5" />
            <span>Bolagskatalog</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-terminal-text sm:text-3xl">
            Börsnoterade bolag
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-terminal-text-secondary">
            Strukturerad finansiell data för svenska och amerikanska bolag. Listan visar bolag med fullständig rapporttäckning först — sortering efter antal rapporter.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/avnoterade"
            className="inline-flex items-center gap-1.5 rounded border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 font-mono text-xs text-amber-300 transition hover:bg-amber-500/20"
          >
            <Archive className="h-3.5 w-3.5" />
            Avnoterade
          </Link>
          <ApiInspectButton
            endpoint={inspectEndpoint}
            title="Bolagskatalog — GET /api/v1/companies"
            mcpToolName="search_companies"
            data={inspectData}
            metaHeaders={inspectMetaHeaders}
            size="sm"
          />
        </div>
      </header>

      {/* Search & Filters */}
      <section className="mt-5 space-y-3">
        <form method="GET" action="/bolag" className="flex flex-wrap items-center gap-2">
          {market ? <input type="hidden" name="market" value={market} /> : null}
          {!market && country ? <input type="hidden" name="country" value={country} /> : null}
          {showAll ? <input type="hidden" name="all" value="1" /> : null}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-terminal-muted" />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Sök bolagsnamn, ticker (t.ex. VOLV-B) eller ISIN..."
              className="w-full rounded-md border border-terminal-border bg-terminal-panel py-2 pl-9 pr-3 font-mono text-xs text-terminal-text placeholder:text-terminal-muted focus:border-terminal-emerald focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-md bg-terminal-emerald px-4 py-2 font-mono text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
          >
            Sök
          </button>
          {q ? (
            <Link
              href={makeFilterHref(market || undefined, market ? undefined : country || undefined, showAll)}
              className="rounded-md border border-terminal-border bg-terminal-panel px-3 py-2 font-mono text-xs text-terminal-text-secondary transition hover:text-terminal-text"
            >
              Rensa
            </Link>
          ) : null}
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {chips.map((chip) => (
              <Link
                key={chip.label}
                href={chip.href}
                className={cn(
                  'rounded border px-2.5 py-1 font-mono text-[11px] font-medium transition',
                  chip.active
                    ? 'border-terminal-emerald/50 bg-terminal-emerald/15 text-terminal-emerald'
                    : 'border-terminal-border bg-terminal-panel text-terminal-text-secondary hover:border-zinc-600 hover:text-terminal-text'
                )}
              >
                {chip.label}
              </Link>
            ))}
          </div>

          {!q && missingReportsCount > 0 ? (
            <Link
              href={makeFilterHref(effectiveMarket, effectiveCountry, !showAll)}
              className={cn(
                'rounded border px-2.5 py-1 font-mono text-[11px] transition',
                showAll
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/20'
                  : 'border-terminal-border bg-terminal-panel text-terminal-muted hover:border-zinc-600 hover:text-zinc-200'
              )}
            >
              {showAll
                ? `Dölj bolag utan rapporter (${missingReportsCount})`
                : `Visa även bolag utan rapporter (${missingReportsCount})`}
            </Link>
          ) : null}
        </div>
      </section>

      {/* Unconfigured or error banner */}
      {unconfigured ? (
        <div className="mt-6 rounded-lg border border-amber-500/35 bg-amber-500/10 p-5 text-sm">
          <p className="font-semibold text-amber-300">Server-nyckel saknas i denna miljö</p>
          <p className="mt-1 text-xs text-amber-200/80">
            Konfigurera <code className="rounded bg-zinc-950 px-1.5 py-0.5 font-mono">BORSTERMINAL_SERVICE_KEY</code> i miljövariablerna för att ladda katalogen via SSR/ISR. Du kan även testa direkt mot sandbox-bolag som{' '}
            <Link href="/bolag/VOLV-B" className="font-mono text-emerald-400 underline">
              VOLV-B
            </Link>{' '}
            och{' '}
            <Link href="/bolag/SKF-B" className="font-mono text-emerald-400 underline">
              SKF-B
            </Link>
            .
          </p>
        </div>
      ) : error ? (
        <div className="mt-6 rounded-lg border border-rose-500/35 bg-rose-500/10 p-5 text-sm text-rose-200">
          <p className="font-semibold">Kunde inte hämta bolagslistan från BörsAPI</p>
          <p className="mt-1 font-mono text-xs text-rose-300/90">{error}</p>
        </div>
      ) : null}

      {/* Table */}
      <section className="mt-5 overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-terminal-border px-4 py-2.5 font-mono text-[11px] text-terminal-muted">
          <span>
            Visar{' '}
            <span className="tabular-nums text-zinc-200">
              {companies.length > 0 ? `${offset + 1}–${offset + companies.length}` : '0'}
            </span>{' '}
            av <span className="tabular-nums text-zinc-200">{formatNumber(total, { decimals: 0 })}</span> bolag
            {effectiveMarket ? ` · ${marketLabel(effectiveMarket)}` : effectiveCountry ? ` · ${effectiveCountry}` : ''}
            {!q && !showAll ? ' · med rapporter' : ''}
          </span>
          <span>
            Sida <span className="tabular-nums text-zinc-200">{page}</span> /{' '}
            <span className="tabular-nums text-zinc-200">{totalPages}</span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-terminal-border bg-zinc-950/60 font-mono text-[11px] text-terminal-muted">
                <th className="px-4 py-2.5 font-medium">Ticker</th>
                <th className="px-3 py-2.5 font-medium">Bolagsnamn</th>
                <th className="px-3 py-2.5 font-medium">ISIN</th>
                <th className="px-3 py-2.5 font-medium">Marknad</th>
                <th className="px-3 py-2.5 font-medium">Sektor</th>
                <th className="px-4 py-2.5 text-right font-medium">Rapporter</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-terminal-border-subtle">
              {companies.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center font-mono text-xs text-terminal-muted">
                    {unconfigured
                      ? 'Konfigurera API-nyckel för att se hela katalogen.'
                      : 'Inga bolag matchade din sökning.'}
                  </td>
                </tr>
              ) : (
                companies.map((c) => {
                  const targetId = c.ticker || c.isin || c.id
                  const sandbox = isSandboxCompany(c.ticker) || isSandboxCompany(c.isin)
                  return (
                    <tr key={c.id} className="transition hover:bg-terminal-hover">
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono">
                        <Link
                          href={`/bolag/${encodeURIComponent(targetId)}`}
                          className="inline-flex items-center gap-1.5 font-semibold text-terminal-emerald hover:underline"
                        >
                          <span>{c.ticker || '—'}</span>
                          {sandbox ? (
                            <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1 py-0.5 text-[9px] font-semibold text-emerald-300">
                              SANDBOX
                            </span>
                          ) : null}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">
                        <Link
                          href={`/bolag/${encodeURIComponent(targetId)}`}
                          className="font-medium text-zinc-100 transition hover:text-terminal-emerald"
                        >
                          {c.name}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-terminal-text-secondary">
                        {c.isin || '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <span
                          className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300"
                          title={marketLabel(c.market)}
                        >
                          {marketShortLabel(c.market)}
                        </span>
                      </td>
                      <td className="max-w-[200px] truncate px-3 py-2.5 text-terminal-text-secondary">
                        {c.sector || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-zinc-200">
                        {c.report_count > 0 ? formatNumber(c.report_count, { decimals: 0 }) : '—'}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-terminal-border px-4 py-3 font-mono text-xs">
            <Link
              href={makePageHref(Math.max(1, page - 1))}
              aria-disabled={page <= 1}
              className={cn(
                'inline-flex items-center gap-1 rounded border border-terminal-border px-3 py-1.5 transition',
                page <= 1
                  ? 'pointer-events-none opacity-40'
                  : 'bg-zinc-900 text-zinc-200 hover:border-terminal-emerald/50 hover:text-terminal-emerald'
              )}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Föregående
            </Link>
            <span className="text-terminal-muted">
              Sida {page} av {totalPages}
            </span>
            <Link
              href={makePageHref(Math.min(totalPages, page + 1))}
              aria-disabled={page >= totalPages}
              className={cn(
                'inline-flex items-center gap-1 rounded border border-terminal-border px-3 py-1.5 transition',
                page >= totalPages
                  ? 'pointer-events-none opacity-40'
                  : 'bg-zinc-900 text-zinc-200 hover:border-terminal-emerald/50 hover:text-terminal-emerald'
              )}
            >
              Nästa
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : null}
      </section>

      <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-terminal-muted">
        <span>Sandbox-bolagen VOLV-A/B & SKF-A/B är alltid 100 % realtid med 0 kvotförbrukning.</span>
        <a
          href={borsapiUrl('/documentation', 'bolag_list', 'borsterminal')}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-terminal-emerald hover:underline"
        >
          API-dokumentation <ExternalLink className="h-3 w-3" />
        </a>
      </footer>
    </div>
  )
}
