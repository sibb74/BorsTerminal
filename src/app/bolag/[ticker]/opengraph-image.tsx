import { ImageResponse } from 'next/og'

export const size = {
  width: 1200,
  height: 630,
}

export const contentType = 'image/png'

interface OgProps {
  params: Promise<{ ticker: string }>
}

export default async function Image({ params }: OgProps) {
  const { ticker: rawTicker } = await params
  let ticker = rawTicker
  try {
    ticker = decodeURIComponent(rawTicker).trim().toUpperCase()
  } catch {
    ticker = rawTicker.trim().toUpperCase()
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#09090b',
          padding: '64px',
          border: '1px solid #27272a',
          color: '#fafafa',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <div
              style={{
                width: '14px',
                height: '14px',
                borderRadius: '9999px',
                backgroundColor: '#10b981',
              }}
            />
            <span
              style={{
                fontSize: '26px',
                fontWeight: 600,
                letterSpacing: '0.04em',
                color: '#10b981',
              }}
            >
              BÖRSTERMINAL
            </span>
          </div>
          <span
            style={{
              fontSize: '20px',
              color: '#a1a1aa',
              border: '1px solid #27272a',
              borderRadius: '8px',
              padding: '8px 16px',
              backgroundColor: '#111114',
            }}
          >
            BOLAGSANALYS
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
          }}
        >
          <div
            style={{
              fontSize: '104px',
              fontWeight: 700,
              letterSpacing: '-0.03em',
              color: '#fafafa',
              lineHeight: 1.05,
            }}
          >
            {ticker}
          </div>
          <div
            style={{
              fontSize: '30px',
              color: '#a1a1aa',
              display: 'flex',
              gap: '16px',
            }}
          >
            <span>Rapporter</span>
            <span style={{ color: '#27272a' }}>·</span>
            <span>Fondägande</span>
            <span style={{ color: '#27272a' }}>·</span>
            <span>Insyn</span>
            <span style={{ color: '#27272a' }}>·</span>
            <span>Blankning</span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid #27272a',
            paddingTop: '28px',
            width: '100%',
            fontSize: '24px',
            color: '#71717a',
          }}
        >
          <span>borsterminal.se · Drivs av BörsAPI</span>
          <span style={{ color: '#10b981' }}>GET /api/v1/companies/{ticker}</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  )
}
