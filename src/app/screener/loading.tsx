export default function ScreenerLoading() {
  return (
    <div className="space-y-4">
      {/* Header skeleton */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-terminal-border pb-4">
        <div className="space-y-2">
          <div className="h-3 w-40 animate-pulse rounded bg-zinc-800" />
          <div className="h-8 w-72 animate-pulse rounded bg-zinc-800" />
          <div className="h-4 w-full max-w-2xl animate-pulse rounded bg-zinc-900" />
        </div>
        <div className="h-8 w-20 animate-pulse rounded border border-terminal-border bg-terminal-panel" />
      </div>

      {/* Preset chips skeleton */}
      <div className="flex flex-wrap gap-1.5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-7 w-36 animate-pulse rounded border border-terminal-border bg-terminal-panel"
          />
        ))}
      </div>

      {/* Controls panel skeleton */}
      <div className="space-y-3 rounded-lg border border-terminal-border bg-terminal-panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-7 w-24 animate-pulse rounded bg-zinc-900" />
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-56 animate-pulse rounded bg-zinc-900" />
            <div className="h-8 w-24 animate-pulse rounded bg-zinc-900" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-terminal-border-subtle pt-3">
          <div className="h-7 w-44 animate-pulse rounded bg-zinc-900" />
          <div className="h-7 w-28 animate-pulse rounded bg-zinc-900" />
          <div className="h-7 w-28 animate-pulse rounded bg-zinc-900" />
          <div className="h-7 w-28 animate-pulse rounded bg-zinc-900" />
          <div className="h-7 w-28 animate-pulse rounded bg-zinc-900" />
        </div>
      </div>

      {/* Table skeleton */}
      <div className="overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
        <div className="h-9 border-b border-terminal-border bg-terminal-surface" />
        <div className="h-9 border-b border-terminal-border bg-zinc-950/60" />
        <div className="divide-y divide-terminal-border-subtle">
          {Array.from({ length: 14 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-2.5">
              <div className="h-3.5 w-3.5 animate-pulse rounded bg-zinc-800" />
              <div className="h-4 w-16 animate-pulse rounded bg-zinc-800" />
              <div className="h-4 flex-1 max-w-[220px] animate-pulse rounded bg-zinc-800/80" />
              <div className="h-4 w-10 animate-pulse rounded bg-zinc-900" />
              <div className="h-4 w-10 animate-pulse rounded bg-zinc-900" />
              <div className="ml-auto h-4 w-20 animate-pulse rounded bg-zinc-800" />
              <div className="h-4 w-14 animate-pulse rounded bg-zinc-900" />
              <div className="h-4 w-14 animate-pulse rounded bg-zinc-900" />
              <div className="h-4 w-16 animate-pulse rounded bg-zinc-900" />
              <div className="h-4 w-14 animate-pulse rounded bg-zinc-900" />
              <div className="h-4 w-10 animate-pulse rounded bg-zinc-900" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
