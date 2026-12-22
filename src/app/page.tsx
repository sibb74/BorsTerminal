import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Activity,
  Archive,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calendar,
  Code2,
  PieChart,
  ShieldCheck,
  Terminal,
  TrendingDown,
} from 'lucide-react'
import { ApiInspectButton } from '@/components/inspector/ApiInspectorDrawer'
import { HomeCommandTrigger } from '@/components/terminal/HomeCommandTrigger'
import {
  borsapiUrl,
  formatCompactNumber,
  formatDate,
  formatPercent,
  marketShortLabel,
  safeJsonLd,
} from '@/lib/format'
import { isServerApiConfigured, safeServerApiCall } from '@/lib/server-api'
import { cn } from '@/lib/utils'

export const revalidate = 1800

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://borsterminal.se').replace(/\/+$/, '')

export const metadata: Metadata = {
  title: 'Börsterminal — Sveriges öppna börsterminal direkt i webbläsaren',
  description:
    'Blixtsnabb, öppen källkods-terminal (MIT) för 2 250+ noterade bolag (SE & S&P 500), 750+ avnoterade bolag utan survivorship bias, ~1 020 fonder, rapportkalender, insynshandel och blankning — driven av BörsAPI.',
  alternates: {
    canonical: `${siteUrl}/`,
  },
  openGraph: {
    title: 'Börsterminal — Sveriges öppna börsterminal direkt i webbläsaren',
    description:
      'Utforska svenska & amerikanska bolagsrapporter, avnoterade bolag, fonder, insynshandel och blankning i en tät terminalvy.',
    url: `${siteUrl}/`,
    type: 'website',
    locale: 'sv_SE',
  },
}

const FEATURED_SANDBOX = [
  {
    id: 'VOLV-B',
    label: 'VOLV-B',
    name: 'AB Volvo',
    kind: 'BOLAG',
    href: '/bolag/VOLV-B',
  },
  {
    id: 'SKF-B',
    label: 'SKF-B',
    name: 'AB SKF',
    kind: 'BOLAG',
    href: '/bolag/SKF-B',
  },
  {
    id: 'SE0004297927',
    label: 'SE0004297927',
    name: 'Spiltan Aktiefond Investmentbolag',
    kind: 'FOND',
    href: '/fonder/SE0004297927',
  },
]

const PILLARS = [
  {
    title: '2 250+ Bolag',
    subtitle: 'Sverige + S&P 500',
    description:
      'Strukturerade resultat-, balans- och kassaflödesrapporter (RR/BR/KA) med flerårig historik, kvartal och TTM för noterade bolag.',
    href: '/bolag',
    metric: 'RR · BR · KA',
    icon: Building2,
    accent: 'text-terminal-emerald border-terminal-emerald/30 bg-terminal-emerald/10',
  },
  {
    title: '750+ Avnoterade',
    subtitle: 'Utan survivorship bias',
    description:
      'Behållna bokslut, ägarhistorik och nyckeltal för uppköpta, fusionerade och avnoterade svenska bolag för korrekt backtesting.',
    href: '/avnoterade',
    metric: 'HISTORISK DATA',
    icon: Archive,
    accent: 'text-terminal-amber border-terminal-amber/30 bg-terminal-amber/10',
  },
  {
    title: '~1 020 Fonder',
    subtitle: 'Svenska & nordiska fonder',
    description:
      'Fondinnehav, avgifter, riskmått, AUM och dagliga NAV-tidsserier — korslänkade direkt till varje underliggande bolag.',
    href: '/fonder',
    metric: 'NAV · INNEHAV',
    icon: PieChart,
    accent: 'text-terminal-sky border-terminal-sky/30 bg-terminal-sky/10',
  },
]

function eventTypeBadge(eventType: string): { label: string; className: string } {
  const upper = eventType.toUpperCase()
  if (upper.includes('REPORT') || upper === 'EARNINGS') {
    return { label: 'RAPPORT', className: 'bg-terminal-emerald/15 text-terminal-emerald' }
  }
  if (upper.includes('DIVIDEND')) {
    return { label: 'UTDELNING', className: 'bg-terminal-sky/15 text-terminal-sky' }
  }
  if (upper.includes('AGM') || upper.includes('STÄMMA')) {
    return { label: 'STÄMMA', className: 'bg-terminal-amber/15 text-terminal-amber' }
  }
  return { label: upper, className: 'bg-zinc-800 text-zinc-300' }
}

function transactionBadge(type: string): { label: string; className: string } {
  const upper = type.toUpperCase()
  if (upper === 'BUY') return { label: 'KÖP', className: 'bg-terminal-emerald/15 text-terminal-emerald' }
  if (upper === 'SELL') return { label: 'SÄLJ', className: 'bg-terminal-rose/15 text-terminal-rose' }
  if (upper === 'GRANT') return { label: 'TILLDELN.', className: 'bg-terminal-sky/15 text-terminal-sky' }
  if (upper === 'EXERCISE') return { label: 'LÖSEN', className: 'bg-terminal-amber/15 text-terminal-amber' }
  return { label: upper, className: 'bg-zinc-800 text-zinc-300' }
}

function companyHref(ticker: string | null | undefined, isin: string | null | undefined, id: string): string {
  return `/bolag/${encodeURIComponent(ticker || isin || id)}`
}

export default async function HomePage() {
  const configured = isServerApiConfigured()

  const [calendarRes, insiderRes, shortsRes] = await Promise.all([
    safeServerApiCall((c) => c.listCalendar({ limit: 8 }), revalidate),
    safeServerApiCall((c) => c.listInsiderTransactions({ limit: 8 }), revalidate),
    safeServerApiCall((c) => c.listShortPositions({ limit: 8 }), revalidate),
  ])

  const calendarEvents = calendarRes.result?.data.data ?? []
  const insiderTxs = insiderRes.result?.data.data ?? []
  const shortItems = shortsRes.result?.data.data ?? []
  const maxShortPct = Math.max(
    1,
    ...shortItems.map((s) => Number(s.total_short_percentage) || 0)
  )

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: 'Börsterminal — Svensk och nordisk börsdata',
    description:
      'Öppen källkods-terminal (MIT) för svenska noterade och avnoterade bolag, S&P 500-rapporter, fonder, insynshandel, blankningspositioner och rapportkalender.',
    url: `${siteUrl}/`,
    license: 'https://opensource.org/licenses/MIT',
    inLanguage: 'sv',
    creator: {
      '@type': 'Organization',
      name: 'BörsAPI',
      url: 'https://borsapi.se',
    },
    isAccessibleForFree: true,
    keywords: [
      'svenska aktier',
      'finansiella rapporter',
      'rapportkalender',
      'insynshandel',
      'blankning',
      'avnoterade bolag',
      'svenska fonder',
      'BörsAPI',
    ],
  }

  return (
    <div className="space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />

      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel p-5 sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.08),transparent_45%)]" />
        <div className="relative space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-terminal-emerald/30 bg-terminal-emerald/10 px-3 py-1 font-mono text-[11px] font-medium text-terminal-emerald">
              <span className="h-1.5 w-1.5 rounded-full bg-terminal-emerald" />
              <span>ÖPPEN KÄLLKOD (MIT) · DRIVEN AV BÖRSAPI</span>
            </div>
            <div className="flex items-center gap-2">
              <ApiInspectButton
                endpoint="/api/v1/companies/VOLV-B/reports?period_type=year"
                title="Exempelanrop: Volvo B Årsrapporter"
                mcpToolName="get_company_reports"
                label="Inspektera API"
                size="xs"
              />
            </div>
          </div>

          <div className="max-w-3xl space-y-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-terminal-text sm:text-4xl">
              Sveriges öppna börsterminal — direkt i webbläsaren
            </h1>
            <p className="text-sm leading-relaxed text-terminal-text-secondary sm:text-base">
              Tät, tangentbordsstyrd terminalvy för svenska bolagsrapporter, avnoterade bolag utan
              survivorship bias, fondinnehav, rapportkalender, insynshandel och blankning. Kör
              öppet eller anslut din egen BörsAPI-nyckel (BYOK) för direkta realtidsanrop.
            </p>
          </div>

          <HomeCommandTrigger />

          {/* Sandbox live quick links */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-terminal-muted">
              <Terminal className="h-3.5 w-3.5 text-terminal-emerald" />
              <span>Snabbstart · Sandbox-objekt (alltid realtid)</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {FEATURED_SANDBOX.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="group inline-flex items-center gap-2.5 rounded-md border border-terminal-border bg-terminal-surface px-3 py-2 text-xs transition hover:border-terminal-emerald/60 hover:bg-terminal-hover"
                >
                  <span className="font-mono font-semibold text-terminal-text group-hover:text-terminal-emerald">
                    {item.label}
                  </span>
                  <span className="hidden text-terminal-text-secondary sm:inline">{item.name}</span>
                  <span className="inline-flex items-center gap-1 rounded bg-terminal-emerald/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-terminal-emerald">
                    <span className="h-1 w-1 rounded-full bg-terminal-emerald" />
                    LIVE · 0 KVOT
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Unconfigured setup banner */}
      {!configured ? (
        <section className="rounded-lg border border-terminal-amber/40 bg-terminal-amber/10 p-4 text-xs text-terminal-amber">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="font-mono font-semibold">
                SERVERNYCKEL EJ KONFIGURERAD (BORSTERMINAL_SERVICE_KEY)
              </p>
              <p className="text-amber-200/85">
                Startvyn renderar utan SSR-data tills du anger{' '}
                <code className="rounded bg-zinc-950/60 px-1 py-0.5 font-mono">
                  BORSTERMINAL_SERVICE_KEY
                </code>{' '}
                i <code className="rounded bg-zinc-950/60 px-1 py-0.5 font-mono">.env.local</code>{' '}
                — eller ansluter din egen BörsAPI-nyckel direkt i webbläsaren via BYOK (tangent{' '}
                <kbd className="rounded border border-terminal-amber/40 px-1 font-mono">K</kbd>).
              </p>
            </div>
            <a
              href={borsapiUrl('/register', 'setup', 'home')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded bg-terminal-amber px-3 py-1.5 font-semibold text-zinc-950 transition hover:bg-amber-400"
            >
              Skapa gratis nyckel
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </section>
      ) : null}

      {/* 3 Core SEO Pillars */}
      <section aria-label="Datakatalogens tre pelare" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {PILLARS.map((pillar) => {
          const Icon = pillar.icon
          return (
            <Link
              key={pillar.href}
              href={pillar.href}
              className="group flex flex-col justify-between rounded-lg border border-terminal-border bg-terminal-panel p-5 transition hover:border-zinc-600 hover:bg-terminal-surface"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      'inline-flex h-8 w-8 items-center justify-center rounded border',
                      pillar.accent
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="rounded border border-terminal-border bg-terminal-bg px-2 py-0.5 font-mono text-[10px] text-terminal-muted">
                    {pillar.metric}
                  </span>
                </div>
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-terminal-text group-hover:text-terminal-emerald">
                    {pillar.title}
                  </h2>
                  <p className="font-mono text-[11px] uppercase tracking-wide text-terminal-muted">
                    {pillar.subtitle}
                  </p>
                </div>
                <p className="text-xs leading-relaxed text-terminal-text-secondary">
                  {pillar.description}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs text-terminal-emerald">
                <span>Öppna vy</span>
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </div>
            </Link>
          )
        })}
      </section>

      {/* Live Terminal Widgets */}
      <section aria-label="Marknadsöversikt" className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Widget 1: Report Calendar */}
        <div className="flex flex-col overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
          <div className="flex items-center justify-between gap-2 border-b border-terminal-border px-4 py-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-terminal-emerald" />
              <h2 className="text-sm font-semibold text-terminal-text">Rapportkalender</h2>
              <span className="rounded bg-terminal-emerald/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-terminal-emerald">
                REALTID
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <ApiInspectButton
                endpoint={calendarRes.result?.endpoint || '/api/v1/calendar?limit=8'}
                title="Rapportkalender"
                mcpToolName="get_calendar"
                data={calendarRes.result?.data}
                metaHeaders={calendarRes.result?.metaHeaders}
              />
              <Link
                href="/kalender"
                className="font-mono text-[11px] text-terminal-text-secondary transition hover:text-terminal-emerald"
              >
                Alla →
              </Link>
            </div>
          </div>

          <div className="flex-1 divide-y divide-terminal-border-subtle">
            {calendarEvents.length > 0 ? (
              calendarEvents.map((ev) => {
                const badge = eventTypeBadge(ev.event_type)
                return (
                  <Link
                    key={ev.id}
                    href={companyHref(ev.ticker, ev.isin, ev.company_id)}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs transition hover:bg-terminal-hover"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-terminal-text">
                          {ev.ticker || '—'}
                        </span>
                        <span className={cn('rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold', badge.className)}>
                          {badge.label}
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-terminal-text-secondary">
                        {ev.company_name || ev.period || 'Bolagshändelse'}
                      </p>
                    </div>
                    <div className="shrink-0 text-right font-mono">
                      <div className="tabular-nums text-[11px] text-terminal-text">
                        {formatDate(ev.event_date)}
                      </div>
                      <div className="text-[10px] text-terminal-muted">
                        {ev.period || marketShortLabel(ev.market)}
                      </div>
                    </div>
                  </Link>
                )
              })
            ) : (
              <div className="px-4 py-8 text-center text-xs text-terminal-muted">
                {configured
                  ? calendarRes.error || 'Inga kommande kalenderhändelser hittades.'
                  : 'Konfigurera servernyckel för att visa kommande rapporter.'}
              </div>
            )}
          </div>
        </div>

        {/* Widget 2: Insider Transactions */}
        <div className="flex flex-col overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
          <div className="flex items-center justify-between gap-2 border-b border-terminal-border px-4 py-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-terminal-amber" />
              <h2 className="text-sm font-semibold text-terminal-text">Insynshandel</h2>
              <span className="rounded bg-terminal-amber/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-terminal-amber">
                30D
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <ApiInspectButton
                endpoint={insiderRes.result?.endpoint || '/api/v1/insider-transactions?limit=8'}
                title="Senaste insynshandel"
                mcpToolName="list_insider_transactions"
                data={insiderRes.result?.data}
                metaHeaders={insiderRes.result?.metaHeaders}
              />
              <Link
                href="/insynshandel"
                className="font-mono text-[11px] text-terminal-text-secondary transition hover:text-terminal-emerald"
              >
                Alla →
              </Link>
            </div>
          </div>

          <div className="flex-1 divide-y divide-terminal-border-subtle">
            {insiderTxs.length > 0 ? (
              insiderTxs.map((tx) => {
                const badge = transactionBadge(tx.transaction_type)
                return (
                  <Link
                    key={tx.id}
                    href={companyHref(tx.ticker, tx.company_isin || tx.isin, tx.company_id)}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs transition hover:bg-terminal-hover"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-terminal-text">
                          {tx.ticker || '—'}
                        </span>
                        <span className={cn('rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold', badge.className)}>
                          {badge.label}
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-terminal-text-secondary">
                        {tx.pdmr_name || tx.related_party_name || tx.company_name || 'Insynsperson'}
                      </p>
                    </div>
                    <div className="shrink-0 text-right font-mono">
                      <div className="tabular-nums text-[11px] text-terminal-text">
                        {tx.total_value !== null && tx.total_value !== undefined
                          ? `${formatCompactNumber(tx.total_value)} ${tx.currency || 'SEK'}`
                          : '—'}
                      </div>
                      <div className="text-[10px] text-terminal-muted">
                        {formatDate(tx.transaction_date)}
                      </div>
                    </div>
                  </Link>
                )
              })
            ) : (
              <div className="px-4 py-8 text-center text-xs text-terminal-muted">
                {configured
                  ? insiderRes.error || 'Inga insynstransaktioner hittades.'
                  : 'Konfigurera servernyckel för att visa senaste insynshandel.'}
              </div>
            )}
          </div>
        </div>

        {/* Widget 3: Most Shorted Stocks */}
        <div className="flex flex-col overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
          <div className="flex items-center justify-between gap-2 border-b border-terminal-border px-4 py-3">
            <div className="flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-terminal-rose" />
              <h2 className="text-sm font-semibold text-terminal-text">Mest blankade</h2>
              <span className="rounded bg-terminal-rose/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-terminal-rose">
                FI-DATA
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <ApiInspectButton
                endpoint={shortsRes.result?.endpoint || '/api/v1/short-positions?limit=8'}
                title="Mest blankade bolag"
                mcpToolName="list_short_positions"
                data={shortsRes.result?.data}
                metaHeaders={shortsRes.result?.metaHeaders}
              />
              <Link
                href="/blankning"
                className="font-mono text-[11px] text-terminal-text-secondary transition hover:text-terminal-emerald"
              >
                Alla →
              </Link>
            </div>
          </div>

          <div className="flex-1 divide-y divide-terminal-border-subtle">
            {shortItems.length > 0 ? (
              shortItems.map((item) => {
                const pct = Number(item.total_short_percentage) || 0
                const barWidth = Math.max(4, Math.min(100, (pct / maxShortPct) * 100))
                return (
                  <Link
                    key={item.company.id}
                    href={companyHref(item.company.ticker, item.company.isin, item.company.id)}
                    className="block px-4 py-2.5 text-xs transition hover:bg-terminal-hover"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 truncate">
                        <span className="font-mono font-semibold text-terminal-text">
                          {item.company.ticker}
                        </span>
                        <span className="ml-2 text-[11px] text-terminal-text-secondary">
                          {item.company.name}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono font-semibold tabular-nums text-terminal-rose">
                        {formatPercent(pct)}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-900">
                        <div
                          className="h-full rounded-full bg-terminal-rose/80"
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-terminal-muted">
                        {item.active_positions_count} pos
                      </span>
                    </div>
                  </Link>
                )
              })
            ) : (
              <div className="px-4 py-8 text-center text-xs text-terminal-muted">
                {configured
                  ? shortsRes.error || 'Inga blankningspositioner hittades.'
                  : 'Konfigurera servernyckel för att visa blankningstoppen.'}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Open Source MIT & BörsAPI Developer Banner */}
      <section className="rounded-lg border border-terminal-border bg-terminal-panel p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1 rounded border border-terminal-border bg-terminal-surface px-2 py-0.5 text-terminal-text-secondary">
                <Code2 className="h-3 w-3 text-terminal-emerald" />
                MIT License
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-terminal-border bg-terminal-surface px-2 py-0.5 text-terminal-text-secondary">
                <ShieldCheck className="h-3 w-3 text-terminal-emerald" />
                BYOK direkt CORS
              </span>
            </div>
            <h2 className="text-lg font-bold tracking-tight text-terminal-text">
              Bygg vidare på samma dataflöden i dina egna appar &amp; AI-agenter
            </h2>
            <p className="text-xs leading-relaxed text-terminal-text-secondary sm:text-sm">
              Hela Börsterminal är öppen källkod under MIT-licens. Varje tabell har en{' '}
              <span className="font-mono text-terminal-text">API</span>-knapp med färdig cURL,
              TypeScript och BörsAPI MCP-specifikation så att du kan koppla in datan i Excel,
              Python, backtesting eller egna AI-terminaler på några minuter.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <ApiInspectButton
              endpoint="/api/v1/companies?country=SE&limit=20"
              title="Lista svenska bolag"
              mcpToolName="search_companies"
              label="Testa API Inspector"
              size="sm"
            />
            <a
              href={borsapiUrl('/register', 'cta', 'home')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md bg-terminal-emerald px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              Skaffa gratis API-nyckel
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
