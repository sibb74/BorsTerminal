import Link from 'next/link'
import { ArrowLeft, Terminal } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg border border-terminal-border bg-terminal-panel text-terminal-amber">
        <Terminal className="h-5 w-5" />
      </div>
      <p className="font-mono text-xs uppercase tracking-widest text-terminal-amber">
        HTTP 404 · Not Found
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-terminal-text">
        Sidan hittades inte
      </h1>
      <p className="mt-2 text-sm text-terminal-text-secondary">
        Resursen, tickern eller ISIN-koden du letade efter finns inte i Börsterminal.
        Använd <kbd className="rounded border border-terminal-border bg-terminal-panel px-1.5 py-0.5 font-mono text-[11px] text-terminal-text">Cmd+K</kbd> för att söka direkt.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-md border border-terminal-border bg-terminal-panel px-4 py-2 text-xs font-medium text-terminal-text transition hover:border-terminal-emerald/60 hover:bg-terminal-hover"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Till startsidan
        </Link>
        <Link
          href="/bolag/VOLV-B"
          className="inline-flex items-center gap-2 rounded-md border border-terminal-emerald/30 bg-terminal-emerald/10 px-4 py-2 font-mono text-xs font-medium text-terminal-emerald transition hover:bg-terminal-emerald/20"
        >
          Öppna VOLV-B (Sandbox)
        </Link>
      </div>
    </div>
  )
}
