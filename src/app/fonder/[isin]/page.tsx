import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ExternalLink, Terminal } from 'lucide-react'
import { FundTerminalView } from '@/components/panels/FundTerminalView'
import { borsapiUrl } from '@/lib/format'
import { safeServerApiCall } from '@/lib/server-api'

export const revalidate = 21600

interface FundPageProps {
  params: Promise<{ isin: string }>
}

function decodeIsin(raw: string): string {
  try {
    return decodeURIComponent(raw).trim()
  } catch {
    return raw.trim()
  }
}

export async function generateMetadata({ params }: FundPageProps): Promise<Metadata> {
  const { isin: rawIsin } = await params
  const isin = decodeIsin(rawIsin)
  const res = await safeServerApiCall((client) => client.getFund(isin), revalidate)
  const fund = res.result?.data

  if (!fund) {
    return {
      title: `${isin} — Fondterminal`,
      description: `NAV-historik, avgifter, riskmått och innehav för fond ${isin} på Börsterminal.`,
      alternates: {
        canonical: `https://borsterminal.se/fonder/${encodeURIComponent(isin)}`,
      },
    }
  }

  const ogTitle = `${fund.name} (${fund.isin}) — NAV, avgifter & innehav | Börsterminal`
  const title = `${fund.name} (${fund.isin}) — NAV, avgifter & innehav`
  const description = `Analysera ${fund.name} (${fund.isin}) från ${fund.manager_name}. Se totalavgift, fondförmögenhet (AUM), NAV-utveckling, riskmått och fullständiga innehav via BörsAPI.`

  return {
    title,
    description,
    alternates: {
      canonical: `https://borsterminal.se/fonder/${encodeURIComponent(fund.isin)}`,
    },
    openGraph: {
      title: ogTitle,
      description,
      type: 'website',
      url: `https://borsterminal.se/fonder/${encodeURIComponent(fund.isin)}`,
    },
  }
}

export default async function FundDetailPage({ params }: FundPageProps) {
  const { isin: rawIsin } = await params
  const isin = decodeIsin(rawIsin)

  const [fundRes, holdingsRes, navRes] = await Promise.all([
    safeServerApiCall((client) => client.getFund(isin), revalidate),
    safeServerApiCall((client) => client.getFundHoldings(isin), revalidate),
    safeServerApiCall(
      (client) => client.getFundNav(isin, { limit: 500, order: 'asc' }),
      revalidate
    ),
  ])

  if (fundRes.unconfigured) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="rounded-lg border border-amber-500/35 bg-terminal-panel p-6">
          <div className="flex items-center gap-2 font-mono text-xs text-amber-400">
            <Terminal className="h-4 w-4" />
            <span>API-KONFIGURATION SAKNAS</span>
          </div>
          <h1 className="mt-2 text-xl font-semibold text-terminal-text">
            Kunde inte ladda fonddata för {isin}
          </h1>
          <p className="mt-2 text-sm text-terminal-text-secondary">
            Server-miljön saknar <code className="rounded bg-zinc-950 px-1.5 py-0.5 font-mono text-amber-300">BORSTERMINAL_SERVICE_KEY</code>. Lägg till din BörsAPI-nyckel för att rendera fondsidor via SSR/ISR.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/fonder"
              className="inline-flex items-center gap-1.5 rounded border border-terminal-border bg-zinc-900 px-3 py-1.5 font-mono text-xs text-zinc-200 transition hover:border-terminal-emerald/50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Till fondkatalogen
            </Link>
            <a
              href={borsapiUrl('/', 'unconfigured_fund', 'borsterminal')}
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

  if (fundRes.status === 404) {
    notFound()
  }

  const fund = fundRes.result?.data
  if (!fund) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="rounded-lg border border-rose-500/35 bg-terminal-panel p-6">
          <p className="font-mono text-xs text-rose-400">API-FEL</p>
          <h1 className="mt-2 text-xl font-semibold text-terminal-text">
            Kunde inte hämta data för fond {isin}
          </h1>
          <p className="mt-2 font-mono text-xs text-terminal-text-secondary">
            {fundRes.error || 'Tillfälligt fel vid kommunikation med BörsAPI.'}
          </p>
          <Link
            href="/fonder"
            className="mt-5 inline-flex items-center gap-1.5 rounded border border-terminal-border bg-zinc-900 px-3 py-1.5 font-mono text-xs text-zinc-200 transition hover:border-terminal-emerald/50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Till fondkatalogen
          </Link>
        </div>
      </div>
    )
  }

  const canonicalUrl = `https://borsterminal.se/fonder/${encodeURIComponent(fund.isin)}`

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'FinancialProduct',
        name: fund.name,
        identifier: fund.isin,
        url: canonicalUrl,
        category: fund.category || 'Fond',
        provider: {
          '@type': 'Organization',
          name: fund.manager_name,
        },
        description: `${fund.name} (${fund.isin}) förvaltad av ${fund.manager_name}.`,
        feesAndCommissionsSpecification:
          fund.total_fee_percent !== null
            ? `Total avgift: ${fund.total_fee_percent} %`
            : undefined,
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
            name: 'Fonder',
            item: 'https://borsterminal.se/fonder',
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: `${fund.name} (${fund.isin})`,
            item: canonicalUrl,
          },
        ],
      },
    ],
  }

  const metaHeaders =
    fundRes.result?.metaHeaders ??
    navRes.result?.metaHeaders ??
    holdingsRes.result?.metaHeaders ??
    null

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <FundTerminalView
        fund={fund}
        holdings={holdingsRes.result?.data ?? null}
        nav={navRes.result?.data ?? null}
        metaHeaders={metaHeaders}
      />
    </>
  )
}
