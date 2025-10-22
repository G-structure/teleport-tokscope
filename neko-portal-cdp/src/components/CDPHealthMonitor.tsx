/**
 * CDPHealthMonitor - CDP connection health and diagnostics
 *
 * Features:
 * - Real-time connection status
 * - Automatic health checks
 * - CDP version info
 * - Diagnostics display
 */
import { Component, Show, createSignal, onMount, onCleanup } from 'solid-js'
import type { CDPHealthStatus } from '../types'

export interface CDPHealthMonitorProps {
  /** CDP endpoint URL (default: http://localhost:9223) */
  cdpUrl?: string
  /** Health check interval in ms (default: 5000) */
  checkInterval?: number
  /** Show detailed version info (default: false) */
  showDetails?: boolean
  /** Custom class name */
  class?: string
}

export const CDPHealthMonitor: Component<CDPHealthMonitorProps> = (props) => {
  const [status, setStatus] = createSignal<CDPHealthStatus>({
    available: false,
    lastCheck: null,
  })

  const [showInfo, setShowInfo] = createSignal(props.showDetails || false)

  const cdpUrl = props.cdpUrl || 'http://localhost:9223'
  const checkInterval = props.checkInterval || 5000

  let intervalId: number | undefined

  /**
   * Check CDP health
   */
  const checkHealth = async () => {
    try {
      const response = await fetch(`${cdpUrl}/json/version`, {
        signal: AbortSignal.timeout(3000),
      })

      if (response.ok) {
        const version = await response.json()
        setStatus({
          available: true,
          lastCheck: new Date(),
          version,
        })
      } else {
        setStatus({
          available: false,
          lastCheck: new Date(),
          error: `HTTP ${response.status}: ${response.statusText}`,
        })
      }
    } catch (err: any) {
      setStatus({
        available: false,
        lastCheck: new Date(),
        error: err.message,
      })
    }
  }

  /**
   * Start periodic health checks
   */
  onMount(() => {
    checkHealth()
    intervalId = window.setInterval(checkHealth, checkInterval)
  })

  /**
   * Stop health checks
   */
  onCleanup(() => {
    if (intervalId) {
      clearInterval(intervalId)
    }
  })

  return (
    <div class={`cdp-health-monitor ${props.class || ''}`} style={{ padding: '8px 12px' }}>
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: '8px',
        }}
      >
        {/* Status indicator */}
        <div
          style={{
            width: '10px',
            height: '10px',
            'border-radius': '50%',
            'background-color': status().available ? '#4caf50' : '#f44336',
          }}
          title={status().available ? 'CDP Available' : 'CDP Unavailable'}
        />

        <span style={{ 'font-size': '14px', 'font-weight': '500' }}>
          CDP: {status().available ? 'OK' : 'FAILED'}
        </span>

        <Show when={status().lastCheck}>
          <span style={{ 'font-size': '12px', color: '#757575' }}>
            Last check: {status().lastCheck!.toLocaleTimeString()}
          </span>
        </Show>

        <button
          onClick={checkHealth}
          style={{
            padding: '4px 8px',
            'background-color': '#757575',
            color: 'white',
            border: 'none',
            'border-radius': '4px',
            cursor: 'pointer',
            'font-size': '12px',
            'margin-left': 'auto',
          }}
        >
          Recheck
        </button>

        <Show when={status().version || status().error}>
          <button
            onClick={() => setShowInfo(!showInfo())}
            style={{
              padding: '4px 8px',
              'background-color': '#2196f3',
              color: 'white',
              border: 'none',
              'border-radius': '4px',
              cursor: 'pointer',
              'font-size': '12px',
            }}
          >
            {showInfo() ? 'Hide' : 'Show'} Info
          </button>
        </Show>
      </div>

      <Show when={showInfo()}>
        <div
          style={{
            'margin-top': '12px',
            padding: '12px',
            'background-color': '#f5f5f5',
            'border-radius': '4px',
            'font-size': '12px',
          }}
        >
          <Show when={status().available && status().version}>
            <div style={{ 'font-weight': 'bold', 'margin-bottom': '8px' }}>CDP Version Info:</div>
            <div style={{ 'font-family': 'monospace' }}>
              <div>
                <strong>Browser:</strong> {status().version!.Browser}
              </div>
              <div>
                <strong>Protocol:</strong> {status().version!['Protocol-Version']}
              </div>
              <div>
                <strong>V8:</strong> {status().version!['V8-Version']}
              </div>
              <div>
                <strong>WebKit:</strong> {status().version!['WebKit-Version']}
              </div>
              <div style={{ 'margin-top': '8px' }}>
                <strong>WebSocket URL:</strong>
                <br />
                <span style={{ 'word-break': 'break-all', color: '#1976d2' }}>
                  {status().version!.webSocketDebuggerUrl}
                </span>
              </div>
            </div>
          </Show>

          <Show when={!status().available && status().error}>
            <div style={{ color: '#d32f2f' }}>
              <div style={{ 'font-weight': 'bold', 'margin-bottom': '4px' }}>Error:</div>
              <div>{status().error}</div>
              <div style={{ 'margin-top': '8px', color: '#757575' }}>
                <strong>Troubleshooting:</strong>
                <ul style={{ margin: '4px 0', 'padding-left': '20px' }}>
                  <li>Check if Neko container is running: docker compose ps</li>
                  <li>Verify CDP port is accessible: curl {cdpUrl}/json/version</li>
                  <li>Ensure socat proxy is configured correctly</li>
                </ul>
              </div>
            </div>
          </Show>
        </div>
      </Show>

      <style>{`
        .cdp-health-monitor button:hover {
          opacity: 0.9;
        }
      `}</style>
    </div>
  )
}
