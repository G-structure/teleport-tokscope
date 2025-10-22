/**
 * Development Server for neko-portal-cdp
 *
 * Runs Playwright backend that the browser UI connects to via HTTP.
 * Start this BEFORE running `npm run dev`.
 *
 * Usage:
 *   node src/examples/dev-server.js
 */

import express, { Request, Response } from 'express'
import cors from 'cors'
import { BrowserSession } from '../core/BrowserSession'

const app = express()
const PORT = 3001

app.use(cors())
app.use(express.json())

// Store active sessions
const sessions = new Map<string, BrowserSession>()

// Create or get session
app.post('/api/session/connect', async (req, res) => {
  try {
    const { cdpUrl = 'http://localhost:9223' } = req.body

    const sessionId = 'default' // Single session for now

    if (sessions.has(sessionId)) {
      return res.json({ sessionId, status: 'already_connected' })
    }

    const session = new BrowserSession({ cdpUrl })
    await session.connect()

    sessions.set(sessionId, session)

    res.json({ sessionId, status: 'connected' })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

// Navigate
app.post('/api/session/navigate', async (req, res) => {
  try {
    const { sessionId = 'default', url } = req.body
    const session = sessions.get(sessionId)

    if (!session) {
      return res.status(404).json({ error: 'Session not found' })
    }

    await session.goto(url)
    res.json({ success: true, url })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

// Analyze page
app.post('/api/session/analyze', async (req, res) => {
  try {
    const { sessionId = 'default' } = req.body
    const session = sessions.get(sessionId)

    if (!session) {
      return res.status(404).json({ error: 'Session not found' })
    }

    const structure = await session.analyzePage()
    res.json({ success: true, structure })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

// Get intercepted data
app.get('/api/session/data', (req, res) => {
  try {
    const sessionId = (req.query.sessionId as string) || 'default'
    const session = sessions.get(sessionId)

    if (!session) {
      return res.status(404).json({ error: 'Session not found' })
    }

    const data = session.getInterceptedData()
    res.json({ success: true, data })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

// Disconnect
app.post('/api/session/disconnect', async (req, res) => {
  try {
    const { sessionId = 'default' } = req.body
    const session = sessions.get(sessionId)

    if (!session) {
      return res.status(404).json({ error: 'Session not found' })
    }

    await session.disconnect()
    sessions.delete(sessionId)

    res.json({ success: true })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

app.listen(PORT, () => {
  console.log(`✅ neko-portal-cdp dev server running at http://localhost:${PORT}`)
  console.log(`   Browser UI will connect to this server for Playwright operations`)
  console.log(`   Make sure CDP browser is running at http://localhost:9223`)
  console.log(`   Start it with: cd ../.. && docker compose up -d`)
})
