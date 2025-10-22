/**
 * CDP Store - Browser state management with SolidJS
 *
 * Manages:
 * - Browser/page instances
 * - Connection status
 * - Current URL tracking
 * - Loading state
 * - Error handling
 */
import { createStore } from 'solid-js/store'
import type { Browser, Page, BrowserContext } from 'playwright'
import type { BrowserState } from '../types'

const initialState: BrowserState = {
  browser: null,
  context: null,
  page: null,
  connected: false,
  currentUrl: '',
  loading: false,
  error: null,
}

export function createCDPStore() {
  const [state, setState] = createStore<BrowserState>({ ...initialState })

  // Actions
  const actions = {
    /**
     * Set browser instance
     */
    setBrowser(browser: Browser | null) {
      setState('browser', browser)
    },

    /**
     * Set browser context
     */
    setContext(context: BrowserContext | null) {
      setState('context', context)
    },

    /**
     * Set page instance and attach event listeners
     */
    setPage(page: Page | null) {
      setState('page', page)

      if (page) {
        // Track page URL changes
        page.on('load', () => {
          setState('currentUrl', page.url())
          setState('loading', false)
        })

        page.on('framenavigated', (frame) => {
          if (frame === page.mainFrame()) {
            setState('currentUrl', page.url())
          }
        })

        // Track loading state
        page.on('request', () => {
          setState('loading', true)
        })

        page.on('response', () => {
          // Will be set to false on 'load' event
        })

        // Set initial URL
        setState('currentUrl', page.url())
      }
    },

    /**
     * Set connection status
     */
    setConnected(connected: boolean) {
      setState('connected', connected)
      if (!connected) {
        // Clear instances when disconnected
        setState({
          browser: null,
          context: null,
          page: null,
          currentUrl: '',
        })
      }
    },

    /**
     * Set loading state
     */
    setLoading(loading: boolean) {
      setState('loading', loading)
    },

    /**
     * Set error message
     */
    setError(error: string | null) {
      setState('error', error)
    },

    /**
     * Reset store to initial state
     */
    reset() {
      setState({ ...initialState })
    },
  }

  return {
    state,
    ...actions,
  }
}

export type CDPStore = ReturnType<typeof createCDPStore>
