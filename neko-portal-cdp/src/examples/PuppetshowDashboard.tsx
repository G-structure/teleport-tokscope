/**
 * Puppetshow Dashboard - Complete CDP + Neko integration example
 *
 * Demonstrates:
 * - Side-by-side Neko viewer (WebRTC) + CDP controls (Playwright)
 * - Network interception
 * - Browser automation
 * - Health monitoring
 *
 * Usage:
 * ```tsx
 * import { PuppetshowDashboard } from '@teleport/neko-portal-cdp/examples'
 *
 * function App() {
 *   return <PuppetshowDashboard />
 * }
 * ```
 */
import { Component } from 'solid-js'
import { BrowserController } from '../components/BrowserController'
import { NetworkMonitor } from '../components/NetworkMonitor'
import { CDPHealthMonitor } from '../components/CDPHealthMonitor'

// Note: NekoPlayer would be imported from @teleport/neko-portal in a real app
// For this example, we'll just show the structure

export const PuppetshowDashboard: Component = () => {
  return (
    <div class="puppetshow-dashboard" style={{ display: 'flex', 'flex-direction': 'column', height: '100vh' }}>
      {/* Header */}
      <header
        style={{
          padding: '16px',
          'background-color': '#1976d2',
          color: 'white',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
        }}
      >
        <div>
          <h1 style={{ margin: 0, 'font-size': '24px' }}>🎭 Puppetshow</h1>
          <p style={{ margin: '4px 0 0 0', 'font-size': '14px', opacity: 0.9 }}>
            CDP-Powered Browser Automation with Visual Debugging
          </p>
        </div>
        <CDPHealthMonitor cdpUrl="http://localhost:9223" showDetails={false} />
      </header>

      {/* Main Content */}
      <main style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Left Sidebar - CDP Controls */}
        <aside
          style={{
            width: '400px',
            'border-right': '1px solid #e0e0e0',
            overflow: 'auto',
            'background-color': '#f5f5f5',
          }}
        >
          <BrowserController
            options={{
              cdpUrl: 'http://localhost:9223',
              autoConnect: true,
            }}
          />

          <NetworkMonitor
            options={{
              cdpUrl: 'http://localhost:9223',
            }}
            filter={{
              // Example: Only capture API requests
              urlPattern: /api\//,
            }}
          />
        </aside>

        {/* Right Panel - Neko Viewer */}
        <section
          style={{
            flex: 1,
            display: 'flex',
            'flex-direction': 'column',
            'background-color': '#000',
          }}
        >
          <div
            style={{
              padding: '16px',
              'background-color': '#263238',
              color: 'white',
            }}
          >
            <h2 style={{ margin: 0, 'font-size': '16px' }}>Live Browser View (Neko WebRTC)</h2>
            <p style={{ margin: '4px 0 0 0', 'font-size': '12px', opacity: 0.7 }}>
              Watch automation in real-time at http://localhost:8080
            </p>
          </div>

          <div style={{ flex: 1, position: 'relative' }}>
            {/*
              In a real application, you would render NekoPlayer here:

              import { NekoPlayer } from '@teleport/neko-portal'

              <NekoPlayer />
            */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                height: '100%',
                color: '#757575',
                'flex-direction': 'column',
                gap: '16px',
              }}
            >
              <div style={{ 'font-size': '48px' }}>🎬</div>
              <div>
                <p style={{ margin: 0, 'font-size': '18px', 'font-weight': 'bold' }}>
                  Neko Player Placeholder
                </p>
                <p style={{ margin: '8px 0 0 0', 'font-size': '14px' }}>
                  Import NekoPlayer from @teleport/neko-portal to see live browser view
                </p>
              </div>
              <div
                style={{
                  padding: '12px 16px',
                  'background-color': '#263238',
                  'border-radius': '4px',
                  'font-family': 'monospace',
                  'font-size': '12px',
                  color: '#4caf50',
                }}
              >
                import {'{ NekoPlayer }'} from '@teleport/neko-portal'
              </div>
            </div>
          </div>
        </section>
      </main>

      <style>{`
        .puppetshow-dashboard * {
          box-sizing: border-box;
        }
      `}</style>
    </div>
  )
}

export default PuppetshowDashboard
