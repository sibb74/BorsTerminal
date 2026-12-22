import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, ExternalLink, PieChart, Search, Sparkles } from 'lucide-react'
import { ApiInspectButton } from '@/components/inspector/ApiInspectorDrawer'
import {
  borsapiUrl,
  formatNumber,
  formatPercent,
  formatSEK,
  isSandboxFund,
} from '@/lib/format'
import { safeServerApiCall } from '@/lib/server-api'
import { cn } from '@/lib/utils'

export const revalidate = 21600

export const metadata: Metadata = {
  title: 'Svenska fonder — NAV, avgifter & innehav',
  description:
    'Utforska svenska fonder med NAV-historik, totalavgift, fondförmögenhet (AUM), riskmått och fullständiga innehav från Finansinspektionen via BörsAPI.',
  alternates: {
    canonical: 'https://borsterminal.se/fonder',
  },
}

interface FonderPageProps {
  searchParams: Promise<{
    q?: string
    category?: string
    page?: string
  }>
}

const PAGE_SIZE = 50
const CATEGORY_CHIPS = [
  { label: 'Alla', value: '' },
  { label: 'Global', value: 'Global' },
  { label: 'Sverige', value: 'Sverige' },
  { label: 'USA', value: 'USA' },
  { label: 'Europa', value: 'Europa' },
  { label: 'Asien', value: 'Asien' },
  { label: 'Ränta', value: 'Ränta' },
  { label: 'Råvaror', value: 'Råvaror' },
]

export default async function FonderPage({ searchParams }: FonderPageProps) {
  const sp = await searchParams
  const q = (sp.q || '').trim()
  const category = (sp.category || '').trim()
  const rawPage = Number.parseInt(sp.page || '1', 10)
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1
  const offset = (page - 1) * PAGE_SIZE

  const res = await safeServerApiCall(
    (client) =>
      client.listFunds({
        search: q || undefined,
        category: category || undefined,
        limit: PAGE_SIZE,
        offset,
        order_by: 'aum_sek',
        order: 'desc',
      }),
    revalidate
  )

  const funds = res.result?.data.data ?? []
  const total = res.result?.data.pagination?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const qsForApi = new URLSearchParams({
    limit: String(PAGE_SIZE),
    offset: String(offset),
    order_by: 'aum_sek',
    order: 'desc',
  })
  if (q) qsForApi.set('search', q)
  if (category) qsForApi.set('category', category)
  const inspectEndpoint = `/api/v1/funds?${qsForApi.toString()}`

  const makeCategoryHref = (nextCat: string) => {
    const p = new URLSearchParams()
    if (q) p.set('q', q)
    if (nextCat) p.set('category', nextCat)
    const str = p.toString()
    return str ? `/fonder?${str}` : '/fonder'
  }

  const makePageHref = (targetPage: number) => {
    const p = new URLSearchParams()
    if (q) p.set('q', q)
    if (category) p.set('category', category)
    if (targetPage > 1) p.set('page', String(targetPage))
    const str = p.toString()
    return str ? `/fonder?${str}` : '/fonder'
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-terminal-border pb-5">
        <div>
          <div className="mb-1.5 flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-terminal-emerald">
            <PieChart className="h-3.5 w-3.5" />
            <span>Fondkatalog</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-terminal-text sm:text-3xl">
            Svenska fonder
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-terminal-text-secondary">
            Jämför avgifter, fondförmögenhet (AUM), NAV-kurser, riskmått och rapporterade portföljinnehav med direkta länkar till varje bolags terminalsida.
          </p>
        </div>

        <ApiInspectButton
          endpoint={inspectEndpoint}
          title="Fondkatalog — GET /api/v1/funds"
          mcpToolName="search_funds"
          data={res.result ? { ...res.result.data, data: funds.slice(0, 10) } : null}
          metaHeaders={res.result?.metaHeaders ?? null}
          size="sm"
        />
      </header>

      {/* Highlighted Sandbox fund banner */}
      <Link
        href="/fonder/SE0004297927"
        className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/35 bg-gradient-to-r from-emerald-500/10 via-terminal-panel to-terminal-panel px-4 py-3.5 transition hover:border-emerald-400/60"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-zinc-100">
                Spiltan Aktiefond Investmentbolag
              </span>
              <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                SANDBOX · 100 % REALTID · 0 KVOT
              </span>
            </div>
            <p className="font-mono text-[11px] text-terminal-muted">
              SE0004297927 · Full NAV-historik, avkastning, nyckeltal och samtliga innehav utan API-nyckel.
            </p>
          </div>
        </div>
        <span className="font-mono text-xs font-medium text-emerald-400">Öppna fond →</span>
      </Link>

      {/* Search & Category Chips */}
      <section className="mt-5 space-y-3">
        <form method="GET" action="/fonder" className="flex flex-wrap items-center gap-2">
          {category ? <input type="hidden" name="category" value={category} /> : null}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-terminal-muted" />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Sök fondnamn, förvaltare eller ISIN (t.ex. SE0004297927)..."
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
              href={makeCategoryHref(category)}
              className="rounded-md border border-terminal-border bg-terminal-panel px-3 py-2 font-mono text-xs text-terminal-text-secondary transition hover:text-terminal-text"
            >
              Rensa
            </Link>
          ) : null}
        </form>

        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORY_CHIPS.map((chip) => {
            const active = category.toLowerCase() === chip.value.toLowerCase()
            return (
              <Link
                key={chip.label}
                href={makeCategoryHref(chip.value)}
                className={cn(
                  'rounded border px-2.5 py-1 font-mono text-[11px] font-medium transition',
                  active
                    ? 'border-terminal-emerald/50 bg-terminal-emerald/15 text-terminal-emerald'
                    : 'border-terminal-border bg-terminal-panel text-terminal-text-secondary hover:border-zinc-600 hover:text-terminal-text'
                )}
              >
                {chip.label}
              </Link>
            )
          })}
        </div>
      </section>

      {res.unconfigured ? (
        <div className="mt-5 rounded-lg border border-amber-500/35 bg-amber-500/10 p-5 text-sm">
          <p className="font-semibold text-amber-300">Server-nyckel saknas i denna miljö</p>
          <p className="mt-1 text-xs text-amber-200/80">
            Ange <code className="rounded bg-zinc-950 px-1.5 py-0.5 font-mono">BORSTERMINAL_SERVICE_KEY</code> för att visa hela fondkatalogen. Du kan alltid öppna sandbox-fonden{' '}
            <Link href="/fonder/SE0004297927" className="font-mono text-emerald-400 underline">
              Spiltan Aktiefond Investmentbolag
            </Link>
            .
          </p>
        </div>
      ) : res.error ? (
        <div className="mt-5 rounded-lg border border-rose-500/35 bg-rose-500/10 p-5 text-sm text-rose-200">
          <p className="font-semibold">Kunde inte hämta fondlistan från BörsAPI</p>
          <p className="mt-1 font-mono text-xs text-rose-300/90">{res.error}</p>
        </div>
      ) : null}

      {/* Table */}
      <section className="mt-5 overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-terminal-border px-4 py-2.5 font-mono text-[11px] text-terminal-muted">
          <span>
            Visar{' '}
            <span className="tabular-nums text-zinc-200">
              {funds.length > 0 ? `${offset + 1}–${offset + funds.length}` : '0'}
            </span>{' '}
            av <span className="tabular-nums text-zinc-200">{formatNumber(total, { decimals: 0 })}</span> fonder
          </span>
          <span>
            Sorterad på fondförmögenhet (AUM) · Sida{' '}
            <span className="tabular-nums text-zinc-200">{page}</span> /{' '}
            <span className="tabular-nums text-zinc-200">{totalPages}</span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-terminal-border bg-zinc-950/60 font-mono text-[11px] text-terminal-muted">
                <th className="px-4 py-2.5 font-medium">Fond</th>
                <th className="px-3 py-2.5 font-medium">Förvaltare</th>
                <th className="px-3 py-2.5 font-medium">Kategori</th>
                <th className="px-3 py-2.5 text-right font-medium">Avgift</th>
                <th className="px-3 py-2.5 text-right font-medium">AUM</th>
                <th className="px-3 py-2.5 text-right font-medium">NAV</th>
                <th className="px-4 py-2.5 text-right font-medium">1 år</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-terminal-border-subtle">
              {funds.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center font-mono text-xs text-terminal-muted">
                    {res.unconfigured
                      ? 'Konfigurera API-nyckel för att visa hela katalogen.'
                      : 'Inga fonder matchade din sökning.'}
                  </td>
                </tr>
              ) : (
                funds.map((f) => {
                  const sandbox = isSandboxFund(f.isin)
                  return (
                    <tr
                      key={f.id}
                      className={cn(
                        'transition hover:bg-terminal-hover',
                        sandbox && 'bg-emerald-500/[0.04]'
                      )}
                    >
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/fonder/${encodeURIComponent(f.isin)}`}
                          className="inline-flex flex-wrap items-center gap-1.5 font-medium text-zinc-100 transition hover:text-terminal-emerald"
                        >
                          <span>{f.name}</span>
                          {sandbox ? (
                            <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1 py-0.5 font-mono text-[9px] font-semibold text-emerald-300">
                              SANDBOX
                            </span>
                          ) : null}
                        </Link>
                        <div className="font-mono text-[10px] text-terminal-muted">{f.isin}</div>
                      </td>
                      <td className="px-3 py-2.5 text-terminal-text-secondary">{f.manager_name}</td>
                      <td className="px-3 py-2.5 text-terminal-muted">{f.category || '—'}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-zinc-200">
                        {f.total_fee_percent !== null
                          ? formatPercent(f.total_fee_percent, { decimals: 2 })
                          : '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-zinc-200">
                        {formatSEK(f.aum_sek, { compact: true })}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-terminal-text-secondary">
                        {f.latest_nav !== null
                          ? `${formatNumber(f.latest_nav, { decimals: 2 })} ${f.currency}`
                          : '—'}
                      </td>
                      <td
                        className={cn(
                          'whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums',
                          f.return_1y === null
                            ? 'text-zinc-600'
                            : f.return_1y > 0
                              ? 'text-emerald-400'
                              : f.return_1y < 0
                                ? 'text-rose-400'
                                : 'text-zinc-200'
                        )}
                      >
                        {f.return_1y !== null
                          ? formatPercent(f.return_1y, { decimals: 1, signed: true })
                          : '—'}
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
        <span>Spiltan Aktiefond Investmentbolag (SE0004297927) är fri sandbox-fond (0 kvot).</span>
        <a
          href={borsapiUrl('/documentation', 'fonder_list', 'borsterminal')}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-terminal-emerald hover:underline"
        >
          Fond-API docs <ExternalLink className="h-3 w-3" />
        </a>
      </footer>
    </div>
  )
}
