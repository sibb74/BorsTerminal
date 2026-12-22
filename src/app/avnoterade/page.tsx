import type { Metadata } from 'next'
import Link from 'next/link'
import { Archive, ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, Search } from 'lucide-react'
import { ApiInspectButton } from '@/components/inspector/ApiInspectorDrawer'
import { fetchCompanyCatalog, hasCompanyReports } from '@/lib/company-catalog'
import { borsapiUrl, formatDate, formatNumber, marketLabel, marketShortLabel } from '@/lib/format'
import { cn } from '@/lib/utils'

export const revalidate = 86400

export const metadata: Metadata = {
  title: 'Avnoterade svenska bolag — Data utan survivorship bias',
  description:
    'Historisk databas över avnoterade svenska börsbolag för kvantitativ analys och backtesting utan survivorship bias. Tillgänglig via Börsterminal och BörsAPI.',
  alternates: {
    canonical: 'https://borsterminal.se/avnoterade',
  },
}

interface AvnoteradePageProps {
  searchParams: Promise<{
    q?: string
    page?: string
    all?: string
  }>
}

const PAGE_SIZE = 50

export default async function AvnoteradePage({ searchParams }: AvnoteradePageProps) {
  const sp = await searchParams
  const q = (sp.q || '').trim()
  const showAll = sp.all === '1'
  const rawPage = Number.parseInt(sp.page || '1', 10)
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1
  const offset = (page - 1) * PAGE_SIZE

  const catalog = await fetchCompanyCatalog(
    {
      include_delisted: true,
      only_delisted: true,
      search: q || undefined,
    },
    {
      maxPages: 8,
      revalidate,
      filterFn: (c) => !c.is_active,
    }
  )

  const allDelisted = catalog.companies
  const withReports = allDelisted.filter(hasCompanyReports)
  const filtered = showAll || q ? allDelisted : withReports
  const total = filtered.length
  const companies = filtered.slice(offset, offset + PAGE_SIZE)
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const qsForApi = new URLSearchParams({
    include_delisted: 'true',
    only_delisted: 'true',
    limit: String(PAGE_SIZE),
    page: String(page),
  })
  if (q) qsForApi.set('search', q)
  const inspectEndpoint = `/api/v1/companies?${qsForApi.toString()}`

  const makeFilterHref = (nextAll: boolean) => {
    const p = new URLSearchParams()
    if (q) p.set('q', q)
    if (nextAll) p.set('all', '1')
    const str = p.toString()
    return str ? `/avnoterade?${str}` : '/avnoterade'
  }

  const makePageHref = (targetPage: number) => {
    const p = new URLSearchParams()
    if (q) p.set('q', q)
    if (showAll) p.set('all', '1')
    if (targetPage > 1) p.set('page', String(targetPage))
    const str = p.toString()
    return str ? `/avnoterade?${str}` : '/avnoterade'
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <nav aria-label="Brödsmulor" className="mb-4 flex items-center gap-2 font-mono text-xs text-terminal-muted">
        <Link href="/bolag" className="inline-flex items-center gap-1 transition hover:text-terminal-text">
          <ArrowLeft className="h-3.5 w-3.5" />
          Bolagskatalog
        </Link>
        <span>/</span>
        <span className="text-amber-400">Avnoterade</span>
      </nav>

      <header className="rounded-lg border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-terminal-panel to-terminal-panel p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="mb-2 inline-flex items-center gap-2 rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-300">
              <Archive className="h-3 w-3" />
              Survivorship-bias-fri historik
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-terminal-text sm:text-3xl">
              Avnoterade svenska börsbolag
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-zinc-300">
              När kvantitativa strategier och backtests bara inkluderar dagens aktiva bolag uppstår{' '}
              <strong className="text-zinc-100">survivorship bias</strong> — förvärvade, fusionerade och konkursade bolag försvinner ur underlaget, vilket artificiellt blåser upp historisk avkastning.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-terminal-text-secondary">
              Som standard visas avnoterade bolag med indexerade <strong className="text-amber-300">historiska rapporter först</strong> ({formatNumber(withReports.length, { decimals: 0 })} bolag). Du kan växla till hela arkivet ({formatNumber(allDelisted.length, { decimals: 0 })} bolag) när som helst.
            </p>
          </div>
          <ApiInspectButton
            endpoint={inspectEndpoint}
            title="Avnoterade bolag — GET /api/v1/companies"
            mcpToolName="search_companies"
            data={{
              data: companies.slice(0, 10),
              total: catalog.totalFromApi,
              with_reports_count: withReports.length,
              sorted_by: 'report_count_desc',
            }}
            size="sm"
          />
        </div>
      </header>

      {/* Search & Coverage toggle */}
      <section className="mt-5 space-y-3">
        <form method="GET" action="/avnoterade" className="flex flex-wrap items-center gap-2">
          {showAll ? <input type="hidden" name="all" value="1" /> : null}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-terminal-muted" />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Sök avnoterat bolagsnamn, historisk ticker eller ISIN..."
              className="w-full rounded-md border border-terminal-border bg-terminal-panel py-2 pl-9 pr-3 font-mono text-xs text-terminal-text placeholder:text-terminal-muted focus:border-amber-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-md bg-amber-500 px-4 py-2 font-mono text-xs font-semibold text-zinc-950 transition hover:bg-amber-400"
          >
            Sök
          </button>
          {q ? (
            <Link
              href={makeFilterHref(showAll)}
              className="rounded-md border border-terminal-border bg-terminal-panel px-3 py-2 font-mono text-xs text-terminal-text-secondary transition hover:text-terminal-text"
            >
              Rensa
            </Link>
          ) : null}
        </form>

        {!q ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href={makeFilterHref(false)}
              className={cn(
                'rounded border px-2.5 py-1 font-mono text-[11px] font-medium transition',
                !showAll
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                  : 'border-terminal-border bg-terminal-panel text-terminal-text-secondary hover:border-zinc-600 hover:text-terminal-text'
              )}
            >
              Med rapporter ({formatNumber(withReports.length, { decimals: 0 })})
            </Link>
            <Link
              href={makeFilterHref(true)}
              className={cn(
                'rounded border px-2.5 py-1 font-mono text-[11px] font-medium transition',
                showAll
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                  : 'border-terminal-border bg-terminal-panel text-terminal-text-secondary hover:border-zinc-600 hover:text-terminal-text'
              )}
            >
              Hela arkivet ({formatNumber(allDelisted.length, { decimals: 0 })})
            </Link>
          </div>
        ) : null}
      </section>

      {catalog.unconfigured ? (
        <div className="mt-5 rounded-lg border border-amber-500/35 bg-amber-500/10 p-5 text-sm">
          <p className="font-semibold text-amber-300">Server-nyckel saknas i denna miljö</p>
          <p className="mt-1 text-xs text-amber-200/80">
            Ange <code className="rounded bg-zinc-950 px-1.5 py-0.5 font-mono">BORSTERMINAL_SERVICE_KEY</code> för att ladda listan över avnoterade bolag från BörsAPI.
          </p>
        </div>
      ) : catalog.error ? (
        <div className="mt-5 rounded-lg border border-rose-500/35 bg-rose-500/10 p-5 text-sm text-rose-200">
          <p className="font-semibold">Kunde inte hämta avnoterade bolag</p>
          <p className="mt-1 font-mono text-xs text-rose-300/90">{catalog.error}</p>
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
            av <span className="tabular-nums text-zinc-200">{formatNumber(total, { decimals: 0 })}</span> avnoterade bolag
            {!q && !showAll ? ' · med historiska rapporter' : ''}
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
                <th className="px-3 py-2.5 font-medium">Tidigare lista</th>
                <th className="px-3 py-2.5 font-medium">Avnoterat datum</th>
                <th className="px-4 py-2.5 text-right font-medium">Rapporter</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-terminal-border-subtle">
              {companies.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center font-mono text-xs text-terminal-muted">
                    {catalog.unconfigured
                      ? 'Konfigurera API-nyckel för att visa arkivet.'
                      : 'Inga avnoterade bolag matchade sökningen.'}
                  </td>
                </tr>
              ) : (
                companies.map((c) => {
                  const targetId = c.ticker || c.isin || c.id
                  return (
                    <tr key={c.id} className="transition hover:bg-terminal-hover">
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono">
                        <Link
                          href={`/bolag/${encodeURIComponent(targetId)}`}
                          className="font-semibold text-amber-400 hover:underline"
                        >
                          {c.ticker || '—'}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">
                        <Link
                          href={`/bolag/${encodeURIComponent(targetId)}`}
                          className="font-medium text-zinc-100 transition hover:text-amber-300"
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
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono tabular-nums text-terminal-text-secondary">
                        {c.delisted_at ? formatDate(c.delisted_at) : '—'}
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

        {totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-terminal-border px-4 py-3 font-mono text-xs">
            <Link
              href={makePageHref(Math.max(1, page - 1))}
              aria-disabled={page <= 1}
              className={cn(
                'inline-flex items-center gap-1 rounded border border-terminal-border px-3 py-1.5 transition',
                page <= 1
                  ? 'pointer-events-none opacity-40'
                  : 'bg-zinc-900 text-zinc-200 hover:border-amber-400/50 hover:text-amber-300'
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
                  : 'bg-zinc-900 text-zinc-200 hover:border-amber-400/50 hover:text-amber-300'
              )}
            >
              Nästa
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : null}
      </section>

      <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-terminal-muted">
        <span>Inkludera avnoterade bolag i API:et via <code className="rounded bg-zinc-900 px-1 py-0.5 text-zinc-300">include_delisted=true&amp;only_delisted=true</code>.</span>
        <a
          href={borsapiUrl('/documentation', 'avnoterade_list', 'borsterminal')}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-terminal-emerald hover:underline"
        >
          BörsAPI Dokumentation <ExternalLink className="h-3 w-3" />
        </a>
      </footer>
    </div>
  )
}
