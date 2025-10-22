/**
 * useCDPSession - Low-level CDP session access
 *
 * Provides direct access to Chrome DevTools Protocol for advanced use cases.
 * Allows sending raw CDP commands to the browser.
 *
 * Usage:
 * ```tsx
 * const { page } = useCDP()
 * const { session, sendCommand } = useCDPSession(page)
 *
 * // Send CDP command
 * await sendCommand('Network.enable')
 * await sendCommand('Network.setUserAgentOverride', { userAgent: 'Custom UA' })
 * ```
 */
import { createSignal, createEffect, onCleanup } from 'solid-js'
import type { Page, CDPSession } from 'playwright'

export function useCDPSession(page: () => Page | null) {
  const [session, setSession] = createSignal<CDPSession | null>(null)
  const [ready, setReady] = createSignal(false)

  createEffect(async () => {
    const pageInstance = page()
    if (!pageInstance) {
      setSession(null)
      setReady(false)
      return
    }

    try {
      console.log('[CDPSession] Creating CDP session...')

      // Create CDP session
      const browserContext = pageInstance.context()
      const cdpSession = await browserContext.newCDPSession(pageInstance)

      setSession(cdpSession)
      setReady(true)

      console.log('[CDPSession] ✅ CDP session ready')

      // Cleanup on page change
      onCleanup(async () => {
        if (cdpSession) {
          try {
            await cdpSession.detach()
          } catch (err) {
            console.error('[CDPSession] Detach error:', err)
          }
        }
      })
    } catch (err: any) {
      console.error('[CDPSession] Failed to create session:', err)
      setSession(null)
      setReady(false)
    }
  })

  /**
   * Send CDP command
   */
  const sendCommand = async (method: string, params?: any): Promise<any> => {
    const cdpSession = session()
    if (!cdpSession) {
      throw new Error('CDP session not ready')
    }

    try {
      console.log(`[CDPSession] Sending command: ${method}`, params)
      const result = await cdpSession.send(method as any, params)
      return result
    } catch (err: any) {
      console.error(`[CDPSession] Command failed: ${method}`, err)
      throw err
    }
  }

  /**
   * Enable Network domain
   */
  const enableNetwork = async () => {
    await sendCommand('Network.enable')
  }

  /**
   * Enable Performance domain
   */
  const enablePerformance = async () => {
    await sendCommand('Performance.enable')
  }

  /**
   * Enable Profiler domain
   */
  const enableProfiler = async () => {
    await sendCommand('Profiler.enable')
  }

  /**
   * Set download behavior
   */
  const setDownloadBehavior = async (behavior: 'allow' | 'deny' | 'default', downloadPath?: string) => {
    await sendCommand('Browser.setDownloadBehavior', {
      behavior,
      ...(downloadPath && { downloadPath }),
    })
  }

  /**
   * Emulate network conditions
   */
  const emulateNetworkConditions = async (options: {
    offline?: boolean
    downloadThroughput?: number
    uploadThroughput?: number
    latency?: number
  }) => {
    await sendCommand('Network.emulateNetworkConditions', {
      offline: options.offline || false,
      downloadThroughput: options.downloadThroughput || -1,
      uploadThroughput: options.uploadThroughput || -1,
      latency: options.latency || 0,
    })
  }

  return {
    session,
    ready,
    sendCommand,
    enableNetwork,
    enablePerformance,
    enableProfiler,
    setDownloadBehavior,
    emulateNetworkConditions,
  }
}
