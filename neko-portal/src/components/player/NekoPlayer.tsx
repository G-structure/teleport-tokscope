/**
 * NekoPlayer - Main WebRTC remote desktop player
 *
 * Integrates all player components:
 * - VideoElement: Video stream rendering
 * - VideoOverlay: Input capture (keyboard, mouse, touch)
 * - EmotesLayer: Animated emotes
 * - PlayOverlay: User interaction prompts
 * - Controls: Top control bar
 * - ControlBar: Bottom control bar with video controls
 *
 * This is the primary component that users will embed to display the Neko remote desktop.
 */
import { Component, createSignal, onMount } from 'solid-js'
import { useVideoStore } from '../../stores'

// Player components
import { VideoElement } from './VideoElement'
import { VideoOverlay } from './VideoOverlay'
import { EmotesLayer } from './EmotesLayer'
import { PlayOverlay } from './PlayOverlay'

// Control components
import { Controls } from '../controls/Controls'
import { ControlBar } from '../controls/ControlBar'

export interface NekoPlayerProps {
  class?: string
  style?: string | Record<string, string>
  showControls?: boolean
  showControlBar?: boolean
}

export const NekoPlayer: Component<NekoPlayerProps> = (props) => {
  let containerRef: HTMLDivElement | undefined

  const video = useVideoStore()
  const [controlsVisible, setControlsVisible] = createSignal(true)
  const [hideControlsTimeout, setHideControlsTimeout] = createSignal<number | undefined>(undefined)

  // Show controls by default, or based on prop
  const showControls = props.showControls !== false
  const showControlBar = props.showControlBar !== false

  /**
   * Auto-hide controls after inactivity
   */
  const handleMouseMove = () => {
    setControlsVisible(true)

    // Clear existing timeout
    const timeout = hideControlsTimeout()
    if (timeout) {
      clearTimeout(timeout)
    }

    // Set new timeout to hide controls after 3 seconds of inactivity
    const newTimeout = window.setTimeout(() => {
      setControlsVisible(false)
    }, 3000)

    setHideControlsTimeout(newTimeout)
  }

  /**
   * Show controls when mouse enters
   */
  const handleMouseEnter = () => {
    setControlsVisible(true)
  }

  /**
   * Keep controls visible when hovering over them
   */
  const handleMouseLeave = () => {
    // Don't immediately hide - let the timeout handle it
  }

  return (
    <div
      ref={containerRef}
      class={`neko-player ${props.class || ''}`}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        'background-color': '#000',
        overflow: 'hidden',
        ...(typeof props.style === 'object' ? props.style : {}),
      }}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Video element - the actual media stream */}
      <VideoElement
        style={{
          width: '100%',
          height: '100%',
          'object-fit': 'contain',
          display: 'block',
        }}
      />

      {/* Input overlay - captures keyboard, mouse, touch */}
      <VideoOverlay />

      {/* Emotes layer - animated emote overlays */}
      <EmotesLayer />

      {/* Play/unmute overlays - user interaction prompts */}
      <PlayOverlay />

      {/* Controls - top control bar (connection, control request, resolution) */}
      {showControls && (
        <Controls
          style={{
            opacity: controlsVisible() ? 1 : 0,
            transition: 'opacity 0.3s ease',
          }}
        />
      )}

      {/* Control bar - bottom control bar (play, volume, fullscreen) */}
      {showControlBar && (
        <ControlBar
          containerRef={containerRef}
          style={{
            opacity: controlsVisible() ? 1 : 0,
            transition: 'opacity 0.3s ease',
          }}
        />
      )}

      <style>{`
        .neko-player {
          /* Prevent text selection during interaction */
          user-select: none;
          -webkit-user-select: none;
          -moz-user-select: none;
          -ms-user-select: none;
        }

        /* Ensure video fills container while maintaining aspect ratio */
        .neko-player video {
          max-width: 100%;
          max-height: 100%;
        }

        /* Fullscreen styles */
        .neko-player:fullscreen {
          width: 100vw;
          height: 100vh;
        }

        .neko-player:-webkit-full-screen {
          width: 100vw;
          height: 100vh;
        }

        .neko-player:-moz-full-screen {
          width: 100vw;
          height: 100vh;
        }
      `}</style>
    </div>
  )
}
