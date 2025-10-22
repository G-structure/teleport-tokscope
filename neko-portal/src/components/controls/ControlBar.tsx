/**
 * ControlBar - Bottom control bar
 *
 * Video player controls:
 * - Play/pause button
 * - Volume control
 * - Fullscreen button
 * - Picture-in-Picture button
 */
import { Component, Show, createSignal, onCleanup } from 'solid-js'
import { useVideoStore } from '../../stores'
import { VolumeControl } from './VolumeControl'

export interface ControlBarProps {
  class?: string
  containerRef?: HTMLElement
  style?: Record<string, string | number>
}

export const ControlBar: Component<ControlBarProps> = (props) => {
  const video = useVideoStore()

  const [isFullscreen, setIsFullscreen] = createSignal(false)
  const [isPiPSupported, setIsPiPSupported] = createSignal(false)
  const [isPiPActive, setIsPiPActive] = createSignal(false)

  /**
   * Toggle play/pause
   */
  const handlePlayPause = () => {
    video.togglePlay()
  }

  /**
   * Toggle fullscreen
   */
  const handleFullscreen = async () => {
    if (!props.containerRef) return

    try {
      if (!document.fullscreenElement) {
        await props.containerRef.requestFullscreen()
        setIsFullscreen(true)
      } else {
        await document.exitFullscreen()
        setIsFullscreen(false)
      }
    } catch (err) {
      console.error('Fullscreen error:', err)
    }
  }

  /**
   * Toggle Picture-in-Picture
   */
  const handlePiP = async () => {
    // Find the video element from the video store's stream
    const videoElement = document.querySelector('video')
    if (!videoElement) return

    try {
      if (!document.pictureInPictureElement) {
        await videoElement.requestPictureInPicture()
        setIsPiPActive(true)
      } else {
        await document.exitPictureInPicture()
        setIsPiPActive(false)
      }
    } catch (err) {
      console.error('Picture-in-Picture error:', err)
    }
  }

  /**
   * Check PiP support on mount
   */
  if ('pictureInPictureEnabled' in document) {
    setIsPiPSupported(document.pictureInPictureEnabled)
  }

  /**
   * Listen for fullscreen changes
   */
  const handleFullscreenChange = () => {
    setIsFullscreen(!!document.fullscreenElement)
  }

  document.addEventListener('fullscreenchange', handleFullscreenChange)

  onCleanup(() => {
    document.removeEventListener('fullscreenchange', handleFullscreenChange)
  })

  return (
    <div
      class={`neko-control-bar ${props.class || ''}`}
      style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: '16px',
        background: 'linear-gradient(to top, rgba(0, 0, 0, 0.7), transparent)',
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'space-between',
        gap: '12px',
        'z-index': 100,
        'pointer-events': 'none',
        ...(props.style || {}),
      }}
    >
      {/* Left side - Play/Pause */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: '12px',
          'pointer-events': 'auto',
        }}
      >
        <button
          onClick={handlePlayPause}
          disabled={!video.state.playable}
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
          title={video.state.playing ? 'Pause' : 'Play'}
        >
          {video.state.playing ? (
            <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
            </svg>
          ) : (
            <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>
      </div>

      {/* Right side - Volume, PiP, Fullscreen */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: '12px',
          'pointer-events': 'auto',
        }}
      >
        {/* Volume control */}
        <VolumeControl />

        {/* Picture-in-Picture button */}
        <Show when={isPiPSupported()}>
          <button
            onClick={handlePiP}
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
              opacity: isPiPActive() ? 1 : 0.8,
            }}
            title={isPiPActive() ? 'Exit Picture-in-Picture' : 'Picture-in-Picture'}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <path d="M19 7h-8v6h8V7zm2-4H3c-1.1 0-2 .9-2 2v14c0 1.1.9 1.98 2 1.98h18c1.1 0 2-.88 2-1.98V5c0-1.1-.9-2-2-2zm0 16.01H3V4.98h18v14.03z" />
            </svg>
          </button>
        </Show>

        {/* Fullscreen button */}
        <button
          onClick={handleFullscreen}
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
          title={isFullscreen() ? 'Exit Fullscreen' : 'Fullscreen'}
        >
          {isFullscreen() ? (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z" />
            </svg>
          ) : (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z" />
            </svg>
          )}
        </button>
      </div>

      <style>{`
        .neko-control-bar button:hover:not(:disabled) {
          background-color: rgba(255, 255, 255, 0.1);
        }

        .neko-control-bar button:disabled {
          opacity: 0.3;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  )
}
