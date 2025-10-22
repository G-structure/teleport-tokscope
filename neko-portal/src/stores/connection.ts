/**
 * Connection Store - Manages WebSocket connection state
 */
import { createStore } from 'solid-js/store'

export interface ConnectionState {
  connected: boolean
  connecting: boolean
  locked: Record<string, boolean>
}

const initialState: ConnectionState = {
  connected: false,
  connecting: false,
  locked: {},
}

export function createConnectionStore() {
  const [state, setState] = createStore<ConnectionState>({ ...initialState })

  // Actions
  const actions = {
    setConnected(connected: boolean) {
      setState({
        connected,
        connecting: false,
      })
    },

    setConnecting() {
      setState({
        connected: false,
        connecting: true,
      })
    },

    setLocked(resource: string) {
      setState('locked', resource, true)
    },

    setUnlocked(resource: string) {
      setState('locked', resource, false)
    },

    reset() {
      setState({ ...initialState })
    },
  }

  return {
    state,
    ...actions,
  }
}

export type ConnectionStore = ReturnType<typeof createConnectionStore>
