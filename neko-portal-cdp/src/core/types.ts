/**
 * Core type definitions for CDP automation library
 * Framework-agnostic, pure TypeScript
 */

import type { Browser, Page, BrowserContext, CDPSession } from 'playwright'

// ============================================================================
// Session & Connection Types
// ============================================================================

export interface CDPConnectionOptions {
  cdpUrl: string
  timeout?: number
  headers?: Record<string, string>
}

export interface CDPSession {
  id: string
  browser: Browser
  context: BrowserContext
  page: Page
  cdpSession?: CDPSession
  createdAt: number
  lastUsedAt: number
}

export interface SessionPoolOptions {
  cdpUrl: string
  maxConnections?: number
  timeout?: number
  idleTimeout?: number
  reconnectAttempts?: number
  reconnectDelay?: number
}

// ============================================================================
// Element & DOM Types
// ============================================================================

export interface Point {
  x: number
  y: number
}

export interface Bounds {
  x: number
  y: number
  width: number
  height: number
}

export interface ElementPosition extends Point {
  includeChildren?: boolean
}

export interface ElementSelectors {
  id?: string
  testId?: string
  css: string
  xpath?: string
  text?: string
  smart?: string
}

export interface ElementMetadata {
  tag: string
  id?: string
  classes: string[]
  attributes: Record<string, string>
  text?: string
  value?: string
  bounds: Bounds
  selectors: ElementSelectors
  isVisible: boolean
  isInteractive: boolean
  role?: string
  ariaLabel?: string
  computedStyles?: Record<string, string>
}

// ============================================================================
// Coordinate Mapping Types
// ============================================================================

export interface LayerDimensions {
  width: number
  height: number
  offsetX?: number
  offsetY?: number
}

export interface CoordinateTransform {
  scaleX: number
  scaleY: number
  offsetX: number
  offsetY: number
}

// ============================================================================
// Network Interception Types
// ============================================================================

export interface InterceptFilter {
  urlPattern?: string | RegExp
  resourceTypes?: string[]
  methods?: string[]
  bodyParser?: 'json' | 'text' | 'blob' | 'none'
}

export interface NetworkRequest {
  id: string
  url: string
  method: string
  resourceType: string
  headers: Record<string, string>
  postData?: string
  timestamp: number
}

export interface NetworkResponse {
  request: NetworkRequest
  status: number
  statusText: string
  headers: Record<string, string>
  body?: any
  contentType?: string
  timestamp: number
}

// ============================================================================
// Action Graph Types
// ============================================================================

export type ActionType =
  // Navigation & Interaction
  | 'navigate'
  | 'click'
  | 'fill'
  | 'type'
  | 'select'
  | 'hover'
  | 'scroll'
  | 'press-key'

  // Waiting
  | 'wait'
  | 'wait-selector'
  | 'wait-visible'
  | 'wait-hidden'
  | 'wait-request'
  | 'wait-all'
  | 'wait-custom'

  // Data Extraction
  | 'extract'
  | 'extract-api'
  | 'extract-state'
  | 'screenshot'
  | 'pdf'

  // Network
  | 'intercept'

  // Session Management
  | 'save-session'
  | 'load-session'

  // Control Flow
  | 'conditional'
  | 'loop'

  // Custom
  | 'custom'
  | 'javascript'

  // File Operations
  | 'download'
  | 'upload'

  // Frame/Tab Management
  | 'switch-frame'
  | 'new-tab'
  | 'close-tab'

export type ExtractType = 'text' | 'html' | 'attribute' | 'property' | 'screenshot' | 'bounds'

export interface LoopConfig {
  count?: number
  items?: string // Variable name containing array
  variable?: string // Loop variable name
  breakOn?: string // Condition expression
}

export interface ConditionalConfig {
  condition: string // Expression to evaluate
  thenActions: string[] // Action IDs to execute if true
  elseActions?: string[] // Action IDs to execute if false
}

export interface WaitAllConfig {
  conditions: Array<{
    type: 'selector' | 'timeout' | 'request' | 'state'
    selector?: string
    state?: 'visible' | 'hidden' | 'attached' | 'detached'
    timeout?: number
    url?: string | RegExp
  }>
  mode?: 'all' | 'any' // Wait for all conditions or any one
}

export interface ActionNode {
  id: string
  type: ActionType
  selector?: string
  params: Record<string, any>
  metadata?: {
    element?: ElementMetadata
    intent?: string
    description?: string
    required?: boolean
  }
  dependencies: string[]
  condition?: string // Expression string for conditional execution
  loop?: LoopConfig
  timeout?: number
}

export interface ActionResult {
  success: boolean
  value?: any
  error?: Error
  duration: number
  timestamp: number
}

export interface ActionContext {
  page: Page
  variables: Map<string, any>
  results: Map<string, ActionResult>
  session?: any
}

// ============================================================================
// Page Analysis Types
// ============================================================================

export interface FormMetadata {
  element: ElementMetadata
  action?: string
  method?: string
  inputs: InputMetadata[]
  submitButton?: ButtonMetadata
  intent?: 'login' | 'registration' | 'search' | 'checkout' | 'contact' | 'unknown'
}

export interface InputMetadata {
  element: ElementMetadata
  type: string
  name?: string
  placeholder?: string
  required: boolean
  pattern?: string
  autocomplete?: string
}

export interface ButtonMetadata {
  element: ElementMetadata
  text: string
  type?: string
  disabled: boolean
}

export interface LinkMetadata {
  element: ElementMetadata
  text: string
  href: string
  target?: string
}

export interface TableMetadata {
  element: ElementMetadata
  headers: string[]
  rows: number
  hasHeaderRow: boolean
}

export interface NavigationMetadata {
  element: ElementMetadata
  links: LinkMetadata[]
  type: 'header' | 'footer' | 'sidebar' | 'breadcrumb' | 'unknown'
}

export interface SemanticAnalysis {
  pageType: 'login' | 'dashboard' | 'article' | 'product' | 'search-results' | 'list' | 'unknown'
  hasLogin: boolean
  hasSearch: boolean
  hasCheckout: boolean
  mainContentArea?: Bounds
  primaryAction?: string
  dataPatterns?: DataPattern[]
  aiInsights?: {
    intent: string
    confidence: number
    suggestions: string[]
  }
}

export interface DataPattern {
  type: 'list' | 'grid' | 'table' | 'single'
  container: ElementMetadata
  items: ElementMetadata[]
  fields: {
    name: string
    selector: string
    example: string
    type?: 'text' | 'image' | 'link' | 'number' | 'date'
  }[]
  itemCount: number
}

export interface PageStructure {
  forms: FormMetadata[]
  buttons: ButtonMetadata[]
  links: LinkMetadata[]
  tables: TableMetadata[]
  inputs: InputMetadata[]
  navigation: NavigationMetadata[]
  semantic: SemanticAnalysis
  custom?: Record<string, any>
}

// ============================================================================
// Session Storage Types
// ============================================================================

export interface StoredSession {
  id: string
  name?: string
  url: string
  cookies: Array<{
    name: string
    value: string
    domain: string
    path: string
    expires?: number
    httpOnly?: boolean
    secure?: boolean
    sameSite?: 'Strict' | 'Lax' | 'None'
  }>
  localStorage: Record<string, string>
  sessionStorage: Record<string, string>
  user?: {
    id?: string
    username?: string
    email?: string
  }
  metadata?: Record<string, any>
  createdAt: number
  updatedAt: number
}

export interface SessionStoreOptions {
  path: string
  encryption?: {
    enabled: boolean
    key?: string
    algorithm?: string
  }
}

// ============================================================================
// Performance Profiling Types
// ============================================================================

export interface CPUProfile {
  nodes: Array<{
    id: number
    callFrame: {
      functionName: string
      scriptId: string
      url: string
      lineNumber: number
      columnNumber: number
    }
    hitCount: number
    children?: number[]
  }>
  startTime: number
  endTime: number
  samples: number[]
  timeDeltas: number[]
}

export interface HeapSnapshot {
  snapshot: {
    meta: {
      node_fields: string[]
      node_types: string[][]
      edge_fields: string[]
      edge_types: string[][]
    }
    node_count: number
    edge_count: number
  }
  nodes: number[]
  edges: number[]
  strings: string[]
}

// ============================================================================
// Plugin System Types
// ============================================================================

export interface AnalyzerPlugin {
  name: string
  version?: string
  dependencies?: string[]
  analyze(page: Page, inspector: ElementInspector): Promise<any>
  cleanup?(): Promise<void>
}

export interface ElementInspector {
  cache: Map<string, any>
  getElementAtPoint(pos: ElementPosition): Promise<ElementMetadata | null>
  // ... other methods
}

// ============================================================================
// Event Types
// ============================================================================

export type CDPEvent =
  | 'session:created'
  | 'session:acquired'
  | 'session:released'
  | 'session:destroyed'
  | 'session:error'
  | 'network:request'
  | 'network:response'
  | 'network:intercepted'
  | 'element:hover'
  | 'element:click'
  | 'action:start'
  | 'action:complete'
  | 'action:error'
  | 'analysis:start'
  | 'analysis:complete'
  | 'analysis:plugin:start'
  | 'analysis:plugin:complete'

export interface CDPEventPayload {
  type: CDPEvent
  data: any
  timestamp: number
}
