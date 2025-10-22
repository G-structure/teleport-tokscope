/**
 * usePageAnalyzer - SolidJS hook for page analysis
 *
 * Wraps the core PageAnalyzer in SolidJS reactive primitives.
 * Provides reactive state for page structure analysis.
 *
 * Usage:
 * ```tsx
 * const { page } = useCDP()
 * const { structure, analyzing, analyze, registerPlugin } = usePageAnalyzer(page)
 *
 * // Analyze page
 * await analyze()
 *
 * createEffect(() => {
 *   const pageType = structure()?.semantic.pageType
 *   console.log('Page type:', pageType)
 * })
 * ```
 */

import { createSignal, createEffect, onCleanup, Accessor } from 'solid-js'
import type { Page } from 'playwright'
import {
  PageAnalyzer,
  registerDefaultPlugins,
  type PageStructure,
  type AnalyzerPlugin,
} from '../../core/index.js'

export interface UsePageAnalyzerReturn {
  structure: Accessor<PageStructure | null>
  analyzing: Accessor<boolean>
  error: Accessor<string | null>
  analyze: (options?: { plugins?: string[]; fresh?: boolean }) => Promise<PageStructure>
  registerPlugin: (plugin: AnalyzerPlugin) => void
  unregisterPlugin: (name: string) => boolean
  clearCache: () => void
  getPlugins: () => Array<{ name: string; version?: string; dependencies?: string[] }>
}

export function usePageAnalyzer(
  page: Accessor<Page | null>,
  options?: {
    enableDefaultPlugins?: boolean
  }
): UsePageAnalyzerReturn {
  const [structure, setStructure] = createSignal<PageStructure | null>(null)
  const [analyzing, setAnalyzing] = createSignal(false)
  const [error, setError] = createSignal<string | null>(null)

  let analyzer: PageAnalyzer | null = null

  createEffect(() => {
    const pageInstance = page()

    // Cleanup old analyzer
    if (analyzer) {
      analyzer.destroy()
      analyzer = null
    }

    if (!pageInstance) {
      return
    }

    // Create new analyzer
    analyzer = new PageAnalyzer(pageInstance)

    // Register default plugins if enabled
    if (options?.enableDefaultPlugins !== false) {
      registerDefaultPlugins(analyzer)
    }

    // Listen to events
    analyzer.on('analysis:start', () => {
      setAnalyzing(true)
      setError(null)
    })

    analyzer.on('analysis:complete', () => {
      setAnalyzing(false)
    })

    analyzer.on('analysis:plugin:error', ({ name, error: err }) => {
      console.error(`[PageAnalyzer] Plugin ${name} error:`, err)
      setError(`Plugin ${name} failed: ${err.message}`)
    })

    // Cleanup on page change
    onCleanup(async () => {
      if (analyzer) {
        await analyzer.destroy()
      }
    })
  })

  /**
   * Analyze current page
   */
  const analyze = async (analyzeOptions?: {
    plugins?: string[]
    fresh?: boolean
  }): Promise<PageStructure> => {
    if (!analyzer) {
      throw new Error('PageAnalyzer not initialized (no page)')
    }

    try {
      setAnalyzing(true)
      setError(null)

      const result = await analyzer.analyze(analyzeOptions)

      setStructure(result)

      return result
    } catch (err: any) {
      setError(err.message)
      throw err
    } finally {
      setAnalyzing(false)
    }
  }

  /**
   * Register a custom plugin
   */
  const registerPlugin = (plugin: AnalyzerPlugin) => {
    if (analyzer) {
      analyzer.registerPlugin(plugin)
    }
  }

  /**
   * Unregister a plugin
   */
  const unregisterPlugin = (name: string): boolean => {
    if (analyzer) {
      return analyzer.unregisterPlugin(name)
    }
    return false
  }

  /**
   * Clear analysis cache
   */
  const clearCache = () => {
    if (analyzer) {
      analyzer.clearCache()
      setStructure(null)
    }
  }

  /**
   * Get registered plugins
   */
  const getPlugins = () => {
    if (analyzer) {
      return analyzer.getPlugins()
    }
    return []
  }

  // Cleanup on unmount
  onCleanup(async () => {
    if (analyzer) {
      await analyzer.destroy()
    }
  })

  return {
    structure,
    analyzing,
    error,
    analyze,
    registerPlugin,
    unregisterPlugin,
    clearCache,
    getPlugins,
  }
}
