/**
 * VolumeControl - Volume slider and mute button
 *
 * Features:
 * - Mute/unmute toggle button
 * - Volume slider (0-100%)
 * - Visual feedback of current volume
 */
import { Component, createSignal, Show } from 'solid-js'
import { useVideoStore } from '../../stores'

export interface VolumeControlProps {
  class?: string
}

export const VolumeControl: Component<VolumeControlProps> = (props) => {
  const video = useVideoStore()
  const [showSlider, setShowSlider] = createSignal(false)

  /**
   * Toggle mute
   */
  const handleMuteToggle = () => {
    video.toggleMute()
  }

  /**
   * Handle volume slider change
   */
  const handleVolumeChange = (e: InputEvent) => {
    const target = e.target as HTMLInputElement
    video.setVolume(parseInt(target.value, 10))
  }

  /**
   * Get volume icon based on current volume and mute state
   */
  const getVolumeIcon = () => {
    if (video.state.muted || video.state.volume === 0) {
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
          <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
        </svg>
      )
    } else if (video.state.volume < 50) {
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
          <path d="M7 9v6h4l5 5V4l-5 5H7z" />
        </svg>
      )
    } else {
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
          <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
        </svg>
      )
    }
  }

  return (
    <div
      class={`neko-volume-control ${props.class || ''}`}
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: '8px',
        position: 'relative',
      }}
      onMouseEnter={() => setShowSlider(true)}
      onMouseLeave={() => setShowSlider(false)}
    >
      {/* Mute/unmute button */}
      <button
        class="neko-volume-button"
        onClick={handleMuteToggle}
        style={{
          background: 'none',
          border: 'none',
          color: 'white',
          cursor: 'pointer',
          padding: '8px',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          'border-radius': '4px',
          transition: 'background-color 0.2s',
        }}
        title={video.state.muted ? 'Unmute' : 'Mute'}
      >
        {getVolumeIcon()}
      </button>

      {/* Volume slider - shown on hover */}
      <Show when={showSlider()}>
        <div
          class="neko-volume-slider-container"
          style={{
            position: 'absolute',
            bottom: '100%',
            left: '50%',
            transform: 'translateX(-50%)',
            'margin-bottom': '8px',
            padding: '12px 8px',
            'background-color': 'rgba(0, 0, 0, 0.9)',
            'border-radius': '8px',
            'box-shadow': '0 4px 12px rgba(0, 0, 0, 0.3)',
          }}
        >
          <input
            type="range"
            min="0"
            max="100"
            value={video.state.volume}
            onInput={handleVolumeChange}
            orient="vertical"
            style={{
              width: '100px',
              height: '6px',
              '-webkit-appearance': 'none',
              appearance: 'none',
              background: `linear-gradient(to right, #1976d2 0%, #1976d2 ${video.state.volume}%, #555 ${video.state.volume}%, #555 100%)`,
              'border-radius': '3px',
              outline: 'none',
              cursor: 'pointer',
            }}
          />
          <div
            style={{
              'margin-top': '8px',
              'text-align': 'center',
              color: 'white',
              'font-size': '12px',
            }}
          >
            {video.state.volume}%
          </div>
        </div>
      </Show>

      <style>{`
        .neko-volume-button:hover {
          background-color: rgba(255, 255, 255, 0.1);
        }

        input[type='range']::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: #1976d2;
          cursor: pointer;
        }

        input[type='range']::-moz-range-thumb {
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: #1976d2;
          cursor: pointer;
          border: none;
        }
      `}</style>
    </div>
  )
}
