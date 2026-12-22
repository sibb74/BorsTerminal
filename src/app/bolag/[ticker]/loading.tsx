export default function CompanyDetailLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-4 h-4 w-36 animate-pulse rounded bg-zinc-900" />
      <div className="rounded-lg border border-terminal-border bg-terminal-panel p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="h-8 w-64 animate-pulse rounded bg-zinc-800" />
          <div className="h-6 w-20 animate-pulse rounded bg-emerald-500/15" />
        </div>
        <div className="mt-3 flex gap-4">
          <div className="h-4 w-32 animate-pulse rounded bg-zinc-900" />
          <div className="h-4 w-40 animate-pulse rounded bg-zinc-900" />
          <div className="h-4 w-24 animate-pulse rounded bg-zinc-900" />
        </div>
        <div className="mt-4 h-7 w-60 animate-pulse rounded border border-terminal-border bg-zinc-900" />
      </div>
      <div className="mt-5 flex gap-2 border-b border-terminal-border pb-2.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-7 w-28 animate-pulse rounded bg-zinc-900" />
        ))}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-lg border border-terminal-border bg-terminal-panel" />
        ))}
      </div>
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-72 animate-pulse rounded-lg border border-terminal-border bg-terminal-panel" />
        <div className="h-72 animate-pulse rounded-lg border border-terminal-border bg-terminal-panel" />
      </div>
    </div>
  )
}
