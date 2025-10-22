/**
 * useCDP - Connect to Chrome DevTools Protocol endpoint
 *
 * Connects to CDP (via Playwright) and provides browser/page instances
 * with reactive state management.
 *
 * Usage:
 * ```tsx
 * const { browser, page, connected, error, connect, disconnect } = useCDP({
 *   cdpUrl: 'http://localhost:9223',
 *   autoConnect: true
 * })
 * ```
 */
import { createSignal, onMount, onCleanup } from 'solid-js'
import type { Browser, Page } from 'playwright'
import type { CDPOptions } from '../types'

export function useCDP(options: CDPOptions = {}) {
  const [browser, setBrowser] = createSignal<Browser | null>(null)
  const [page, setPage] = createSignal<Page | null>(null)
  const [connected, setConnected] = createSignal(false)
  const [error, setError] = createSignal<string | null>(null)

  const cdpUrl = options.cdpUrl || 'http://localhost:9223'
  const timeout = options.timeout || 10000

  /**
   * Connect to CDP endpoint
   */
  const connect = async () => {
    try {
      setError(null)
      console.log(`[CDP] Connecting to ${cdpUrl}...`)

      // Dynamically import playwright (it's a peer dependency)
      const { chromium } = await import('playwright')

      // Connect to browser via CDP
      const browserInstance = await chromium.connectOverCDP(cdpUrl, { timeout })
      setBrowser(browserInstance)

      console.log('[CDP] Browser connected')

      // Get existing context (don't create new one)
      const contexts = browserInstance.contexts()
      const context = contexts[0] || (await browserInstance.newContext())

      console.log(`[CDP] Using context with ${context.pages().length} pages`)

      // Get existing page (don't create new tab)
      const pages = context.pages()
      const pageInstance = pages[0] || (await context.newPage())

      // Configure timeouts
      pageInstance.setDefaultTimeout(30000)
      pageInstance.setDefaultNavigationTimeout(30000)

      setPage(pageInstance)
      setConnected(true)

      console.log(`[CDP] ✅ Connected to page: ${pageInstance.url()}`)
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
    const browserInstance = browser()
    if (browserInstance) {
      try {
        await browserInstance.close()
        console.log('[CDP] Disconnected')
      } catch (err: any) {
        console.error('[CDP] Disconnect error:', err)
      }
      setBrowser(null)
      setPage(null)
      setConnected(false)
    }
  }

  // Auto-connect if requested
  if (options.autoConnect) {
    onMount(() => {
      connect()
    })
  }

  // Cleanup on unmount
  onCleanup(() => {
    disconnect()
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
