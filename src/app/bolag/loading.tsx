export default function BolagLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="border-b border-terminal-border pb-5">
        <div className="h-3 w-28 animate-pulse rounded bg-zinc-800" />
        <div className="mt-2 h-8 w-64 animate-pulse rounded bg-zinc-800" />
        <div className="mt-2 h-4 w-full max-w-xl animate-pulse rounded bg-zinc-900" />
      </div>

      <div className="mt-5 space-y-3">
        <div className="h-9 w-full animate-pulse rounded-md border border-terminal-border bg-terminal-panel" />
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-7 w-28 animate-pulse rounded border border-terminal-border bg-terminal-panel" />
          ))}
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
        <div className="h-9 border-b border-terminal-border bg-zinc-950/60" />
        <div className="divide-y divide-terminal-border-subtle">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3">
              <div className="h-4 w-20 animate-pulse rounded bg-zinc-800" />
              <div className="h-4 flex-1 max-w-xs animate-pulse rounded bg-zinc-800/80" />
              <div className="hidden h-4 w-28 animate-pulse rounded bg-zinc-900 sm:block" />
              <div className="hidden h-4 w-12 animate-pulse rounded bg-zinc-900 md:block" />
              <div className="ml-auto h-4 w-10 animate-pulse rounded bg-zinc-800" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
