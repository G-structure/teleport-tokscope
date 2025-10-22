/**
 * @teleport/neko-portal-cdp
 * Chrome DevTools Protocol integration for Neko Portal
 *
 * Framework-agnostic CDP core library + optional SolidJS adapters
 */

// ============================================================================
// Core Library (Framework-Agnostic)
// ============================================================================

// Export all core modules
export * from './core/index.js'

// ============================================================================
// SolidJS Adapters (Optional - for backward compatibility)
// ============================================================================

// Note: These are being refactored to use the new core library

// Re-export types for convenience
export type {
  // Session & Connection
  CDPConnectionOptions,
  CDPSession,
  SessionPoolOptions,

  // Elements & DOM
  Point,
  Bounds,
  ElementPosition,
  ElementSelectors,
  ElementMetadata,

  // Coordinate Mapping
  LayerDimensions,
  CoordinateTransform,

  // Network
  InterceptFilter,
  NetworkRequest,
  NetworkResponse,

  // Action Graph
  ActionType,
  ActionNode,
  ActionResult,
  ActionContext,
  ExtractType,
  LoopConfig,
  ConditionalConfig,
  WaitAllConfig,

  // Page Analysis
  FormMetadata,
  InputMetadata,
  ButtonMetadata,
  LinkMetadata,
  TableMetadata,
  NavigationMetadata,
  SemanticAnalysis,
  DataPattern,
  PageStructure,

  // Session Storage
  StoredSession,
  SessionStoreOptions,

  // Plugins
  AnalyzerPlugin,
  ElementInspector as IElementInspector,
} from './core/types.js'

// ============================================================================
// Version
// ============================================================================

export const VERSION = '1.0.0'
