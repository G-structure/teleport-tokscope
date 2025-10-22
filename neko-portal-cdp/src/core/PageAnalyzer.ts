/**
 * Module 7: PageAnalyzer
 * Modular plugin-based page structure analysis
 */

import type { Page } from 'playwright'
import { EventEmitter } from './EventEmitter.js'
import { ElementInspector } from './ElementInspector.js'
import type { AnalyzerPlugin, PageStructure } from './types.js'

export class PageAnalyzer extends EventEmitter {
  private page: Page
  private inspector: ElementInspector
  private plugins: Map<string, AnalyzerPlugin> = new Map()
  private cache: Map<string, any> = new Map()
  private cacheTimestamp: number = 0

  constructor(page: Page) {
    super()
    this.page = page
    this.inspector = new ElementInspector(page)

    // Share cache with inspector
    this.inspector.cache = this.cache
  }

  /**
   * Register an analyzer plugin
   */
  registerPlugin(plugin: AnalyzerPlugin): void {
    this.plugins.set(plugin.name, plugin)
    this.emit('plugin:registered', { name: plugin.name, version: plugin.version })
  }

  /**
   * Unregister a plugin
   */
  unregisterPlugin(name: string): boolean {
    const removed = this.plugins.delete(name)
    if (removed) {
      this.cache.delete(name)
      this.emit('plugin:unregistered', { name })
    }
    return removed
  }

  /**
   * Analyze page structure
   */
  async analyze(options?: {
    plugins?: string[] // Only run specific plugins
    fresh?: boolean // Bypass cache
    timeout?: number // Cache lifetime (ms)
  }): Promise<PageStructure> {
    const cacheAge = Date.now() - this.cacheTimestamp
    const cacheValid = cacheAge < (options?.timeout || 5000)

    // Return cached results if valid
    if (!options?.fresh && cacheValid && this.cache.size > 0) {
      this.emit('analysis:cached', { age: cacheAge })
      return this.buildStructure()
    }

    // Clear cache
    this.cache.clear()
    this.cacheTimestamp = Date.now()

    // Determine which plugins to run
    const pluginsToRun = options?.plugins
      ? options.plugins.map((name) => this.plugins.get(name)!).filter(Boolean)
      : Array.from(this.plugins.values())

    if (pluginsToRun.length === 0) {
      this.emit('analysis:no-plugins')
      return this.buildStructure()
    }

    // Topological sort based on dependencies
    const sorted = this.topologicalSort(pluginsToRun)

    this.emit('analysis:start', { plugins: sorted.length })

    // Run plugins in dependency order
    for (const plugin of sorted) {
      this.emit('analysis:plugin:start', { name: plugin.name })

      try {
        const startTime = Date.now()
        const result = await plugin.analyze(this.page, this.inspector)
        const duration = Date.now() - startTime

        this.cache.set(plugin.name, result)

        this.emit('analysis:plugin:complete', {
          name: plugin.name,
          duration,
          resultSize: JSON.stringify(result).length,
        })
      } catch (error) {
        this.emit('analysis:plugin:error', { name: plugin.name, error })
        this.cache.set(plugin.name, null)
      }
    }

    this.emit('analysis:complete', { plugins: sorted.length, duration: Date.now() - this.cacheTimestamp })

    return this.buildStructure()
  }

  /**
   * Build PageStructure from cached results
   */
  private buildStructure(): PageStructure {
    return {
      forms: this.cache.get('forms') || [],
      buttons: this.cache.get('buttons') || [],
      links: this.cache.get('links') || [],
      tables: this.cache.get('tables') || [],
      inputs: this.cache.get('inputs') || [],
      navigation: this.cache.get('navigation') || [],
      semantic: this.cache.get('semantic') || {
        pageType: 'unknown',
        hasLogin: false,
        hasSearch: false,
        hasCheckout: false,
      },

      // Allow plugins to add custom data
      custom: Object.fromEntries(
        Array.from(this.cache.entries()).filter(
          ([key]) =>
            !['forms', 'buttons', 'links', 'tables', 'inputs', 'navigation', 'semantic'].includes(
              key
            )
        )
      ),
    }
  }

  /**
   * Topological sort plugins based on dependencies
   */
  private topologicalSort(plugins: AnalyzerPlugin[]): AnalyzerPlugin[] {
    const graph = new Map<string, Set<string>>()
    const inDegree = new Map<string, number>()

    // Build adjacency list
    for (const plugin of plugins) {
      if (!graph.has(plugin.name)) {
        graph.set(plugin.name, new Set())
      }
      if (!inDegree.has(plugin.name)) {
        inDegree.set(plugin.name, 0)
      }

      if (plugin.dependencies) {
        for (const dep of plugin.dependencies) {
          if (!graph.has(dep)) {
            graph.set(dep, new Set())
          }
          graph.get(dep)!.add(plugin.name)
          inDegree.set(plugin.name, (inDegree.get(plugin.name) || 0) + 1)
        }
      }
    }

    // Kahn's algorithm
    const queue: string[] = []
    const sorted: string[] = []

    for (const [name, degree] of inDegree.entries()) {
      if (degree === 0) {
        queue.push(name)
      }
    }

    while (queue.length > 0) {
      const current = queue.shift()!
      sorted.push(current)

      const neighbors = graph.get(current) || new Set()
      for (const neighbor of neighbors) {
        inDegree.set(neighbor, inDegree.get(neighbor)! - 1)
        if (inDegree.get(neighbor) === 0) {
          queue.push(neighbor)
        }
      }
    }

    // Check for circular dependencies
    if (sorted.length !== plugins.length) {
      const missing = plugins.filter((p) => !sorted.includes(p.name))
      throw new Error(
        `Circular dependency detected in plugins: ${missing.map((p) => p.name).join(', ')}`
      )
    }

    // Return plugins in sorted order
    return sorted.map((name) => plugins.find((p) => p.name === name)!)
  }

  /**
   * Get cached result for a specific plugin
   */
  getPluginResult(pluginName: string): any {
    return this.cache.get(pluginName)
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear()
    this.cacheTimestamp = 0
    this.emit('cache:cleared')
  }

  /**
   * Get list of registered plugins
   */
  getPlugins(): Array<{ name: string; version?: string; dependencies?: string[] }> {
    return Array.from(this.plugins.values()).map((p) => ({
      name: p.name,
      version: p.version,
      dependencies: p.dependencies,
    }))
  }

  /**
   * Cleanup
   */
  async destroy(): Promise<void> {
    // Cleanup all plugins
    for (const plugin of this.plugins.values()) {
      if (plugin.cleanup) {
        await plugin.cleanup()
      }
    }

    this.plugins.clear()
    this.cache.clear()

    await this.inspector.destroy()

    this.removeAllListeners()
  }
}
