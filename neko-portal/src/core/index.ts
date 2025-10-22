/**
 * Core library exports (framework-agnostic)
 */

// Protocol
export * from './protocol/opcodes'
export * from './protocol/events'
export * from './protocol/messages'
export * from './protocol/types'

// Client
export * from './client'

// Utils
export { default as GuacamoleKeyboard } from './utils/guacamole-keyboard'
export type { GuacamoleKeyboard as GuacamoleKeyboardType, IModifierState } from './utils/guacamole-keyboard'
