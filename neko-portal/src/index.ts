/**
 * Neko Portal - SolidJS WebRTC Remote Desktop Client
 *
 * A complete remote desktop viewing solution with multi-browser dashboard support.
 */

// Core exports (framework-agnostic)
export * from './core'

// Store exports (SolidJS)
export {
  NekoProvider,
  useNeko,
  useNekoClient,
  useVideoStore,
  useRemoteStore,
  useConnectionStore,
  useUserStore,
  useChatStore,
  useSettingsStore,
  useFilesStore,
} from './stores'

export type {
  NekoStores,
  VideoStore,
  RemoteStore,
  ConnectionStore,
  UserStore,
  ChatStore,
  SettingsStore,
  FilesStore,
  ChatMessage,
} from './stores'

// Component exports (will be added in Phase 3)
// export * from './components'
