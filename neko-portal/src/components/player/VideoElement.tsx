/**
 * VideoElement - Core video player with lifecycle management
 *
 * Manages:
 * - MediaStream binding to <video> element
 * - Autoplay with muted fallback
 * - Volume and mute state sync (bi-directional)
 * - Playable state detection
 */
import { Component, createEffect, onCleanup, onMount } from 'solid-js'
import { useVideoStore } from '../../stores'

export interface VideoElementProps {
  class?: string
  style?: string | Record<string, string>
}

export const VideoElement: Component<VideoElementProps> = (props) => {
  let videoRef: HTMLVideoElement | undefined

  const video = useVideoStore()

  // Effect: Bind stream to video element
  createEffect(() => {
    const currentStream = video.stream()
    if (!videoRef || !currentStream) return

    if ('srcObject' in videoRef) {
      videoRef.srcObject = currentStream
    } else {
      // Legacy browsers (fallback)
      // @ts-ignore
      videoRef.src = window.URL.createObjectURL(currentStream)
    }
  })

  // Effect: Sync playing state to video element
  createEffect(async () => {
    if (!videoRef) return

    const playing = video.state.playing
    const playable = video.state.playable

    if (playing && playable && videoRef.paused) {
      // Try to play
      try {
        await videoRef.play()
      } catch (err: any) {
        console.warn('Autoplay blocked, trying with muted audio:', err.message)

        // Autoplay blocked - retry with muted audio
        if (!videoRef.muted) {
          try {
            video.setMuted(true)
            videoRef.muted = true
            await videoRef.play()
          } catch (err2: any) {
            console.error('Failed to play even when muted:', err2.message)
            video.pause()
          }
        } else {
          // Already muted and still failed
          video.pause()
        }
      }
    }

    if (!playing && !videoRef.paused) {
      videoRef.pause()
    }
  })

  // Effect: Sync volume from store to video element
  createEffect(() => {
    if (!videoRef) return

    const volumePercent = video.state.volume
    const volumeDecimal = volumePercent / 100

    if (videoRef.volume !== volumeDecimal) {
      videoRef.volume = volumeDecimal
    }
  })

  // Effect: Sync mute from store to video element
  createEffect(() => {
    if (!videoRef) return

    const muted = video.state.muted
    if (videoRef.muted !== muted) {
      videoRef.muted = muted
    }
  })

  // Setup video element event listeners
  onMount(() => {
    if (!videoRef) return

    // Video can play through (buffered enough to play to end)
    const handleCanPlayThrough = () => {
      video.setPlayable(true)

      // Auto-play if enabled in settings
      // The autoplay setting would come from settings store, but we'll start simple
      video.play()
    }

    // Bi-directional sync: when user changes volume via browser controls
    const handleVolumeChange = () => {
      if (!videoRef) return
      video.setMuted(videoRef.muted)
      video.setVolume(videoRef.volume * 100)
    }

    // Playback error handling
    const handleError = (e: Event) => {
      console.error('Video playback error:', e)
      video.setPlayable(false)
    }

    // Waiting for data
    const handleWaiting = () => {
      console.log('Video waiting for data...')
    }

    // Playing
    const handlePlaying = () => {
      console.log('Video playing')
    }

    // Attach event listeners
    videoRef.addEventListener('canplaythrough', handleCanPlayThrough)
    videoRef.addEventListener('volumechange', handleVolumeChange)
    videoRef.addEventListener('error', handleError)
    videoRef.addEventListener('waiting', handleWaiting)
    videoRef.addEventListener('playing', handlePlaying)

    // Cleanup
    onCleanup(() => {
      if (!videoRef) return
      videoRef.removeEventListener('canplaythrough', handleCanPlayThrough)
      videoRef.removeEventListener('volumechange', handleVolumeChange)
      videoRef.removeEventListener('error', handleError)
      videoRef.removeEventListener('waiting', handleWaiting)
      videoRef.removeEventListener('playing', handlePlaying)
    })
  })

  return (
    <video
      ref={videoRef}
      class={props.class}
      style={props.style}
      autoplay={false} // We handle autoplay manually for better control
      playsinline // Important for mobile
    />
  )
}
