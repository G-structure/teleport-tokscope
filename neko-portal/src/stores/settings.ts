/**
 * Settings Store - User preferences and configuration
 */
import { createStore } from 'solid-js/store'

export interface SettingsState {
  keyboardLayout: string
  scrollSensitivity: number
  scrollInvert: boolean
  autoPlayVideo: boolean
  ignoreEmotes: boolean
  chatSound: boolean
  broadcastIsActive: boolean
  broadcastUrl: string
}

const initialState: SettingsState = {
  keyboardLayout: 'us',
  scrollSensitivity: 1,
  scrollInvert: false,
  autoPlayVideo: true,
  ignoreEmotes: false,
  chatSound: false,
  broadcastIsActive: false,
  broadcastUrl: '',
}

export function createSettingsStore() {
  const [state, setState] = createStore<SettingsState>({ ...initialState })

  // Actions
  const actions = {
    setKeyboardLayout(layout: string) {
      setState('keyboardLayout', layout)
      localStorage.setItem('neko-keyboard-layout', layout)
    },

    setScrollSensitivity(sensitivity: number) {
      setState('scrollSensitivity', sensitivity)
      localStorage.setItem('neko-scroll-sensitivity', JSON.stringify(sensitivity))
    },

    setScrollInvert(invert: boolean) {
      setState('scrollInvert', invert)
      localStorage.setItem('neko-scroll-invert', JSON.stringify(invert))
    },

    setAutoPlayVideo(autoPlay: boolean) {
      setState('autoPlayVideo', autoPlay)
      localStorage.setItem('neko-auto-play', JSON.stringify(autoPlay))
    },

    setIgnoreEmotes(ignore: boolean) {
      setState('ignoreEmotes', ignore)
      localStorage.setItem('neko-ignore-emotes', JSON.stringify(ignore))
    },

    setChatSound(sound: boolean) {
      setState('chatSound', sound)
      localStorage.setItem('neko-chat-sound', JSON.stringify(sound))
    },

    broadcastStatus(payload: { url: string; isActive: boolean }) {
      setState({
        broadcastUrl: payload.url,
        broadcastIsActive: payload.isActive,
      })
    },

    reset() {
      setState({ ...initialState })
    },
  }

  // Initialize from localStorage
  const loadSetting = (key: string, stateKey: keyof SettingsState) => {
    const value = localStorage.getItem(key)
    if (value !== null) {
      try {
        setState(stateKey, JSON.parse(value) as any)
      } catch {}
    }
  }

  loadSetting('neko-keyboard-layout', 'keyboardLayout')
  loadSetting('neko-scroll-sensitivity', 'scrollSensitivity')
  loadSetting('neko-scroll-invert', 'scrollInvert')
  loadSetting('neko-auto-play', 'autoPlayVideo')
  loadSetting('neko-ignore-emotes', 'ignoreEmotes')
  loadSetting('neko-chat-sound', 'chatSound')

  return {
    state,
    ...actions,
  }
}

export type SettingsStore = ReturnType<typeof createSettingsStore>
