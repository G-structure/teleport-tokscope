/**
 * Neko Portal Theme System - Default Theme
 *
 * Default dark theme matching the official Neko Vue client.
 * Values extracted from the original client's CSS.
 */

import type { NekoTheme } from './types'

/**
 * Default dark theme
 */
export const defaultTheme: NekoTheme = {
  colors: {
    text: {
      normal: '#ffffff',
      muted: '#cccccc',
      link: '#4a9eff',
      linkHover: '#6bb0ff',
      error: '#ff6b6b',
      success: '#51cf66',
      warning: '#ffd93d',
    },
    background: {
      primary: '#1a1a1a',
      secondary: '#2a2a2a',
      tertiary: '#3a3a3a',
      overlay: 'rgba(0, 0, 0, 0.8)',
      disabled: '#404040',
    },
    accent: {
      primary: '#4a9eff',
      primaryHover: '#6bb0ff',
      error: '#ff6b6b',
      errorHover: '#ff8787',
      success: '#51cf66',
      warning: '#ffd93d',
      info: '#74c0fc',
    },
    border: {
      normal: '#404040',
      hover: '#606060',
      focus: '#4a9eff',
      error: '#ff6b6b',
    },
  },

  dimensions: {
    menu: {
      height: 50,
    },
    sidebar: {
      width: 400,
    },
    controlBar: {
      height: 50,
    },
  },

  typography: {
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    fontSize: {
      xs: '10px',
      sm: '12px',
      base: '14px',
      md: '16px',
      lg: '18px',
      xl: '20px',
      '2xl': '24px',
    },
    fontWeight: {
      normal: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    },
    lineHeight: {
      tight: 1.25,
      normal: 1.5,
      relaxed: 1.75,
    },
  },

  borderRadius: {
    none: '0',
    sm: '2px',
    base: '4px',
    md: '6px',
    lg: '8px',
    xl: '12px',
    '2xl': '16px',
    full: '9999px',
  },

  shadows: {
    sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    base: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
    md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
    xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
  },

  transitions: {
    fast: '150ms ease-in-out',
    base: '200ms ease-in-out',
    slow: '300ms ease-in-out',
  },

  zIndex: {
    base: 0,
    dropdown: 1000,
    sticky: 1100,
    overlay: 1200,
    modal: 1300,
    popover: 1400,
    tooltip: 1500,
  },
}

/**
 * Light theme variant (optional, for future use)
 */
export const lightTheme: NekoTheme = {
  ...defaultTheme,
  colors: {
    text: {
      normal: '#1a1a1a',
      muted: '#666666',
      link: '#0066cc',
      linkHover: '#0052a3',
      error: '#d32f2f',
      success: '#388e3c',
      warning: '#f57c00',
    },
    background: {
      primary: '#ffffff',
      secondary: '#f5f5f5',
      tertiary: '#e0e0e0',
      overlay: 'rgba(0, 0, 0, 0.5)',
      disabled: '#d0d0d0',
    },
    accent: {
      primary: '#0066cc',
      primaryHover: '#0052a3',
      error: '#d32f2f',
      errorHover: '#b71c1c',
      success: '#388e3c',
      warning: '#f57c00',
      info: '#0288d1',
    },
    border: {
      normal: '#d0d0d0',
      hover: '#b0b0b0',
      focus: '#0066cc',
      error: '#d32f2f',
    },
  },
}
