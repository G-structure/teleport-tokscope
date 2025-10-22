/**
 * Chat Store - Manages chat messages and emotes
 */
import { createStore } from 'solid-js/store'

export interface ChatMessage {
  id: string
  content: string
  created: Date
  type: 'text' | 'event'
}

export interface Emote {
  type: string
}

export interface ChatState {
  history: ChatMessage[]
  emotes: Record<string, Emote>
  texts: number
}

const initialState: ChatState = {
  history: [],
  emotes: {},
  texts: 0,
}

/**
 * Generate random ID for emotes
 */
function makeid(length: number): string {
  let result = ''
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  const charactersLength = characters.length
  for (let i = 0; i < length; i++) {
    result += characters.charAt(Math.floor(Math.random() * charactersLength))
  }
  return result
}

export function createChatStore() {
  const [state, setState] = createStore<ChatState>({ ...initialState })

  // Actions
  const actions = {
    addMessage(message: ChatMessage) {
      if (message.type === 'text') {
        setState('texts', state.texts + 1)
      }
      setState('history', [...state.history, message])
    },

    newMessage(message: ChatMessage) {
      // Could play sound here if settings allow
      actions.addMessage(message)
    },

    addEmote(id: string, emote: Emote) {
      setState('emotes', id, emote)
    },

    newEmote(emote: Emote) {
      // Skip if document is hidden or emotes are disabled
      if (document.visibilityState === 'hidden') {
        return
      }

      const id = makeid(10)
      actions.addEmote(id, emote)
    },

    delEmote(id: string) {
      setState('emotes', (emotes) => {
        const newEmotes = { ...emotes }
        delete newEmotes[id]
        return newEmotes
      })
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

export type ChatStore = ReturnType<typeof createChatStore>
