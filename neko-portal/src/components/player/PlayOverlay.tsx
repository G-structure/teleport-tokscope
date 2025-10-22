/**
 * PlayOverlay - User interaction prompts for video playback
 *
 * Displays overlays when user interaction is needed:
 * - Click to play (when video is paused/blocked by autoplay policy)
 * - Click to unmute (when video is muted)
 */
import { Component, Show } from 'solid-js'
import { useVideoStore } from '../../stores'

export interface PlayOverlayProps {
  class?: string
}

export const PlayOverlay: Component<PlayOverlayProps> = (props) => {
  const video = useVideoStore()

  /**
   * Handle click on play overlay
   */
  const handlePlayClick = () => {
    video.play()
  }

  /**
   * Handle click on unmute overlay
   */
  const handleUnmuteClick = () => {
    video.setMuted(false)
    video.play()
  }

  return (
    <>
      {/* Play overlay - shown when video is playable but not playing */}
      <Show when={video.state.playable && !video.state.playing}>
        <div
          class={`neko-play-overlay ${props.class || ''}`}
          onClick={handlePlayClick}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'background-color': 'rgba(0, 0, 0, 0.7)',
            cursor: 'pointer',
            'z-index': 10,
          }}
        >
          <div
            style={{
              display: 'flex',
              'flex-direction': 'column',
              'align-items': 'center',
              gap: '1rem',
              color: 'white',
            }}
          >
            <div
              style={{
                width: '80px',
                height: '80px',
                'border-radius': '50%',
                'background-color': 'rgba(255, 255, 255, 0.2)',
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                transition: 'background-color 0.2s',
              }}
              classList={{
                'hover-bright': true,
              }}
            >
              {/* Play icon */}
              <svg
                width="32"
                height="32"
                viewBox="0 0 24 24"
                fill="white"
                style={{ 'margin-left': '4px' }}
              >
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
            <div style={{ 'font-size': '1.2rem', 'font-weight': '500' }}>Click to play</div>
          </div>
        </div>
      </Show>

      {/* Unmute overlay - shown when video is playing but muted */}
      <Show when={video.state.playing && video.state.muted}>
        <div
          class={`neko-unmute-overlay ${props.class || ''}`}
          onClick={handleUnmuteClick}
          style={{
            position: 'absolute',
            bottom: '20px',
            right: '20px',
            padding: '12px 20px',
            'background-color': 'rgba(0, 0, 0, 0.8)',
            'border-radius': '8px',
            cursor: 'pointer',
            'z-index': 10,
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
            color: 'white',
            'font-size': '14px',
            transition: 'background-color 0.2s',
          }}
        >
          {/* Mute icon */}
          <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
            <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
          </svg>
          <span>Click to unmute</span>
        </div>
      </Show>

      <style>{`
        .hover-bright:hover {
          background-color: rgba(255, 255, 255, 0.3) !important;
        }
        .neko-unmute-overlay:hover {
          background-color: rgba(0, 0, 0, 0.9) !important;
        }
      `}</style>
    </>
  )
}
