/**
 * Video Store - Manages video stream, resolution, volume, and playback state
 */
import { createStore } from 'solid-js/store'
import { createMemo } from 'solid-js'
import { ScreenConfigurations, ScreenResolution } from '../core/protocol/types'

export interface VideoState {
  index: number
  tracks: MediaStreamTrack[]
  streams: MediaStream[]
  configurations: ScreenResolution[]
  width: number
  height: number
  rate: number
  horizontal: number
  vertical: number
  volume: number
  muted: boolean
  playing: boolean
  playable: boolean
}

const initialState: VideoState = {
  index: -1,
  tracks: [],
  streams: [],
  configurations: [],
  width: 1280,
  height: 720,
  rate: 30,
  horizontal: 16,
  vertical: 9,
  volume: 100,
  muted: false,
  playing: false,
  playable: false,
}

/**
 * Calculate aspect ratio using GCD
 */
function calculateAspectRatio(width: number, height: number): { horizontal: number; vertical: number } {
  if ((height === 0 && width === 0) || (height === 0 && width !== 0) || (height !== 0 && width === 0)) {
    return { horizontal: 16, vertical: 9 }
  }

  if (height === width) {
    return { horizontal: 1, vertical: 1 }
  }

  let dividend = width
  let divisor = height
  let gcd = -1

  if (height > width) {
    dividend = height
    divisor = width
  }

  while (gcd === -1) {
    const remainder = dividend % divisor
    if (remainder === 0) {
      gcd = divisor
    } else {
      dividend = divisor
      divisor = remainder
    }
  }

  return {
    horizontal: width / gcd,
    vertical: height / gcd,
  }
}

export function createVideoStore() {
  const [state, setState] = createStore<VideoState>({ ...initialState })

  // Getters (computed values)
  const stream = createMemo(() => state.streams[state.index])
  const track = createMemo(() => state.tracks[state.index])
  const resolution = createMemo(() => ({ w: state.width, h: state.height }))

  // Actions
  const actions = {
    play() {
      if (state.playable) {
        setState('playing', true)
      }
    },

    pause() {
      if (state.playable) {
        setState('playing', false)
      }
    },

    togglePlay() {
      if (state.playable) {
        setState('playing', !state.playing)
      }
    },

    setMuted(muted: boolean) {
      setState('muted', muted)
      localStorage.setItem('neko-muted', JSON.stringify(muted))
    },

    toggleMute() {
      const newMuted = !state.muted
      setState('muted', newMuted)
      localStorage.setItem('neko-muted', JSON.stringify(newMuted))
    },

    setPlayable(playable: boolean) {
      if (!playable && state.playing) {
        setState('playing', false)
      }
      setState('playable', playable)
    },

    setResolution({ width, height, rate }: { width: number; height: number; rate: number }) {
      const aspectRatio = calculateAspectRatio(width, height)
      setState({
        width,
        height,
        rate,
        horizontal: aspectRatio.horizontal,
        vertical: aspectRatio.vertical,
      })
    },

    setConfigurations(configurations: ScreenConfigurations) {
      const data: ScreenResolution[] = []

      for (const key of Object.keys(configurations)) {
        const { width, height, rates } = configurations[key]!
        if (width >= 600 && height >= 300) {
          for (const rateKey of Object.keys(rates)) {
            const rate = rates[rateKey]!
            if (rate === 30 || rate === 60) {
              data.push({ width, height, rate })
            }
          }
        }
      }

      const sorted = data.sort((a, b) => {
        if (b.width === a.width && b.height === a.height) {
          return b.rate - a.rate
        } else if (b.width === a.width) {
          return b.height - a.height
        }
        return b.width - a.width
      })

      setState('configurations', sorted)
    },

    setVolume(volume: number) {
      setState('volume', volume)
      localStorage.setItem('neko-volume', JSON.stringify(volume))
    },

    setStream(index: number) {
      setState('index', index)
    },

    addTrack(track: MediaStreamTrack, stream: MediaStream) {
      setState('tracks', [...state.tracks, track])
      setState('streams', [...state.streams, stream])
    },

    delTrack(index: number) {
      setState('streams', state.streams.filter((_, i) => i !== index))
      setState('tracks', state.tracks.filter((_, i) => i !== index))
    },

    reset() {
      setState({ ...initialState })
    },
  }

  // Initialize from localStorage
  const savedVolume = localStorage.getItem('neko-volume')
  if (savedVolume) {
    try {
      setState('volume', JSON.parse(savedVolume))
    } catch {}
  }

  const savedMuted = localStorage.getItem('neko-muted')
  if (savedMuted) {
    try {
      setState('muted', JSON.parse(savedMuted))
    } catch {}
  }

  return {
    state,
    stream,
    track,
    resolution,
    ...actions,
  }
}

export type VideoStore = ReturnType<typeof createVideoStore>
