/**
 * Neko Portal Theme System - Utility Functions
 *
 * Helper functions for working with themes and CSS variables.
 */

import type { NekoTheme, ThemeCSSVars } from './types'

/**
 * Convert a nested theme object to flat CSS variable map
 *
 * @example
 * themeToVars({
 *   colors: { text: { normal: '#fff' } }
 * })
 * // Returns: { 'text-normal': '#fff' }
 */
export function themeToVars(theme: NekoTheme): ThemeCSSVars {
  const vars: ThemeCSSVars = {}

  // Helper to flatten nested objects
  const flatten = (obj: any, prefix = ''): void => {
    for (const [key, value] of Object.entries(obj)) {
      const varName = prefix ? `${prefix}-${kebabCase(key)}` : kebabCase(key)

      if (value && typeof value === 'object' && !Array.isArray(value)) {
        // Recurse into nested objects
        flatten(value, varName)
      } else {
        // Leaf node - convert to string
        vars[varName] = String(value)
      }
    }
  }

  // Flatten the theme
  flatten(theme)

  return vars
}

/**
 * Convert camelCase to kebab-case
 */
function kebabCase(str: string): string {
  return str
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/([0-9])([a-zA-Z])/g, '$1-$2')
    .toLowerCase()
}

/**
 * Apply theme CSS variables to the DOM
 *
 * @param vars - Flat CSS variable map
 * @param element - Target element (defaults to document.documentElement)
 */
export function applyTheme(vars: ThemeCSSVars, element: HTMLElement = document.documentElement): void {
  for (const [key, value] of Object.entries(vars)) {
    element.style.setProperty(`--neko-${key}`, value)
  }
}

/**
 * Get CSS variable reference for use in inline styles
 *
 * @param varName - Variable name without prefix (e.g., 'text-normal')
 * @returns CSS var() reference (e.g., 'var(--neko-text-normal)')
 *
 * @example
 * <div style={{ color: cssVar('text-normal') }} />
 */
export function cssVar(varName: string): string {
  return `var(--neko-${varName})`
}

/**
 * Get CSS variable reference with fallback
 *
 * @param varName - Variable name without prefix
 * @param fallback - Fallback value if variable is not defined
 * @returns CSS var() reference with fallback
 *
 * @example
 * <div style={{ color: cssVarWithFallback('text-normal', '#fff') }} />
 */
export function cssVarWithFallback(varName: string, fallback: string): string {
  return `var(--neko-${varName}, ${fallback})`
}

/**
 * Remove theme CSS variables from the DOM
 *
 * @param vars - Flat CSS variable map (keys only)
 * @param element - Target element (defaults to document.documentElement)
 */
export function removeTheme(vars: ThemeCSSVars, element: HTMLElement = document.documentElement): void {
  for (const key of Object.keys(vars)) {
    element.style.removeProperty(`--neko-${key}`)
  }
}

/**
 * Get current value of a CSS variable
 *
 * @param varName - Variable name without prefix
 * @param element - Target element (defaults to document.documentElement)
 * @returns Current value or empty string if not found
 */
export function getThemeVar(varName: string, element: HTMLElement = document.documentElement): string {
  return getComputedStyle(element).getPropertyValue(`--neko-${varName}`).trim()
}
