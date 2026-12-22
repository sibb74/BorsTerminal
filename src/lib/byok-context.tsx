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
  BorsApiError,
  createBorsApiClient,
  DEFAULT_BORSAPI_BASE_URL,
  type BorsApiClient,
  type ResponseMetaHeaders,
  type SubscriptionTier,
} from '@borsterminal/api-client'

const STORAGE_KEY = 'borsterminal_api_key'

function getPublicBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_BORSAPI_BASE_URL || DEFAULT_BORSAPI_BASE_URL).replace(/\/+$/, '')
}

export interface ByokContextValue {
  apiKey: string | null
  isValid: boolean
  tier: SubscriptionTier | null
  isRealtime: boolean
  dataDelayDays: number | null
  quotaRemaining: number | null
  quotaLimit: number | null
  quotaResetAt: string | null
  isValidating: boolean
  error: string | null
  isModalOpen: boolean
  openModal: () => void
  closeModal: () => void
  saveKey: (key: string) => Promise<boolean>
  clearKey: () => void
  updateQuotaFromHeaders: (headers: ResponseMetaHeaders) => void
  getClient: () => BorsApiClient | null
}

const ByokContext = createContext<ByokContextValue | null>(null)

function isRealtimeTier(tier: SubscriptionTier | null, delayDays: number | null): boolean {
  if (delayDays !== null) return delayDays === 0
  if (!tier) return false
  return ['hobby', 'pro', 'enterprise', 'admin'].includes(tier.toLowerCase())
}

export function ByokProvider({ children }: { children: ReactNode }) {
  const [apiKey, setApiKey] = useState<string | null>(null)
  const [isValid, setIsValid] = useState(false)
  const [tier, setTier] = useState<SubscriptionTier | null>(null)
  const [dataDelayDays, setDataDelayDays] = useState<number | null>(null)
  const [quotaRemaining, setQuotaRemaining] = useState<number | null>(null)
  const [quotaLimit, setQuotaLimit] = useState<number | null>(null)
  const [quotaResetAt, setQuotaResetAt] = useState<string | null>(null)
  const [isValidating, setIsValidating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const validateAndApply = useCallback(async (rawKey: string, persist: boolean): Promise<boolean> => {
    const trimmed = rawKey.trim()
    if (!trimmed) {
      setError('Ange en giltig BörsAPI-nyckel.')
      return false
    }

    setIsValidating(true)
    setError(null)

    try {
      const client = createBorsApiClient({
        baseUrl: getPublicBaseUrl(),
        apiKey: trimmed,
      })
      const result = await client.testKey()
      const usage = result.data.usage
      const nextTier = result.data.tier || usage?.tier || 'free'
      const nextDelay =
        result.metaHeaders.dataDelayDays ?? usage?.data_delay_days ?? (nextTier === 'free' ? 30 : 0)

      setApiKey(trimmed)
      setIsValid(Boolean(result.data.success))
      setTier(nextTier)
      setDataDelayDays(nextDelay)
      setQuotaRemaining(result.metaHeaders.rateLimitRemaining ?? usage?.remaining ?? null)
      setQuotaLimit(result.metaHeaders.rateLimitLimit ?? usage?.limit ?? usage?.monthly_limit ?? null)
      setQuotaResetAt(result.metaHeaders.rateLimitReset ?? usage?.reset_at ?? null)

      if (persist && typeof window !== 'undefined') {
        window.localStorage.setItem(STORAGE_KEY, trimmed)
      }
      return true
    } catch (err) {
      const message =
        err instanceof BorsApiError
          ? err.status === 401
            ? 'API-nyckeln avvisades av BörsAPI (401 Unauthorized).'
            : err.message
          : 'Kunde inte nå BörsAPI för att verifiera nyckeln.'
      setError(message)
      if (!persist) {
        setIsValid(false)
      }
      return false
    } finally {
      setIsValidating(false)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved && saved.trim()) {
      setApiKey(saved.trim())
      void validateAndApply(saved.trim(), false)
    }
  }, [validateAndApply])

  const openModal = useCallback(() => {
    setError(null)
    setIsModalOpen(true)
  }, [])

  const closeModal = useCallback(() => {
    setIsModalOpen(false)
    setError(null)
  }, [])

  const saveKey = useCallback(
    async (key: string) => {
      return validateAndApply(key, true)
    },
    [validateAndApply]
  )

  const clearKey = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_KEY)
    }
    setApiKey(null)
    setIsValid(false)
    setTier(null)
    setDataDelayDays(null)
    setQuotaRemaining(null)
    setQuotaLimit(null)
    setQuotaResetAt(null)
    setError(null)
  }, [])

  const updateQuotaFromHeaders = useCallback((headers: ResponseMetaHeaders) => {
    if (headers.rateLimitRemaining !== null) {
      setQuotaRemaining(headers.rateLimitRemaining)
    }
    if (headers.rateLimitLimit !== null) {
      setQuotaLimit(headers.rateLimitLimit)
    }
    if (headers.rateLimitReset !== null) {
      setQuotaResetAt(headers.rateLimitReset)
    }
    if (headers.dataDelayDays !== null) {
      setDataDelayDays(headers.dataDelayDays)
    }
  }, [])

  const getClient = useCallback((): BorsApiClient | null => {
    if (!apiKey || !isValid) return null
    return createBorsApiClient({
      baseUrl: getPublicBaseUrl(),
      apiKey,
    })
  }, [apiKey, isValid])

  const isRealtime = useMemo(() => isRealtimeTier(tier, dataDelayDays), [tier, dataDelayDays])

  const value = useMemo<ByokContextValue>(
    () => ({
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
      openModal,
      closeModal,
      saveKey,
      clearKey,
      updateQuotaFromHeaders,
      getClient,
    }),
    [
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
      openModal,
      closeModal,
      saveKey,
      clearKey,
      updateQuotaFromHeaders,
      getClient,
    ]
  )

  return <ByokContext.Provider value={value}>{children}</ByokContext.Provider>
}

export function useByok(): ByokContextValue {
  const ctx = useContext(ByokContext)
  if (!ctx) {
    throw new Error('useByok must be used within a ByokProvider')
  }
  return ctx
}
