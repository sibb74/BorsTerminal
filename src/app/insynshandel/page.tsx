import type { Metadata } from 'next'
import type { TransactionType } from '@borsterminal/api-client'
import { Activity } from 'lucide-react'
import { InsiderExplorerClient } from '@/components/panels/InsiderExplorerClient'
import { isServerApiConfigured, safeServerApiCall } from '@/lib/server-api'

export const revalidate = 7200

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://borsterminal.se').replace(/\/+$/, '')

export const metadata: Metadata = {
  title: 'Insynshandel i svenska bolag — Terminalvy över PDMR-transaktioner',
  description:
    'Följ köp, sälj, tilldelningar och lösen från styrelseledamöter, VD:ar och närstående i svenska börsbolag. Sökbar terminalvy med Finansinspektionens insynsdata och BYOK-stöd för realtid.',
  alternates: {
    canonical: `${siteUrl}/insynshandel`,
  },
}

const VALID_TX_TYPES = new Set<TransactionType>(['BUY', 'SELL', 'GRANT', 'EXERCISE', 'OTHER'])

function parseTxType(raw: string | string[] | undefined): TransactionType | undefined {
  const val = (Array.isArray(raw) ? raw[0] : raw)?.trim().toUpperCase()
  if (val && VALID_TX_TYPES.has(val as TransactionType)) {
    return val as TransactionType
  }
  return undefined
}

export default async function InsiderPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const sp = await searchParams
  const txType = parseTxType(sp.transaction_type)
  const configured = isServerApiConfigured()

  const insiderRes = await safeServerApiCall(
    (client) =>
      client.listInsiderTransactions({
        limit: 100,
        transaction_type: txType,
        order_by: 'transaction_date',
      }),
    revalidate
  )

  const fallbackEndpoint = txType
    ? `/api/v1/insider-transactions?limit=100&transaction_type=${txType}&order_by=transaction_date`
    : '/api/v1/insider-transactions?limit=100&order_by=transaction_date'

  return (
    <div className="space-y-5">
      <header className="space-y-1.5 border-b border-terminal-border pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-terminal-muted">
            <Activity className="h-3.5 w-3.5 text-terminal-amber" />
            INSYNSHANDEL
          </span>
          <span className="rounded border border-terminal-border bg-terminal-surface px-2 py-0.5 font-mono text-[10px] text-terminal-text-secondary">
            PDMR · NÄRSTÅENDE
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-terminal-text">
          Insynshandel på Stockholmsbörsen
        </h1>
        <p className="max-w-3xl text-xs leading-relaxed text-terminal-text-secondary sm:text-sm">
          Granska insynstransaktioner rapporterade till Finansinspektionen per bolag, roll och
          instrument. Publik vy visar 30 dagars fördröjning — anslut din egen BörsAPI-nyckel (BYOK)
          för att hämta färskaste affärerna direkt i webbläsaren.
        </p>
      </header>

      <InsiderExplorerClient
        initialTransactions={insiderRes.result?.data.data ?? []}
        initialRawData={insiderRes.result?.data}
        initialMetaHeaders={insiderRes.result?.metaHeaders ?? null}
        initialEndpoint={insiderRes.result?.endpoint || fallbackEndpoint}
        initialFilter={txType || 'ALL'}
        dataCutoff={
          insiderRes.result?.metaHeaders.dataCutoff ??
          insiderRes.result?.data.meta?.data_cutoff ??
          null
        }
        dataDelayDays={
          insiderRes.result?.metaHeaders.dataDelayDays ??
          insiderRes.result?.data.meta?.data_delay_days ??
          30
        }
        unconfigured={!configured}
        initialError={insiderRes.error}
      />
    </div>
  )
}
