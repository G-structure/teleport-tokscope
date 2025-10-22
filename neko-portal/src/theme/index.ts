/**
 * Neko Portal Theme System - Public Exports
 *
 * Centralized exports for the theme system.
 */

// Types
export type {
  NekoTheme,
  ThemeCSSVars,
  ThemeMode,
  ThemeColors,
  TextColors,
  BackgroundColors,
  AccentColors,
  BorderColors,
  ThemeDimensions,
  MenuDimensions,
  SidebarDimensions,
  ControlBarDimensions,
  ThemeTypography,
  FontSizes,
  FontWeights,
  ThemeBorderRadius,
  ThemeShadows,
  ThemeTransitions,
  ThemeZIndex,
} from './types'

// Default themes
export { defaultTheme, lightTheme } from './default-theme'

// Theme provider and hook
export { ThemeProvider, useTheme, type ThemeProviderProps, type ThemeContextValue } from './ThemeProvider'

// Utility functions
export {
  themeToVars,
  applyTheme,
  removeTheme,
  cssVar,
  cssVarWithFallback,
  getThemeVar,
} from './utils'
