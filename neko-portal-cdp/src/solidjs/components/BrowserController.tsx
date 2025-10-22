/**
 * BrowserController - CDP connection and navigation controls
 *
 * Refactored to use useBrowserSession hook with core BrowserSession.
 *
 * Provides UI for:
 * - Connecting/disconnecting from CDP
 * - Navigating to URLs
 * - Current URL display
 * - Connection status
 * - Session management
 */

import { Component, Show, createSignal } from 'solid-js'
import { useBrowserSession, type UseBrowserSessionReturn } from '../hooks/useBrowserSession.js'
import type { BrowserSessionOptions } from '../../core/index.js'

export interface BrowserControllerProps {
  /** Browser session options */
  options?: BrowserSessionOptions
  /** Custom class name */
  class?: string
  /** Show session controls */
  showSessionControls?: boolean
}

export const BrowserController: Component<BrowserControllerProps> = (props) => {
  const session = useBrowserSession(props.options || {})

  const [urlInput, setUrlInput] = createSignal('')

  /**
   * Navigate to URL
   */
  const handleNavigate = async () => {
    const url = urlInput()
    if (!url) return

    try {
      await session.goto(url)
      console.log(`[BrowserController] Navigated to: ${url}`)
    } catch (err: any) {
      console.error('[BrowserController] Navigation failed:', err)
    }
  }

  /**
   * Go back
   */
  const handleBack = async () => {
    const pageInstance = session.page()
    if (pageInstance) {
      await pageInstance.goBack()
    }
  }

  /**
   * Go forward
   */
  const handleForward = async () => {
    const pageInstance = session.page()
    if (pageInstance) {
      await pageInstance.goForward()
    }
  }

  /**
   * Reload
   */
  const handleReload = async () => {
    const pageInstance = session.page()
    if (pageInstance) {
      await pageInstance.reload()
    }
  }

  /**
   * Save session
   */
  const handleSaveSession = async () => {
    try {
      const path = await session.saveSession()
      console.log(`[BrowserController] Session saved to: ${path}`)
      alert(`Session saved to: ${path}`)
    } catch (err: any) {
      console.error('[BrowserController] Save session failed:', err)
      alert(`Failed to save session: ${err.message}`)
    }
  }

  return (
    <div class={`cdp-browser-controller ${props.class || ''}`} style={{ padding: '16px' }}>
      <div style={{ 'margin-bottom': '16px' }}>
        <h3 style={{ margin: '0 0 8px 0' }}>Browser Controller</h3>

        <div style={{ display: 'flex', gap: '8px', 'flex-wrap': 'wrap' }}>
          <Show when={!session.connected()}>
            <button onClick={session.connect} style={connectButtonStyle}>
              Connect to CDP
            </button>
          </Show>

          <Show when={session.connected()}>
            <button onClick={session.disconnect} style={disconnectButtonStyle}>
              Disconnect
            </button>

            <Show when={props.showSessionControls !== false}>
              <button onClick={handleSaveSession} style={sessionButtonStyle}>
                Save Session
              </button>
            </Show>
          </Show>
        </div>

        <Show when={session.error()}>
          <div style={errorStyle}>Error: {session.error()}</div>
        </Show>

        <Show when={session.loading()}>
          <div style={loadingStyle}>Loading...</div>
        </Show>
      </div>

      <Show when={session.connected()}>
        <div style={{ 'margin-bottom': '12px' }}>
          <div style={{ display: 'flex', gap: '8px', 'margin-bottom': '8px' }}>
            <button onClick={handleBack} style={navButtonStyle} title="Back">
              ←
            </button>
            <button onClick={handleForward} style={navButtonStyle} title="Forward">
              →
            </button>
            <button onClick={handleReload} style={navButtonStyle} title="Reload">
              ↻
            </button>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              type="text"
              placeholder="Enter URL (e.g., https://example.com)"
              value={urlInput()}
              onInput={(e) => setUrlInput(e.currentTarget.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter') {
                  handleNavigate()
                }
              }}
              style={inputStyle}
            />
            <button
              onClick={handleNavigate}
              disabled={session.loading() || !urlInput()}
              style={goButtonStyle}
            >
              {session.loading() ? 'Loading...' : 'Go'}
            </button>
          </div>
        </div>

        <Show when={session.page()}>
          <div style={urlDisplayStyle}>
            <strong>Current URL:</strong> {session.currentUrl()}
          </div>
        </Show>

        <Show when={session.interceptedData().length > 0}>
          <div style={infoStyle}>
            <strong>Intercepted Data:</strong> {session.interceptedData().length} items
          </div>
        </Show>
      </Show>

      <style>{`
        .cdp-browser-controller button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
        .cdp-browser-controller button:not(:disabled):hover {
          opacity: 0.9;
        }
      `}</style>
    </div>
  )
}

// Styles
const connectButtonStyle = {
  padding: '8px 16px',
  'background-color': '#1976d2',
  color: 'white',
  border: 'none',
  'border-radius': '4px',
  cursor: 'pointer',
}

const disconnectButtonStyle = {
  padding: '8px 16px',
  'background-color': '#d32f2f',
  color: 'white',
  border: 'none',
  'border-radius': '4px',
  cursor: 'pointer',
}

const sessionButtonStyle = {
  padding: '8px 16px',
  'background-color': '#9c27b0',
  color: 'white',
  border: 'none',
  'border-radius': '4px',
  cursor: 'pointer',
}

const navButtonStyle = {
  padding: '8px 12px',
  'background-color': '#757575',
  color: 'white',
  border: 'none',
  'border-radius': '4px',
  cursor: 'pointer',
}

const goButtonStyle = {
  padding: '8px 16px',
  'background-color': '#4caf50',
  color: 'white',
  border: 'none',
  'border-radius': '4px',
  cursor: 'pointer',
}

const inputStyle = {
  flex: 1,
  padding: '8px',
  border: '1px solid #ccc',
  'border-radius': '4px',
}

const errorStyle = {
  'margin-top': '8px',
  padding: '8px',
  'background-color': '#ffebee',
  color: '#c62828',
  'border-radius': '4px',
}

const loadingStyle = {
  'margin-top': '8px',
  padding: '8px',
  'background-color': '#e3f2fd',
  color: '#1976d2',
  'border-radius': '4px',
}

const urlDisplayStyle = {
  padding: '8px',
  'background-color': '#f5f5f5',
  'border-radius': '4px',
  'font-size': '14px',
  'word-break': 'break-all',
  'margin-bottom': '8px',
}

const infoStyle = {
  padding: '8px',
  'background-color': '#e8f5e9',
  'border-radius': '4px',
  'font-size': '14px',
  color: '#2e7d32',
}
