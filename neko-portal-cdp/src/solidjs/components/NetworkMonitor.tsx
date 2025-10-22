/**
 * NetworkMonitor - Network request monitoring and display
 *
 * Refactored to use useNetworkInterception hook with core NetworkInterceptor.
 *
 * Features:
 * - Display captured requests
 * - Show intercepted data count
 * - Clear controls
 * - Toggle details view
 */

import { Component, Show, For, createSignal, Accessor } from 'solid-js'
import type { Page } from 'playwright'
import { useNetworkInterception } from '../hooks/useNetworkInterception.js'
import type { InterceptFilter } from '../../core/index.js'

export interface NetworkMonitorProps {
  /** Playwright page (reactive) */
  page: Accessor<Page | null>
  /** Network filter */
  filter?: InterceptFilter | InterceptFilter[]
  /** Maximum requests to display */
  maxDisplay?: number
  /** Custom class name */
  class?: string
}

export const NetworkMonitor: Component<NetworkMonitorProps> = (props) => {
  const {
    requests,
    interceptedData,
    active,
    start,
    stop,
    clearAll,
  } = useNetworkInterception(props.page, props.filter)

  const [showDetails, setShowDetails] = createSignal(false)
  const [showDataDetails, setShowDataDetails] = createSignal(false)

  const maxDisplay = props.maxDisplay || 50

  // Get recent requests
  const recentRequests = () => {
    const allRequests = requests()
    return allRequests.slice(-maxDisplay)
  }

  // Get recent data
  const recentData = () => {
    const allData = interceptedData()
    return allData.slice(-10) // Show last 10 data items
  }

  return (
    <div class={`cdp-network-monitor ${props.class || ''}`} style={{ padding: '16px' }}>
      <div style={{ 'margin-bottom': '16px' }}>
        <h3 style={{ margin: '0 0 8px 0' }}>Network Monitor</h3>

        <div style={{ display: 'flex', gap: '8px', 'margin-bottom': '8px', 'flex-wrap': 'wrap' }}>
          <Show when={!active()}>
            <button onClick={start} style={startButtonStyle}>
              Start Monitoring
            </button>
          </Show>

          <Show when={active()}>
            <button onClick={stop} style={stopButtonStyle}>
              Stop Monitoring
            </button>
          </Show>

          <button onClick={clearAll} style={clearButtonStyle}>
            Clear All
          </button>

          <button
            onClick={() => setShowDetails(!showDetails())}
            style={toggleButtonStyle}
          >
            {showDetails() ? 'Hide Details' : 'Show Details'}
          </button>
        </div>

        <div style={statsStyle}>
          <div>
            <strong>Requests:</strong> {requests().length}
          </div>
          <div>
            <strong>Intercepted Data:</strong> {interceptedData().length}
          </div>
          <div>
            <strong>Status:</strong>{' '}
            <span style={{ color: active() ? '#4caf50' : '#757575' }}>
              {active() ? 'Active' : 'Inactive'}
            </span>
          </div>
        </div>
      </div>

      <Show when={showDetails()}>
        <div style={{ 'margin-bottom': '16px' }}>
          <h4 style={{ margin: '0 0 8px 0' }}>
            Recent Requests (last {maxDisplay})
          </h4>

          <Show
            when={recentRequests().length > 0}
            fallback={<div style={emptyStyle}>No requests captured yet</div>}
          >
            <div style={requestListStyle}>
              <For each={recentRequests()}>
                {(request) => (
                  <div style={requestItemStyle}>
                    <div style={requestHeaderStyle}>
                      <span style={methodBadgeStyle(request.method)}>
                        {request.method}
                      </span>
                      <span style={{ 'font-size': '12px', color: '#757575' }}>
                        {new Date(request.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <div style={urlStyle}>{request.url}</div>
                  </div>
                )}
              </For>
            </div>
          </Show>
        </div>
      </Show>

      <Show when={interceptedData().length > 0}>
        <div>
          <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center', 'margin-bottom': '8px' }}>
            <h4 style={{ margin: 0 }}>Intercepted Data</h4>
            <button
              onClick={() => setShowDataDetails(!showDataDetails())}
              style={toggleButtonStyle}
            >
              {showDataDetails() ? 'Hide' : 'Show'}
            </button>
          </div>

          <Show when={showDataDetails()}>
            <div style={dataListStyle}>
              <For each={recentData()}>
                {(data, index) => (
                  <details style={dataItemStyle}>
                    <summary style={{ cursor: 'pointer', 'font-weight': 'bold' }}>
                      Data #{interceptedData().length - recentData().length + index() + 1}
                    </summary>
                    <pre style={preStyle}>
                      {JSON.stringify(data, null, 2)}
                    </pre>
                  </details>
                )}
              </For>
            </div>
          </Show>
        </div>
      </Show>
    </div>
  )
}

// Styles
const startButtonStyle = {
  padding: '6px 12px',
  'background-color': '#4caf50',
  color: 'white',
  border: 'none',
  'border-radius': '4px',
  cursor: 'pointer',
  'font-size': '14px',
}

const stopButtonStyle = {
  padding: '6px 12px',
  'background-color': '#ff9800',
  color: 'white',
  border: 'none',
  'border-radius': '4px',
  cursor: 'pointer',
  'font-size': '14px',
}

const clearButtonStyle = {
  padding: '6px 12px',
  'background-color': '#d32f2f',
  color: 'white',
  border: 'none',
  'border-radius': '4px',
  cursor: 'pointer',
  'font-size': '14px',
}

const toggleButtonStyle = {
  padding: '6px 12px',
  'background-color': '#757575',
  color: 'white',
  border: 'none',
  'border-radius': '4px',
  cursor: 'pointer',
  'font-size': '14px',
}

const statsStyle = {
  display: 'flex',
  gap: '16px',
  padding: '12px',
  'background-color': '#f5f5f5',
  'border-radius': '4px',
  'font-size': '14px',
}

const requestListStyle = {
  'max-height': '300px',
  'overflow-y': 'auto',
  border: '1px solid #e0e0e0',
  'border-radius': '4px',
}

const requestItemStyle = {
  padding: '12px',
  'border-bottom': '1px solid #e0e0e0',
  'background-color': 'white',
}

const requestHeaderStyle = {
  display: 'flex',
  'justify-content': 'space-between',
  'align-items': 'center',
  'margin-bottom': '8px',
}

const methodBadgeStyle = (method: string) => ({
  display: 'inline-block',
  padding: '2px 8px',
  'background-color': method === 'GET' ? '#2196f3' : method === 'POST' ? '#4caf50' : '#ff9800',
  color: 'white',
  'border-radius': '12px',
  'font-size': '12px',
  'font-weight': 'bold',
})

const urlStyle = {
  'font-size': '13px',
  'word-break': 'break-all',
  color: '#424242',
}

const emptyStyle = {
  padding: '24px',
  'text-align': 'center',
  color: '#9e9e9e',
  'font-style': 'italic',
  border: '1px dashed #e0e0e0',
  'border-radius': '4px',
}

const dataListStyle = {
  'max-height': '400px',
  'overflow-y': 'auto',
  border: '1px solid #e0e0e0',
  'border-radius': '4px',
  'background-color': 'white',
}

const dataItemStyle = {
  padding: '12px',
  'border-bottom': '1px solid #e0e0e0',
}

const preStyle = {
  'margin-top': '8px',
  'background-color': '#f5f5f5',
  padding: '12px',
  'border-radius': '4px',
  'font-size': '12px',
  overflow: 'auto',
  'max-height': '200px',
}
