/**
 * Remote Store - Manages control/hosting state and keyboard modifiers
 */
import { createStore } from 'solid-js/store'
import { createMemo } from 'solid-js'
import { Member } from '../core/protocol/types'

export interface RemoteState {
  id: string
  clipboard: string
  locked: boolean
  implicitHosting: boolean
  fileTransfer: boolean
  keyboardModifierState: number
}

const initialState: RemoteState = {
  id: '',
  clipboard: '',
  locked: false,
  implicitHosting: true,
  fileTransfer: true,
  keyboardModifierState: -1,
}

/**
 * Calculate keyboard modifier state bitmask
 */
function keyboardModifierState(capsLock: boolean, numLock: boolean, scrollLock: boolean): number {
  return Number(capsLock) + 2 * Number(numLock) + 4 * Number(scrollLock)
}

export function createRemoteStore(getUserId: () => string, getMember: (id: string) => Member | undefined) {
  const [state, setState] = createStore<RemoteState>({ ...initialState })

  // Computed values
  const controlling = createMemo(() => getUserId() === state.id)

  const hosting = createMemo(() => getUserId() === state.id || state.implicitHosting)

  const hosted = createMemo(() => state.id !== '' || state.implicitHosting)

  const host = createMemo(() => {
    const member = getMember(state.id)
    if (member) return member
    if (state.implicitHosting) {
      const currentUserId = getUserId()
      return getMember(currentUserId)
    }
    return null
  })

  // Actions
  const actions = {
    setHost(host: string | Member) {
      if (typeof host === 'string') {
        setState('id', host)
      } else {
        setState('id', host.id)
      }
    },

    setClipboard(clipboard: string) {
      setState('clipboard', clipboard)
    },

    setKeyboardModifierState(modifiers: { capsLock: boolean; numLock: boolean; scrollLock: boolean }) {
      const modifierState = keyboardModifierState(modifiers.capsLock, modifiers.numLock, modifiers.scrollLock)
      setState('keyboardModifierState', modifierState)
    },

    setLocked(locked: boolean) {
      setState('locked', locked)
    },

    setImplicitHosting(val: boolean) {
      setState('implicitHosting', val)
    },

    setFileTransfer(val: boolean) {
      setState('fileTransfer', val)
    },

    reset() {
      setState({
        id: '',
        clipboard: '',
        locked: false,
      })
    },
  }

  return {
    state,
    controlling,
    hosting,
    hosted,
    host,
    ...actions,
  }
}

export type RemoteStore = ReturnType<typeof createRemoteStore>
