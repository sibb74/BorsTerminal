import type { Metadata } from 'next'
import Link from 'next/link'
import { Calendar, CheckCircle2, Clock, Filter, RotateCcw } from 'lucide-react'
import { ApiInspectButton } from '@/components/inspector/ApiInspectorDrawer'
import { formatDate, marketLabel, marketShortLabel } from '@/lib/format'
import { isServerApiConfigured, safeServerApiCall } from '@/lib/server-api'
import { cn } from '@/lib/utils'

export const revalidate = 3600

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://borsterminal.se').replace(/\/+$/, '')

export const metadata: Metadata = {
  title: 'Rapportkalender & Utdelningar — Realtid i terminalvy',
  description:
    'Kommande kvartalsrapporter, bokslut, utdelningar och bolagsstämmor för Nasdaq Stockholm, First North, Spotlight och NGM. Filtrera per marknad och händelsetyp i realtid.',
  alternates: {
    canonical: `${siteUrl}/kalender`,
  },
}

const MARKET_OPTIONS = [
  { value: '', label: 'Alla listor' },
  { value: 'XSTO', label: 'Nasdaq Stockholm (XSTO)' },
  { value: 'FNSE', label: 'First North (FNSE)' },
  { value: 'XSAT', label: 'Spotlight (XSAT)' },
  { value: 'NMTF', label: 'NGM Nordic SME (NMTF)' },
]

const EVENT_TYPE_OPTIONS = [
  { value: '', label: 'Alla händelser' },
  { value: 'REPORT', label: 'Rapporter' },
  { value: 'DIVIDEND', label: 'Utdelningar' },
  { value: 'AGM', label: 'Årsstämmor (AGM)' },
  { value: 'EGM', label: 'Extra stämmor (EGM)' },
  { value: 'CMD', label: 'Kapitalmarknadsdagar' },
  { value: 'ANNUAL_REPORT', label: 'Årsredovisningar' },
]

function eventTypeStyle(eventType: string): { label: string; className: string } {
  const upper = eventType.toUpperCase()
  if (upper.includes('ANNUAL_REPORT')) {
    return { label: 'ÅRSREDOV.', className: 'bg-terminal-sky/15 text-terminal-sky border-terminal-sky/30' }
  }
  if (upper.includes('REPORT') || upper === 'EARNINGS') {
    return { label: 'RAPPORT', className: 'bg-terminal-emerald/15 text-terminal-emerald border-terminal-emerald/30' }
  }
  if (upper.includes('DIVIDEND')) {
    return { label: 'UTDELNING', className: 'bg-terminal-sky/15 text-terminal-sky border-terminal-sky/30' }
  }
  if (upper === 'AGM' || upper === 'EGM' || upper.includes('STÄMMA')) {
    return { label: upper === 'EGM' ? 'EXTRA STÄMMA' : 'STÄMMA', className: 'bg-terminal-amber/15 text-terminal-amber border-terminal-amber/30' }
  }
  if (upper === 'CMD') {
    return { label: 'CMD', className: 'bg-purple-500/15 text-purple-300 border-purple-500/30' }
  }
  return { label: upper, className: 'bg-zinc-800 text-zinc-300 border-zinc-700' }
}

function formatDateHeading(dateStr: string): string {
  const clean = dateStr.slice(0, 10)
  const parsed = new Date(`${clean}T12:00:00Z`)
  if (Number.isNaN(parsed.getTime())) return clean
  return new Intl.DateTimeFormat('sv-SE', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(parsed)
}

function firstParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return (val[0] || '').trim()
  return (val || '').trim()
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const sp = await searchParams
  const market = firstParam(sp.market)
  const eventType = firstParam(sp.event_type)
  const from = firstParam(sp.from)
  const to = firstParam(sp.to)

  const configured = isServerApiConfigured()
  const calRes = await safeServerApiCall(
    (client) =>
      client.listCalendar({
        market: market || undefined,
        event_type: eventType || undefined,
        from: from || undefined,
        to: to || undefined,
        order: 'asc',
        limit: 150,
      }),
    revalidate
  )

  const events = calRes.result?.data.data ?? []
  const meta = calRes.result?.data.meta

  // Group events chronologically by ISO date (YYYY-MM-DD)
  const grouped = new Map<string, typeof events>()
  for (const ev of events) {
    const key = formatDate(ev.event_date)
    const bucket = grouped.get(key)
    if (bucket) bucket.push(ev)
    else grouped.set(key, [ev])
  }

  const hasFilters = Boolean(market || eventType || from || to)
  const endpointFallback = `/api/v1/calendar${
    hasFilters
      ? `?${new URLSearchParams(
          Object.entries({ market, event_type: eventType, from, to }).filter(([, v]) => Boolean(v))
        ).toString()}`
      : ''
  }`

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-terminal-border pb-4 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-terminal-muted">
              <Calendar className="h-3.5 w-3.5 text-terminal-emerald" />
              KALENDER
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-terminal-emerald/30 bg-terminal-emerald/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-terminal-emerald">
              <span className="h-1.5 w-1.5 rounded-full bg-terminal-emerald" />
              ALLTID REALTID
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-terminal-text">
            Rapport- &amp; utdelningskalender
          </h1>
          <p className="max-w-2xl text-xs leading-relaxed text-terminal-text-secondary sm:text-sm">
            Bevaka kommande bokslut, delårsrapporter, utdelningar och bolagsstämmor tvärs över
            Stockholmsbörsen, First North, Spotlight och NGM. Klicka på ett bolag för att hoppa
            direkt till dess historiska RR/BR/KA-tabeller.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <ApiInspectButton
            endpoint={calRes.result?.endpoint || endpointFallback}
            title="Rapportkalender"
            mcpToolName="get_calendar"
            data={calRes.result?.data}
            metaHeaders={calRes.result?.metaHeaders}
            size="sm"
          />
        </div>
      </header>

      {/* Filter bar (GET /kalender) */}
      <form
        method="GET"
        action="/kalender"
        className="grid grid-cols-1 gap-3 rounded-lg border border-terminal-border bg-terminal-panel p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <label className="space-y-1">
          <span className="block font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
            Marknadsplats
          </span>
          <select
            name="market"
            defaultValue={market}
            className="h-9 w-full rounded border border-terminal-border bg-terminal-bg px-2.5 text-xs text-terminal-text focus:border-terminal-emerald focus:outline-none"
          >
            {MARKET_OPTIONS.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="block font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
            Händelsetyp
          </span>
          <select
            name="event_type"
            defaultValue={eventType}
            className="h-9 w-full rounded border border-terminal-border bg-terminal-bg px-2.5 text-xs text-terminal-text focus:border-terminal-emerald focus:outline-none"
          >
            {EVENT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="block font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
            Från datum
          </span>
          <input
            type="date"
            name="from"
            defaultValue={from}
            className="h-9 w-full rounded border border-terminal-border bg-terminal-bg px-2.5 font-mono text-xs text-terminal-text focus:border-terminal-emerald focus:outline-none"
          />
        </label>

        <label className="space-y-1">
          <span className="block font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
            Till datum
          </span>
          <input
            type="date"
            name="to"
            defaultValue={to}
            className="h-9 w-full rounded border border-terminal-border bg-terminal-bg px-2.5 font-mono text-xs text-terminal-text focus:border-terminal-emerald focus:outline-none"
          />
        </label>

        <div className="flex items-end gap-2">
          <button
            type="submit"
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded bg-terminal-emerald px-3 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
          >
            <Filter className="h-3.5 w-3.5" />
            Filtrera
          </button>
          {hasFilters ? (
            <Link
              href="/kalender"
              title="Återställ filter"
              className="inline-flex h-9 items-center justify-center rounded border border-terminal-border bg-terminal-surface px-2.5 text-terminal-text-secondary transition hover:border-zinc-500 hover:text-terminal-text"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>
      </form>

      {/* Summary strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-terminal-muted">
        <div>
          Visar <span className="tabular-nums text-terminal-text">{events.length}</span> händelser
          {meta?.from && meta?.to ? (
            <>
              {' '}
              ({formatDate(meta.from)} → {formatDate(meta.to)})
            </>
          ) : null}
        </div>
        {market ? <span>Lista: {marketLabel(market)}</span> : null}
      </div>

      {/* Calendar Table Grouped by Date */}
      {!configured ? (
        <div className="rounded-lg border border-terminal-amber/40 bg-terminal-amber/10 p-6 text-center text-xs text-terminal-amber">
          Ingen servernyckel konfigurerad (<code className="font-mono">BORSTERMINAL_SERVICE_KEY</code>
          ). Ange din BörsAPI-nyckel i <code className="font-mono">.env.local</code> för att ladda
          rapportkalendern.
        </div>
      ) : calRes.error ? (
        <div className="rounded-lg border border-terminal-rose/40 bg-terminal-rose/10 p-6 text-center text-xs text-terminal-rose">
          Kunde inte hämta kalendern: {calRes.error}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-lg border border-terminal-border bg-terminal-panel p-8 text-center text-xs text-terminal-muted">
          Inga kalenderhändelser matchade dina filter. Prova att vidga datumintervallet eller välja
          &ldquo;Alla listor&rdquo;.
        </div>
      ) : (
        <div className="space-y-4">
          {Array.from(grouped.entries()).map(([dateKey, dayEvents]) => (
            <section
              key={dateKey}
              className="overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel"
            >
              <div className="flex items-center justify-between border-b border-terminal-border bg-terminal-surface px-4 py-2">
                <h2 className="font-mono text-xs font-semibold capitalize text-terminal-text">
                  {formatDateHeading(dateKey)}
                </h2>
                <span className="font-mono text-[10px] tabular-nums text-terminal-muted">
                  {dateKey} · {dayEvents.length} {dayEvents.length === 1 ? 'händelse' : 'händelser'}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-terminal-border-subtle font-mono text-[10px] uppercase tracking-wider text-terminal-muted">
                      <th className="px-4 py-2">Ticker</th>
                      <th className="px-4 py-2">Bolag</th>
                      <th className="px-4 py-2">Lista</th>
                      <th className="px-4 py-2">Typ</th>
                      <th className="px-4 py-2">Period</th>
                      <th className="px-4 py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-terminal-border-subtle">
                    {dayEvents.map((ev) => {
                      const badge = eventTypeStyle(ev.event_type)
                      const href = `/bolag/${encodeURIComponent(ev.ticker || ev.isin || ev.company_id)}`
                      return (
                        <tr key={ev.id} className="transition hover:bg-terminal-hover">
                          <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold">
                            <Link
                              href={href}
                              className="text-terminal-text transition hover:text-terminal-emerald"
                            >
                              {ev.ticker || '—'}
                            </Link>
                          </td>
                          <td className="px-4 py-2.5">
                            <Link
                              href={href}
                              className="text-terminal-text-secondary transition hover:text-terminal-text"
                            >
                              {ev.company_name || 'Okänt bolag'}
                            </Link>
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-terminal-muted">
                            {marketShortLabel(ev.market)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5">
                            <span
                              className={cn(
                                'inline-flex rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold',
                                badge.className
                              )}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-terminal-text-secondary">
                            {ev.period || '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right">
                            {ev.is_confirmed === true ? (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-terminal-emerald">
                                <CheckCircle2 className="h-3 w-3" />
                                Bekräftad
                              </span>
                            ) : ev.is_confirmed === false ? (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-terminal-amber">
                                <Clock className="h-3 w-3" />
                                Preliminär
                              </span>
                            ) : (
                              <span className="font-mono text-[10px] text-terminal-muted">—</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
