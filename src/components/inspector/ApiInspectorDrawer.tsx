'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  buildApiSnippets,
  DEFAULT_BORSAPI_BASE_URL,
  type ResponseMetaHeaders,
} from '@borsterminal/api-client'
import { Check, Code2, Copy, ExternalLink, X } from 'lucide-react'
import { borsapiUrl } from '@/lib/format'
import { cn } from '@/lib/utils'

export interface ApiInspectPayload {
  /** Path including optional query string, e.g. `/api/v1/companies/VOLV-B/reports?period_type=year` */
  endpoint: string
  /** Human-readable title shown in the drawer header */
  title?: string
  /** Optional MCP tool name override */
  mcpToolName?: string
  /** Optional JSON payload returned by the endpoint */
  data?: unknown
  /** Optional response metadata headers */
  metaHeaders?: ResponseMetaHeaders | null
}

export interface ApiInspectorContextValue {
  isOpen: boolean
  payload: ApiInspectPayload | null
  inspect: (payload: ApiInspectPayload) => void
  close: () => void
}

const ApiInspectorContext = createContext<ApiInspectorContextValue | null>(null)

export function ApiInspectorProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [payload, setPayload] = useState<ApiInspectPayload | null>(null)

  const inspect = useCallback((nextPayload: ApiInspectPayload) => {
    setPayload(nextPayload)
    setIsOpen(true)
  }, [])

  const close = useCallback(() => {
    setIsOpen(false)
  }, [])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, close])

  const value = useMemo(
    () => ({ isOpen, payload, inspect, close }),
    [isOpen, payload, inspect, close]
  )

  return <ApiInspectorContext.Provider value={value}>{children}</ApiInspectorContext.Provider>
}

export function useApiInspector(): ApiInspectorContextValue {
  const ctx = useContext(ApiInspectorContext)
  if (!ctx) {
    throw new Error('useApiInspector must be used within an ApiInspectorProvider')
  }
  return ctx
}

export interface ApiInspectButtonProps extends ApiInspectPayload {
  label?: string
  className?: string
  size?: 'xs' | 'sm'
}

export function ApiInspectButton({
  endpoint,
  title,
  mcpToolName,
  data,
  metaHeaders,
  label = 'API',
  className,
  size = 'xs',
}: ApiInspectButtonProps) {
  const { inspect } = useApiInspector()

  return (
    <button
      type="button"
      onClick={() => inspect({ endpoint, title, mcpToolName, data, metaHeaders })}
      title={`Inspektera endpoint: ${endpoint}`}
      className={cn(
        'inline-flex items-center gap-1.5 rounded border border-terminal-border bg-terminal-panel font-mono text-terminal-text-secondary transition hover:border-terminal-emerald/50 hover:bg-terminal-hover hover:text-terminal-emerald',
        size === 'xs' ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs',
        className
      )}
    >
      <Code2 className={size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      <span>{label}</span>
    </button>
  )
}

type InspectorTab = 'curl' | 'typescript' | 'mcp' | 'json'

const TABS: { id: InspectorTab; label: string }[] = [
  { id: 'curl', label: 'cURL' },
  { id: 'typescript', label: 'TypeScript' },
  { id: 'mcp', label: 'MCP-verktyg' },
  { id: 'json', label: 'JSON & Headers' },
]

function CopyButton({ text, label = 'Kopiera' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded border border-terminal-border bg-terminal-surface px-2.5 py-1 font-mono text-[11px] text-terminal-text-secondary transition hover:border-terminal-emerald/50 hover:text-terminal-text"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-terminal-emerald" />
          <span className="text-terminal-emerald">Kopierad</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          <span>{label}</span>
        </>
      )}
    </button>
  )
}

export function ApiInspectorDrawer() {
  const { isOpen, payload, close } = useApiInspector()
  const [activeTab, setActiveTab] = useState<InspectorTab>('curl')

  useEffect(() => {
    if (isOpen) {
      setActiveTab('curl')
    }
  }, [isOpen, payload?.endpoint])

  const baseUrl =
    process.env.NEXT_PUBLIC_BORSAPI_BASE_URL || DEFAULT_BORSAPI_BASE_URL

  const snippets = useMemo(() => {
    if (!payload) return null
    return buildApiSnippets(payload.endpoint, payload.mcpToolName, baseUrl)
  }, [payload, baseUrl])

  const jsonText = useMemo(() => {
    if (!payload || payload.data === undefined) {
      return '// Ingen JSON-respons bifogad för denna vy.\n// Kör cURL- eller TypeScript-anropet med din API-nyckel för att hämta live-data.'
    }
    try {
      return JSON.stringify(payload.data, null, 2)
    } catch {
      return '// Kunde inte serialisera svaret som JSON.'
    }
  }, [payload])

  if (!isOpen || !payload || !snippets) return null

  const activeCode =
    activeTab === 'curl'
      ? snippets.curl
      : activeTab === 'typescript'
        ? snippets.typescript
        : activeTab === 'mcp'
          ? snippets.mcpTool
          : jsonText

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="API Inspector"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Stäng API Inspector"
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
        onClick={close}
      />

      {/* Drawer Panel */}
      <div className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-terminal-border bg-terminal-bg shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-terminal-border bg-terminal-panel px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded bg-terminal-emerald/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-terminal-emerald">
                GET
              </span>
              <h2 className="truncate text-sm font-semibold text-terminal-text">
                {payload.title || 'API Inspector'}
              </h2>
            </div>
            <p className="mt-1.5 break-all font-mono text-xs text-terminal-text-secondary">
              {payload.endpoint}
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Stäng"
            className="rounded border border-terminal-border p-1.5 text-terminal-text-secondary transition hover:bg-terminal-hover hover:text-terminal-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center justify-between border-b border-terminal-border bg-terminal-panel/60 px-5">
          <div className="flex items-center gap-1 overflow-x-auto">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'whitespace-nowrap border-b-2 px-3 py-2.5 font-mono text-xs transition',
                  activeTab === tab.id
                    ? 'border-terminal-emerald text-terminal-emerald'
                    : 'border-transparent text-terminal-text-secondary hover:text-terminal-text'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <CopyButton text={activeCode} />
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'json' && payload.metaHeaders ? (
            <div className="mb-4 rounded-md border border-terminal-border bg-terminal-panel p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-terminal-muted">
                  Response Headers
                </span>
                <span className="rounded bg-terminal-emerald/15 px-1.5 py-0.5 font-mono text-[10px] text-terminal-emerald">
                  HTTP {payload.metaHeaders.status}
                </span>
              </div>
              <dl className="grid grid-cols-1 gap-1.5 font-mono text-xs sm:grid-cols-2">
                {payload.metaHeaders.isSandbox ? (
                  <div className="flex justify-between gap-2 rounded bg-terminal-surface px-2 py-1">
                    <dt className="text-terminal-muted">X-Sandbox</dt>
                    <dd className="text-terminal-emerald">true (0 kvot)</dd>
                  </div>
                ) : null}
                {payload.metaHeaders.dataDelayDays !== null ? (
                  <div className="flex justify-between gap-2 rounded bg-terminal-surface px-2 py-1">
                    <dt className="text-terminal-muted">X-Data-Delay-Days</dt>
                    <dd className={payload.metaHeaders.dataDelayDays === 0 ? 'text-terminal-emerald' : 'text-terminal-amber'}>
                      {payload.metaHeaders.dataDelayDays} d
                    </dd>
                  </div>
                ) : null}
                {payload.metaHeaders.dataCutoff ? (
                  <div className="flex justify-between gap-2 rounded bg-terminal-surface px-2 py-1">
                    <dt className="text-terminal-muted">X-Data-Cutoff</dt>
                    <dd className="text-terminal-text">{payload.metaHeaders.dataCutoff}</dd>
                  </div>
                ) : null}
                {payload.metaHeaders.rateLimitRemaining !== null ? (
                  <div className="flex justify-between gap-2 rounded bg-terminal-surface px-2 py-1">
                    <dt className="text-terminal-muted">X-RateLimit-Remaining</dt>
                    <dd className="tabular-nums text-terminal-text">
                      {payload.metaHeaders.rateLimitRemaining}
                      {payload.metaHeaders.rateLimitLimit !== null
                        ? ` / ${payload.metaHeaders.rateLimitLimit}`
                        : ''}
                    </dd>
                  </div>
                ) : null}
                {Object.entries(payload.metaHeaders.raw)
                  .filter(
                    ([k]) =>
                      ![
                        'x-sandbox',
                        'x-data-delay-days',
                        'x-data-cutoff',
                        'x-ratelimit-remaining',
                        'x-ratelimit-limit',
                      ].includes(k)
                  )
                  .map(([key, value]) => (
                    <div
                      key={key}
                      className="flex justify-between gap-2 rounded bg-terminal-surface px-2 py-1"
                    >
                      <dt className="truncate text-terminal-muted">{key}</dt>
                      <dd className="truncate text-terminal-text-secondary">{value}</dd>
                    </div>
                  ))}
              </dl>
            </div>
          ) : null}

          <pre className="overflow-x-auto rounded-md border border-terminal-border bg-terminal-panel p-4 font-mono text-xs leading-relaxed text-zinc-200">
            <code>{activeCode}</code>
          </pre>

          <p className="mt-3 text-[11px] text-terminal-muted">
            Tips: Volvo (`VOLV-A`, `VOLV-B`), SKF (`SKF-A`, `SKF-B`) och Spiltan Aktiefond
            (`SE0004297927`) är alltid kvotfria sandbox-mål (0 kvot dras).
          </p>
        </div>

        {/* Footer CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-terminal-border bg-terminal-panel px-5 py-3.5">
          <p className="text-xs text-terminal-text-secondary">
            Bygg egna appar, Excel-kopplingar eller AI-agenter med samma endpoint.
          </p>
          <a
            href={borsapiUrl('/documentation', 'inspector', 'borsterminal')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md bg-terminal-emerald px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
          >
            Öppna BörsAPI Docs
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  )
}
