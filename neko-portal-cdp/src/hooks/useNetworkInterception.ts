/**
 * useNetworkInterception - Intercept and monitor network requests
 *
 * Captures network requests/responses with optional filtering.
 * Useful for:
 * - Data collection (e.g., TikTok API responses)
 * - Network monitoring
 * - API debugging
 *
 * Usage:
 * ```tsx
 * const { page } = useCDP()
 * const { requests, interceptedData, clearRequests } = useNetworkInterception(page, {
 *   urlPattern: /api\/recommend/
 * })
 * ```
 */
import { createSignal, createEffect, onCleanup } from 'solid-js'
import type { Page } from 'playwright'
import type { NetworkRequest, NetworkFilter } from '../types'

export function useNetworkInterception(
  page: () => Page | null,
  filter?: NetworkFilter
) {
  const [requests, setRequests] = createSignal<NetworkRequest[]>([])
  const [interceptedData, setInterceptedData] = createSignal<any[]>([])

  createEffect(() => {
    const pageInstance = page()
    if (!pageInstance) return

    console.log('[NetworkInterception] Setting up network monitoring...')

    // Response handler
    const responseHandler = async (response: any) => {
      const url = response.url()
      const request = response.request()
      const method = request.method()

      // Apply filters
      if (filter) {
        // URL pattern filter
        if (filter.urlPattern) {
          const pattern =
            typeof filter.urlPattern === 'string'
              ? new RegExp(filter.urlPattern)
              : filter.urlPattern

          if (!pattern.test(url)) {
            return // Skip this request
          }
        }

        // Method filter
        if (filter.methods && !filter.methods.includes(method)) {
          return
        }

        // Resource type filter
        if (filter.resourceTypes && !filter.resourceTypes.includes(request.resourceType())) {
          return
        }
      }

      const requestId = Math.random().toString(36).substring(7)

      // Add to requests list
      setRequests((prev) => [
        ...prev,
        {
          id: requestId,
          url,
          method,
          timestamp: Date.now(),
          status: response.status(),
          headers: await response.allHeaders(),
        },
      ])

      // Try to parse response body
      try {
        const contentType = response.headers()['content-type'] || ''

        if (contentType.includes('application/json')) {
          const data = await response.json()

          console.log(`[NetworkInterception] Captured JSON response from: ${url}`)

          // Store intercepted data
          setInterceptedData((prev) => [...prev, data])
        }
      } catch (err) {
        // Response body already consumed or not JSON
        console.debug('[NetworkInterception] Could not parse response:', err)
      }
    }

    // Attach handler
    pageInstance.on('response', responseHandler)

    // Cleanup
    onCleanup(() => {
      pageInstance.off('response', responseHandler)
    })
  })

  /**
   * Clear all requests
   */
  const clearRequests = () => {
    setRequests([])
  }

  /**
   * Clear intercepted data
   */
  const clearData = () => {
    setInterceptedData([])
  }

  /**
   * Clear everything
   */
  const clearAll = () => {
    clearRequests()
    clearData()
  }

  return {
    requests,
    interceptedData,
    clearRequests,
    clearData,
    clearAll,
  }
}
