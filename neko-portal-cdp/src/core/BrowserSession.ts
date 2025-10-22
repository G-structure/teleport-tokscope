/**
 * BrowserSession - High-level wrapper for common browser automation tasks
 * Integrates all CDP core modules in a simple API
 */

import type { Page } from 'playwright'
import { EventEmitter } from './EventEmitter.js'
import { CDPSessionPool } from './CDPSessionPool.js'
import { NetworkInterceptor } from './NetworkInterceptor.js'
import { SessionStore } from './SessionStore.js'
import { PageAnalyzer } from './PageAnalyzer.js'
import { ElementInspector } from './ElementInspector.js'
import { CoordinateMapper } from './CoordinateMapper.js'
import { registerDefaultPlugins } from './plugins/index.js'
import type {
  SessionPoolOptions,
  InterceptFilter,
  CDPSession,
  LayerDimensions,
} from './types.js'

export interface BrowserSessionOptions {
  cdpUrl?: string
  sessionPath?: string
  autoLoad?: boolean
  networkFilters?: InterceptFilter[]
  enablePlugins?: boolean
  maxConnections?: number
  timeout?: number
}

export class BrowserSession extends EventEmitter {
  private pool: CDPSessionPool
  private session?: CDPSession
  public page?: Page
  public interceptor?: NetworkInterceptor
  public sessionStore: SessionStore
  public analyzer?: PageAnalyzer
  public inspector?: ElementInspector
  public mapper?: CoordinateMapper

  constructor(options: BrowserSessionOptions = {}) {
    super()

    // Initialize session pool
    this.pool = new CDPSessionPool({
      cdpUrl: options.cdpUrl || 'http://localhost:9223',
      maxConnections: options.maxConnections,
      timeout: options.timeout,
    })

    // Forward pool events
    this.pool.on('session:created', (data) => this.emit('session:created', data))
    this.pool.on('session:acquired', (data) => this.emit('session:acquired', data))
    this.pool.on('error', (data) => this.emit('error', data))

    // Initialize session store
    this.sessionStore = new SessionStore({
      path: options.sessionPath || './output',
    })

    // Forward session store events
    this.sessionStore.on('session:saved', (data) => this.emit('session:saved', data))
    this.sessionStore.on('session:loaded', (data) => this.emit('session:loaded', data))
  }

  /**
   * Connect to browser and initialize modules
   */
  async connect(options?: {
    autoLoad?: boolean
    networkFilters?: InterceptFilter[]
    enablePlugins?: boolean
  }): Promise<void> {
    // Acquire session from pool
    this.session = await this.pool.acquire()
    this.page = this.session.page

    this.emit('connected', { sessionId: this.session.id })

    // Initialize inspector
    this.inspector = new ElementInspector(this.page)

    // Initialize analyzer
    this.analyzer = new PageAnalyzer(this.page)

    // Register default plugins if enabled
    if (options?.enablePlugins !== false) {
      registerDefaultPlugins(this.analyzer)
    }

    // Load saved session if autoLoad
    if (options?.autoLoad !== false) {
      try {
        const latest = await this.sessionStore.findLatest()
        if (latest) {
          await this.sessionStore.load(latest)
          await this.sessionStore.applyToPage(this.page)
          this.emit('session:auto-loaded', { filename: latest })
        }
      } catch (error) {
        this.emit('session:auto-load-failed', { error })
      }
    }

    // Setup network interception if filters provided
    if (options?.networkFilters && options.networkFilters.length > 0) {
      this.interceptor = new NetworkInterceptor(this.page, options.networkFilters)
      await this.interceptor.start()

      // Forward interceptor events
      this.interceptor.on('data:intercepted', (data) => this.emit('network:data', data))
      this.interceptor.on('network:response', (data) => this.emit('network:response', data))
    }
  }

  /**
   * Initialize coordinate mapper (for NeuroForge integration)
   */
  initializeMapper(
    canvas: LayerDimensions,
    display: LayerDimensions,
    browser: LayerDimensions
  ): void {
    this.mapper = new CoordinateMapper(canvas, display, browser)
    this.emit('mapper:initialized')
  }

  /**
   * Navigate to URL
   */
  async goto(url: string, options?: { waitUntil?: 'load' | 'domcontentloaded' | 'networkidle' }): Promise<void> {
    if (!this.page) throw new Error('Not connected')

    await this.page.goto(url, {
      waitUntil: options?.waitUntil || 'domcontentloaded',
    })

    this.emit('navigation', { url })
  }

  /**
   * Analyze current page
   */
  async analyzePage(options?: { plugins?: string[]; fresh?: boolean }): Promise<any> {
    if (!this.analyzer) throw new Error('Analyzer not initialized')

    const structure = await this.analyzer.analyze(options)

    this.emit('page:analyzed', { structure })

    return structure
  }

  /**
   * Save current session
   */
  async saveSession(filename?: string): Promise<string> {
    if (!this.page) throw new Error('Not connected')

    await this.sessionStore.extractFromPage(this.page)

    const path = await this.sessionStore.save(
      filename || `session-${Date.now()}.json`
    )

    this.emit('session:saved', { path })

    return path
  }

  /**
   * Load session from file
   */
  async loadSession(filename: string): Promise<void> {
    if (!this.page) throw new Error('Not connected')

    await this.sessionStore.load(filename)
    await this.sessionStore.applyToPage(this.page)

    this.emit('session:loaded', { filename })
  }

  /**
   * Get network intercepted data
   */
  getInterceptedData(): any[] {
    if (!this.interceptor) return []
    return this.interceptor.getData()
  }

  /**
   * Clear intercepted data
   */
  clearInterceptedData(): void {
    if (this.interceptor) {
      this.interceptor.clearAll()
    }
  }

  /**
   * Enable hover tracking for element inspection
   */
  async enableHoverTracking(): Promise<void> {
    if (!this.inspector) throw new Error('Inspector not initialized')

    await this.inspector.enableHoverTracking()

    // Forward hover events
    this.inspector.on('element:hover', (data) => this.emit('element:hover', data))
  }

  /**
   * Disable hover tracking
   */
  async disableHoverTracking(): Promise<void> {
    if (!this.inspector) throw new Error('Inspector not initialized')

    await this.inspector.disableHoverTracking()
  }

  /**
   * Get element at coordinates
   */
  async getElementAt(x: number, y: number): Promise<any> {
    if (!this.inspector) throw new Error('Inspector not initialized')

    return await this.inspector.getElementAtPoint({ x, y })
  }

  /**
   * Release session back to pool (keeps it alive)
   */
  async release(): Promise<void> {
    if (!this.session) throw new Error('No active session')

    await this.pool.release(this.session.id)

    this.emit('released', { sessionId: this.session.id })

    // Clear references but don't destroy
    this.session = undefined
    this.page = undefined
  }

  /**
   * Disconnect and destroy session
   */
  async disconnect(): Promise<void> {
    if (this.interceptor) {
      this.interceptor.stop()
    }

    if (this.inspector) {
      await this.inspector.destroy()
    }

    if (this.analyzer) {
      await this.analyzer.destroy()
    }

    if (this.session) {
      await this.pool.destroy(this.session.id)
    }

    this.emit('disconnected')

    this.session = undefined
    this.page = undefined
    this.interceptor = undefined
    this.inspector = undefined
    this.analyzer = undefined
    this.mapper = undefined
  }

  /**
   * Destroy entire pool
   */
  async destroy(): Promise<void> {
    await this.disconnect()
    await this.pool.destroyAll()

    this.removeAllListeners()

    this.emit('destroyed')
  }

  /**
   * Get session statistics
   */
  getStats() {
    return {
      connected: !!this.page,
      pool: this.pool.getStats(),
      interceptor: this.interceptor?.getStats(),
      hasMapper: !!this.mapper,
      hasAnalyzer: !!this.analyzer,
    }
  }
}
