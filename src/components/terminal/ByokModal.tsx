'use client'

import { useEffect, useState, type FormEvent } from 'react'
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react'
import { useByok } from '@/lib/byok-context'
import { borsapiUrl, formatDate, formatNumber } from '@/lib/format'

export function ByokModal() {
  const {
    apiKey,
    isValid,
    tier,
    isRealtime,
    dataDelayDays,
    quotaRemaining,
    quotaLimit,
    quotaResetAt,
    isValidating,
    error,
    isModalOpen,
    closeModal,
    saveKey,
    clearKey,
  } = useByok()

  const [inputValue, setInputValue] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [justSaved, setJustSaved] = useState(false)

  useEffect(() => {
    if (isModalOpen) {
      setInputValue(apiKey ?? '')
      setJustSaved(false)
    }
  }, [isModalOpen, apiKey])

  useEffect(() => {
    if (!isModalOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isModalOpen, closeModal])

  if (!isModalOpen) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setJustSaved(false)
    const ok = await saveKey(inputValue)
    if (ok) {
      setJustSaved(true)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Anslut din BörsAPI-nyckel"
    >
      <button
        type="button"
        aria-label="Stäng modal"
        className="absolute inset-0 bg-black/75 backdrop-blur-[2px]"
        onClick={closeModal}
      />

      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-lg border border-terminal-border bg-terminal-panel shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-terminal-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-terminal-emerald/30 bg-terminal-emerald/10 text-terminal-emerald">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-terminal-text">
                Bring Your Own Key (BYOK)
              </h2>
              <p className="text-xs text-terminal-text-secondary">
                Lås upp realtidsdata och full historik med din egen BörsAPI-nyckel
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Stäng"
            className="rounded border border-terminal-border p-1 text-terminal-text-secondary transition hover:bg-terminal-hover hover:text-terminal-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-5">
          {/* Active key summary */}
          {isValid && tier ? (
            <div className="rounded-md border border-terminal-emerald/30 bg-terminal-emerald/5 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-terminal-emerald">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Nyckel verifierad
                </span>
                <span className="rounded bg-terminal-surface px-2 py-0.5 font-mono text-[11px] uppercase text-terminal-text">
                  {tier}
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2 font-mono text-[11px]">
                <div className="rounded border border-terminal-border-subtle bg-terminal-bg px-2.5 py-1.5">
                  <div className="text-terminal-muted">Datafärskhet</div>
                  <div className={isRealtime ? 'text-terminal-emerald' : 'text-terminal-amber'}>
                    {isRealtime ? 'Realtid (0 d)' : `${dataDelayDays ?? 30} d fördröjning`}
                  </div>
                </div>
                <div className="rounded border border-terminal-border-subtle bg-terminal-bg px-2.5 py-1.5">
                  <div className="text-terminal-muted">Återstående kvot</div>
                  <div className="tabular-nums text-terminal-text">
                    {quotaRemaining !== null
                      ? `${formatNumber(quotaRemaining, { decimals: 0 })}${
                          quotaLimit !== null ? ` / ${formatNumber(quotaLimit, { decimals: 0 })}` : ''
                        }`
                      : '—'}
                  </div>
                </div>
              </div>
              {quotaResetAt ? (
                <p className="mt-2 font-mono text-[10px] text-terminal-muted">
                  Kvot återställs: {formatDate(quotaResetAt)}
                </p>
              ) : null}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label
                htmlFor="byok-api-key-input"
                className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-terminal-text-secondary"
              >
                BörsAPI-nyckel (Authorization: Bearer)
              </label>
              <div className="relative">
                <input
                  id="byok-api-key-input"
                  type={showKey ? 'text' : 'password'}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="bapi_..."
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full rounded-md border border-terminal-border bg-terminal-bg py-2 pl-3 pr-10 font-mono text-xs text-terminal-text placeholder:text-terminal-muted focus:border-terminal-emerald focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  aria-label={showKey ? 'Dölj nyckel' : 'Visa nyckel'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-terminal-muted transition hover:text-terminal-text"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error ? (
              <p className="rounded-md border border-terminal-rose/40 bg-terminal-rose/10 px-3 py-2 text-xs text-terminal-rose">
                {error}
              </p>
            ) : null}

            {justSaved && isValid ? (
              <p className="rounded-md border border-terminal-emerald/40 bg-terminal-emerald/10 px-3 py-2 text-xs text-terminal-emerald">
                Sparad och verifierad! Kommande live-anrop och sökningar använder nu din nyckel.
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isValidating || !inputValue.trim()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-terminal-emerald px-3.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isValidating ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Verifierar…
                    </>
                  ) : (
                    'Verifiera & spara'
                  )}
                </button>
                {apiKey ? (
                  <button
                    type="button"
                    onClick={() => {
                      clearKey()
                      setInputValue('')
                      setJustSaved(false)
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-terminal-border bg-terminal-surface px-3 py-2 text-xs text-terminal-text-secondary transition hover:border-terminal-rose/50 hover:text-terminal-rose"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Rensa
                  </button>
                ) : null}
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="text-xs text-terminal-text-secondary hover:text-terminal-text"
              >
                Stäng
              </button>
            </div>
          </form>

          {/* Privacy note */}
          <div className="flex items-start gap-2.5 rounded-md border border-terminal-border bg-terminal-bg/60 p-3 text-[11px] leading-relaxed text-terminal-text-secondary">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-terminal-emerald" />
            <p>
              <strong className="font-medium text-terminal-text">100 % lokal lagring.</strong>{' '}
              Din API-nyckel sparas enbart i webbläsarens <code className="font-mono text-zinc-300">localStorage</code>{' '}
              och skickas aldrig till Börsterminals server — alla BYOK-anrop går direkt från din
              webbläsare via CORS till <code className="font-mono text-zinc-300">borsapi.se</code>.
            </p>
          </div>
        </div>

        {/* Trial CTA footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-terminal-border bg-terminal-bg/80 px-5 py-3.5">
          <div className="text-xs text-terminal-text-secondary">
            Saknar du nyckel? Starta en <strong className="text-terminal-text">7 dagars gratis Hobby-test</strong>.
          </div>
          <a
            href={borsapiUrl('/#priser', 'byok_modal', 'borsterminal')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-terminal-emerald/40 bg-terminal-emerald/10 px-3 py-1.5 text-xs font-medium text-terminal-emerald transition hover:bg-terminal-emerald/20"
          >
            Skaffa API-nyckel
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  )
}
