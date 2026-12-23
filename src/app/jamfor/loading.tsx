export default function CompareLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Header skeleton */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 h-3.5 w-36 animate-pulse rounded bg-emerald-500/15" />
          <div className="h-7 w-44 animate-pulse rounded bg-zinc-800" />
          <div className="mt-2 h-4 w-80 max-w-full animate-pulse rounded bg-zinc-900" />
        </div>
        <div className="flex gap-2">
          <div className="h-8 w-32 animate-pulse rounded border border-terminal-border bg-terminal-panel" />
          <div className="h-8 w-16 animate-pulse rounded border border-terminal-border bg-terminal-panel" />
        </div>
      </div>

      {/* Ticker bar skeleton */}
      <div className="mb-5 rounded-lg border border-terminal-border bg-terminal-panel p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="h-8 w-36 animate-pulse rounded-md border border-terminal-border bg-zinc-900" />
          <div className="h-8 w-36 animate-pulse rounded-md border border-terminal-border bg-zinc-900" />
          <div className="h-8 w-56 animate-pulse rounded-md border border-terminal-border bg-zinc-900/70" />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-terminal-border-subtle pt-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-6 w-28 animate-pulse rounded border border-terminal-border bg-zinc-900"
            />
          ))}
        </div>
      </div>

      {/* KPI table skeleton */}
      <div className="mb-6 overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
        <div className="border-b border-terminal-border px-4 py-3">
          <div className="h-4 w-64 animate-pulse rounded bg-zinc-800" />
          <div className="mt-1.5 h-3 w-72 animate-pulse rounded bg-zinc-900" />
        </div>
        <div className="divide-y divide-terminal-border-subtle">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-4 px-4 py-2.5">
              <div className="h-3.5 w-36 animate-pulse rounded bg-zinc-900" />
              <div className="flex gap-8">
                <div className="h-3.5 w-20 animate-pulse rounded bg-zinc-800" />
                <div className="h-3.5 w-20 animate-pulse rounded bg-zinc-800" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Chart grid skeleton */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-80 animate-pulse rounded-lg border border-terminal-border bg-terminal-panel p-4">
          <div className="h-4 w-36 rounded bg-zinc-800" />
          <div className="mt-1.5 h-3 w-52 rounded bg-zinc-900" />
        </div>
        <div className="h-80 animate-pulse rounded-lg border border-terminal-border bg-terminal-panel p-4">
          <div className="h-4 w-36 rounded bg-zinc-800" />
          <div className="mt-1.5 h-3 w-52 rounded bg-zinc-900" />
        </div>
        <div className="h-80 animate-pulse rounded-lg border border-terminal-border bg-terminal-panel p-4 lg:col-span-2">
          <div className="h-4 w-56 rounded bg-zinc-800" />
          <div className="mt-1.5 h-3 w-80 max-w-full rounded bg-zinc-900" />
        </div>
      </div>
    </div>
  )
}
