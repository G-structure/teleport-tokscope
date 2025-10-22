/**
 * BrowserController - CDP connection and navigation controls
 *
 * Provides UI for:
 * - Connecting/disconnecting from CDP
 * - Navigating to URLs
 * - Current URL display
 * - Connection status
 */
import { Component, Show, createSignal } from 'solid-js'
import { useCDP } from '../hooks/useCDP'
import type { CDPOptions } from '../types'

export interface BrowserControllerProps {
  /** CDP connection options */
  options?: CDPOptions
  /** Custom class name */
  class?: string
}

export const BrowserController: Component<BrowserControllerProps> = (props) => {
  const { browser, page, connected, error, connect, disconnect } = useCDP(props.options || {})

  const [urlInput, setUrlInput] = createSignal('')
  const [navigating, setNavigating] = createSignal(false)

  /**
   * Navigate to URL
   */
  const handleNavigate = async () => {
    const url = urlInput()
    const pageInstance = page()

    if (!pageInstance || !url) return

    try {
      setNavigating(true)
      await pageInstance.goto(url, { waitUntil: 'networkidle' })
      console.log(`[BrowserController] Navigated to: ${url}`)
    } catch (err: any) {
      console.error('[BrowserController] Navigation failed:', err)
    } finally {
      setNavigating(false)
    }
  }

  /**
   * Go back
   */
  const handleBack = async () => {
    const pageInstance = page()
    if (pageInstance) {
      await pageInstance.goBack()
    }
  }

  /**
   * Go forward
   */
  const handleForward = async () => {
    const pageInstance = page()
    if (pageInstance) {
      await pageInstance.goForward()
    }
  }

  /**
   * Reload
   */
  const handleReload = async () => {
    const pageInstance = page()
    if (pageInstance) {
      await pageInstance.reload()
    }
  }

  return (
    <div class={`cdp-browser-controller ${props.class || ''}`} style={{ padding: '16px' }}>
      <div style={{ 'margin-bottom': '16px' }}>
        <h3 style={{ margin: '0 0 8px 0' }}>Browser Controller</h3>

        <Show when={!connected()}>
          <button
            onClick={connect}
            style={{
              padding: '8px 16px',
              'background-color': '#1976d2',
              color: 'white',
              border: 'none',
              'border-radius': '4px',
              cursor: 'pointer',
            }}
          >
            Connect to CDP
          </button>
        </Show>

        <Show when={connected()}>
          <button
            onClick={disconnect}
            style={{
              padding: '8px 16px',
              'background-color': '#d32f2f',
              color: 'white',
              border: 'none',
              'border-radius': '4px',
              cursor: 'pointer',
            }}
          >
            Disconnect
          </button>
        </Show>

        <Show when={error()}>
          <div
            style={{
              'margin-top': '8px',
              padding: '8px',
              'background-color': '#ffebee',
              color: '#c62828',
              'border-radius': '4px',
            }}
          >
            Error: {error()}
          </div>
        </Show>
      </div>

      <Show when={connected()}>
        <div style={{ 'margin-bottom': '12px' }}>
          <div style={{ display: 'flex', gap: '8px', 'margin-bottom': '8px' }}>
            <button onClick={handleBack} style={buttonStyle} title="Back">
              ←
            </button>
            <button onClick={handleForward} style={buttonStyle} title="Forward">
              →
            </button>
            <button onClick={handleReload} style={buttonStyle} title="Reload">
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
              style={{
                flex: 1,
                padding: '8px',
                border: '1px solid #ccc',
                'border-radius': '4px',
              }}
            />
            <button
              onClick={handleNavigate}
              disabled={navigating() || !urlInput()}
              style={{
                padding: '8px 16px',
                'background-color': '#4caf50',
                color: 'white',
                border: 'none',
                'border-radius': '4px',
                cursor: 'pointer',
              }}
            >
              {navigating() ? 'Loading...' : 'Go'}
            </button>
          </div>
        </div>

        <Show when={page()}>
          <div
            style={{
              padding: '8px',
              'background-color': '#f5f5f5',
              'border-radius': '4px',
              'font-size': '14px',
              'word-break': 'break-all',
            }}
          >
            <strong>Current URL:</strong> {page()?.url()}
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

const buttonStyle = {
  padding: '8px 12px',
  'background-color': '#757575',
  color: 'white',
  border: 'none',
  'border-radius': '4px',
  cursor: 'pointer',
}
