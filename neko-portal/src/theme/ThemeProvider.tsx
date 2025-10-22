/**
 * Neko Portal Theme System - Theme Provider
 *
 * SolidJS context provider for theme management.
 * Applies CSS variables to the DOM and provides theme switching.
 */

import { createContext, useContext, createSignal, onMount, onCleanup, type ParentComponent } from 'solid-js'
import type { NekoTheme, ThemeCSSVars, ThemeMode } from './types'
import { defaultTheme, lightTheme } from './default-theme'
import { themeToVars, applyTheme, removeTheme } from './utils'

/**
 * Theme context value
 */
export interface ThemeContextValue {
  theme: () => NekoTheme
  mode: () => ThemeMode
  vars: () => ThemeCSSVars
  setTheme: (theme: NekoTheme) => void
  setMode: (mode: ThemeMode) => void
  toggleMode: () => void
}

/**
 * Theme context (undefined if not provided)
 */
const ThemeContext = createContext<ThemeContextValue>()

/**
 * Theme provider props
 */
export interface ThemeProviderProps {
  /**
   * Initial theme (defaults to defaultTheme)
   */
  theme?: NekoTheme

  /**
   * Initial mode (defaults to 'dark')
   */
  mode?: ThemeMode

  /**
   * Whether to persist mode to localStorage
   */
  persistMode?: boolean

  /**
   * localStorage key for mode persistence
   */
  storageKey?: string
}

/**
 * Theme provider component
 *
 * Wraps the application and provides theme context to all children.
 *
 * @example
 * <ThemeProvider>
 *   <App />
 * </ThemeProvider>
 */
export const ThemeProvider: ParentComponent<ThemeProviderProps> = (props) => {
  // Initialize mode from localStorage or props
  const getInitialMode = (): ThemeMode => {
    if (props.persistMode !== false) {
      const stored = localStorage.getItem(props.storageKey || 'neko-theme-mode')
      if (stored === 'light' || stored === 'dark') {
        return stored
      }
    }
    return props.mode || 'dark'
  }

  const [mode, setModeSignal] = createSignal<ThemeMode>(getInitialMode())
  const [theme, setThemeSignal] = createSignal<NekoTheme>(props.theme || defaultTheme)
  const [vars, setVars] = createSignal<ThemeCSSVars>({})

  /**
   * Set theme mode (light/dark)
   */
  const setMode = (newMode: ThemeMode): void => {
    setModeSignal(newMode)

    // Persist to localStorage
    if (props.persistMode !== false) {
      localStorage.setItem(props.storageKey || 'neko-theme-mode', newMode)
    }

    // Update theme based on mode
    const newTheme = newMode === 'dark' ? defaultTheme : lightTheme
    setThemeSignal(newTheme)
  }

  /**
   * Toggle between light and dark mode
   */
  const toggleMode = (): void => {
    setMode(mode() === 'dark' ? 'light' : 'dark')
  }

  /**
   * Set custom theme
   */
  const setTheme = (newTheme: NekoTheme): void => {
    setThemeSignal(newTheme)
  }

  // Apply theme on mount and when theme changes
  onMount(() => {
    const currentVars = themeToVars(theme())
    setVars(currentVars)
    applyTheme(currentVars)
  })

  // Update theme when it changes
  const updateTheme = () => {
    const currentTheme = theme()
    const oldVars = vars()
    const newVars = themeToVars(currentTheme)

    // Remove old variables
    if (Object.keys(oldVars).length > 0) {
      removeTheme(oldVars)
    }

    // Apply new variables
    applyTheme(newVars)
    setVars(newVars)
  }

  // Watch for theme changes
  let themeEffect: any
  onMount(() => {
    themeEffect = () => {
      theme() // Track theme signal
      updateTheme()
    }
    themeEffect()
  })

  // Cleanup on unmount
  onCleanup(() => {
    removeTheme(vars())
  })

  const value: ThemeContextValue = {
    theme,
    mode,
    vars,
    setTheme,
    setMode,
    toggleMode,
  }

  return <ThemeContext.Provider value={value}>{props.children}</ThemeContext.Provider>
}

/**
 * Hook to access theme context
 *
 * @throws Error if used outside ThemeProvider
 *
 * @example
 * const { theme, setMode, toggleMode } = useTheme()
 */
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}
