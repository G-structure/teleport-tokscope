/**
 * SolidJS Adapters for CDP Core Library
 *
 * This module provides SolidJS-specific hooks and components
 * that wrap the framework-agnostic core modules.
 *
 * Usage:
 * ```tsx
 * import { useBrowserSession, BrowserController } from '@teleport/neko-portal-cdp/solidjs'
 * ```
 */

// Hooks
export * from './hooks/index.js'

// Components
export * from './components/index.js'

// Re-export core types for convenience
export type {
  BrowserSessionOptions,
  InterceptFilter,
  PageStructure,
  ElementMetadata,
  ActionGraph,
  FlowBuilder,
} from '../core/index.js'
