/**
 * MultiViewerDashboard - Multi-browser remote desktop dashboard
 *
 * Displays multiple Neko instances in a grid layout.
 * Each instance has its own independent NekoProvider context.
 *
 * Features:
 * - Grid layout (2x2, 3x3, custom)
 * - Independent connections per instance
 * - Fullscreen individual viewers
 * - Add/remove instances
 * - Connection status per instance
 */
import { Component, For, createSignal, Show } from 'solid-js'
import { DashboardInstance } from './DashboardInstance'

export interface ConnectionConfig {
  id?: string
  url: string
  password: string
  displayname: string
  name?: string // Display name for the instance (e.g., "Browser 1")
}

export interface MultiViewerDashboardProps {
  connections: ConnectionConfig[]
  gridCols?: number // Number of columns (default: 2)
  class?: string
  style?: Record<string, string | number>
}

export const MultiViewerDashboard: Component<MultiViewerDashboardProps> = (props) => {
  const [connections, setConnections] = createSignal<ConnectionConfig[]>(props.connections)
  const [fullscreenInstanceId, setFullscreenInstanceId] = createSignal<string | null>(null)

  // Default to 2 columns if not specified
  const gridCols = () => props.gridCols || 2

  /**
   * Remove a connection
   */
  const removeConnection = (id: string) => {
    setConnections(connections().filter((conn) => conn.id !== id))
  }

  /**
   * Toggle fullscreen for an instance
   */
  const toggleFullscreen = (id: string) => {
    if (fullscreenInstanceId() === id) {
      setFullscreenInstanceId(null)
    } else {
      setFullscreenInstanceId(id)
    }
  }

  /**
   * Calculate grid styles based on number of columns
   */
  const getGridStyles = () => {
    const cols = gridCols()
    return {
      display: 'grid',
      'grid-template-columns': `repeat(${cols}, 1fr)`,
      gap: '16px',
      padding: '16px',
      width: '100%',
      height: '100%',
      'background-color': '#1a1a1a',
      overflow: 'auto',
    }
  }

  return (
    <div
      class={`neko-dashboard ${props.class || ''}`}
      style={{
        ...getGridStyles(),
        ...(props.style || {}),
      }}
    >
      <For each={connections()}>
        {(config) => (
          <Show
            when={!fullscreenInstanceId() || fullscreenInstanceId() === config.id}
            fallback={null}
          >
            <div
              class="neko-dashboard-instance"
              style={{
                position: fullscreenInstanceId() === config.id ? 'fixed' : 'relative',
                top: fullscreenInstanceId() === config.id ? 0 : 'auto',
                left: fullscreenInstanceId() === config.id ? 0 : 'auto',
                width: fullscreenInstanceId() === config.id ? '100vw' : 'auto',
                height: fullscreenInstanceId() === config.id ? '100vh' : 'auto',
                'min-height': fullscreenInstanceId() === config.id ? 'auto' : '400px',
                'border-radius': fullscreenInstanceId() === config.id ? 0 : '8px',
                overflow: 'hidden',
                'background-color': '#000',
                'box-shadow': fullscreenInstanceId() === config.id
                  ? 'none'
                  : '0 4px 12px rgba(0, 0, 0, 0.3)',
                'z-index': fullscreenInstanceId() === config.id ? 1000 : 'auto',
              }}
            >
              {/* Instance header */}
              <div
                class="neko-dashboard-header"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  padding: '12px 16px',
                  'background-color': 'rgba(0, 0, 0, 0.7)',
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'space-between',
                  'z-index': 200,
                  color: 'white',
                  'font-size': '14px',
                  'font-weight': '500',
                }}
              >
                <span>{config.name || config.displayname}</span>

                <div style={{ display: 'flex', gap: '8px' }}>
                  {/* Fullscreen toggle */}
                  <button
                    onClick={() => toggleFullscreen(config.id!)}
                    style={{
                      background: 'rgba(255, 255, 255, 0.1)',
                      border: 'none',
                      color: 'white',
                      padding: '6px 12px',
                      'border-radius': '4px',
                      cursor: 'pointer',
                      'font-size': '12px',
                      transition: 'background-color 0.2s',
                    }}
                    title={
                      fullscreenInstanceId() === config.id ? 'Exit fullscreen' : 'Fullscreen'
                    }
                  >
                    {fullscreenInstanceId() === config.id ? '✕' : '⛶'}
                  </button>

                  {/* Remove instance button */}
                  <Show when={connections().length > 1}>
                    <button
                      onClick={() => removeConnection(config.id!)}
                      style={{
                        background: 'rgba(244, 67, 54, 0.8)',
                        border: 'none',
                        color: 'white',
                        padding: '6px 12px',
                        'border-radius': '4px',
                        cursor: 'pointer',
                        'font-size': '12px',
                        transition: 'background-color 0.2s',
                      }}
                      title="Remove instance"
                    >
                      Remove
                    </button>
                  </Show>
                </div>
              </div>

              {/* Neko player with independent provider and auto-connect */}
              <DashboardInstance
                config={config}
                style={{
                  width: '100%',
                  height: '100%',
                  'padding-top': '48px', // Account for header
                }}
              />
            </div>
          </Show>
        )}
      </For>

      <style>{`
        .neko-dashboard-instance {
          transition: all 0.3s ease;
        }

        .neko-dashboard-header button:hover {
          background-color: rgba(255, 255, 255, 0.2) !important;
        }
      `}</style>
    </div>
  )
}
