export default function FundDetailLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-4 h-4 w-32 animate-pulse rounded bg-zinc-900" />
      <div className="rounded-lg border border-terminal-border bg-terminal-panel p-5">
        <div className="h-8 w-80 animate-pulse rounded bg-zinc-800" />
        <div className="mt-3 flex gap-4">
          <div className="h-4 w-36 animate-pulse rounded bg-zinc-900" />
          <div className="h-4 w-44 animate-pulse rounded bg-zinc-900" />
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-lg border border-terminal-border bg-terminal-panel" />
        ))}
      </div>
      <div className="mt-5 h-72 animate-pulse rounded-lg border border-terminal-border bg-terminal-panel" />
      <div className="mt-5 h-64 animate-pulse rounded-lg border border-terminal-border bg-terminal-panel" />
    </div>
  )
}
