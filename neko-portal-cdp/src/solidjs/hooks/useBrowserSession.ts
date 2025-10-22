/**
 * useBrowserSession - SolidJS hook for BrowserSession
 *
 * Wraps the framework-agnostic BrowserSession in SolidJS reactive primitives.
 * Provides reactive state management for browser automation.
 *
 * Usage:
 * ```tsx
 * const session = useBrowserSession({
 *   cdpUrl: 'http://localhost:9223',
 *   autoConnect: true,
 *   networkFilters: [{ urlPattern: /api\//, bodyParser: 'json' }]
 * })
 *
 * createEffect(() => {
 *   console.log('Connected:', session.connected())
 *   console.log('Intercepted data:', session.interceptedData())
 * })
 * ```
 */

import { createSignal, createEffect, onMount, onCleanup, Accessor } from 'solid-js'
import type { Page } from 'playwright'
import {
  BrowserSession,
  type BrowserSessionOptions,
  type ElementMetadata,
  type PageStructure,
} from '../../core/index.js'

export interface UseBrowserSessionReturn {
  // State
  connected: Accessor<boolean>
  page: Accessor<Page | null>
  error: Accessor<string | null>
  loading: Accessor<boolean>
  currentUrl: Accessor<string>
  interceptedData: Accessor<any[]>
  pageStructure: Accessor<PageStructure | null>
  hoveredElement: Accessor<ElementMetadata | null>

  // Actions
  connect: () => Promise<void>
  disconnect: () => Promise<void>
  goto: (url: string) => Promise<void>
  analyzePage: (options?: { plugins?: string[]; fresh?: boolean }) => Promise<PageStructure>
  saveSession: (filename?: string) => Promise<string>
  loadSession: (filename: string) => Promise<void>
  enableHoverTracking: () => Promise<void>
  disableHoverTracking: () => Promise<void>
  getElementAt: (x: number, y: number) => Promise<ElementMetadata | null>
  clearInterceptedData: () => void

  // Core instance (for advanced usage)
  session: BrowserSession
}

export function useBrowserSession(
  options: BrowserSessionOptions = {}
): UseBrowserSessionReturn {
  // Create core session instance
  const session = new BrowserSession(options)

  // Reactive state
  const [connected, setConnected] = createSignal(false)
  const [page, setPage] = createSignal<Page | null>(null)
  const [error, setError] = createSignal<string | null>(null)
  const [loading, setLoading] = createSignal(false)
  const [currentUrl, setCurrentUrl] = createSignal('')
  const [interceptedData, setInterceptedData] = createSignal<any[]>([])
  const [pageStructure, setPageStructure] = createSignal<PageStructure | null>(null)
  const [hoveredElement, setHoveredElement] = createSignal<ElementMetadata | null>(null)

  // Connect wrapper
  const connect = async () => {
    try {
      setLoading(true)
      setError(null)

      await session.connect({
        autoLoad: options.autoLoad,
        networkFilters: options.networkFilters,
        enablePlugins: options.enablePlugins,
      })

      setConnected(true)
      setPage(session.page || null)

      // Track URL changes
      if (session.page) {
        session.page.on('load', () => {
          setCurrentUrl(session.page?.url() || '')
          setLoading(false)
        })

        session.page.on('framenavigated', (frame) => {
          if (frame === session.page?.mainFrame()) {
            setCurrentUrl(session.page?.url() || '')
          }
        })

        setCurrentUrl(session.page.url())
      }
    } catch (err: any) {
      setError(err.message)
      setConnected(false)
    } finally {
      setLoading(false)
    }
  }

  // Disconnect wrapper
  const disconnect = async () => {
    try {
      await session.disconnect()
      setConnected(false)
      setPage(null)
      setCurrentUrl('')
      setInterceptedData([])
      setPageStructure(null)
      setHoveredElement(null)
    } catch (err: any) {
      setError(err.message)
    }
  }

  // Navigate wrapper
  const goto = async (url: string) => {
    try {
      setLoading(true)
      setError(null)
      await session.goto(url)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Analyze page wrapper
  const analyzePage = async (options?: { plugins?: string[]; fresh?: boolean }) => {
    try {
      setError(null)
      const structure = await session.analyzePage(options)
      setPageStructure(structure)
      return structure
    } catch (err: any) {
      setError(err.message)
      throw err
    }
  }

  // Save session wrapper
  const saveSession = async (filename?: string) => {
    try {
      setError(null)
      return await session.saveSession(filename)
    } catch (err: any) {
      setError(err.message)
      throw err
    }
  }

  // Load session wrapper
  const loadSession = async (filename: string) => {
    try {
      setError(null)
      await session.loadSession(filename)
    } catch (err: any) {
      setError(err.message)
      throw err
    }
  }

  // Enable hover tracking wrapper
  const enableHoverTracking = async () => {
    try {
      setError(null)
      await session.enableHoverTracking()
    } catch (err: any) {
      setError(err.message)
      throw err
    }
  }

  // Disable hover tracking wrapper
  const disableHoverTracking = async () => {
    try {
      setError(null)
      await session.disableHoverTracking()
    } catch (err: any) {
      setError(err.message)
      throw err
    }
  }

  // Get element at coordinates wrapper
  const getElementAt = async (x: number, y: number) => {
    try {
      setError(null)
      return await session.getElementAt(x, y)
    } catch (err: any) {
      setError(err.message)
      return null
    }
  }

  // Clear intercepted data
  const clearInterceptedData = () => {
    session.clearInterceptedData()
    setInterceptedData([])
  }

  // Setup event listeners
  onMount(() => {
    // Listen to session events
    session.on('connected', () => {
      setConnected(true)
      setPage(session.page || null)
    })

    session.on('disconnected', () => {
      setConnected(false)
      setPage(null)
    })

    session.on('error', ({ error: err }) => {
      setError(err.message)
    })

    session.on('network:data', () => {
      // Update intercepted data
      setInterceptedData(session.getInterceptedData())
    })

    session.on('element:hover', ({ element }) => {
      setHoveredElement(element)
    })

    session.on('page:analyzed', ({ structure }) => {
      setPageStructure(structure)
    })
  })

  // Cleanup
  onCleanup(async () => {
    await session.disconnect()
  })

  return {
    // State
    connected,
    page,
    error,
    loading,
    currentUrl,
    interceptedData,
    pageStructure,
    hoveredElement,

    // Actions
    connect,
    disconnect,
    goto,
    analyzePage,
    saveSession,
    loadSession,
    enableHoverTracking,
    disableHoverTracking,
    getElementAt,
    clearInterceptedData,

    // Core instance
    session,
  }
}
