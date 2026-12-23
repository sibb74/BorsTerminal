import type { Metadata } from 'next'
import { CompareClient } from '@/components/panels/CompareClient'
import { getCompareCompaniesData } from '@/lib/screener-data'

export const revalidate = 21600

interface ComparePageProps {
  searchParams: Promise<{ t?: string | string[] }>
}

function parseTickersParam(raw: string | string[] | undefined): string[] {
  const parts = Array.isArray(raw) ? raw : raw ? [raw] : []
  const seen = new Set<string>()
  const tickers: string[] = []

  for (const part of parts) {
    for (const token of part.split(',')) {
      const clean = token.trim().toUpperCase()
      if (!clean || seen.has(clean)) continue
      seen.add(clean)
      tickers.push(clean)
      if (tickers.length >= 4) break
    }
    if (tickers.length >= 4) break
  }

  return tickers.length > 0 ? tickers : ['VOLV-B', 'SKF-B']
}

export async function generateMetadata({ searchParams }: ComparePageProps): Promise<Metadata> {
  const resolved = await searchParams
  const tickers = parseTickersParam(resolved.t)
  const label = tickers.join(' vs ')

  return {
    title: `Jämför ${label} — Nyckeltal, marginaler & kassaflöde`,
    description: `Jämför ${label} sid-vid-sid på Börsterminal: omsättning, EBIT-marginal, fritt kassaflöde, soliditet, fondägande, aktiv blankning och insynshandel.`,
    alternates: {
      canonical: 'https://borsterminal.se/jamfor',
    },
    openGraph: {
      title: `Jämför ${label} — Nyckeltal, marginaler & kassaflöde | Börsterminal`,
      description: `Jämför ${label} sid-vid-sid med historiska marginaler, indexerad omsättning och ägardata via BörsAPI.`,
      type: 'website',
      url: 'https://borsterminal.se/jamfor',
    },
  }
}

export default async function ComparePage({ searchParams }: ComparePageProps) {
  const resolved = await searchParams
  const tickers = parseTickersParam(resolved.t)
  const { bundles, missingTickers, unconfigured } = await getCompareCompaniesData(tickers)

  return (
    <CompareClient
      bundles={bundles}
      missingTickers={missingTickers}
      unconfigured={unconfigured}
    />
  )
}
