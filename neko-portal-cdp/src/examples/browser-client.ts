/**
 * Browser-compatible client for neko-portal-cdp
 *
 * This client runs in the browser and communicates with the Node.js dev server
 * which actually runs Playwright.
 */

const API_URL = 'http://localhost:3001/api'

export interface BrowserClient {
  connect: () => Promise<void>
  disconnect: () => Promise<void>
  navigate: (url: string) => Promise<void>
  analyzePage: () => Promise<any>
  getInterceptedData: () => Promise<any[]>
}

export function createBrowserClient(): BrowserClient {
  let sessionId = 'default'

  return {
    async connect() {
      const res = await fetch(`${API_URL}/session/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cdpUrl: 'http://localhost:9223' }),
      })

      if (!res.ok) {
        throw new Error('Failed to connect')
      }

      const data = await res.json()
      sessionId = data.sessionId
      console.log('Connected to session:', sessionId)
    },

    async disconnect() {
      await fetch(`${API_URL}/session/disconnect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      })
    },

    async navigate(url: string) {
      const res = await fetch(`${API_URL}/session/navigate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, url }),
      })

      if (!res.ok) {
        throw new Error('Failed to navigate')
      }
    },

    async analyzePage() {
      const res = await fetch(`${API_URL}/session/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      })

      if (!res.ok) {
        throw new Error('Failed to analyze page')
      }

      const data = await res.json()
      return data.structure
    },

    async getInterceptedData() {
      const res = await fetch(`${API_URL}/session/data?sessionId=${sessionId}`)

      if (!res.ok) {
        throw new Error('Failed to get intercepted data')
      }

      const data = await res.json()
      return data.data
    },
  }
}
