/**
 * Module 5: SessionStore
 * Cookie/token persistence with optional encryption
 */

import type { Page, BrowserContext } from 'playwright'
import { EventEmitter } from './EventEmitter.js'
import type { StoredSession, SessionStoreOptions } from './types.js'
import { readFile, writeFile, readdir } from 'fs/promises'
import { join } from 'path'

export class SessionStore extends EventEmitter {
  private options: SessionStoreOptions
  private currentSession?: StoredSession

  constructor(options: SessionStoreOptions) {
    super()
    this.options = options
  }

  /**
   * Extract session data from page
   */
  async extractFromPage(page: Page): Promise<StoredSession> {
    const cookies = await page.context().cookies()

    const localStorage = await page.evaluate(() => {
      const data: Record<string, string> = {}
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i)
        if (key) {
          data[key] = window.localStorage.getItem(key) || ''
        }
      }
      return data
    })

    const sessionStorage = await page.evaluate(() => {
      const data: Record<string, string> = {}
      for (let i = 0; i < window.sessionStorage.length; i++) {
        const key = window.sessionStorage.key(i)
        if (key) {
          data[key] = window.sessionStorage.getItem(key) || ''
        }
      }
      return data
    })

    const session: StoredSession = {
      id: `session-${Date.now()}`,
      url: page.url(),
      cookies,
      localStorage,
      sessionStorage,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }

    this.currentSession = session
    this.emit('session:extracted', { sessionId: session.id })

    return session
  }

  /**
   * Apply session data to page
   */
  async applyToPage(page: Page, session?: StoredSession): Promise<void> {
    const sessionToApply = session || this.currentSession

    if (!sessionToApply) {
      throw new Error('No session to apply')
    }

    // Apply cookies
    if (sessionToApply.cookies && sessionToApply.cookies.length > 0) {
      await page.context().addCookies(sessionToApply.cookies)
    }

    // Navigate to the session URL first if needed
    if (sessionToApply.url && page.url() !== sessionToApply.url) {
      await page.goto(sessionToApply.url)
    }

    // Apply localStorage
    if (sessionToApply.localStorage && Object.keys(sessionToApply.localStorage).length > 0) {
      await page.evaluate((data) => {
        for (const [key, value] of Object.entries(data)) {
          window.localStorage.setItem(key, value)
        }
      }, sessionToApply.localStorage)
    }

    // Apply sessionStorage
    if (
      sessionToApply.sessionStorage &&
      Object.keys(sessionToApply.sessionStorage).length > 0
    ) {
      await page.evaluate((data) => {
        for (const [key, value] of Object.entries(data)) {
          window.sessionStorage.setItem(key, value)
        }
      }, sessionToApply.sessionStorage)
    }

    this.emit('session:applied', { sessionId: sessionToApply.id })
  }

  /**
   * Save session to file
   */
  async save(filename: string, session?: StoredSession): Promise<string> {
    const sessionToSave = session || this.currentSession

    if (!sessionToSave) {
      throw new Error('No session to save')
    }

    sessionToSave.updatedAt = Date.now()

    const path = join(this.options.path, filename)
    let data = JSON.stringify(sessionToSave, null, 2)

    // Encrypt if enabled
    if (this.options.encryption?.enabled && this.options.encryption.key) {
      data = await this.encrypt(data, this.options.encryption.key)
    }

    await writeFile(path, data, 'utf-8')

    this.emit('session:saved', { path, sessionId: sessionToSave.id })

    return path
  }

  /**
   * Load session from file
   */
  async load(filename: string): Promise<StoredSession> {
    const path = join(this.options.path, filename)
    let data = await readFile(path, 'utf-8')

    // Decrypt if needed
    if (this.options.encryption?.enabled && this.options.encryption.key) {
      data = await this.decrypt(data, this.options.encryption.key)
    }

    const session: StoredSession = JSON.parse(data)

    this.currentSession = session
    this.emit('session:loaded', { path, sessionId: session.id })

    return session
  }

  /**
   * Find latest session file matching pattern
   */
  async findLatest(pattern?: string): Promise<string | null> {
    const files = await readdir(this.options.path)

    const sessionFiles = files.filter((file) => {
      if (pattern) {
        // Convert glob pattern to regex
        const regex = new RegExp(pattern.replace(/\*/g, '.*'))
        return regex.test(file)
      }
      return file.startsWith('session-') && file.endsWith('.json')
    })

    if (sessionFiles.length === 0) {
      return null
    }

    // Sort by modification time (newest first)
    sessionFiles.sort().reverse()

    return sessionFiles[0]
  }

  /**
   * List all sessions
   */
  async list(): Promise<string[]> {
    const files = await readdir(this.options.path)
    return files.filter((file) => file.endsWith('.json'))
  }

  /**
   * Delete a session file
   */
  async delete(filename: string): Promise<void> {
    const path = join(this.options.path, filename)
    const fs = await import('fs/promises')
    await fs.unlink(path)

    this.emit('session:deleted', { path })
  }

  /**
   * Simple encryption (can be replaced with better algorithm)
   */
  private async encrypt(data: string, key: string): Promise<string> {
    // Simple XOR encryption (for demonstration)
    // In production, use crypto.createCipheriv with AES
    const encrypted = Buffer.from(data)
      .map((byte, i) => byte ^ key.charCodeAt(i % key.length))
      .toString('base64')

    return encrypted
  }

  /**
   * Simple decryption
   */
  private async decrypt(data: string, key: string): Promise<string> {
    const decrypted = Buffer.from(data, 'base64')
      .map((byte, i) => byte ^ key.charCodeAt(i % key.length))
      .toString('utf-8')

    return decrypted
  }

  /**
   * Get current session
   */
  getCurrentSession(): StoredSession | undefined {
    return this.currentSession
  }
}
