/**
 * ResolutionPicker - Resolution selector dropdown
 *
 * Allows users to change the remote desktop resolution.
 * Displays available resolutions sorted by size and refresh rate.
 */
import { Component, createSignal, Show, For } from 'solid-js'
import { useVideoStore, useNekoClient, useConnectionStore } from '../../stores'

export interface ResolutionPickerProps {
  class?: string
}

export const ResolutionPicker: Component<ResolutionPickerProps> = (props) => {
  const video = useVideoStore()
  const client = useNekoClient()
  const connection = useConnectionStore()

  const [showDropdown, setShowDropdown] = createSignal(false)

  /**
   * Get current resolution as display string
   */
  const getCurrentResolution = () => {
    const { width, height, rate } = video.state
    return `${width}x${height}@${rate}Hz`
  }

  /**
   * Handle resolution change
   */
  const handleResolutionChange = (width: number, height: number, rate: number) => {
    client.sendMessage('screen/set', { width, height, rate })
    setShowDropdown(false)
  }

  /**
   * Check if a resolution is currently active
   */
  const isActiveResolution = (width: number, height: number, rate: number) => {
    return (
      video.state.width === width && video.state.height === height && video.state.rate === rate
    )
  }

  /**
   * Toggle dropdown visibility
   */
  const toggleDropdown = () => {
    setShowDropdown(!showDropdown())
  }

  /**
   * Close dropdown when clicking outside
   */
  const handleClickOutside = (e: MouseEvent) => {
    if (showDropdown()) {
      setShowDropdown(false)
    }
  }

  return (
    <div
      class={`neko-resolution-picker ${props.class || ''}`}
      style={{
        position: 'relative',
        display: 'inline-block',
      }}
    >
      {/* Button to toggle dropdown */}
      <button
        class="neko-resolution-button"
        onClick={toggleDropdown}
        style={{
          background: 'rgba(0, 0, 0, 0.7)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          color: 'white',
          padding: '8px 12px',
          'border-radius': '4px',
          cursor: 'pointer',
          display: 'flex',
          'align-items': 'center',
          gap: '8px',
          'font-size': '14px',
          transition: 'background-color 0.2s',
        }}
        disabled={connection.state.locked['screen']}
        title={connection.state.locked['screen'] ? 'Screen resolution is locked' : 'Change resolution'}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <path d="M21 3H3c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h5v2h8v-2h5c1.1 0 1.99-.9 1.99-2L23 5c0-1.1-.9-2-2-2zm0 14H3V5h18v12z" />
        </svg>
        <span>{getCurrentResolution()}</span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="currentColor"
          style={{
            transform: showDropdown() ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s',
          }}
        >
          <path d="M7 10l5 5 5-5z" />
        </svg>
      </button>

      {/* Dropdown menu */}
      <Show when={showDropdown() && !connection.state.locked['screen']}>
        <div
          class="neko-resolution-dropdown"
          style={{
            position: 'absolute',
            top: '100%',
            right: 0,
            'margin-top': '4px',
            'background-color': 'rgba(0, 0, 0, 0.95)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            'border-radius': '4px',
            'min-width': '200px',
            'max-height': '300px',
            'overflow-y': 'auto',
            'box-shadow': '0 4px 12px rgba(0, 0, 0, 0.5)',
            'z-index': 1000,
          }}
        >
          <For each={video.state.configurations}>
            {(config) => (
              <button
                class="neko-resolution-option"
                onClick={() => handleResolutionChange(config.width, config.height, config.rate)}
                style={{
                  width: '100%',
                  padding: '10px 16px',
                  background: isActiveResolution(config.width, config.height, config.rate)
                    ? 'rgba(25, 118, 210, 0.3)'
                    : 'transparent',
                  border: 'none',
                  color: 'white',
                  'text-align': 'left',
                  cursor: 'pointer',
                  'font-size': '14px',
                  transition: 'background-color 0.2s',
                  display: 'flex',
                  'justify-content': 'space-between',
                  'align-items': 'center',
                }}
              >
                <span>
                  {config.width}x{config.height}
                </span>
                <span style={{ opacity: 0.7 }}>{config.rate}Hz</span>
              </button>
            )}
          </For>

          <Show when={video.state.configurations.length === 0}>
            <div
              style={{
                padding: '16px',
                color: 'rgba(255, 255, 255, 0.5)',
                'text-align': 'center',
                'font-size': '14px',
              }}
            >
              No resolutions available
            </div>
          </Show>
        </div>
      </Show>

      <style>{`
        .neko-resolution-button:hover:not(:disabled) {
          background-color: rgba(0, 0, 0, 0.85);
        }

        .neko-resolution-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .neko-resolution-option:hover {
          background-color: rgba(255, 255, 255, 0.1) !important;
        }

        .neko-resolution-dropdown::-webkit-scrollbar {
          width: 8px;
        }

        .neko-resolution-dropdown::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.05);
        }

        .neko-resolution-dropdown::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.2);
          border-radius: 4px;
        }

        .neko-resolution-dropdown::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.3);
        }
      `}</style>
    </div>
  )
}
