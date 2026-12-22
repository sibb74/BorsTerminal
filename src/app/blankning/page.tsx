import type { Metadata } from 'next'
import { TrendingDown } from 'lucide-react'
import { ShortsExplorerClient } from '@/components/panels/ShortsExplorerClient'
import { isServerApiConfigured, safeServerApiCall } from '@/lib/server-api'

export const revalidate = 7200

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://borsterminal.se').replace(/\/+$/, '')

export const metadata: Metadata = {
  title: 'Mest blankade aktierna i Sverige — Blankningslista & positioner',
  description:
    'Komplett terminalöversikt över de mest blankade bolagen på Stockholmsbörsen baserat på Finansinspektionens blankningsregister. Expandera enskilda aktörer och se blankad andel i procent.',
  alternates: {
    canonical: `${siteUrl}/blankning`,
  },
}

export default async function ShortsPage() {
  const configured = isServerApiConfigured()

  const shortsRes = await safeServerApiCall(
    (client) => client.listShortPositions({ limit: 100 }),
    revalidate
  )

  return (
    <div className="space-y-5">
      <header className="space-y-1.5 border-b border-terminal-border pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-terminal-muted">
            <TrendingDown className="h-3.5 w-3.5 text-terminal-rose" />
            BLANKNING
          </span>
          <span className="rounded border border-terminal-border bg-terminal-surface px-2 py-0.5 font-mono text-[10px] text-terminal-text-secondary">
            FINANSINSPEKTIONEN · ≥ 0,5 %
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-terminal-text">
          Mest blankade aktierna i Sverige
        </h1>
        <p className="max-w-3xl text-xs leading-relaxed text-terminal-text-secondary sm:text-sm">
          Rankning över bolag med störst sammanlagda korta nettopositioner över 0,5 %. Fäll ut
          valfri rad för att se vilka fonder och förvaltare som ligger blankade — eller anslut din
          BörsAPI-nyckel (BYOK) för att hämta dagsfärska siffror.
        </p>
      </header>

      <ShortsExplorerClient
        initialItems={shortsRes.result?.data.data ?? []}
        initialRawData={shortsRes.result?.data}
        initialMetaHeaders={shortsRes.result?.metaHeaders ?? null}
        initialEndpoint={shortsRes.result?.endpoint || '/api/v1/short-positions?limit=100'}
        dataCutoff={
          shortsRes.result?.metaHeaders.dataCutoff ??
          shortsRes.result?.data.meta?.data_cutoff ??
          null
        }
        dataDelayDays={
          shortsRes.result?.metaHeaders.dataDelayDays ??
          shortsRes.result?.data.meta?.data_delay_days ??
          30
        }
        unconfigured={!configured}
        initialError={shortsRes.error}
      />
    </div>
  )
}
