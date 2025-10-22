/**
 * useCDP - SolidJS hook for CDP session pool
 *
 * Simplified wrapper around CDPSessionPool for basic CDP connectivity.
 * For full automation features, use useBrowserSession instead.
 *
 * This hook maintains backward compatibility with the original useCDP API
 * while using the new core CDPSessionPool under the hood.
 *
 * Usage:
 * ```tsx
 * const { browser, page, connected, error, connect, disconnect } = useCDP({
 *   cdpUrl: 'http://localhost:9223',
 *   autoConnect: true
 * })
 * ```
 */

import { createSignal, onMount, onCleanup, Accessor } from 'solid-js'
import type { Browser, Page } from 'playwright'
import { CDPSessionPool, type CDPSession } from '../../core/index.js'

export interface CDPOptions {
  /** CDP endpoint URL (default: http://localhost:9223) */
  cdpUrl?: string
  /** Connection timeout in milliseconds (default: 10000) */
  timeout?: number
  /** Auto-connect on mount (default: false) */
  autoConnect?: boolean
}

export interface UseCDPReturn {
  browser: Accessor<Browser | null>
  page: Accessor<Page | null>
  connected: Accessor<boolean>
  error: Accessor<string | null>
  connect: () => Promise<void>
  disconnect: () => Promise<void>
}

export function useCDP(options: CDPOptions = {}): UseCDPReturn {
  const [browser, setBrowser] = createSignal<Browser | null>(null)
  const [page, setPage] = createSignal<Page | null>(null)
  const [connected, setConnected] = createSignal(false)
  const [error, setError] = createSignal<string | null>(null)

  const cdpUrl = options.cdpUrl || 'http://localhost:9223'
  const timeout = options.timeout || 10000

  // Create session pool (single connection for simple use case)
  const pool = new CDPSessionPool({
    cdpUrl,
    timeout,
    maxConnections: 1,
  })

  let currentSession: CDPSession | null = null

  /**
   * Connect to CDP endpoint
   */
  const connect = async () => {
    try {
      setError(null)
      console.log(`[CDP] Connecting to ${cdpUrl}...`)

      // Acquire session from pool
      currentSession = await pool.acquire()

      setBrowser(currentSession.browser)
      setPage(currentSession.page)
      setConnected(true)

      console.log(`[CDP] ✅ Connected to page: ${currentSession.page.url()}`)
    } catch (err: any) {
      console.error('[CDP] Connection failed:', err)
      setError(err.message)
      setConnected(false)
    }
  }

  /**
   * Disconnect from CDP
   */
  const disconnect = async () => {
    if (currentSession) {
      try {
        await pool.destroy(currentSession.id)
        console.log('[CDP] Disconnected')
      } catch (err: any) {
        console.error('[CDP] Disconnect error:', err)
      }

      setBrowser(null)
      setPage(null)
      setConnected(false)
      currentSession = null
    }
  }

  // Auto-connect if requested
  if (options.autoConnect) {
    onMount(() => {
      connect()
    })
  }

  // Cleanup on unmount
  onCleanup(async () => {
    await disconnect()
    await pool.destroyAll()
  })

  return {
    browser,
    page,
    connected,
    error,
    connect,
    disconnect,
  }
}
