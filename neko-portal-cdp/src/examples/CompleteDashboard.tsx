/**
 * Complete Dashboard Example - Using Refactored SolidJS Components
 *
 * Demonstrates all refactored components working together:
 * - useBrowserSession hook (wraps BrowserSession)
 * - BrowserController component
 * - NetworkMonitor component
 * - PageAnalyzerPanel component
 *
 * This example shows the full power of the CDP core library
 * with SolidJS reactive UI.
 */

import { Component, Show } from 'solid-js'
import { useBrowserSession } from '../solidjs/hooks/useBrowserSession.js'
import { BrowserController } from '../solidjs/components/BrowserController.js'
import { NetworkMonitor } from '../solidjs/components/NetworkMonitor.js'
import { PageAnalyzerPanel } from '../solidjs/components/PageAnalyzerPanel.js'

export const CompleteDashboard: Component = () => {
  // Single session manages everything
  const session = useBrowserSession({
    cdpUrl: 'http://localhost:9223',
    autoLoad: true,
    networkFilters: [
      {
        urlPattern: /api\//,
        resourceTypes: ['xhr', 'fetch'],
        bodyParser: 'json',
      },
    ],
    enablePlugins: true,
  })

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
        <h1 style={{ margin: 0 }}>CDP Automation Dashboard</h1>
        <p style={{ margin: '4px 0 0 0', opacity: 0.9 }}>
          Powered by framework-agnostic CDP core + SolidJS adapters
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
          }}
        >
          {/* Browser Controller */}
          <BrowserController
            options={{
              cdpUrl: 'http://localhost:9223',
              autoLoad: true,
            }}
            showSessionControls={true}
          />

          {/* Network Monitor */}
          <Show when={session.connected()}>
            <div style={{ 'border-top': '1px solid #e0e0e0' }}>
              <NetworkMonitor page={session.page} maxDisplay={20} />
            </div>
          </Show>

          {/* Page Analyzer */}
          <Show when={session.connected()}>
            <div style={{ 'border-top': '1px solid #e0e0e0' }}>
              <PageAnalyzerPanel page={session.page} />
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
          <h2>Session Information</h2>

          <Show when={!session.connected()}>
            <div
              style={{
                padding: '24px',
                'text-align': 'center',
                'background-color': '#fff3e0',
                'border-radius': '4px',
              }}
            >
              <p>👈 Click "Connect to CDP" to start</p>
            </div>
          </Show>

          <Show when={session.connected()}>
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}>
              {/* Current Page */}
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
                  {session.currentUrl()}
                </div>
              </div>

              {/* Intercepted Data Count */}
              <Show when={session.interceptedData().length > 0}>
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
                    <strong>{session.interceptedData().length}</strong> API responses captured
                  </p>
                  <button
                    onClick={session.clearInterceptedData}
                    style={{
                      'margin-top': '8px',
                      padding: '6px 12px',
                      'background-color': '#4caf50',
                      color: 'white',
                      border: 'none',
                      'border-radius': '4px',
                      cursor: 'pointer',
                    }}
                  >
                    Clear Data
                  </button>
                </div>
              </Show>

              {/* Page Structure */}
              <Show when={session.pageStructure()}>
                <div
                  style={{
                    padding: '16px',
                    'background-color': '#e3f2fd',
                    border: '1px solid #90caf9',
                    'border-radius': '4px',
                  }}
                >
                  <h3 style={{ margin: '0 0 8px 0' }}>Page Structure</h3>
                  <div style={{ display: 'grid', 'grid-template-columns': 'repeat(3, 1fr)', gap: '8px' }}>
                    <div>
                      <strong>Forms:</strong> {session.pageStructure()!.forms.length}
                    </div>
                    <div>
                      <strong>Buttons:</strong> {session.pageStructure()!.buttons.length}
                    </div>
                    <div>
                      <strong>Links:</strong> {session.pageStructure()!.links.length}
                    </div>
                  </div>

                  <div style={{ 'margin-top': '8px' }}>
                    <strong>Page Type:</strong>{' '}
                    <span
                      style={{
                        padding: '2px 8px',
                        'background-color': 'white',
                        'border-radius': '12px',
                        'font-size': '12px',
                      }}
                    >
                      {session.pageStructure()!.semantic.pageType}
                    </span>
                  </div>
                </div>
              </Show>

              {/* Hovered Element */}
              <Show when={session.hoveredElement()}>
                <div
                  style={{
                    padding: '16px',
                    'background-color': '#fff3e0',
                    border: '1px solid #ffb74d',
                    'border-radius': '4px',
                  }}
                >
                  <h3 style={{ margin: '0 0 8px 0' }}>Hovered Element</h3>
                  <div>
                    <strong>Tag:</strong> {session.hoveredElement()!.tag}
                  </div>
                  <div>
                    <strong>Selector:</strong>{' '}
                    <code style={{ 'background-color': 'white', padding: '2px 4px', 'border-radius': '2px' }}>
                      {session.hoveredElement()!.selectors.css}
                    </code>
                  </div>
                  <Show when={session.hoveredElement()!.text}>
                    <div>
                      <strong>Text:</strong> {session.hoveredElement()!.text}
                    </div>
                  </Show>
                </div>
              </Show>

              {/* Usage Example */}
              <div
                style={{
                  padding: '16px',
                  'background-color': '#f5f5f5',
                  border: '1px solid #e0e0e0',
                  'border-radius': '4px',
                }}
              >
                <h3 style={{ margin: '0 0 8px 0' }}>Quick Actions</h3>
                <div style={{ display: 'flex', gap: '8px', 'flex-wrap': 'wrap' }}>
                  <button
                    onClick={() => session.analyzePage()}
                    disabled={!session.connected()}
                    style={actionButtonStyle}
                  >
                    Analyze Page
                  </button>

                  <button
                    onClick={() => session.enableHoverTracking()}
                    disabled={!session.connected()}
                    style={actionButtonStyle}
                  >
                    Enable Hover Tracking
                  </button>

                  <button
                    onClick={() => session.saveSession(`session-${Date.now()}.json`)}
                    disabled={!session.connected()}
                    style={actionButtonStyle}
                  >
                    Save Session
                  </button>
                </div>
              </div>

              {/* Core Instance Access */}
              <details
                style={{
                  padding: '16px',
                  'background-color': 'white',
                  border: '1px solid #e0e0e0',
                  'border-radius': '4px',
                }}
              >
                <summary style={{ cursor: 'pointer', 'font-weight': 'bold' }}>
                  Advanced: Direct Core Access
                </summary>

                <div style={{ 'margin-top': '12px', 'font-size': '14px' }}>
                  <p>
                    The <code>session.session</code> property gives you direct access to the
                    BrowserSession core instance for advanced operations:
                  </p>

                  <pre
                    style={{
                      'background-color': '#f5f5f5',
                      padding: '12px',
                      'border-radius': '4px',
                      overflow: 'auto',
                    }}
                  >
                    {`// Access core modules directly
session.session.page         // Playwright Page
session.session.interceptor  // NetworkInterceptor
session.session.analyzer     // PageAnalyzer
session.session.inspector    // ElementInspector
session.session.mapper       // CoordinateMapper`}
                  </pre>
                </div>
              </details>
            </div>
          </Show>
        </section>
      </main>

      <style>{`
        button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
        button:not(:disabled):hover {
          opacity: 0.9;
        }
      `}</style>
    </div>
  )
}

const actionButtonStyle = {
  padding: '8px 16px',
  'background-color': '#9c27b0',
  color: 'white',
  border: 'none',
  'border-radius': '4px',
  cursor: 'pointer',
  'font-size': '14px',
}

export default CompleteDashboard
