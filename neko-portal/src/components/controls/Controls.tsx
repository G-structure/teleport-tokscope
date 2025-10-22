/**
 * Controls - Top control bar
 *
 * Main control bar with:
 * - Control request/release button
 * - Resolution picker
 * - Connection status indicator
 * - Admin controls (if user is admin)
 */
import { Component, Show } from 'solid-js'
import {
  useRemoteStore,
  useConnectionStore,
  useNekoClient,
  useUserStore,
} from '../../stores'
import { ResolutionPicker } from './ResolutionPicker'

export interface ControlsProps {
  class?: string
  style?: Record<string, string | number>
}

export const Controls: Component<ControlsProps> = (props) => {
  const client = useNekoClient()
  const remote = useRemoteStore()
  const connection = useConnectionStore()
  const user = useUserStore()

  /**
   * Request or release control
   */
  const handleControlToggle = () => {
    if (remote.controlling()) {
      client.sendMessage('control/release')
    } else {
      client.sendMessage('control/request')
    }
  }

  /**
   * Toggle admin lock on control
   */
  const handleAdminLock = () => {
    if (connection.state.locked['control']) {
      client.sendMessage('admin/unlock', { resource: 'control' })
    } else {
      client.sendMessage('admin/lock', { resource: 'control' })
    }
  }

  /**
   * Check if current user is admin
   */
  const isAdmin = () => {
    const currentUser = user.getMember(user.state.id)
    return currentUser?.admin || false
  }

  return (
    <div
      class={`neko-controls ${props.class || ''}`}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        padding: '16px',
        background: 'linear-gradient(to bottom, rgba(0, 0, 0, 0.7), transparent)',
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'space-between',
        gap: '12px',
        'z-index': 100,
        'pointer-events': 'none',
        ...(props.style || {}),
      }}
    >
      {/* Left side - Control status and button */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: '12px',
          'pointer-events': 'auto',
        }}
      >
        {/* Connection status indicator */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
            padding: '6px 12px',
            'background-color': 'rgba(0, 0, 0, 0.7)',
            'border-radius': '4px',
            color: 'white',
            'font-size': '14px',
          }}
        >
          <div
            style={{
              width: '8px',
              height: '8px',
              'border-radius': '50%',
              'background-color': connection.state.connected ? '#4caf50' : '#f44336',
            }}
          />
          <span>{connection.state.connected ? 'Connected' : 'Disconnected'}</span>
        </div>

        {/* Control button */}
        <Show when={connection.state.connected}>
          <button
            onClick={handleControlToggle}
            disabled={connection.state.locked['control'] && !remote.controlling()}
            style={{
              padding: '8px 16px',
              'background-color': remote.controlling()
                ? 'rgba(76, 175, 80, 0.8)'
                : 'rgba(0, 0, 0, 0.7)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              'border-radius': '4px',
              color: 'white',
              cursor: 'pointer',
              'font-size': '14px',
              transition: 'all 0.2s',
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
            }}
            title={
              connection.state.locked['control'] && !remote.controlling()
                ? 'Control is locked'
                : remote.controlling()
                ? 'Release control'
                : 'Request control'
            }
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M20 9V7c0-1.1-.9-2-2-2h-3c0-1.66-1.34-3-3-3S9 3.34 9 5H6c-1.1 0-2 .9-2 2v2c-1.66 0-3 1.34-3 3s1.34 3 3 3v4c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2v-4c1.66 0 3-1.34 3-3s-1.34-3-3-3zM7.5 11.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5S9.83 13 9 13s-1.5-.67-1.5-1.5zM16 17H8v-2h8v2zm-1-4c-.83 0-1.5-.67-1.5-1.5S14.17 10 15 10s1.5.67 1.5 1.5S15.83 13 15 13z" />
            </svg>
            <span>{remote.controlling() ? 'Release Control' : 'Request Control'}</span>
          </button>
        </Show>
      </div>

      {/* Right side - Settings and controls */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: '12px',
          'pointer-events': 'auto',
        }}
      >
        {/* Resolution picker */}
        <Show when={connection.state.connected}>
          <ResolutionPicker />
        </Show>

        {/* Admin lock button */}
        <Show when={isAdmin() && connection.state.connected}>
          <button
            onClick={handleAdminLock}
            style={{
              padding: '8px',
              'background-color': connection.state.locked['control']
                ? 'rgba(244, 67, 54, 0.8)'
                : 'rgba(0, 0, 0, 0.7)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              'border-radius': '4px',
              color: 'white',
              cursor: 'pointer',
              transition: 'background-color 0.2s',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
            }}
            title={
              connection.state.locked['control'] ? 'Unlock control' : 'Lock control'
            }
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              {connection.state.locked['control'] ? (
                <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
              ) : (
                <path d="M12 17c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm6-9h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6h1.9c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm0 12H6V10h12v10z" />
              )}
            </svg>
          </button>
        </Show>
      </div>

      <style>{`
        .neko-controls button:hover:not(:disabled) {
          opacity: 0.9;
          transform: translateY(-1px);
        }

        .neko-controls button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  )
}
