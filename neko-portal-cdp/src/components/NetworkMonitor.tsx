/**
 * NetworkMonitor - Network request monitoring and display
 *
 * Shows:
 * - All captured network requests
 * - Request details (URL, method, status)
 * - Intercepted data count
 * - Clear controls
 */
import { Component, For, Show, createSignal } from 'solid-js'
import { useCDP } from '../hooks/useCDP'
import { useNetworkInterception } from '../hooks/useNetworkInterception'
import type { CDPOptions, NetworkFilter } from '../types'

export interface NetworkMonitorProps {
  /** CDP connection options */
  options?: CDPOptions
  /** Network interception filter */
  filter?: NetworkFilter
  /** Custom class name */
  class?: string
  /** Maximum requests to display (default: 50) */
  maxDisplay?: number
}

export const NetworkMonitor: Component<NetworkMonitorProps> = (props) => {
  const { page, connected } = useCDP(props.options || {})
  const { requests, interceptedData, clearRequests, clearData, clearAll } = useNetworkInterception(
    page,
    props.filter
  )

  const [showDetails, setShowDetails] = createSignal(false)
  const maxDisplay = props.maxDisplay || 50

  return (
    <div class={`cdp-network-monitor ${props.class || ''}`} style={{ padding: '16px' }}>
      <div style={{ 'margin-bottom': '16px' }}>
        <h3 style={{ margin: '0 0 8px 0' }}>Network Monitor</h3>

        <Show when={!connected()}>
          <div style={{ color: '#757575' }}>Not connected to CDP</div>
        </Show>

        <Show when={connected()}>
          <div style={{ display: 'flex', gap: '8px', 'align-items': 'center', 'margin-bottom': '12px' }}>
            <div style={{ 'font-size': '14px' }}>
              <strong>Requests:</strong> {requests().length} | <strong>Intercepted:</strong>{' '}
              {interceptedData().length}
            </div>
            <button
              onClick={clearRequests}
              style={{
                padding: '4px 8px',
                'background-color': '#757575',
                color: 'white',
                border: 'none',
                'border-radius': '4px',
                cursor: 'pointer',
                'font-size': '12px',
              }}
            >
              Clear Requests
            </button>
            <button
              onClick={clearData}
              style={{
                padding: '4px 8px',
                'background-color': '#757575',
                color: 'white',
                border: 'none',
                'border-radius': '4px',
                cursor: 'pointer',
                'font-size': '12px',
              }}
            >
              Clear Data
            </button>
            <button
              onClick={clearAll}
              style={{
                padding: '4px 8px',
                'background-color': '#d32f2f',
                color: 'white',
                border: 'none',
                'border-radius': '4px',
                cursor: 'pointer',
                'font-size': '12px',
              }}
            >
              Clear All
            </button>
          </div>

          <div style={{ 'margin-bottom': '12px' }}>
            <label style={{ display: 'flex', 'align-items': 'center', gap: '8px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showDetails()}
                onChange={(e) => setShowDetails(e.currentTarget.checked)}
              />
              <span style={{ 'font-size': '14px' }}>Show Details</span>
            </label>
          </div>

          <div
            style={{
              'max-height': '400px',
              'overflow-y': 'auto',
              border: '1px solid #e0e0e0',
              'border-radius': '4px',
            }}
          >
            <Show
              when={requests().length > 0}
              fallback={
                <div style={{ padding: '16px', 'text-align': 'center', color: '#757575' }}>
                  No requests captured yet
                </div>
              }
            >
              <For each={requests().slice(-maxDisplay)}>
                {(request) => (
                  <div
                    style={{
                      padding: '8px',
                      'border-bottom': '1px solid #f5f5f5',
                      'font-size': '12px',
                    }}
                  >
                    <div style={{ display: 'flex', gap: '8px', 'align-items': 'center' }}>
                      <span
                        style={{
                          padding: '2px 6px',
                          'background-color': getMethodColor(request.method),
                          color: 'white',
                          'border-radius': '3px',
                          'font-weight': 'bold',
                        }}
                      >
                        {request.method}
                      </span>
                      <Show when={request.status}>
                        <span
                          style={{
                            padding: '2px 6px',
                            'background-color': getStatusColor(request.status!),
                            color: 'white',
                            'border-radius': '3px',
                          }}
                        >
                          {request.status}
                        </span>
                      </Show>
                      <span
                        style={{
                          flex: 1,
                          'word-break': 'break-all',
                          color: '#333',
                        }}
                      >
                        {request.url}
                      </span>
                    </div>

                    <Show when={showDetails()}>
                      <div style={{ 'margin-top': '4px', color: '#757575' }}>
                        <div>ID: {request.id}</div>
                        <div>Time: {new Date(request.timestamp).toLocaleTimeString()}</div>
                        <Show when={request.headers}>
                          <details style={{ 'margin-top': '4px' }}>
                            <summary style={{ cursor: 'pointer' }}>Headers</summary>
                            <pre
                              style={{
                                'margin-top': '4px',
                                padding: '4px',
                                'background-color': '#f5f5f5',
                                'border-radius': '3px',
                                'font-size': '11px',
                              }}
                            >
                              {JSON.stringify(request.headers, null, 2)}
                            </pre>
                          </details>
                        </Show>
                      </div>
                    </Show>
                  </div>
                )}
              </For>
            </Show>
          </div>

          <Show when={requests().length > maxDisplay}>
            <div style={{ 'margin-top': '8px', 'font-size': '12px', color: '#757575' }}>
              Showing last {maxDisplay} of {requests().length} requests
            </div>
          </Show>
        </Show>
      </div>

      <style>{`
        .cdp-network-monitor button:hover {
          opacity: 0.9;
        }
      `}</style>
    </div>
  )
}

/**
 * Get color for HTTP method
 */
function getMethodColor(method: string): string {
  const colors: Record<string, string> = {
    GET: '#4caf50',
    POST: '#2196f3',
    PUT: '#ff9800',
    DELETE: '#f44336',
    PATCH: '#9c27b0',
  }
  return colors[method] || '#757575'
}

/**
 * Get color for HTTP status code
 */
function getStatusColor(status: number): string {
  if (status >= 200 && status < 300) return '#4caf50' // Success
  if (status >= 300 && status < 400) return '#2196f3' // Redirect
  if (status >= 400 && status < 500) return '#ff9800' // Client error
  if (status >= 500) return '#f44336' // Server error
  return '#757575'
}
