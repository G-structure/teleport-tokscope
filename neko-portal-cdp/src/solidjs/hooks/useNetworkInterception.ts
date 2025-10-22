/**
 * useNetworkInterception - SolidJS hook for network interception
 *
 * Wraps the core NetworkInterceptor in SolidJS reactive primitives.
 * Provides reactive state management for captured network requests.
 *
 * Usage:
 * ```tsx
 * const { page } = useCDP()
 * const { requests, interceptedData, clearAll } = useNetworkInterception(page, {
 *   urlPattern: /api\/recommend/,
 *   bodyParser: 'json'
 * })
 *
 * createEffect(() => {
 *   console.log('Captured data:', interceptedData())
 * })
 * ```
 */

import { createSignal, createEffect, onCleanup, Accessor } from 'solid-js'
import type { Page } from 'playwright'
import {
  NetworkInterceptor,
  type InterceptFilter,
  type NetworkRequest,
  type NetworkResponse,
} from '../../core/index.js'

export interface UseNetworkInterceptionReturn {
  requests: Accessor<NetworkRequest[]>
  responses: Accessor<NetworkResponse[]>
  interceptedData: Accessor<any[]>
  active: Accessor<boolean>
  start: () => Promise<void>
  stop: () => void
  clearRequests: () => void
  clearData: () => void
  clearAll: () => void
  addFilter: (filter: InterceptFilter) => void
}

export function useNetworkInterception(
  page: Accessor<Page | null>,
  filters?: InterceptFilter | InterceptFilter[]
): UseNetworkInterceptionReturn {
  const [requests, setRequests] = createSignal<NetworkRequest[]>([])
  const [responses, setResponses] = createSignal<NetworkResponse[]>([])
  const [interceptedData, setInterceptedData] = createSignal<any[]>([])
  const [active, setActive] = createSignal(false)

  let interceptor: NetworkInterceptor | null = null

  createEffect(() => {
    const pageInstance = page()
    if (!pageInstance) {
      // Cleanup if page becomes null
      if (interceptor) {
        interceptor.stop()
        interceptor = null
      }
      return
    }

    // Create interceptor with filters
    const filterArray = filters
      ? Array.isArray(filters)
        ? filters
        : [filters]
      : []

    interceptor = new NetworkInterceptor(pageInstance, filterArray)

    // Listen to events and update reactive state
    interceptor.on('network:request', ({ request }) => {
      setRequests((prev) => [...prev, request])
    })

    interceptor.on('network:response', ({ response }) => {
      setResponses((prev) => [...prev, response])
    })

    interceptor.on('data:intercepted', ({ data }) => {
      setInterceptedData((prev) => [...prev, data])
      console.log(`[NetworkInterception] Captured data:`, data)
    })

    interceptor.on('interception:started', () => {
      setActive(true)
      console.log('[NetworkInterception] Started')
    })

    interceptor.on('interception:stopped', () => {
      setActive(false)
      console.log('[NetworkInterception] Stopped')
    })

    // Auto-start interception
    interceptor.start()

    // Cleanup on page change
    onCleanup(() => {
      if (interceptor) {
        interceptor.stop()
      }
    })
  })

  /**
   * Start interception
   */
  const start = async () => {
    if (interceptor) {
      await interceptor.start()
    }
  }

  /**
   * Stop interception
   */
  const stop = () => {
    if (interceptor) {
      interceptor.stop()
    }
  }

  /**
   * Clear requests
   */
  const clearRequests = () => {
    if (interceptor) {
      interceptor.clearRequests()
      setRequests([])
    }
  }

  /**
   * Clear intercepted data
   */
  const clearData = () => {
    if (interceptor) {
      interceptor.clearData()
      setInterceptedData([])
    }
  }

  /**
   * Clear everything
   */
  const clearAll = () => {
    if (interceptor) {
      interceptor.clearAll()
      setRequests([])
      setResponses([])
      setInterceptedData([])
    }
  }

  /**
   * Add a filter
   */
  const addFilter = (filter: InterceptFilter) => {
    if (interceptor) {
      interceptor.addFilter(filter)
    }
  }

  // Cleanup on unmount
  onCleanup(() => {
    if (interceptor) {
      interceptor.stop()
    }
  })

  return {
    requests,
    responses,
    interceptedData,
    active,
    start,
    stop,
    clearRequests,
    clearData,
    clearAll,
    addFilter,
  }
}
