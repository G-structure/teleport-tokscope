/**
 * Neko Portal Theme System - Type Definitions
 *
 * Complete type definitions for the theme system using CSS custom properties.
 * All theme values are converted to CSS variables at runtime.
 */

/**
 * Color palette for text elements
 */
export interface TextColors {
  normal: string        // Primary text color
  muted: string         // Secondary/muted text
  link: string          // Link colors
  linkHover: string     // Link hover state
  error: string         // Error messages
  success: string       // Success messages
  warning: string       // Warning messages
}

/**
 * Background colors for various surfaces
 */
export interface BackgroundColors {
  primary: string       // Main background
  secondary: string     // Secondary surfaces (cards, panels)
  tertiary: string      // Tertiary surfaces (hover states)
  overlay: string       // Modal overlays with transparency
  disabled: string      // Disabled state background
}

/**
 * Accent colors for interactive elements
 */
export interface AccentColors {
  primary: string       // Primary brand color
  primaryHover: string  // Primary hover state
  error: string         // Error/destructive actions
  errorHover: string    // Error hover state
  success: string       // Success states
  warning: string       // Warning states
  info: string          // Informational elements
}

/**
 * Border colors
 */
export interface BorderColors {
  normal: string        // Standard borders
  hover: string         // Hover state borders
  focus: string         // Focus state borders
  error: string         // Error state borders
}

/**
 * Complete color scheme
 */
export interface ThemeColors {
  text: TextColors
  background: BackgroundColors
  accent: AccentColors
  border: BorderColors
}

/**
 * Menu dimensions
 */
export interface MenuDimensions {
  height: number        // Top menu height in pixels
}

/**
 * Sidebar dimensions
 */
export interface SidebarDimensions {
  width: number         // Sidebar width in pixels
}

/**
 * Control bar dimensions
 */
export interface ControlBarDimensions {
  height: number        // Control bar height in pixels
}

/**
 * Complete dimension scheme
 */
export interface ThemeDimensions {
  menu: MenuDimensions
  sidebar: SidebarDimensions
  controlBar: ControlBarDimensions
}

/**
 * Font size scale
 */
export interface FontSizes {
  xs: string            // Extra small (10px)
  sm: string            // Small (12px)
  base: string          // Base (14px)
  md: string            // Medium (16px)
  lg: string            // Large (18px)
  xl: string            // Extra large (20px)
  '2xl': string         // 2x Extra large (24px)
}

/**
 * Font weight scale
 */
export interface FontWeights {
  normal: number        // Normal weight (400)
  medium: number        // Medium weight (500)
  semibold: number      // Semibold weight (600)
  bold: number          // Bold weight (700)
}

/**
 * Typography settings
 */
export interface ThemeTypography {
  fontFamily: string
  fontSize: FontSizes
  fontWeight: FontWeights
  lineHeight: {
    tight: number
    normal: number
    relaxed: number
  }
}

/**
 * Border radius scale
 */
export interface ThemeBorderRadius {
  none: string          // 0
  sm: string            // 2px
  base: string          // 4px
  md: string            // 6px
  lg: string            // 8px
  xl: string            // 12px
  '2xl': string         // 16px
  full: string          // 9999px (circles)
}

/**
 * Shadow definitions
 */
export interface ThemeShadows {
  sm: string            // Small shadow
  base: string          // Base shadow
  md: string            // Medium shadow
  lg: string            // Large shadow
  xl: string            // Extra large shadow
}

/**
 * Transition settings
 */
export interface ThemeTransitions {
  fast: string          // 150ms
  base: string          // 200ms
  slow: string          // 300ms
}

/**
 * Z-index layers
 */
export interface ThemeZIndex {
  base: number          // 0
  dropdown: number      // 1000
  sticky: number        // 1100
  overlay: number       // 1200
  modal: number         // 1300
  popover: number       // 1400
  tooltip: number       // 1500
}

/**
 * Complete theme definition
 */
export interface NekoTheme {
  colors: ThemeColors
  dimensions: ThemeDimensions
  typography: ThemeTypography
  borderRadius: ThemeBorderRadius
  shadows: ThemeShadows
  transitions: ThemeTransitions
  zIndex: ThemeZIndex
}

/**
 * Flat CSS variable map (for runtime application)
 * Keys are CSS variable names without -- prefix
 * Values are CSS values as strings
 */
export type ThemeCSSVars = Record<string, string>

/**
 * Theme mode type
 */
export type ThemeMode = 'light' | 'dark'
