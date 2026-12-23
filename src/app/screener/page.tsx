import { Suspense } from 'react'
import type { Metadata } from 'next'
import { ScreenerClient } from '@/components/panels/ScreenerClient'
import { getScreenerData } from '@/lib/screener-data'
import ScreenerLoading from './loading'

export const revalidate = 21600

export const metadata: Metadata = {
  title: 'Aktiescreener — Marginal, tillväxt, FCF & blankning',
  description:
    'Filtrera svenska börsbolag och S&P 500 på rörelsemarginal, omsättningstillväxt, fritt kassaflöde, blankning och insynsköp. Jämför upp till fyra bolag sida vid sida i Börsterminal.',
  alternates: {
    canonical: 'https://borsterminal.se/screener',
  },
}

export default async function ScreenerPage() {
  const { rows, unconfigured, error } = await getScreenerData()

  return (
    <Suspense fallback={<ScreenerLoading />}>
      <ScreenerClient rows={rows} unconfigured={unconfigured} error={error} />
    </Suspense>
  )
}
