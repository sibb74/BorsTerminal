export default function AvnoteradeLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-4 h-4 w-40 animate-pulse rounded bg-zinc-900" />
      <div className="h-40 rounded-lg border border-amber-500/20 bg-terminal-panel p-6">
        <div className="h-4 w-48 animate-pulse rounded bg-amber-500/15" />
        <div className="mt-3 h-8 w-80 animate-pulse rounded bg-zinc-800" />
        <div className="mt-3 h-4 w-full max-w-2xl animate-pulse rounded bg-zinc-900" />
      </div>
      <div className="mt-5 h-9 w-full animate-pulse rounded-md border border-terminal-border bg-terminal-panel" />
      <div className="mt-5 overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel">
        <div className="h-9 border-b border-terminal-border bg-zinc-950/60" />
        <div className="divide-y divide-terminal-border-subtle">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3">
              <div className="h-4 w-20 animate-pulse rounded bg-amber-500/15" />
              <div className="h-4 flex-1 max-w-xs animate-pulse rounded bg-zinc-800/80" />
              <div className="ml-auto h-4 w-10 animate-pulse rounded bg-zinc-800" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
