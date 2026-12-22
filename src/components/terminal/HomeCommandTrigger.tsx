'use client'

import { Search } from 'lucide-react'
import { openCommandPalette } from '@/components/terminal/CommandPalette'

export function HomeCommandTrigger() {
  return (
    <button
      type="button"
      onClick={openCommandPalette}
      className="group flex w-full max-w-2xl items-center justify-between gap-3 rounded-lg border border-terminal-border bg-terminal-panel px-4 py-3 text-left transition hover:border-terminal-emerald/60 hover:bg-terminal-surface"
    >
      <div className="flex min-w-0 items-center gap-3">
        <Search className="h-4 w-4 shrink-0 text-terminal-muted transition group-hover:text-terminal-emerald" />
        <span className="truncate text-sm text-terminal-text-secondary transition group-hover:text-terminal-text">
          Sök bolag, ticker, ISIN, avnoterat eller fond…
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-terminal-muted">
        <kbd className="rounded border border-terminal-border bg-terminal-bg px-1.5 py-0.5 text-terminal-text-secondary">
          ⌘K
        </kbd>
        <span className="hidden sm:inline">eller</span>
        <kbd className="hidden rounded border border-terminal-border bg-terminal-bg px-1.5 py-0.5 text-terminal-text-secondary sm:inline">
          /
        </kbd>
      </div>
    </button>
  )
}
