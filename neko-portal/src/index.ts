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

// Theme exports
export {
  ThemeProvider,
  useTheme,
  defaultTheme,
  lightTheme,
  themeToVars,
  applyTheme,
  removeTheme,
  cssVar,
  cssVarWithFallback,
  getThemeVar,
} from './theme'

export type {
  NekoTheme,
  ThemeCSSVars,
  ThemeMode,
  ThemeColors,
  ThemeDimensions,
  ThemeTypography,
  ThemeProviderProps,
  ThemeContextValue,
} from './theme'

// Component exports
export * from './components'
