import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ExternalLink, Terminal } from 'lucide-react'
import { CompanyTerminalView } from '@/components/panels/CompanyTerminalView'
import { borsapiUrl, marketLabel } from '@/lib/format'
import { safeServerApiCall } from '@/lib/server-api'

export const revalidate = 21600

interface CompanyPageProps {
  params: Promise<{ ticker: string }>
}

function decodeIdentifier(raw: string): string {
  try {
    return decodeURIComponent(raw).trim()
  } catch {
    return raw.trim()
  }
}

export async function generateMetadata({ params }: CompanyPageProps): Promise<Metadata> {
  const { ticker: rawTicker } = await params
  const ticker = decodeIdentifier(rawTicker)
  const res = await safeServerApiCall((client) => client.getCompany(ticker), revalidate)
  const company = res.result?.data

  if (!company) {
    return {
      title: `${ticker} — Bolagsterminal`,
      description: `Rapporter, fondägande, insynshandel, blankning och finansiell kalender för ${ticker} på Börsterminal.`,
      alternates: {
        canonical: `https://borsterminal.se/bolag/${encodeURIComponent(ticker)}`,
      },
    }
  }

  const displayTicker = company.ticker || company.isin || ticker
  const market = marketLabel(company.market)
  const delistedSuffix = !company.is_active ? ' (avnoterat)' : ''
  const ogTitle = `${company.name} (${displayTicker})${delistedSuffix} — Rapporter, fondägande, insyn & blankning | Börsterminal`
  const title = `${company.name} (${displayTicker})${delistedSuffix} — Rapporter, fondägande, insyn & blankning`
  const description = company.is_active
    ? `Följ ${company.name} (${displayTicker}) på ${market}. Se strukturerade kvartals- och årsrapporter (RR/BR/KA), fondägande, insynshandel, blankning och finansiell kalender via BörsAPI.`
    : `${company.name} (${displayTicker}) är ett avnoterat bolag från ${market}. Historiska rapporter, insynshandel och ägarunderlag utan survivorship bias via BörsAPI.`

  return {
    title,
    description,
    alternates: {
      canonical: `https://borsterminal.se/bolag/${encodeURIComponent(displayTicker)}`,
    },
    openGraph: {
      title: ogTitle,
      description,
      type: 'website',
      url: `https://borsterminal.se/bolag/${encodeURIComponent(displayTicker)}`,
    },
  }
}

export default async function CompanyDetailPage({ params }: CompanyPageProps) {
  const { ticker: rawTicker } = await params
  const ticker = decodeIdentifier(rawTicker)

  const [
    companyRes,
    annualRes,
    quarterRes,
    ownershipRes,
    insidersRes,
    shortsRes,
    calendarRes,
  ] = await Promise.all([
    safeServerApiCall((client) => client.getCompany(ticker), revalidate),
    safeServerApiCall(
      (client) =>
        client.getCompanyReports(ticker, {
          period_type: 'year',
          merge: true,
          limit: 20,
          sort: 'period',
          order: 'desc',
        }),
      revalidate
    ),
    safeServerApiCall(
      (client) =>
        client.getCompanyReports(ticker, {
          period_type: 'quarter',
          merge: true,
          limit: 24,
          sort: 'period',
          order: 'desc',
        }),
      revalidate
    ),
    safeServerApiCall(
      (client) => client.getCompanyFundOwnership(ticker, { limit: 100, order: 'desc' }),
      revalidate
    ),
    safeServerApiCall(
      (client) => client.getCompanyInsiderTransactions(ticker, { limit: 100 }),
      revalidate
    ),
    safeServerApiCall(
      (client) => client.getCompanyShortPositions(ticker, { limit: 100 }),
      revalidate
    ),
    safeServerApiCall(
      (client) => client.getCompanyCalendar(ticker, { status: 'all', order: 'asc' }),
      revalidate
    ),
  ])

  if (companyRes.unconfigured) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="rounded-lg border border-amber-500/35 bg-terminal-panel p-6">
          <div className="flex items-center gap-2 font-mono text-xs text-amber-400">
            <Terminal className="h-4 w-4" />
            <span>API-KONFIGURATION SAKNAS</span>
          </div>
          <h1 className="mt-2 text-xl font-semibold text-terminal-text">
            Kunde inte ladda bolagsdata för {ticker}
          </h1>
          <p className="mt-2 text-sm text-terminal-text-secondary">
            Server-miljön saknar <code className="rounded bg-zinc-950 px-1.5 py-0.5 font-mono text-amber-300">BORSTERMINAL_SERVICE_KEY</code>. Lägg till din BörsAPI-nyckel i <code className="rounded bg-zinc-950 px-1.5 py-0.5 font-mono">.env.local</code> och starta om servern för att visa bolagsterminalen via SSR/ISR.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/bolag"
              className="inline-flex items-center gap-1.5 rounded border border-terminal-border bg-zinc-900 px-3 py-1.5 font-mono text-xs text-zinc-200 transition hover:border-terminal-emerald/50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Till bolagskatalogen
            </Link>
            <a
              href={borsapiUrl('/', 'unconfigured_company', 'borsterminal')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded bg-terminal-emerald px-3 py-1.5 font-mono text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              Skaffa BörsAPI-nyckel
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    )
  }

  if (companyRes.status === 404) {
    notFound()
  }

  const company = companyRes.result?.data
  if (!company) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="rounded-lg border border-rose-500/35 bg-terminal-panel p-6">
          <p className="font-mono text-xs text-rose-400">API-FEL</p>
          <h1 className="mt-2 text-xl font-semibold text-terminal-text">
            Kunde inte hämta data för {ticker}
          </h1>
          <p className="mt-2 font-mono text-xs text-terminal-text-secondary">
            {companyRes.error || 'Tillfälligt fel vid kommunikation med BörsAPI.'}
          </p>
          <Link
            href="/bolag"
            className="mt-5 inline-flex items-center gap-1.5 rounded border border-terminal-border bg-zinc-900 px-3 py-1.5 font-mono text-xs text-zinc-200 transition hover:border-terminal-emerald/50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Till bolagskatalogen
          </Link>
        </div>
      </div>
    )
  }

  const displayTicker = company.ticker || company.isin || ticker
  const canonicalUrl = `https://borsterminal.se/bolag/${encodeURIComponent(displayTicker)}`

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Corporation',
        name: company.name,
        tickerSymbol: company.ticker || undefined,
        identifier: company.isin || company.ticker || company.id,
        url: canonicalUrl,
        description: company.is_active
          ? `${company.name} (${displayTicker}) noterad på ${marketLabel(company.market)}.`
          : `${company.name} (${displayTicker}) — avnoterat bolag med historisk data.`,
        creator: {
          '@type': 'Organization',
          name: 'BörsAPI',
          url: 'https://borsapi.se',
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Hem',
            item: 'https://borsterminal.se',
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: company.is_active ? 'Bolag' : 'Avnoterade bolag',
            item: company.is_active
              ? 'https://borsterminal.se/bolag'
              : 'https://borsterminal.se/avnoterade',
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: `${company.name} (${displayTicker})`,
            item: canonicalUrl,
          },
        ],
      },
    ],
  }

  const metaHeaders =
    quarterRes.result?.metaHeaders ??
    annualRes.result?.metaHeaders ??
    companyRes.result?.metaHeaders ??
    null

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <CompanyTerminalView
        company={company}
        annualReports={annualRes.result?.data.data ?? []}
        quarterReports={quarterRes.result?.data.data ?? []}
        fundOwnership={ownershipRes.result?.data ?? null}
        insiders={insidersRes.result?.data ?? null}
        shorts={shortsRes.result?.data ?? null}
        calendar={calendarRes.result?.data ?? null}
        metaHeaders={metaHeaders}
        unconfigured={companyRes.unconfigured}
      />
    </>
  )
}
