/**
 * Simple Browser Dashboard - Browser-Compatible Version
 *
 * This version runs entirely in the browser and communicates with
 * the Node.js dev server (dev-server.js) for Playwright operations.
 *
 * Start the backend first:
 *   node src/examples/dev-server.js
 *
 * Then run the frontend:
 *   npm run dev
 */

import { Component, createSignal, Show } from 'solid-js'
import { createBrowserClient } from './browser-client'

export const SimpleDashboard: Component = () => {
  const [connected, setConnected] = createSignal(false)
  const [urlInput, setUrlInput] = createSignal('')
  const [currentUrl, setCurrentUrl] = createSignal('')
  const [interceptedCount, setInterceptedCount] = createSignal(0)
  const [pageStructure, setPageStructure] = createSignal<any>(null)
  const [error, setError] = createSignal<string | null>(null)
  const [loading, setLoading] = createSignal(false)

  const client = createBrowserClient()

  const handleConnect = async () => {
    try {
      setLoading(true)
      setError(null)
      await client.connect()
      setConnected(true)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleDisconnect = async () => {
    try {
      setLoading(true)
      await client.disconnect()
      setConnected(false)
      setCurrentUrl('')
      setPageStructure(null)
      setInterceptedCount(0)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleNavigate = async () => {
    try {
      setLoading(true)
      setError(null)
      const url = urlInput()
      await client.navigate(url)
      setCurrentUrl(url)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleAnalyze = async () => {
    try {
      setLoading(true)
      setError(null)
      const structure = await client.analyzePage()
      setPageStructure(structure)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleRefreshData = async () => {
    try {
      const data = await client.getInterceptedData()
      setInterceptedCount(data.length)
    } catch (err: any) {
      setError(err.message)
    }
  }

  return (
    <div style={{ display: 'flex', 'flex-direction': 'column', height: '100vh' }}>
      {/* Header */}
      <header
        style={{
          padding: '16px',
          'background-color': '#1976d2',
          color: 'white',
        }}
      >
        <h1 style={{ margin: 0 }}>Neko Portal CDP - Simple Dashboard</h1>
        <p style={{ margin: '4px 0 0 0', opacity: 0.9 }}>
          Browser-compatible version (uses dev server at http://localhost:3001)
        </p>
      </header>

      {/* Main Content */}
      <main style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Left Sidebar - Controls */}
        <aside
          style={{
            width: '400px',
            'border-right': '1px solid #e0e0e0',
            overflow: 'auto',
            'background-color': '#fafafa',
            padding: '16px',
          }}
        >
          {/* Connection Controls */}
          <section style={{ 'margin-bottom': '24px' }}>
            <h3 style={{ margin: '0 0 12px 0' }}>Browser Connection</h3>

            <Show when={!connected()}>
              <button
                onClick={handleConnect}
                disabled={loading()}
                style={{
                  padding: '10px 20px',
                  'background-color': '#4caf50',
                  color: 'white',
                  border: 'none',
                  'border-radius': '4px',
                  cursor: 'pointer',
                  width: '100%',
                  'font-size': '14px',
                }}
              >
                {loading() ? 'Connecting...' : 'Connect to CDP'}
              </button>
            </Show>

            <Show when={connected()}>
              <button
                onClick={handleDisconnect}
                disabled={loading()}
                style={{
                  padding: '10px 20px',
                  'background-color': '#f44336',
                  color: 'white',
                  border: 'none',
                  'border-radius': '4px',
                  cursor: 'pointer',
                  width: '100%',
                  'font-size': '14px',
                }}
              >
                Disconnect
              </button>

              <div
                style={{
                  'margin-top': '12px',
                  padding: '8px',
                  'background-color': '#e8f5e9',
                  'border-radius': '4px',
                  'font-size': '14px',
                }}
              >
                ✅ Connected to browser
              </div>
            </Show>
          </section>

          {/* Navigation */}
          <Show when={connected()}>
            <section style={{ 'margin-bottom': '24px' }}>
              <h3 style={{ margin: '0 0 12px 0' }}>Navigation</h3>

              <input
                type="text"
                value={urlInput()}
                onInput={(e) => setUrlInput(e.currentTarget.value)}
                placeholder="Enter URL (e.g., https://github.com/login)"
                style={{
                  width: '100%',
                  padding: '8px',
                  'margin-bottom': '8px',
                  border: '1px solid #ccc',
                  'border-radius': '4px',
                  'box-sizing': 'border-box',
                }}
              />

              <button
                onClick={handleNavigate}
                disabled={!urlInput() || loading()}
                style={{
                  padding: '8px 16px',
                  'background-color': '#2196f3',
                  color: 'white',
                  border: 'none',
                  'border-radius': '4px',
                  cursor: 'pointer',
                  width: '100%',
                }}
              >
                {loading() ? 'Navigating...' : 'Go'}
              </button>
            </section>

            {/* Page Analysis */}
            <section style={{ 'margin-bottom': '24px' }}>
              <h3 style={{ margin: '0 0 12px 0' }}>Page Analysis</h3>

              <button
                onClick={handleAnalyze}
                disabled={loading()}
                style={{
                  padding: '8px 16px',
                  'background-color': '#9c27b0',
                  color: 'white',
                  border: 'none',
                  'border-radius': '4px',
                  cursor: 'pointer',
                  width: '100%',
                  'margin-bottom': '8px',
                }}
              >
                {loading() ? 'Analyzing...' : 'Analyze Page'}
              </button>

              <button
                onClick={handleRefreshData}
                style={{
                  padding: '8px 16px',
                  'background-color': '#ff9800',
                  color: 'white',
                  border: 'none',
                  'border-radius': '4px',
                  cursor: 'pointer',
                  width: '100%',
                }}
              >
                Refresh Intercepted Data
              </button>
            </section>
          </Show>

          {/* Error Display */}
          <Show when={error()}>
            <div
              style={{
                padding: '12px',
                'background-color': '#ffebee',
                color: '#c62828',
                'border-radius': '4px',
                'margin-bottom': '16px',
              }}
            >
              <strong>Error:</strong> {error()}
            </div>
          </Show>
        </aside>

        {/* Right Panel - Information */}
        <section
          style={{
            flex: 1,
            padding: '16px',
            overflow: 'auto',
          }}
        >
          <Show when={!connected()}>
            <div
              style={{
                padding: '24px',
                'text-align': 'center',
                'background-color': '#fff3e0',
                'border-radius': '4px',
              }}
            >
              <p style={{ 'font-size': '16px', margin: 0 }}>
                👈 Click "Connect to CDP" to start
              </p>
              <p style={{ 'font-size': '14px', color: '#666', 'margin-top': '8px' }}>
                Make sure the dev server is running:<br />
                <code>node src/examples/dev-server.js</code>
              </p>
            </div>
          </Show>

          <Show when={connected()}>
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}>
              {/* Current Page */}
              <Show when={currentUrl()}>
                <div
                  style={{
                    padding: '16px',
                    'background-color': 'white',
                    border: '1px solid #e0e0e0',
                    'border-radius': '4px',
                  }}
                >
                  <h3 style={{ margin: '0 0 8px 0' }}>Current Page</h3>
                  <div style={{ 'font-family': 'monospace', 'word-break': 'break-all' }}>
                    {currentUrl()}
                  </div>
                </div>
              </Show>

              {/* Intercepted Data */}
              <div
                style={{
                  padding: '16px',
                  'background-color': '#e8f5e9',
                  border: '1px solid #c5e1a5',
                  'border-radius': '4px',
                }}
              >
                <h3 style={{ margin: '0 0 8px 0' }}>Network Data</h3>
                <p style={{ margin: 0 }}>
                  <strong>{interceptedCount()}</strong> API responses captured
                </p>
              </div>

              {/* Page Structure */}
              <Show when={pageStructure()}>
                <div
                  style={{
                    padding: '16px',
                    'background-color': '#e3f2fd',
                    border: '1px solid #90caf9',
                    'border-radius': '4px',
                  }}
                >
                  <h3 style={{ margin: '0 0 8px 0' }}>Page Structure</h3>

                  <Show when={pageStructure()?.semantic}>
                    <div style={{ 'margin-bottom': '12px' }}>
                      <strong>Page Type:</strong>{' '}
                      <span
                        style={{
                          padding: '4px 12px',
                          'background-color': 'white',
                          'border-radius': '12px',
                          'font-size': '14px',
                        }}
                      >
                        {pageStructure()!.semantic.pageType}
                      </span>
                    </div>

                    <div style={{ display: 'grid', 'grid-template-columns': 'repeat(2, 1fr)', gap: '8px' }}>
                      <div>
                        <strong>Has Login:</strong> {pageStructure()!.semantic.hasLogin ? '✅' : '❌'}
                      </div>
                      <div>
                        <strong>Has Search:</strong> {pageStructure()!.semantic.hasSearch ? '✅' : '❌'}
                      </div>
                      <div>
                        <strong>Forms:</strong> {pageStructure()!.forms?.length || 0}
                      </div>
                      <div>
                        <strong>Buttons:</strong> {pageStructure()!.buttons?.length || 0}
                      </div>
                    </div>
                  </Show>

                  <Show when={pageStructure()?.semantic?.aiInsights}>
                    <div style={{ 'margin-top': '12px', 'padding-top': '12px', 'border-top': '1px solid #90caf9' }}>
                      <strong>AI Intent:</strong>
                      <div style={{ 'margin-top': '4px', 'font-size': '14px' }}>
                        {pageStructure()!.semantic.aiInsights.intent}
                      </div>
                    </div>
                  </Show>
                </div>
              </Show>

              {/* Instructions */}
              <div
                style={{
                  padding: '16px',
                  'background-color': '#f5f5f5',
                  border: '1px solid #e0e0e0',
                  'border-radius': '4px',
                }}
              >
                <h3 style={{ margin: '0 0 8px 0' }}>Next Steps</h3>
                <ul style={{ margin: 0, 'padding-left': '20px', 'line-height': '1.6' }}>
                  <li>Enter a URL and click "Go" to navigate</li>
                  <li>Click "Analyze Page" to see page structure</li>
                  <li>Watch the Neko viewer at <a href="http://localhost:8080" target="_blank">http://localhost:8080</a></li>
                  <li>Try navigating to a login page (e.g., github.com/login)</li>
                </ul>
              </div>
            </div>
          </Show>
        </section>
      </main>
    </div>
  )
}

export default SimpleDashboard
