/**
 * Store Composition and Context Provider
 *
 * Creates all stores and wires them up to the NekoClient via callbacks.
 * Provides a SolidJS context for accessing stores throughout the component tree.
 */
import { createContext, useContext, ParentComponent, JSX, createComponent } from 'solid-js'
import { NekoClient } from '../core/client/NekoClient'

import { createVideoStore, VideoStore } from './video'
import { createRemoteStore, RemoteStore } from './remote'
import { createConnectionStore, ConnectionStore } from './connection'
import { createUserStore, UserStore } from './user'
import { createChatStore, ChatStore, ChatMessage } from './chat'
import { createSettingsStore, SettingsStore } from './settings'
import { createFilesStore, FilesStore } from './files'

export interface NekoStores {
  video: VideoStore
  remote: RemoteStore
  connection: ConnectionStore
  user: UserStore
  chat: ChatStore
  settings: SettingsStore
  files: FilesStore
  client: NekoClient
}

const NekoContext = createContext<NekoStores>()

export interface NekoProviderProps {
  children: JSX.Element
}

/**
 * Creates all stores and wires them to NekoClient callbacks
 */
function createStores(): NekoStores {
  // Create stores
  const connection = createConnectionStore()
  const user = createUserStore()
  const video = createVideoStore()
  const remote = createRemoteStore(
    () => user.state.id,
    (id) => user.getMember(id)
  )
  const chat = createChatStore()
  const settings = createSettingsStore()
  const files = createFilesStore()

  // Create client with store callbacks
  const client = new NekoClient({
    // Connection lifecycle
    onConnecting: () => {
      connection.setConnecting()
    },

    onConnected: (sessionId) => {
      user.setMember(sessionId)
      connection.setConnected(true)

      chat.newMessage({
        id: sessionId,
        content: 'Connected',
        type: 'event',
        created: new Date(),
      })
    },

    onDisconnected: (reason) => {
      connection.setConnected(false)
      remote.reset()
      user.reset()
      video.reset()
      chat.reset()

      console.log('Disconnected:', reason?.message)
    },

    onReconnecting: () => {
      console.log('Reconnecting...')
    },

    // Media
    onTrack: (track, stream) => {
      if (track.kind === 'video') {
        video.addTrack(track, stream)
        video.setStream(0)
      }
    },

    // System
    onSystemInit: ({ implicitHosting, locks, fileTransfer }) => {
      remote.setImplicitHosting(implicitHosting)
      remote.setFileTransfer(fileTransfer)

      // Set initial locks
      for (const resource in locks) {
        connection.setLocked(resource)
      }
    },

    onSystemDisconnect: (message) => {
      console.log('System disconnect:', message)
    },

    onSystemError: (title, message) => {
      console.error('System error:', title, message)
    },

    // Members
    onMembersList: (members) => {
      user.setMembers(members)
      chat.newMessage({
        id: user.state.id,
        content: 'Joined session',
        type: 'event',
        created: new Date(),
      })
    },

    onMemberConnected: (member) => {
      user.addMember(member)

      if (member.id !== user.state.id) {
        chat.newMessage({
          id: member.id,
          content: `${member.displayname} connected`,
          type: 'event',
          created: new Date(),
        })
      }
    },

    onMemberDisconnected: (memberId) => {
      const member = user.getMember(memberId)
      if (member) {
        chat.newMessage({
          id: member.id,
          content: `${member.displayname} disconnected`,
          type: 'event',
          created: new Date(),
        })
      }
      user.delMember(memberId)
    },

    // Control
    onControlLocked: (memberId) => {
      remote.setHost(memberId)

      const member = user.getMember(memberId)
      if (member) {
        chat.newMessage({
          id: member.id,
          content: `${member.displayname} took control`,
          type: 'event',
          created: new Date(),
        })
      }
    },

    onControlReleased: (memberId) => {
      remote.reset()

      const member = user.getMember(memberId)
      if (member) {
        chat.newMessage({
          id: member.id,
          content: `${member.displayname} released control`,
          type: 'event',
          created: new Date(),
        })
      }
    },

    onControlRequest: (memberId) => {
      console.log('Control request from:', memberId)
    },

    onControlRequesting: (memberId) => {
      console.log('Control requesting:', memberId)
    },

    onControlGive: (fromId, toId) => {
      remote.setHost(toId)
      const member = user.getMember(toId)
      if (member) {
        chat.newMessage({
          id: fromId,
          content: `Gave control to ${member.displayname}`,
          type: 'event',
          created: new Date(),
        })
      }
    },

    onControlClipboard: (text) => {
      remote.setClipboard(text)
    },

    // Chat
    onChatMessage: (memberId, message) => {
      chat.newMessage({
        id: memberId,
        content: message,
        type: 'text',
        created: new Date(),
      })
    },

    onChatEmote: (_memberId, emote) => {
      chat.newEmote({ type: emote })
    },

    // Screen
    onScreenConfigurations: (configurations) => {
      video.setConfigurations(configurations)
    },

    onScreenResolution: (width, height, rate, memberId) => {
      video.setResolution({ width, height, rate })

      if (memberId) {
        const member = user.getMember(memberId)
        if (member) {
          chat.newMessage({
            id: memberId,
            content: `Changed resolution to ${width}x${height}@${rate}Hz`,
            type: 'event',
            created: new Date(),
          })
        }
      }
    },

    // Files
    onFileList: (cwd, fileList) => {
      files.setCwd(cwd)
      files.setFileList(fileList)
    },

    // Broadcast
    onBroadcastStatus: (payload) => {
      settings.broadcastStatus(payload)
    },

    // Admin events
    onAdminBan: (adminId, targetId) => {
      const target = user.getMember(targetId)
      if (target) {
        chat.newMessage({
          id: adminId,
          content: `Banned ${target.displayname}`,
          type: 'event',
          created: new Date(),
        })
      }
    },

    onAdminKick: (adminId, targetId) => {
      const target = user.getMember(targetId)
      if (target) {
        chat.newMessage({
          id: adminId,
          content: `Kicked ${target.displayname}`,
          type: 'event',
          created: new Date(),
        })
      }
    },

    onAdminMute: (adminId, targetId) => {
      user.setMuted(targetId, true)
      const target = user.getMember(targetId)
      if (target) {
        chat.newMessage({
          id: adminId,
          content: `Muted ${target.displayname}`,
          type: 'event',
          created: new Date(),
        })
      }
    },

    onAdminUnmute: (adminId, targetId) => {
      user.setMuted(targetId, false)
      const target = user.getMember(targetId)
      if (target) {
        chat.newMessage({
          id: adminId,
          content: `Unmuted ${target.displayname}`,
          type: 'event',
          created: new Date(),
        })
      }
    },

    onAdminLock: (adminId, resource) => {
      connection.setLocked(resource)
      chat.newMessage({
        id: adminId,
        content: `Locked ${resource}`,
        type: 'event',
        created: new Date(),
      })
    },

    onAdminUnlock: (adminId, resource) => {
      connection.setUnlocked(resource)
      chat.newMessage({
        id: adminId,
        content: `Unlocked ${resource}`,
        type: 'event',
        created: new Date(),
      })
    },

    onAdminControl: (adminId, targetId) => {
      remote.setHost(adminId)

      const message = targetId
        ? `Took control from ${user.getMember(targetId)?.displayname || 'unknown'}`
        : 'Took control'

      chat.newMessage({
        id: adminId,
        content: message,
        type: 'event',
        created: new Date(),
      })
    },

    onAdminRelease: (adminId, targetId) => {
      remote.reset()

      const message = targetId
        ? `Released control from ${user.getMember(targetId)?.displayname || 'unknown'}`
        : 'Released control'

      chat.newMessage({
        id: adminId,
        content: message,
        type: 'event',
        created: new Date(),
      })
    },

    onAdminGive: (adminId, targetId) => {
      remote.setHost(targetId)
      const target = user.getMember(targetId)
      if (target) {
        chat.newMessage({
          id: adminId,
          content: `Gave control to ${target.displayname}`,
          type: 'event',
          created: new Date(),
        })
      }
    },

    // Member lookup for client
    getMember: (id) => user.getMember(id),
  })

  return {
    video,
    remote,
    connection,
    user,
    chat,
    settings,
    files,
    client,
  }
}

/**
 * Provider component that creates stores and provides them via context
 */
export const NekoProvider: ParentComponent<NekoProviderProps> = (props) => {
  const stores = createStores()

  return createComponent(NekoContext.Provider, {
    value: stores,
    get children() {
      return props.children
    },
  })
}

/**
 * Hook to access Neko stores from any component
 */
export function useNeko(): NekoStores {
  const context = useContext(NekoContext)
  if (!context) {
    throw new Error('useNeko must be used within a NekoProvider')
  }
  return context
}

/**
 * Convenience hooks for individual stores
 */
export function useNekoClient() {
  return useNeko().client
}

export function useVideoStore() {
  return useNeko().video
}

export function useRemoteStore() {
  return useNeko().remote
}

export function useConnectionStore() {
  return useNeko().connection
}

export function useUserStore() {
  return useNeko().user
}

export function useChatStore() {
  return useNeko().chat
}

export function useSettingsStore() {
  return useNeko().settings
}

export function useFilesStore() {
  return useNeko().files
}

// Export types
export type { VideoStore, RemoteStore, ConnectionStore, UserStore, ChatStore, SettingsStore, FilesStore }
export type { ChatMessage }
