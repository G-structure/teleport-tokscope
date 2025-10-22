# Neko Portal - Pragmatic Theming System Design

## Philosophy

A theming system for Neko Portal must be:
1. **Runtime-switchable** - Users can change themes without rebuilding
2. **CSS-first** - Leverage CSS custom properties for performance
3. **Type-safe** - TypeScript support for theme definitions
4. **Compatible** - Works with inline styles (current approach) and external CSS (future)
5. **Simple** - Easy to use, easy to customize
6. **SSR-friendly** - Works with server-side rendering

## Architecture Overview

```
┌─────────────────────────────────────────────┐
│           ThemeProvider (Context)           │
│  - Manages active theme                     │
│  - Injects CSS variables into DOM           │
│  - Provides theme to child components       │
└─────────────────┬───────────────────────────┘
                  │
         ┌────────┴────────┐
         │                 │
    Components        useTheme()
    (use CSS vars)    (access theme object)
```

---

## Implementation Plan

### 1. Theme Definition System

#### `src/theme/types.ts` - Type Definitions

```typescript
/**
 * Complete theme definition for Neko Portal
 */
export interface NekoTheme {
  name: string

  // Text colors
  colors: {
    text: {
      normal: string      // Primary text color
      muted: string       // Secondary/dimmed text
      link: string        // Hyperlinks
      error: string       // Error messages
      success: string     // Success messages
      warning: string     // Warning messages
    }

    // Interactive element colors
    interactive: {
      normal: string      // Default interactive elements
      hover: string       // Hover state
      active: string      // Active/pressed state
      disabled: string    // Disabled state
    }

    // Background colors
    background: {
      primary: string     // Main background
      secondary: string   // Secondary panels
      tertiary: string    // Deepest panels
      accent: string      // Accent backgrounds
      floating: string    // Modals/overlays
      hover: string       // Hover overlay (rgba)
      active: string      // Active overlay (rgba)
      selected: string    // Selected overlay (rgba)
    }

    // UI accent colors
    accent: {
      primary: string     // Primary brand color (teal)
      error: string       // Error/destructive (red)
      success: string     // Success/positive (green)
      warning: string     // Warning (yellow/orange)
      info: string        // Info (blue)
    }

    // Component-specific
    video: {
      background: string  // Video player background
      controls: string    // Control overlays
    }

    chat: {
      self: string        // Own messages
      other: string       // Other messages
      event: string       // System events
      timestamp: string   // Timestamps
    }

    members: {
      self: string        // Self indicator
      host: string        // Host highlight
      admin: string       // Admin badge
    }
  }

  // Layout dimensions
  dimensions: {
    menu: {
      height: number      // Top menu bar height (px)
    }
    controls: {
      height: number      // Bottom controls height (px)
    }
    sidebar: {
      width: number       // Sidebar width (px)
    }
    borderRadius: {
      small: number       // Small radius (px)
      medium: number      // Medium radius (px)
      large: number       // Large radius (px)
      round: number       // Fully rounded (px or %)
    }
  }

  // Typography
  typography: {
    fontFamily: string
    fontSize: {
      xs: string          // Extra small (11px)
      sm: string          // Small (12px)
      base: string        // Base (14px)
      lg: string          // Large (16px)
      xl: string          // Extra large (18px)
      '2xl': string       // 2X large (20px)
    }
    fontWeight: {
      normal: number      // 400
      medium: number      // 500
      semibold: number    // 600
      bold: number        // 700
    }
    lineHeight: {
      tight: number       // 1.25
      normal: number      // 1.5
      relaxed: number     // 1.75
    }
  }

  // Shadows and elevation
  shadows: {
    sm: string            // Small shadow
    md: string            // Medium shadow
    lg: string            // Large shadow
    xl: string            // Extra large shadow
  }

  // Animations
  animations: {
    duration: {
      fast: string        // 150ms
      normal: string      // 300ms
      slow: string        // 500ms
    }
    easing: {
      linear: string
      easeIn: string
      easeOut: string
      easeInOut: string
    }
  }
}

/**
 * Partial theme for overrides
 */
export type PartialTheme = Partial<NekoTheme>
```

---

### 2. Default Dark Theme

#### `src/theme/themes/dark.ts` - Official Neko Dark Theme

```typescript
import { NekoTheme } from '../types'

export const darkTheme: NekoTheme = {
  name: 'dark',

  colors: {
    text: {
      normal: '#dcddde',
      muted: '#72767d',
      link: '#00b0f4',
      error: '#d32f2f',
      success: '#4caf50',
      warning: '#ff9800',
    },

    interactive: {
      normal: '#b9bbbe',
      hover: '#dcddde',
      active: '#ffffff',
      disabled: '#4f545c',
    },

    background: {
      primary: '#36393f',
      secondary: '#2f3136',
      tertiary: '#202225',
      accent: '#4f545c',
      floating: '#18191c',
      hover: 'rgba(79, 84, 92, 0.16)',
      active: 'rgba(79, 84, 92, 0.24)',
      selected: 'rgba(79, 84, 92, 0.32)',
    },

    accent: {
      primary: '#19bd9c',
      error: '#d32f2f',
      success: '#4caf50',
      warning: '#ff9800',
      info: '#00b0f4',
    },

    video: {
      background: '#000000',
      controls: 'rgba(0, 0, 0, 0.7)',
    },

    chat: {
      self: 'rgba(25, 189, 156, 0.1)',
      other: 'transparent',
      event: 'rgba(255, 255, 255, 0.05)',
      timestamp: '#72767d',
    },

    members: {
      self: '#19bd9c',
      host: '#ff9800',
      admin: '#d32f2f',
    },
  },

  dimensions: {
    menu: { height: 40 },
    controls: { height: 125 },
    sidebar: { width: 400 },
    borderRadius: {
      small: 4,
      medium: 8,
      large: 12,
      round: 50,
    },
  },

  typography: {
    fontFamily: 'Whitney, "Helvetica Neue", Helvetica, Arial, sans-serif',
    fontSize: {
      xs: '11px',
      sm: '12px',
      base: '14px',
      lg: '16px',
      xl: '18px',
      '2xl': '20px',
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

  shadows: {
    sm: '0 1px 3px rgba(0, 0, 0, 0.12)',
    md: '0 4px 6px rgba(0, 0, 0, 0.16)',
    lg: '0 10px 20px rgba(0, 0, 0, 0.24)',
    xl: '0 15px 30px rgba(0, 0, 0, 0.32)',
  },

  animations: {
    duration: {
      fast: '150ms',
      normal: '300ms',
      slow: '500ms',
    },
    easing: {
      linear: 'linear',
      easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
      easeOut: 'cubic-bezier(0, 0, 0.2, 1)',
      easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
    },
  },
}
```

---

### 3. Theme Provider Component

#### `src/theme/ThemeProvider.tsx` - Context Provider

```typescript
import { createContext, useContext, ParentComponent, createSignal, JSX } from 'solid-js'
import { NekoTheme, PartialTheme } from './types'
import { darkTheme } from './themes/dark'
import { themeToCSSVariables } from './utils'

interface ThemeContextValue {
  theme: () => NekoTheme
  setTheme: (theme: NekoTheme | PartialTheme) => void
}

const ThemeContext = createContext<ThemeContextValue>()

export interface ThemeProviderProps {
  theme?: NekoTheme
  children: JSX.Element
}

/**
 * ThemeProvider - Injects theme CSS variables into the DOM
 *
 * Usage:
 *   <ThemeProvider theme={customTheme}>
 *     <App />
 *   </ThemeProvider>
 */
export const ThemeProvider: ParentComponent<ThemeProviderProps> = (props) => {
  const [theme, setThemeSignal] = createSignal<NekoTheme>(props.theme || darkTheme)

  const setTheme = (newTheme: NekoTheme | PartialTheme) => {
    const merged: NekoTheme = {
      ...theme(),
      ...newTheme,
      colors: { ...theme().colors, ...(newTheme as any).colors },
      dimensions: { ...theme().dimensions, ...(newTheme as any).dimensions },
      typography: { ...theme().typography, ...(newTheme as any).typography },
      shadows: { ...theme().shadows, ...(newTheme as any).shadows },
      animations: { ...theme().animations, ...(newTheme as any).animations },
    }
    setThemeSignal(merged)
  }

  const value: ThemeContextValue = {
    theme,
    setTheme,
  }

  // Convert theme to CSS variables
  const cssVars = () => themeToCSSVariables(theme())

  return (
    <ThemeContext.Provider value={value}>
      <div class="neko-theme-root" style={cssVars()}>
        {props.children}
      </div>
    </ThemeContext.Provider>
  )
}

/**
 * Hook to access current theme
 */
export const useTheme = (): ThemeContextValue => {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider')
  }
  return context
}
```

---

### 4. Theme Utilities

#### `src/theme/utils.ts` - Theme to CSS Variables Converter

```typescript
import { NekoTheme } from './types'

/**
 * Convert theme object to CSS custom properties
 *
 * Generates CSS variables like:
 *   --neko-text-normal: #dcddde
 *   --neko-bg-primary: #36393f
 */
export function themeToCSSVariables(theme: NekoTheme): Record<string, string> {
  const vars: Record<string, string> = {}

  // Text colors
  vars['--neko-text-normal'] = theme.colors.text.normal
  vars['--neko-text-muted'] = theme.colors.text.muted
  vars['--neko-text-link'] = theme.colors.text.link
  vars['--neko-text-error'] = theme.colors.text.error
  vars['--neko-text-success'] = theme.colors.text.success
  vars['--neko-text-warning'] = theme.colors.text.warning

  // Interactive
  vars['--neko-interactive-normal'] = theme.colors.interactive.normal
  vars['--neko-interactive-hover'] = theme.colors.interactive.hover
  vars['--neko-interactive-active'] = theme.colors.interactive.active
  vars['--neko-interactive-disabled'] = theme.colors.interactive.disabled

  // Backgrounds
  vars['--neko-bg-primary'] = theme.colors.background.primary
  vars['--neko-bg-secondary'] = theme.colors.background.secondary
  vars['--neko-bg-tertiary'] = theme.colors.background.tertiary
  vars['--neko-bg-accent'] = theme.colors.background.accent
  vars['--neko-bg-floating'] = theme.colors.background.floating
  vars['--neko-bg-hover'] = theme.colors.background.hover
  vars['--neko-bg-active'] = theme.colors.background.active
  vars['--neko-bg-selected'] = theme.colors.background.selected

  // Accents
  vars['--neko-accent-primary'] = theme.colors.accent.primary
  vars['--neko-accent-error'] = theme.colors.accent.error
  vars['--neko-accent-success'] = theme.colors.accent.success
  vars['--neko-accent-warning'] = theme.colors.accent.warning
  vars['--neko-accent-info'] = theme.colors.accent.info

  // Video
  vars['--neko-video-bg'] = theme.colors.video.background
  vars['--neko-video-controls'] = theme.colors.video.controls

  // Chat
  vars['--neko-chat-self'] = theme.colors.chat.self
  vars['--neko-chat-other'] = theme.colors.chat.other
  vars['--neko-chat-event'] = theme.colors.chat.event
  vars['--neko-chat-timestamp'] = theme.colors.chat.timestamp

  // Members
  vars['--neko-members-self'] = theme.colors.members.self
  vars['--neko-members-host'] = theme.colors.members.host
  vars['--neko-members-admin'] = theme.colors.members.admin

  // Dimensions
  vars['--neko-menu-height'] = `${theme.dimensions.menu.height}px`
  vars['--neko-controls-height'] = `${theme.dimensions.controls.height}px`
  vars['--neko-sidebar-width'] = `${theme.dimensions.sidebar.width}px`
  vars['--neko-radius-sm'] = `${theme.dimensions.borderRadius.small}px`
  vars['--neko-radius-md'] = `${theme.dimensions.borderRadius.medium}px`
  vars['--neko-radius-lg'] = `${theme.dimensions.borderRadius.large}px`
  vars['--neko-radius-round'] = `${theme.dimensions.borderRadius.round}%`

  // Typography
  vars['--neko-font-family'] = theme.typography.fontFamily
  vars['--neko-font-xs'] = theme.typography.fontSize.xs
  vars['--neko-font-sm'] = theme.typography.fontSize.sm
  vars['--neko-font-base'] = theme.typography.fontSize.base
  vars['--neko-font-lg'] = theme.typography.fontSize.lg
  vars['--neko-font-xl'] = theme.typography.fontSize.xl
  vars['--neko-font-2xl'] = theme.typography.fontSize['2xl']
  vars['--neko-weight-normal'] = String(theme.typography.fontWeight.normal)
  vars['--neko-weight-medium'] = String(theme.typography.fontWeight.medium)
  vars['--neko-weight-semibold'] = String(theme.typography.fontWeight.semibold)
  vars['--neko-weight-bold'] = String(theme.typography.fontWeight.bold)
  vars['--neko-leading-tight'] = String(theme.typography.lineHeight.tight)
  vars['--neko-leading-normal'] = String(theme.typography.lineHeight.normal)
  vars['--neko-leading-relaxed'] = String(theme.typography.lineHeight.relaxed)

  // Shadows
  vars['--neko-shadow-sm'] = theme.shadows.sm
  vars['--neko-shadow-md'] = theme.shadows.md
  vars['--neko-shadow-lg'] = theme.shadows.lg
  vars['--neko-shadow-xl'] = theme.shadows.xl

  // Animations
  vars['--neko-duration-fast'] = theme.animations.duration.fast
  vars['--neko-duration-normal'] = theme.animations.duration.normal
  vars['--neko-duration-slow'] = theme.animations.duration.slow
  vars['--neko-easing-linear'] = theme.animations.easing.linear
  vars['--neko-easing-in'] = theme.animations.easing.easeIn
  vars['--neko-easing-out'] = theme.animations.easing.easeOut
  vars['--neko-easing-inout'] = theme.animations.easing.easeInOut

  return vars
}

/**
 * Helper to use CSS variables in inline styles
 *
 * Usage:
 *   style={{ color: cssVar('text-normal'), background: cssVar('bg-primary') }}
 */
export function cssVar(name: string): string {
  return `var(--neko-${name})`
}
```

---

### 5. Usage in Components

#### Example: Update ChatPanel.tsx

**Before (hardcoded):**
```typescript
<div style={{
  'background-color': '#2f3136',
  color: '#dcddde',
  'border-radius': '8px',
}}>
```

**After (themed):**
```typescript
import { cssVar } from '../../theme/utils'

<div style={{
  'background-color': cssVar('bg-secondary'),
  color: cssVar('text-normal'),
  'border-radius': cssVar('radius-md'),
}}>
```

#### Example: Update existing Controls.tsx

**Before:**
```typescript
style={{
  'background-color': '#1976d2',
  color: 'white',
}}
```

**After:**
```typescript
import { cssVar } from '../../theme/utils'

style={{
  'background-color': cssVar('accent-primary'),
  color: cssVar('text-normal'),
}}
```

---

### 6. External CSS Support (Future)

#### `src/theme/styles/base.css` - Global Styles

```css
/* Import this CSS file in your app if you want pre-styled components */

.neko-theme-root {
  font-family: var(--neko-font-family);
  font-size: var(--neko-font-base);
  color: var(--neko-text-normal);
  background-color: var(--neko-bg-primary);
}

/* Chat Styles */
.neko-chat {
  background-color: var(--neko-bg-secondary);
}

.neko-chat-message {
  color: var(--neko-text-normal);
  padding: 8px 12px;
  border-radius: var(--neko-radius-sm);
}

.neko-chat-message-self {
  background-color: var(--neko-chat-self);
}

.neko-chat-message-event {
  background-color: var(--neko-chat-event);
  color: var(--neko-text-muted);
}

/* Button Styles */
.neko-button {
  background-color: var(--neko-accent-primary);
  color: white;
  border: none;
  border-radius: var(--neko-radius-md);
  padding: 8px 16px;
  cursor: pointer;
  transition: all var(--neko-duration-normal) var(--neko-easing-out);
}

.neko-button:hover {
  filter: brightness(1.1);
}

.neko-button:active {
  transform: translateY(1px);
}

.neko-button-error {
  background-color: var(--neko-accent-error);
}

/* And so on... */
```

---

## Migration Strategy

### Phase 1: Foundation (Week 1)
1. ✅ Create theme type definitions
2. ✅ Implement dark theme
3. ✅ Build ThemeProvider component
4. ✅ Create utility functions
5. ✅ Update existing components to use cssVar()

### Phase 2: New Components (Week 2-3)
6. Build all new components using theme from day 1
7. No hardcoded colors in new components
8. All use cssVar() helper

### Phase 3: Optional CSS (Week 4)
9. Extract common patterns to base.css
10. Create component-specific CSS files
11. Allow users to choose: inline styles OR external CSS

---

## Usage Examples

### Basic Usage

```typescript
import { ThemeProvider } from '@teleport/neko-portal/theme'
import { NekoPlayer } from '@teleport/neko-portal'

function App() {
  return (
    <ThemeProvider>
      <NekoPlayer />
    </ThemeProvider>
  )
}
```

### Custom Theme

```typescript
import { ThemeProvider, darkTheme } from '@teleport/neko-portal/theme'

const myTheme = {
  ...darkTheme,
  colors: {
    ...darkTheme.colors,
    accent: {
      ...darkTheme.colors.accent,
      primary: '#ff0000', // Red instead of teal
    },
  },
}

function App() {
  return (
    <ThemeProvider theme={myTheme}>
      <NekoPlayer />
    </ThemeProvider>
  )
}
```

### Runtime Theme Switching

```typescript
import { useTheme } from '@teleport/neko-portal/theme'
import { lightTheme } from '@teleport/neko-portal/theme/themes/light'

function ThemeSwitcher() {
  const { theme, setTheme } = useTheme()

  return (
    <button onClick={() => setTheme(theme().name === 'dark' ? lightTheme : darkTheme)}>
      Switch to {theme().name === 'dark' ? 'Light' : 'Dark'}
    </button>
  )
}
```

---

## Benefits

### For Developers
- ✅ Type-safe theme definitions
- ✅ IntelliSense/autocomplete for theme values
- ✅ Consistent styling across all components
- ✅ Easy to add new themes
- ✅ Works with inline styles (current approach)

### For Users
- ✅ Runtime theme switching
- ✅ Easy customization (just override theme object)
- ✅ CSS variables work in browser devtools
- ✅ Can create custom themes without rebuilding

### For the Project
- ✅ Scalable architecture
- ✅ Maintains inline styles for library portability
- ✅ Can optionally use external CSS later
- ✅ Compatible with CSS-in-JS or Tailwind if needed

---

## Alternatives Considered

### 1. Tailwind CSS
**Pros:** Popular, well-documented
**Cons:** Requires PostCSS build, breaks inline styles, adds classes to components
**Decision:** Too heavyweight for a library

### 2. Styled Components / Emotion
**Pros:** CSS-in-JS, runtime styles
**Cons:** Large bundle size, React-specific patterns
**Decision:** Not idiomatic for SolidJS

### 3. SCSS Variables
**Pros:** Familiar to developers
**Cons:** Compile-time only, can't switch themes at runtime
**Decision:** Not flexible enough

### 4. CSS Modules
**Pros:** Scoped styles, good DX
**Cons:** Requires build config, can't theme at runtime
**Decision:** Not suitable for a themed library

### 5. **CSS Custom Properties** ✅ CHOSEN
**Pros:**
- Native browser support
- Runtime themeable
- Works with inline styles
- No build dependencies
- Type-safe with helper functions
- Best performance

**Cons:**
- Slightly more verbose than Tailwind
- Need helper functions for TypeScript

**Decision:** Perfect balance of flexibility, performance, and developer experience

---

## Implementation Checklist

- [ ] Create `src/theme/types.ts`
- [ ] Create `src/theme/themes/dark.ts`
- [ ] Create `src/theme/themes/light.ts` (optional)
- [ ] Create `src/theme/ThemeProvider.tsx`
- [ ] Create `src/theme/utils.ts`
- [ ] Update `src/index.ts` to export theme
- [ ] Migrate existing components to use cssVar()
- [ ] Document theming in README
- [ ] Create example with custom theme

---

## Conclusion

This theming system provides:
1. **Type Safety** - Full TypeScript support
2. **Runtime Flexibility** - Switch themes without rebuild
3. **Developer Experience** - IntelliSense and helpers
4. **Performance** - Native CSS variables
5. **Compatibility** - Works with current inline styles
6. **Future-Proof** - Can add external CSS later

**Status:** Ready to implement
**Estimated Time:** 4-6 hours for full theme system
**Priority:** HIGH (needed before building new components)
