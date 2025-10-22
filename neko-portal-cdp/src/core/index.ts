/**
 * CDP Core Library - Framework-agnostic exports
 * All modules can be used independently or through high-level wrappers
 */

// Core modules
export { CDPSessionPool } from './CDPSessionPool.js'
export { ElementInspector } from './ElementInspector.js'
export { NetworkInterceptor } from './NetworkInterceptor.js'
export { ActionGraph } from './ActionGraph.js'
export { SessionStore } from './SessionStore.js'
export { CoordinateMapper } from './CoordinateMapper.js'
export { PageAnalyzer } from './PageAnalyzer.js'

// High-level wrappers
export { BrowserSession } from './BrowserSession.js'
export { FlowBuilder } from './FlowBuilder.js'

// Plugins
export * from './plugins/index.js'

// Base classes
export { EventEmitter } from './EventEmitter.js'

// Types
export type * from './types.js'
