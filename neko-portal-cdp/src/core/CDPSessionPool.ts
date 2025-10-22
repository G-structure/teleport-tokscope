/**
 * Module 1: CDPSessionPool
 * Manages connection pooling, reconnection logic, and resource cleanup
 */

import { chromium } from 'playwright'
import { EventEmitter } from './EventEmitter.js'
import type { SessionPoolOptions, CDPSession } from './types.js'

export class CDPSessionPool extends EventEmitter {
  private options: Required<SessionPoolOptions>
  private sessions: Map<string, CDPSession> = new Map()
  private availableSessions: Set<string> = new Set()
  private waitQueue: Array<(session: CDPSession) => void> = []
  private sessionCounter = 0
  private cleanupInterval?: NodeJS.Timeout

  constructor(options: SessionPoolOptions) {
    super()

    this.options = {
      cdpUrl: options.cdpUrl,
      maxConnections: options.maxConnections ?? 5,
      timeout: options.timeout ?? 30000,
      idleTimeout: options.idleTimeout ?? 60000,
      reconnectAttempts: options.reconnectAttempts ?? 3,
      reconnectDelay: options.reconnectDelay ?? 1000,
    }

    // Start periodic cleanup
    this.cleanupInterval = setInterval(() => {
      this.cleanup(this.options.idleTimeout).catch(err => {
        this.emit('error', { error: err, source: 'cleanup' })
      })
    }, this.options.idleTimeout / 2)
  }

  /**
   * Acquire a session from the pool
   */
  async acquire(): Promise<CDPSession> {
    // Check for available session
    if (this.availableSessions.size > 0) {
      const sessionId = Array.from(this.availableSessions)[0]
      const session = this.sessions.get(sessionId)!

      this.availableSessions.delete(sessionId)
      session.lastUsedAt = Date.now()

      this.emit('session:acquired', { id: sessionId, reused: true })
      return session
    }

    // Create new session if under limit
    if (this.sessions.size < this.options.maxConnections) {
      const session = await this.createSession()
      this.emit('session:acquired', { id: session.id, reused: false })
      return session
    }

    // Wait for a session to become available
    this.emit('session:waiting', { queueLength: this.waitQueue.length })

    return new Promise((resolve) => {
      this.waitQueue.push(resolve)
    })
  }

  /**
   * Release a session back to the pool
   */
  async release(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId)
    if (!session) {
      throw new Error(`Session ${sessionId} not found`)
    }

    session.lastUsedAt = Date.now()

    // If there are waiters, give session to next in queue
    if (this.waitQueue.length > 0) {
      const waiter = this.waitQueue.shift()!
      waiter(session)
      this.emit('session:dequeued', { id: sessionId })
      return
    }

    // Otherwise, mark as available
    this.availableSessions.add(sessionId)
    this.emit('session:released', { id: sessionId })
  }

  /**
   * Create a new CDP session
   */
  private async createSession(): Promise<CDPSession> {
    const id = `session-${++this.sessionCounter}`
    let lastError: Error | null = null

    // Retry connection with exponential backoff
    for (let attempt = 1; attempt <= this.options.reconnectAttempts; attempt++) {
      try {
        this.emit('session:connecting', { id, attempt })

        const browser = await chromium.connectOverCDP(this.options.cdpUrl, {
          timeout: this.options.timeout,
        })

        const contexts = browser.contexts()
        const context = contexts[0] || await browser.newContext()

        const pages = context.pages()
        const page = pages[0] || await context.newPage()

        // Configure page defaults
        await page.setViewportSize({ width: 1920, height: 1080 })

        const session: CDPSession = {
          id,
          browser,
          context,
          page,
          createdAt: Date.now(),
          lastUsedAt: Date.now(),
        }

        this.sessions.set(id, session)
        this.emit('session:created', { id })

        return session
      } catch (error: any) {
        lastError = error
        this.emit('session:error', { id, attempt, error })

        if (attempt < this.options.reconnectAttempts) {
          const delay = this.options.reconnectDelay * Math.pow(2, attempt - 1)
          await new Promise(resolve => setTimeout(resolve, delay))
        }
      }
    }

    throw new Error(
      `Failed to create session after ${this.options.reconnectAttempts} attempts: ${lastError?.message}`
    )
  }

  /**
   * Destroy a specific session
   */
  async destroy(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId)
    if (!session) {
      return
    }

    try {
      await session.page.close()
      await session.context.close()
      await session.browser.close()
    } catch (error: any) {
      this.emit('error', { error, sessionId, source: 'destroy' })
    } finally {
      this.sessions.delete(sessionId)
      this.availableSessions.delete(sessionId)
      this.emit('session:destroyed', { id: sessionId })
    }
  }

  /**
   * Clean up idle sessions
   */
  async cleanup(maxIdleTime: number = 60000): Promise<number> {
    const now = Date.now()
    const toDestroy: string[] = []

    for (const [id, session] of this.sessions.entries()) {
      const idleTime = now - session.lastUsedAt

      if (this.availableSessions.has(id) && idleTime > maxIdleTime) {
        toDestroy.push(id)
      }
    }

    await Promise.all(toDestroy.map(id => this.destroy(id)))

    if (toDestroy.length > 0) {
      this.emit('cleanup:complete', { destroyed: toDestroy.length })
    }

    return toDestroy.length
  }

  /**
   * Destroy all sessions and shut down pool
   */
  async destroyAll(): Promise<void> {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval)
      this.cleanupInterval = undefined
    }

    const sessionIds = Array.from(this.sessions.keys())
    await Promise.all(sessionIds.map(id => this.destroy(id)))

    this.waitQueue = []
    this.emit('pool:destroyed')
  }

  /**
   * Get pool statistics
   */
  getStats() {
    return {
      total: this.sessions.size,
      available: this.availableSessions.size,
      inUse: this.sessions.size - this.availableSessions.size,
      waiting: this.waitQueue.length,
      maxConnections: this.options.maxConnections,
    }
  }
}
