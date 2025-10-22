# CDP Core Library Architecture

**Framework-Agnostic Browser Automation Foundation**

**Last Updated:** 2025-10-21
**Implementation Location:** `neko-portal-cdp/src/core/`

---

## Executive Summary

The **CDP Core Library** is a framework-agnostic TypeScript foundation for browser automation via Chrome DevTools Protocol (CDP). It provides composable, reusable primitives that power domain-specific automation libraries (tokscope, chatgptscope) and enable advanced use cases like NeuroForge's AI-powered automation generation.

### Design Goals

1. **Framework Independence** - Pure TypeScript with zero framework dependencies
2. **Composability** - Small, focused modules that combine into powerful workflows
3. **Extensibility** - Plugin architecture for domain-specific behaviors
4. **Observability** - Events and hooks for monitoring, debugging, testing
5. **Performance** - Connection pooling, efficient network interception, minimal overhead
6. **Type Safety** - Full TypeScript coverage with strict types

### Why Framework-Agnostic?

**Current Problem:**
```typescript
// ❌ Framework-specific (SolidJS)
import { createSignal } from 'solid-js'
const [page, setPage] = createSignal<Page>()
```

**Solution:**
```typescript
// ✅ Framework-agnostic core
import { CDPSessionPool } from '@teleport/cdp-core'
const pool = new CDPSessionPool({ cdpUrl: 'http://localhost:9223' })
const session = await pool.acquire()

// Framework adapters wrap the core
import { useCDPSession } from '@teleport/cdp-solid'  // SolidJS adapter
import { useCDPSession } from '@teleport/cdp-react'  // React adapter
```

---

## Table of Contents

1. [Core Architecture](#core-architecture)
2. [Module 1: CDPSessionPool](#module-1-cdpsessionpool)
3. [Module 2: ElementInspector](#module-2-elementinspector)
4. [Module 3: NetworkInterceptor](#module-3-networkinterceptor)
5. [Module 4: ActionGraph](#module-4-actiongraph)
6. [Module 5: SessionStore](#module-5-sessionstore)
7. [Module 6: CoordinateMapper](#module-6-coordinatemapper)
8. [Module 7: PageAnalyzer](#module-7-pageanalyzer)
9. [High-Level Wrappers](#high-level-wrappers)
10. [Plugin System](#plugin-system)
11. [Integration Patterns](#integration-patterns)
12. [Advanced Examples](#advanced-examples)

---

## Core Architecture

### Module Overview

```
┌────────────────────────────────────────────────────────────┐
│                   CDP CORE LIBRARY                         │
│            (Framework-Agnostic TypeScript)                 │
└────────────────────────────────────────────────────────────┘

Core Modules:
┌──────────────────┐  ┌──────────────────┐  ┌────────────────────┐
│ CDPSessionPool   │  │ ElementInspector │  │ NetworkInterceptor │
│                  │  │                  │  │                    │
│ • Connection mgmt│  │ • Hover detection│  │ • Request capture  │
│ • Pool & cleanup │  │ • Selector gen   │  │ • Response filter  │
│ • Reconnect logic│  │ • Metadata       │  │ • Data extraction  │
└──────────────────┘  └──────────────────┘  └────────────────────┘

┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
│ ActionGraph      │  │ SessionStore     │  │ CoordinateMapper │
│                  │  │                  │  │                  │
│ • Action sequence│  │ • Cookie persist │  │ • Layer transform│
│ • Dependencies   │  │ • State sync     │  │ • Hit testing    │
│ • Code generation│  │ • Encryption     │  │ • Bounds mapping │
└──────────────────┘  └──────────────────┘  └──────────────────┘

┌──────────────────────────────────────────────────────────┐
│ PageAnalyzer (Plugin-Based)                              │
│                                                          │
│ • Semantic DOM analysis    • Form detection              │
│ • Element classification   • AI feature extraction       │
│ • Custom plugin support    • Data pattern detection      │
└──────────────────────────────────────────────────────────┘

High-Level Wrappers:
┌──────────────────┐  ┌──────────────────┐
│ BrowserSession   │  │ FlowBuilder      │
│                  │  │                  │
│ • Unified API    │  │ • Fluent API     │
│ • Auto-init      │  │ • Declarative    │
│ • Event fwd      │  │ • Code gen       │
└──────────────────┘  └──────────────────┘

Supporting Infrastructure:
        ┌──────────────────────────────────────────────┐
        │  • EventEmitter (observability)              │
        │  • Type definitions (types.ts)               │
        │  • Plugin system (PageAnalyzer plugins)      │
        └──────────────────────────────────────────────┘
```

### File Structure

```
neko-portal-cdp/src/core/
├── index.ts                      # Main exports
├── types.ts                      # Type definitions
├── EventEmitter.ts               # Base event class
│
├── CDPSessionPool.ts             # Module 1: Connection pooling
├── ElementInspector.ts           # Module 2: Element detection
├── NetworkInterceptor.ts         # Module 3: Network capture
├── ActionGraph.ts                # Module 4: Workflow execution
├── SessionStore.ts               # Module 5: State persistence
├── CoordinateMapper.ts           # Module 6: Coordinate transforms
├── PageAnalyzer.ts               # Module 7: DOM analysis
│
├── BrowserSession.ts             # High-level wrapper
├── FlowBuilder.ts                # Fluent API builder
│
└── plugins/
    ├── index.ts                  # Plugin registry
    ├── FormAnalyzerPlugin.ts     # Form detection
    └── SemanticAnalyzerPlugin.ts # Page type inference
```

### Core Principles

**1. Separation of Concerns**
- Each module has a single responsibility
- Modules communicate via well-defined interfaces
- Domain logic stays in client libraries (tokscope, chatgptscope)

**2. Event-Driven Architecture**
- All state changes emit events
- Enables debugging, logging, testing
- Framework adapters subscribe to events

**3. Plugin System**
- Core provides extension points
- Domain plugins add specialized behavior
- Zero coupling between plugins

**4. Async/Await First**
- All I/O operations return Promises
- No callbacks or event-based I/O patterns
- Easy error handling with try/catch

---

## Module 1: CDPSessionPool

### Purpose
Manage Playwright browser connections with pooling, automatic reconnection, and resource cleanup.

**Location:** `neko-portal-cdp/src/core/CDPSessionPool.ts`

### Type Definitions

```typescript
export interface SessionPoolOptions {
  cdpUrl: string
  maxConnections?: number      // Default: 5
  timeout?: number              // Default: 30000ms
  idleTimeout?: number          // Default: 60000ms
  reconnectAttempts?: number    // Default: 3
  reconnectDelay?: number       // Default: 1000ms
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
```

### Implementation

```typescript
export class CDPSessionPool extends EventEmitter {
  private options: Required<SessionPoolOptions>
  private sessions: Map<string, CDPSession> = new Map()
  private availableSessions: Set<string> = new Set()
  private waitQueue: Array<(session: CDPSession) => void> = []
  private sessionCounter = 0
  private cleanupInterval?: NodeJS.Timeout

  constructor(options: SessionPoolOptions) {
    super()

    this.options = {
      cdpUrl: options.cdpUrl,
      maxConnections: options.maxConnections ?? 5,
      timeout: options.timeout ?? 30000,
      idleTimeout: options.idleTimeout ?? 60000,
      reconnectAttempts: options.reconnectAttempts ?? 3,
      reconnectDelay: options.reconnectDelay ?? 1000,
    }

    // Start periodic cleanup (runs every idleTimeout/2)
    this.cleanupInterval = setInterval(() => {
      this.cleanup(this.options.idleTimeout).catch(err => {
        this.emit('error', { error: err, source: 'cleanup' })
      })
    }, this.options.idleTimeout / 2)
  }

  async acquire(): Promise<CDPSession>
  async release(sessionId: string): Promise<void>
  async destroy(sessionId: string): Promise<void>
  async cleanup(maxIdleTime: number = 60000): Promise<number>
  async destroyAll(): Promise<void>
  getStats()
}
```

### Key Features

1. **Session Reuse** - Available sessions are reused before creating new ones
2. **Automatic Cleanup** - Periodic cleanup of idle sessions (runs every idleTimeout/2)
3. **Wait Queue** - Requests wait when maxConnections is reached
4. **Exponential Backoff** - Connection retries with exponential delay (reconnectDelay * 2^attempt)
5. **Page Configuration** - Auto-sets viewport to 1920x1080

### Events

```typescript
pool.on('session:created', ({ id }) => {})
pool.on('session:acquired', ({ id, reused }) => {})
pool.on('session:released', ({ id }) => {})
pool.on('session:destroyed', ({ id }) => {})
pool.on('session:waiting', ({ queueLength }) => {})
pool.on('session:dequeued', ({ id }) => {})
pool.on('session:connecting', ({ id, attempt }) => {})
pool.on('session:error', ({ id, attempt, error }) => {})
pool.on('cleanup:complete', ({ destroyed }) => {})
pool.on('pool:destroyed', () => {})
pool.on('error', ({ error, source }) => {})
```

### Usage Example

```typescript
import { CDPSessionPool } from '@teleport/cdp-core'

// Create pool
const pool = new CDPSessionPool({
  cdpUrl: 'http://localhost:9223',
  maxConnections: 5,
  idleTimeout: 60000,
})

// Listen for events
pool.on('session:created', ({ id }) => {
  console.log('New session:', id)
})

// Acquire session
const session = await pool.acquire()

// Use session
await session.page.goto('https://example.com')

// Release back to pool (keeps alive for reuse)
await pool.release(session.id)

// Get pool statistics
const stats = pool.getStats()
console.log(`Pool: ${stats.inUse} in use, ${stats.available} available`)

// Cleanup and shutdown
await pool.destroyAll()
```

---

## Module 2: ElementInspector

### Purpose
Detect elements under cursor, generate selectors, extract metadata. Powers NeuroForge's hover-based element detection.

**Location:** `neko-portal-cdp/src/core/ElementInspector.ts`

### Type Definitions

```typescript
export interface ElementPosition {
  x: number
  y: number
  includeChildren?: boolean
}

export interface Bounds {
  x: number
  y: number
  width: number
  height: number
}

export interface ElementSelectors {
  id?: string          // #id
  testId?: string      // [data-testid="..."]
  css: string          // tag.class or tag[attr="val"]
  xpath?: string       // XPath expression
  text?: string        // Text content
  smart?: string       // Best selector (button:has-text("..."), etc.)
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
```

### Implementation

```typescript
export class ElementInspector extends EventEmitter {
  private page: Page
  private cdpSession?: CDPSession
  private hoverTrackingEnabled = false
  private lastHoveredElement?: ElementMetadata
  public cache: Map<string, any> = new Map()

  constructor(page: Page)

  async getElementAtPoint(pos: ElementPosition): Promise<ElementMetadata | null>
  async enableHoverTracking(): Promise<void>
  async disableHoverTracking(): Promise<void>
  async destroy(): Promise<void>
}
```

### Key Features

1. **CDP-Based Detection** - Uses `DOM.getNodeForLocation` for accurate element detection
2. **Multi-Strategy Selectors** - Generates ID, test-ID, CSS, XPath, text, and smart selectors
3. **Computed Styles** - Extracts important CSS properties (display, visibility, opacity, etc.)
4. **Hover Tracking** - Emits events on mouse move (throttled)
5. **Interactive Detection** - Identifies clickable/interactive elements
6. **Shared Cache** - Integrates with PageAnalyzer for cross-module data sharing

### Selector Priority

```
1. ID selector (#id)
2. Test ID ([data-testid="..."])
3. Smart selector (button:has-text("Login"), input[placeholder="Email"])
4. CSS selector (tag.class or tag[attr="..."])
5. XPath fallback
```

### Events

```typescript
inspector.on('element:inspected', ({ element, position }) => {})
inspector.on('element:hover', ({ element, position }) => {})
inspector.on('hover-tracking:enabled', () => {})
inspector.on('hover-tracking:disabled', () => {})
inspector.on('error', ({ error, position }) => {})
```

### Usage Example

```typescript
import { ElementInspector } from '@teleport/cdp-core'

const inspector = new ElementInspector(page)

// Get element at coordinates
const element = await inspector.getElementAtPoint({ x: 500, y: 300 })

console.log('Element:', element.tag)
console.log('Selectors:', element.selectors)
console.log('Interactive:', element.isInteractive)

// Enable hover tracking
await inspector.enableHoverTracking()

inspector.on('element:hover', ({ element }) => {
  console.log('Hovering over:', element.tag, element.selectors.smart)
})

// Cleanup
await inspector.destroy()
```

---

## Module 3: NetworkInterceptor

### Purpose
Request/response capture with flexible filtering and body parsing.

**Location:** `neko-portal-cdp/src/core/NetworkInterceptor.ts`

### Type Definitions

```typescript
export interface InterceptFilter {
  urlPattern?: string | RegExp
  resourceTypes?: string[]  // 'document', 'xhr', 'fetch', etc.
  methods?: string[]         // 'GET', 'POST', etc.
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
```

### Implementation

```typescript
export class NetworkInterceptor extends EventEmitter {
  private page: Page
  private filters: InterceptFilter[]
  private active = false
  private requests: NetworkRequest[] = []
  private responses: NetworkResponse[] = []
  private interceptedData: any[] = []

  constructor(page: Page, filters: InterceptFilter[] = [])

  async start(): Promise<void>
  stop(): void
  addFilter(filter: InterceptFilter): void
  clearFilters(): void
  getRequests(): NetworkRequest[]
  getResponses(): NetworkResponse[]
  getData(): any[]
  clearAll(): void
  getStats()
}
```

### Key Features

1. **Flexible Filtering** - URL patterns, resource types, HTTP methods
2. **Automatic Parsing** - JSON, text, or blob based on filter config
3. **Incremental Capture** - Data accumulates until cleared
4. **Multi-Filter Support** - Multiple filters combine with OR logic
5. **Statistics** - Track request/response counts and active status

### Events

```typescript
interceptor.on('interception:started', ({ filters }) => {})
interceptor.on('interception:stopped', () => {})
interceptor.on('network:request', ({ request }) => {})
interceptor.on('network:response', ({ response }) => {})
interceptor.on('data:intercepted', ({ response, data }) => {})
interceptor.on('parse:error', ({ error, url }) => {})
interceptor.on('filter:added', ({ filter }) => {})
interceptor.on('filters:cleared', () => {})
interceptor.on('all:cleared', () => {})
```

### Usage Example

```typescript
import { NetworkInterceptor } from '@teleport/cdp-core'

const interceptor = new NetworkInterceptor(page, [
  {
    urlPattern: /api\/recommend/,
    bodyParser: 'json',
  },
  {
    urlPattern: /\/videos\//,
    methods: ['GET'],
    bodyParser: 'json',
  },
])

// Start intercepting
await interceptor.start()

// Listen for captured data
interceptor.on('data:intercepted', ({ data }) => {
  console.log('Captured API response:', data)
})

// Navigate and collect
await page.goto('https://example.com/feed')

// Get all captured data
const allData = interceptor.getData()
console.log(`Captured ${allData.length} responses`)

// Clear and continue
interceptor.clearData()

// Stop when done
interceptor.stop()
```

---

## Module 4: ActionGraph

### Purpose
Declarative action sequences with dependencies, loops, conditionals, and code generation. **Fully implemented** with all action types.

**Location:** `neko-portal-cdp/src/core/ActionGraph.ts`

### Type Definitions

```typescript
export type ActionType =
  // Navigation & Interaction
  | 'navigate' | 'click' | 'fill' | 'type' | 'select' | 'hover' | 'scroll' | 'press-key'

  // Waiting
  | 'wait' | 'wait-selector' | 'wait-visible' | 'wait-hidden'
  | 'wait-request' | 'wait-all' | 'wait-custom'

  // Data Extraction
  | 'extract' | 'extract-api' | 'extract-state' | 'screenshot' | 'pdf'

  // Network
  | 'intercept'

  // Session Management
  | 'save-session' | 'load-session'

  // Control Flow
  | 'conditional' | 'loop'

  // Custom
  | 'custom' | 'javascript'

  // File Operations
  | 'download' | 'upload'

  // Frame/Tab Management
  | 'switch-frame' | 'new-tab' | 'close-tab'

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
  condition?: string // Expression string
  loop?: LoopConfig
  timeout?: number
}

export interface LoopConfig {
  count?: number
  items?: string      // Variable name containing array
  variable?: string   // Loop variable name
  breakOn?: string    // Condition expression
}

export interface ActionContext {
  page: Page
  variables: Map<string, any>
  results: Map<string, ActionResult>
  session?: any
}
```

### Implementation

```typescript
export class ActionGraph extends EventEmitter {
  private nodes: Map<string, ActionNode> = new Map()
  private nodeCounter = 0

  addAction(action: Omit<ActionNode, 'id'>): string
  async execute(context: ActionContext): Promise<Map<string, ActionResult>>
  generateCode(options: { className: string; methodName: string }): string
  clear(): void
  getStats()
}
```

### Key Features

1. **Full Action Coverage** - All 25+ action types implemented
2. **Dependency Resolution** - Topological sort ensures correct execution order
3. **Variable Substitution** - `$variableName` references in action params
4. **Conditional Execution** - JavaScript expressions for conditions
5. **Loops with Control** - Count-based or array iteration with break conditions
6. **Code Generation** - Export to standalone TypeScript code
7. **Graceful Failures** - Non-required actions don't halt execution

### Action Examples

**Navigation:**
```typescript
graph.addAction({
  type: 'navigate',
  params: { url: 'https://example.com', waitUntil: 'networkidle' },
  dependencies: [],
})
```

**Data Extraction:**
```typescript
graph.addAction({
  type: 'extract',
  selector: 'h1',
  params: { type: 'text' },
  dependencies: ['navigate-0'],
})
```

**Loops:**
```typescript
graph.addAction({
  type: 'loop',
  loop: {
    count: 5,
    variable: 'i',
    breakOn: 'vars.i > 2', // Break after 2 iterations
  },
  params: {
    action: {
      type: 'click',
      selector: '.next-button',
      params: {},
      dependencies: [],
    },
  },
  dependencies: ['navigate-0'],
})
```

**Conditionals:**
```typescript
graph.addAction({
  type: 'conditional',
  params: {
    condition: 'results.get("extract-0").value.text.includes("Login")',
    thenActions: ['click-login'],
    elseActions: ['skip-login'],
  },
  dependencies: ['extract-0'],
})
```

**Network Interception:**
```typescript
graph.addAction({
  type: 'intercept',
  params: { urlPattern: /\/api\/videos/ },
  dependencies: [],
})
```

### Events

```typescript
graph.on('action:added', ({ id, type }) => {})
graph.on('execution:started', ({ actionCount }) => {})
graph.on('action:start', ({ id, type }) => {})
graph.on('action:complete', ({ id, result }) => {})
graph.on('action:error', ({ id, error }) => {})
graph.on('action:skipped', ({ id, reason }) => {})
graph.on('execution:complete', ({ results }) => {})
graph.on('loop:iteration', ({ iteration, total }) => {})
graph.on('loop:break', ({ iteration }) => {})
graph.on('network:intercepted', ({ url, data }) => {})
```

### Usage Example

```typescript
import { ActionGraph } from '@teleport/cdp-core'

const graph = new ActionGraph()

// Build workflow
const nav = graph.addAction({
  type: 'navigate',
  params: { url: 'https://reddit.com/r/programming' },
  dependencies: [],
})

const scroll = graph.addAction({
  type: 'loop',
  loop: { count: 5 },
  params: {
    action: {
      type: 'scroll',
      params: { y: 500 },
      dependencies: [],
    },
  },
  dependencies: [nav],
})

const extract = graph.addAction({
  type: 'extract',
  selector: '.Post h3',
  params: { type: 'text' },
  dependencies: [scroll],
})

// Execute
const results = await graph.execute({
  page,
  variables: new Map(),
  results: new Map(),
})

console.log('Extracted:', results.get(extract).value)

// Generate code
const code = graph.generateCode({
  className: 'RedditScraper',
  methodName: 'scrapeProgramming',
})

console.log(code)
```

---

## Module 5: SessionStore

### Purpose
Cookie/token persistence with optional encryption and file management.

**Location:** `neko-portal-cdp/src/core/SessionStore.ts`

### Type Definitions

```typescript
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
```

### Implementation

```typescript
export class SessionStore extends EventEmitter {
  private options: SessionStoreOptions
  private currentSession?: StoredSession

  constructor(options: SessionStoreOptions)

  async extractFromPage(page: Page): Promise<StoredSession>
  async applyToPage(page: Page, session?: StoredSession): Promise<void>
  async save(filename: string, session?: StoredSession): Promise<string>
  async load(filename: string): Promise<StoredSession>
  async findLatest(pattern?: string): Promise<string | null>
  async list(): Promise<string[]>
  async delete(filename: string): Promise<void>
  getCurrentSession(): StoredSession | undefined
}
```

### Key Features

1. **Complete State Extraction** - Cookies + localStorage + sessionStorage
2. **Automatic Application** - Navigates to URL before applying storage
3. **Pattern Matching** - Find latest session with glob patterns
4. **Optional Encryption** - XOR encryption (replace with AES in production)
5. **Current Session Tracking** - Maintains reference to active session

### Events

```typescript
store.on('session:extracted', ({ sessionId }) => {})
store.on('session:applied', ({ sessionId }) => {})
store.on('session:saved', ({ path, sessionId }) => {})
store.on('session:loaded', ({ path, sessionId }) => {})
store.on('session:deleted', ({ path }) => {})
```

### Usage Example

```typescript
import { SessionStore } from '@teleport/cdp-core'

const store = new SessionStore({
  path: './output',
  encryption: {
    enabled: true,
    key: 'my-secret-key',
  },
})

// Extract from current page
await page.goto('https://example.com/login')
// ... perform login ...
const session = await store.extractFromPage(page)

// Save to file
await store.save('example-auth.json')

// Later: load and apply
await store.load('example-auth.json')
await store.applyToPage(page)

// Find latest matching pattern
const latest = await store.findLatest('example-auth-*.json')
if (latest) {
  await store.load(latest)
}
```

---

## Module 6: CoordinateMapper

### Purpose
Multi-layer coordinate transformation (canvas → display → browser) for NeuroForge integration.

**Location:** `neko-portal-cdp/src/core/CoordinateMapper.ts`

### Type Definitions

```typescript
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
```

### Implementation

```typescript
export class CoordinateMapper extends EventEmitter {
  private canvasDimensions: LayerDimensions
  private displayDimensions: LayerDimensions
  private browserDimensions: LayerDimensions
  private canvasToDisplayTransform: CoordinateTransform
  private displayToBrowserTransform: CoordinateTransform

  constructor(
    canvasDimensions: LayerDimensions,
    displayDimensions: LayerDimensions,
    browserDimensions: LayerDimensions
  )

  // Forward transforms
  canvasToDisplay(point: Point): Point
  displayToBrowser(point: Point): Point
  canvasToBrowser(point: Point): Point  // One-step convenience

  // Inverse transforms
  browserToDisplay(point: Point): Point
  displayToCanvas(point: Point): Point
  browserToCanvas(point: Point): Point

  // Bounds transforms
  browserBoundsToCanvas(bounds: Bounds): Bounds
  canvasBoundsToBrowser(bounds: Bounds): Bounds

  // Utilities
  hitTest(canvasPoint: Point, browserBounds: Bounds): boolean
  updateDimensions(options: { canvas?, display?, browser? }): void
  getDimensions()
  getTransforms()
  getScaleFactor(from: 'canvas' | 'display', to: 'display' | 'browser')
}
```

### Key Features

1. **Three-Layer System** - Canvas (overlay) → Display (video) → Browser (CDP)
2. **Bidirectional Mapping** - Transform points in both directions
3. **Bounds Transformation** - Convert rectangles between coordinate systems
4. **Hit Testing** - Check if canvas click intersects browser element
5. **Dynamic Updates** - Handle window resizes and dimension changes
6. **Integer Rounding** - Browser coordinates rounded for pixel-perfect positioning

### Architecture

```
User Action on AI Overlay (canvas)
          ↓ canvasToDisplay
WebRTC Video Element (display)
          ↓ displayToBrowser
Remote Chromium Browser (CDP)
          ↓
Element Detection & Highlighting
          ↓ browserToCanvas
Draw Highlight on AI Overlay
```

### Events

```typescript
mapper.on('mapper:initialized', ({ canvas, display, browser }) => {})
mapper.on('dimensions:updated', ({ canvas, display, browser }) => {})
```

### Usage Example

```typescript
import { CoordinateMapper } from '@teleport/cdp-core'

const mapper = new CoordinateMapper(
  { width: 900, height: 540 },    // Canvas (AI overlay)
  { width: 960, height: 540 },    // Display (video element)
  { width: 1920, height: 1080 }   // Browser (remote CDP)
)

// User clicks on canvas
const canvasClick = { x: 450, y: 270 }

// Transform to browser coordinates
const browserPoint = mapper.canvasToBrowser(canvasClick)
console.log('Browser coords:', browserPoint)  // { x: 960, y: 540 }

// Get element at browser coordinates
const element = await inspector.getElementAtPoint(browserPoint)

// Transform element bounds back to canvas for highlighting
const canvasBounds = mapper.browserBoundsToCanvas(element.bounds)
overlayRenderer.drawHighlight(canvasBounds)

// Handle window resize
window.addEventListener('resize', () => {
  const newCanvas = { width: overlay.width, height: overlay.height }
  mapper.updateDimensions({ canvas: newCanvas })
})
```

---

## Module 7: PageAnalyzer

### Purpose
Modular plugin-based page structure analysis with semantic understanding.

**Location:** `neko-portal-cdp/src/core/PageAnalyzer.ts`

### Type Definitions

```typescript
export interface AnalyzerPlugin {
  name: string
  version?: string
  dependencies?: string[]  // Other plugins this depends on
  analyze(page: Page, inspector: ElementInspector): Promise<any>
  cleanup?(): Promise<void>
}

export interface PageStructure {
  forms: FormMetadata[]
  buttons: ButtonMetadata[]
  links: LinkMetadata[]
  tables: TableMetadata[]
  inputs: InputMetadata[]
  navigation: NavigationMetadata[]
  semantic: SemanticAnalysis
  custom?: Record<string, any>  // Plugin results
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
```

### Implementation

```typescript
export class PageAnalyzer extends EventEmitter {
  private page: Page
  private inspector: ElementInspector
  private plugins: Map<string, AnalyzerPlugin> = new Map()
  private cache: Map<string, any> = new Map()
  private cacheTimestamp: number = 0

  constructor(page: Page)

  registerPlugin(plugin: AnalyzerPlugin): void
  unregisterPlugin(name: string): boolean
  async analyze(options?: {
    plugins?: string[]  // Only run specific plugins
    fresh?: boolean     // Bypass cache
    timeout?: number    // Cache lifetime (ms)
  }): Promise<PageStructure>
  getPluginResult(pluginName: string): any
  clearCache(): void
  getPlugins()
  async destroy(): Promise<void>
}
```

### Key Features

1. **Plugin Architecture** - Extensible analyzer system
2. **Dependency Resolution** - Topological sort ensures plugin execution order
3. **Shared Cache** - Plugins can access results from other plugins
4. **Selective Execution** - Run only specific plugins
5. **Cache Management** - Time-based cache with manual invalidation
6. **Built-in Plugins** - FormAnalyzerPlugin, SemanticAnalyzerPlugin

### Built-In Plugins

#### FormAnalyzerPlugin

```typescript
export class FormAnalyzerPlugin implements AnalyzerPlugin {
  name = 'forms'
  version = '1.0.0'

  async analyze(page: Page, inspector: ElementInspector): Promise<FormMetadata[]>
}
```

**Capabilities:**
- Detects all forms on page
- Analyzes inputs (type, name, placeholder, required, pattern)
- Finds submit buttons
- **Intent Inference** - Classifies as login, registration, search, checkout, contact, or unknown

**Intent Detection:**
- **Login:** password/email inputs, "login"/"sign in" button
- **Registration:** "confirm" inputs, "register"/"sign up" button
- **Search:** search input type, "search" button
- **Checkout:** payment/card inputs, "checkout"/"purchase" button
- **Contact:** message/subject inputs, "send" button

#### SemanticAnalyzerPlugin

```typescript
export class SemanticAnalyzerPlugin implements AnalyzerPlugin {
  name = 'semantic'
  version = '1.0.0'
  dependencies = ['forms', 'buttons', 'links']

  async analyze(page: Page, inspector: ElementInspector): Promise<SemanticAnalysis>
}
```

**Capabilities:**
- **Page Type Inference** - Classifies page as login, product, article, list, etc.
- **Main Content Detection** - Finds largest content area (main, article, [role="main"])
- **Data Pattern Detection** - Identifies repeated structures (lists, grids, cards)
- **Primary Action Detection** - Finds main CTA button
- **AI Insights** - Generates actionable suggestions based on page type

### Events

```typescript
analyzer.on('plugin:registered', ({ name, version }) => {})
analyzer.on('plugin:unregistered', ({ name }) => {})
analyzer.on('analysis:start', ({ plugins }) => {})
analyzer.on('analysis:cached', ({ age }) => {})
analyzer.on('analysis:no-plugins', () => {})
analyzer.on('analysis:plugin:start', ({ name }) => {})
analyzer.on('analysis:plugin:complete', ({ name, duration, resultSize }) => {})
analyzer.on('analysis:plugin:error', ({ name, error }) => {})
analyzer.on('analysis:complete', ({ plugins, duration }) => {})
analyzer.on('cache:cleared', () => {})
```

### Usage Example

```typescript
import { PageAnalyzer } from '@teleport/cdp-core'
import { FormAnalyzerPlugin, SemanticAnalyzerPlugin } from '@teleport/cdp-core'

const analyzer = new PageAnalyzer(page)

// Register plugins
analyzer.registerPlugin(new FormAnalyzerPlugin())
analyzer.registerPlugin(new SemanticAnalyzerPlugin())

// Analyze page
const structure = await analyzer.analyze()

console.log('Page type:', structure.semantic.pageType)
console.log('Forms:', structure.forms.length)
console.log('Primary action:', structure.semantic.primaryAction)
console.log('AI insights:', structure.semantic.aiInsights?.suggestions)

// Run specific plugins only
const formsOnly = await analyzer.analyze({ plugins: ['forms'] })

// Custom plugin
class RedditAnalyzerPlugin implements AnalyzerPlugin {
  name = 'reddit'
  dependencies = ['semantic']

  async analyze(page: Page, inspector: ElementInspector) {
    const posts = await page.$$('.Post')
    return {
      subreddit: await page.$('h1').textContent(),
      postCount: posts.length,
    }
  }
}

analyzer.registerPlugin(new RedditAnalyzerPlugin())
const result = await analyzer.analyze()
console.log('Subreddit:', result.custom.reddit.subreddit)
```

---

## High-Level Wrappers

### BrowserSession

**Purpose:** Unified API that integrates all CDP core modules with sensible defaults.

**Location:** `neko-portal-cdp/src/core/BrowserSession.ts`

#### Interface

```typescript
export interface BrowserSessionOptions {
  cdpUrl?: string                  // Default: 'http://localhost:9223'
  sessionPath?: string             // Default: './output'
  autoLoad?: boolean               // Default: true
  networkFilters?: InterceptFilter[]
  enablePlugins?: boolean          // Default: true
  maxConnections?: number
  timeout?: number
}

export class BrowserSession extends EventEmitter {
  public page?: Page
  public interceptor?: NetworkInterceptor
  public sessionStore: SessionStore
  public analyzer?: PageAnalyzer
  public inspector?: ElementInspector
  public mapper?: CoordinateMapper

  constructor(options: BrowserSessionOptions = {})

  async connect(options?: {
    autoLoad?: boolean
    networkFilters?: InterceptFilter[]
    enablePlugins?: boolean
  }): Promise<void>

  initializeMapper(canvas, display, browser): void
  async goto(url: string, options?): Promise<void>
  async analyzePage(options?): Promise<any>
  async saveSession(filename?: string): Promise<string>
  async loadSession(filename: string): Promise<void>
  getInterceptedData(): any[]
  clearInterceptedData(): void
  async enableHoverTracking(): Promise<void>
  async disableHoverTracking(): Promise<void>
  async getElementAt(x: number, y: number): Promise<any>
  async release(): Promise<void>
  async disconnect(): Promise<void>
  async destroy(): Promise<void>
  getStats()
}
```

#### Key Features

1. **Auto-Initialization** - Automatically initializes all modules on connect
2. **Default Plugins** - Registers FormAnalyzerPlugin and SemanticAnalyzerPlugin
3. **Auto-Load Sessions** - Finds and loads latest session file
4. **Event Forwarding** - Forwards events from underlying modules
5. **Simplified API** - Convenient methods for common operations

#### Usage Example

```typescript
import { BrowserSession } from '@teleport/cdp-core'

const session = new BrowserSession({
  cdpUrl: 'http://localhost:9223',
  autoLoad: true,
  networkFilters: [
    { urlPattern: /\/api\//, bodyParser: 'json' }
  ],
})

// Connect and auto-initialize all modules
await session.connect()

// Navigate
await session.goto('https://reddit.com/r/programming')

// Analyze page
const structure = await session.analyzePage()
console.log('Page type:', structure.semantic.pageType)

// Get network data
const apiData = session.getInterceptedData()

// Save session
await session.saveSession('reddit-session.json')

// Cleanup
await session.destroy()
```

---

### FlowBuilder

**Purpose:** Fluent API for declarative browser automation workflows.

**Location:** `neko-portal-cdp/src/core/FlowBuilder.ts`

#### Interface

```typescript
export class FlowBuilder {
  constructor()

  // Navigation
  navigate(url: string, options?: { waitUntil?: string }): this

  // Interaction
  click(selector: string, options?: { timeout?: number }): this
  fill(selector: string, value: string): this
  type(selector: string, text: string, delay?: number): this
  select(selector: string, value: string): this
  hover(selector: string): this
  scroll(options: { x?, y?, key? }): this
  pressKey(key: string): this

  // Waiting
  wait(timeout: number): this
  waitFor(selector: string, options?): this
  waitAll(conditions: Array<{}>): this

  // Data extraction
  extract(selector: string, options?): this
  screenshot(path: string, options?): this

  // Session
  saveSession(path: string, options?): this
  loadSession(path: string): this

  // Network
  intercept(urlPattern: string | RegExp): this

  // Control flow
  loop(count: number, callback: (flow: FlowBuilder) => void): this
  forEach(itemsVariable: string, variableName: string, callback): this
  if(condition: string, thenCallback, elseCallback?): this

  // Custom
  custom(fn: (context) => Promise<any>, description?: string): this
  evaluate(code: string, args?: any): this

  // Variables
  setVariable(name: string, value: any): this

  // Execution
  build(): ActionGraph
  async execute(session: BrowserSession): Promise<Map<string, ActionResult>>
  generateCode(className: string, methodName: string): string
  clear(): this
  getStats()
}
```

#### Key Features

1. **Method Chaining** - All methods return `this` for fluent API
2. **Automatic Dependencies** - Sequential actions auto-depend on previous
3. **Nested Loops/Conditionals** - Callback-based nesting
4. **Variable Interpolation** - Use `$variableName` in action params
5. **Code Generation** - Export to TypeScript
6. **Built on ActionGraph** - Full feature parity with ActionGraph

#### Usage Example

```typescript
import { FlowBuilder, BrowserSession } from '@teleport/cdp-core'

const flow = new FlowBuilder()
  .navigate('https://reddit.com/r/typescript')
  .wait(2000)
  .loop(5, (loop) => {
    loop
      .scroll({ y: 500 })
      .wait(1000)
  })
  .extract('.Post h3', { type: 'text' })
  .screenshot('./reddit-feed.png')

const session = new BrowserSession()
await session.connect()

const results = await flow.execute(session)

console.log('Extracted posts:', results.get('extract-0').value)

// Generate code
const code = flow.generateCode('RedditScraper', 'scrapeFeed')
console.log(code)
```

---

## Plugin System

### Creating Custom Plugins

Plugins extend PageAnalyzer with domain-specific analysis.

#### Plugin Interface

```typescript
export interface AnalyzerPlugin {
  name: string
  version?: string
  dependencies?: string[]
  analyze(page: Page, inspector: ElementInspector): Promise<any>
  cleanup?(): Promise<void>
}
```

#### Example: Data Extraction Plugin

```typescript
import type { AnalyzerPlugin, Page, ElementInspector } from '@teleport/cdp-core'

export class DataExtractionPlugin implements AnalyzerPlugin {
  name = 'data-patterns'
  version = '1.0.0'

  async analyze(page: Page, inspector: ElementInspector) {
    const patterns: any[] = []

    // Detect repeated structures
    const listContainers = await page.$$('ul, ol, [class*="grid"]')

    for (const container of listContainers) {
      const items = await container.$$('li, .item, [class*="card"]')

      if (items.length < 2) continue

      const box = await container.boundingBox()
      if (!box) continue

      const containerMeta = await inspector.getElementAtPoint({
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
      })

      if (containerMeta) {
        // Analyze first item to infer fields
        const firstItem = items[0]
        const fields = await this.inferFields(firstItem)

        patterns.push({
          type: this.inferPatternType(containerMeta),
          container: containerMeta,
          itemCount: items.length,
          fields,
        })
      }
    }

    return patterns
  }

  private async inferFields(element: any): Promise<any[]> {
    // Analyze common patterns: titles, links, images, metadata
    const fields = []

    const links = await element.$$('a')
    for (const link of links) {
      const text = await link.textContent()
      const href = await link.getAttribute('href')

      fields.push({
        name: 'link',
        selector: 'a',
        example: text,
        type: 'link',
      })
    }

    // Add more field detection logic...

    return fields
  }

  private inferPatternType(container: any): 'list' | 'grid' | 'table' {
    const classes = container.classes.join(' ').toLowerCase()

    if (classes.includes('grid')) return 'grid'
    if (classes.includes('table')) return 'table'

    return 'list'
  }
}
```

#### Usage

```typescript
import { PageAnalyzer } from '@teleport/cdp-core'
import { DataExtractionPlugin } from './DataExtractionPlugin'

const analyzer = new PageAnalyzer(page)
analyzer.registerPlugin(new DataExtractionPlugin())

const structure = await analyzer.analyze()

console.log('Data patterns:', structure.custom['data-patterns'])
```

---

## Integration Patterns

### Pattern 1: Domain-Specific Client Library

Build specialized clients like `ChatGPTAutomationClient` or `BrowserAutomationClient`:

```typescript
import { BrowserSession } from '@teleport/cdp-core'

export class ChatGPTAutomationClient {
  private session: BrowserSession
  private conversationHistory: any[] = []

  constructor() {
    this.session = new BrowserSession({
      cdpUrl: 'http://localhost:9223',
      networkFilters: [
        { urlPattern: /\/backend-api\/conversation/, bodyParser: 'json' }
      ],
    })
  }

  async initialize() {
    await this.session.connect()

    // Listen for API responses
    this.session.on('network:data', ({ data }) => {
      if (data.message) {
        this.conversationHistory.push(data.message)
      }
    })
  }

  async navigateToChatGPT() {
    await this.session.goto('https://chatgpt.com')
  }

  async isAuthenticated(): Promise<boolean> {
    const structure = await this.session.analyzePage()
    return !structure.semantic.hasLogin
  }

  async sendMessage(message: string) {
    if (!this.session.page) throw new Error('Not initialized')

    // Find input
    await this.session.page.fill('textarea[data-id="root"]', message)
    await this.session.page.click('button[data-testid="send-button"]')

    // Wait for response
    await this.session.page.waitForSelector('.result-streaming', { state: 'hidden' })
  }

  async getCurrentConversation() {
    return this.conversationHistory
  }

  async destroy() {
    await this.session.destroy()
  }
}
```

### Pattern 2: Framework Adapter

Create SolidJS/React adapters:

```typescript
// cdp-solid/src/useCDPSession.ts
import { createSignal, createEffect, onCleanup } from 'solid-js'
import { BrowserSession } from '@teleport/cdp-core'

export function useCDPSession(options?) {
  const [session] = createSignal(new BrowserSession(options))
  const [connected, setConnected] = createSignal(false)
  const [page, setPage] = createSignal()

  createEffect(() => {
    const sess = session()

    sess.on('connected', () => {
      setConnected(true)
      setPage(sess.page)
    })

    sess.on('disconnected', () => {
      setConnected(false)
      setPage(undefined)
    })
  })

  onCleanup(() => {
    session().destroy()
  })

  return {
    session,
    connected,
    page,
    connect: () => session().connect(),
    disconnect: () => session().disconnect(),
  }
}
```

### Pattern 3: NeuroForge Integration

Integrate with AI overlay for element detection:

```typescript
import { BrowserSession, CoordinateMapper } from '@teleport/cdp-core'

export class NeuroForgeIntegration {
  private session: BrowserSession
  private mapper: CoordinateMapper

  async initialize(canvasRef, videoRef, remoteResolution) {
    this.session = new BrowserSession()
    await this.session.connect()

    // Initialize coordinate mapper
    this.mapper = new CoordinateMapper(
      { width: canvasRef.width, height: canvasRef.height },
      { width: videoRef.videoWidth, height: videoRef.videoHeight },
      remoteResolution
    )

    this.session.mapper = this.mapper

    // Enable hover tracking
    await this.session.enableHoverTracking()

    // Listen for hover events
    this.session.on('element:hover', ({ element }) => {
      // Transform bounds to canvas coordinates
      const canvasBounds = this.mapper.browserBoundsToCanvas(element.bounds)

      // Draw highlight on overlay
      this.drawHighlight(canvasBounds, element)
    })
  }

  async handleCanvasClick(e: MouseEvent) {
    const canvasPoint = {
      x: e.offsetX,
      y: e.offsetY,
    }

    // Transform to browser coordinates
    const browserPoint = this.mapper.canvasToBrowser(canvasPoint)

    // Get element at point
    const element = await this.session.getElementAt(browserPoint.x, browserPoint.y)

    if (element) {
      console.log('Clicked element:', element.tag, element.selectors.smart)
      // Generate action, add to ActionGraph, etc.
    }
  }

  private drawHighlight(bounds, element) {
    const canvas = this.canvasRef
    const ctx = canvas.getContext('2d')

    ctx.strokeStyle = element.isInteractive ? '#00ff00' : '#ffff00'
    ctx.lineWidth = 2
    ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height)

    // Draw tooltip
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)'
    ctx.fillRect(bounds.x, bounds.y - 20, 200, 20)

    ctx.fillStyle = '#fff'
    ctx.font = '12px monospace'
    ctx.fillText(element.selectors.smart || element.tag, bounds.x + 5, bounds.y - 5)
  }
}
```

---

## Advanced Examples

### Example 1: Reddit Post Scraper

```typescript
import { BrowserSession, FlowBuilder } from '@teleport/cdp-core'

async function scrapeReddit(subreddit: string, scrollCount: number = 5) {
  const session = new BrowserSession({
    networkFilters: [
      { urlPattern: /\/api\/v1\//, bodyParser: 'json' }
    ],
  })

  await session.connect()

  const flow = new FlowBuilder()
    .navigate(`https://reddit.com/r/${subreddit}`)
    .wait(2000)
    .loop(scrollCount, (loop) => {
      loop.scroll({ y: 1000 }).wait(1500)
    })
    .custom(async (ctx) => {
      const posts = await ctx.page.$$('.Post')
      const results = []

      for (const post of posts) {
        const title = await post.$eval('h3', el => el.textContent)
        const author = await post.$eval('[data-testid="post-author"]', el => el.textContent)
        const link = await post.$eval('a[data-click-id="body"]', el => el.href)

        results.push({ title, author, link })
      }

      return results
    }, 'Extract post data')

  const results = await flow.execute(session)
  const posts = results.get('custom-0').value

  console.log(`Scraped ${posts.length} posts from r/${subreddit}`)

  await session.destroy()

  return posts
}

// Usage
const posts = await scrapeReddit('typescript', 10)
console.log(posts)
```

### Example 2: Form Auto-Fill with Intent Detection

```typescript
import { BrowserSession } from '@teleport/cdp-core'

async function autoFillForm(url: string, formData: Record<string, string>) {
  const session = new BrowserSession()
  await session.connect()

  await session.goto(url)

  // Analyze page to find forms
  const structure = await session.analyzePage()

  // Find login or registration form
  const targetForm = structure.forms.find(
    f => f.intent === 'login' || f.intent === 'registration'
  )

  if (!targetForm) {
    throw new Error('No login/registration form found')
  }

  console.log(`Found ${targetForm.intent} form with ${targetForm.inputs.length} inputs`)

  // Fill inputs based on name/type
  for (const input of targetForm.inputs) {
    const name = input.name || input.type
    const value = formData[name]

    if (value && input.element.selectors.smart) {
      await session.page!.fill(input.element.selectors.smart, value)
      console.log(`Filled ${name}: ${value}`)
    }
  }

  // Submit form
  if (targetForm.submitButton) {
    await session.page!.click(targetForm.submitButton.element.selectors.smart!)
    await session.page!.waitForNavigation()
  }

  // Save authenticated session
  await session.saveSession(`${targetForm.intent}-session.json`)

  await session.destroy()
}

// Usage
await autoFillForm('https://example.com/login', {
  email: 'user@example.com',
  password: 'SecurePassword123',
})
```

### Example 3: Network Interception & Data Export

```typescript
import { BrowserSession } from '@teleport/cdp-core'
import { writeFile } from 'fs/promises'

async function captureAPIData(url: string, apiPattern: RegExp, scrollCount: number) {
  const session = new BrowserSession({
    networkFilters: [
      { urlPattern: apiPattern, bodyParser: 'json' }
    ],
  })

  await session.connect()

  await session.goto(url)

  // Scroll to trigger API calls
  for (let i = 0; i < scrollCount; i++) {
    await session.page!.evaluate(() => window.scrollBy(0, 1000))
    await session.page!.waitForTimeout(1500)
  }

  // Get all intercepted data
  const data = session.getInterceptedData()

  console.log(`Captured ${data.length} API responses`)

  // Export to JSON
  await writeFile('./captured-data.json', JSON.stringify(data, null, 2))

  await session.destroy()

  return data
}

// Usage
const data = await captureAPIData(
  'https://tiktok.com/foryou',
  /\/api\/recommend\/item_list/,
  10
)
```

### Example 4: Multi-Page Workflow with Conditionals

```typescript
import { FlowBuilder, BrowserSession } from '@teleport/cdp-core'

async function intelligentScrape() {
  const session = new BrowserSession()
  await session.connect()

  const flow = new FlowBuilder()
    .navigate('https://example.com')
    .wait(1000)

    // Check if login required
    .custom(async (ctx) => {
      const structure = await session.analyzePage!()
      ctx.variables.set('needsLogin', structure.semantic.hasLogin)
      return { needsLogin: structure.semantic.hasLogin }
    })

    // Conditional login
    .if('vars.needsLogin', (thenFlow) => {
      thenFlow
        .fill('input[name="email"]', 'user@example.com')
        .fill('input[name="password"]', 'password')
        .click('button[type="submit"]')
        .wait(2000)
    })

    // Navigate to target page
    .navigate('https://example.com/data')
    .wait(2000)

    // Extract data
    .extract('.data-item', { type: 'text' })

    // Save session for reuse
    .saveSession('./example-session.json')

  const results = await flow.execute(session)

  console.log('Extracted data:', results.get('extract-0').value)

  await session.destroy()
}
```

---

## Best Practices

### 1. Resource Management

```typescript
// ✅ Good: Always destroy sessions
const session = new BrowserSession()
try {
  await session.connect()
  // ... use session
} finally {
  await session.destroy()
}

// ✅ Good: Use pool for multiple concurrent tasks
const pool = new CDPSessionPool({ cdpUrl: '...', maxConnections: 10 })
const sessions = await Promise.all([
  pool.acquire(),
  pool.acquire(),
  pool.acquire(),
])
// ... use sessions ...
await Promise.all(sessions.map(s => pool.release(s.id)))
```

### 2. Error Handling

```typescript
// ✅ Good: Handle errors gracefully
const graph = new ActionGraph()

graph.addAction({
  type: 'click',
  selector: '.optional-button',
  metadata: { required: false },  // Won't halt execution if fails
  dependencies: [],
})

graph.on('action:error', ({ id, error }) => {
  console.log(`Action ${id} failed:`, error.message)
})
```

### 3. Event Monitoring

```typescript
// ✅ Good: Monitor events for debugging
const session = new BrowserSession()

session.on('network:data', ({ response, data }) => {
  console.log(`[API] ${response.request.url}:`, data)
})

session.on('element:hover', ({ element }) => {
  console.log(`[Hover] ${element.tag} - ${element.selectors.smart}`)
})

session.on('error', ({ error }) => {
  console.error('[Error]', error)
})
```

### 4. Code Generation

```typescript
// ✅ Good: Use FlowBuilder for rapid prototyping, then export to code
const flow = new FlowBuilder()
  .navigate('https://example.com')
  .click('.login')
  .fill('input[name="email"]', 'test@example.com')
  .fill('input[name="password"]', 'password')
  .click('button[type="submit"]')

// Generate production code
const code = flow.generateCode('LoginAutomation', 'login')

// Save to file for manual refinement
await writeFile('./generated-automation.ts', code)
```

### 5. Plugin Development

```typescript
// ✅ Good: Use dependencies to ensure data availability
export class MyPlugin implements AnalyzerPlugin {
  name = 'my-plugin'
  dependencies = ['forms', 'semantic']  // Runs after these plugins

  async analyze(page: Page, inspector: ElementInspector) {
    // Access results from other plugins
    const forms = inspector.cache.get('forms')
    const semantic = inspector.cache.get('semantic')

    // ... do analysis
  }
}
```

---

## Testing

### Unit Testing Core Modules

```typescript
import { describe, it, expect, beforeEach } from 'vitest'
import { CoordinateMapper } from '@teleport/cdp-core'

describe('CoordinateMapper', () => {
  let mapper: CoordinateMapper

  beforeEach(() => {
    mapper = new CoordinateMapper(
      { width: 900, height: 540 },
      { width: 960, height: 540 },
      { width: 1920, height: 1080 }
    )
  })

  it('should transform canvas to browser coordinates', () => {
    const result = mapper.canvasToBrowser({ x: 450, y: 270 })
    expect(result).toEqual({ x: 960, y: 540 })
  })

  it('should transform browser to canvas coordinates', () => {
    const result = mapper.browserToCanvas({ x: 1920, y: 1080 })
    expect(result).toEqual({ x: 900, y: 540 })
  })
})
```

### Integration Testing

```typescript
import { describe, it, expect } from 'vitest'
import { BrowserSession } from '@teleport/cdp-core'

describe('BrowserSession Integration', () => {
  it('should connect and analyze page', async () => {
    const session = new BrowserSession({
      cdpUrl: 'http://localhost:9223',
    })

    await session.connect()
    await session.goto('https://example.com')

    const structure = await session.analyzePage()

    expect(structure.semantic.pageType).toBeDefined()
    expect(structure.forms).toBeInstanceOf(Array)

    await session.destroy()
  })
})
```

---

## Migration from Legacy Code

### Before: Framework-Coupled

```typescript
// lib/browser-automation-client.ts (old)
import { createSignal } from 'solid-js'

export class BrowserAutomationClient {
  private [page, setPage] = createSignal<Page>()

  async initialize() {
    const browser = await chromium.connectOverCDP('http://localhost:9223')
    const context = browser.contexts()[0]
    const page = context.pages()[0]

    setPage(page)  // ❌ Framework-specific

    // Manual network interception
    page.on('response', async (response) => {
      if (response.url().includes('/api/')) {
        const data = await response.json()
        this.apiData.push(data)
      }
    })
  }
}
```

### After: Framework-Agnostic

```typescript
// lib/browser-automation-client.ts (new)
import { BrowserSession } from '@teleport/cdp-core'

export class BrowserAutomationClient {
  private session: BrowserSession

  constructor() {
    this.session = new BrowserSession({
      cdpUrl: 'http://localhost:9223',
      networkFilters: [
        { urlPattern: /\/api\//, bodyParser: 'json' }
      ],
    })
  }

  async initialize() {
    await this.session.connect()
  }

  getPage() {
    return this.session.page
  }

  getAPIData() {
    return this.session.getInterceptedData()
  }
}
```

---

## Performance Considerations

### Connection Pooling

```typescript
// ✅ Reuse connections for multiple operations
const pool = new CDPSessionPool({
  cdpUrl: 'http://localhost:9223',
  maxConnections: 10,
  idleTimeout: 120000,  // Keep idle for 2 minutes
})

// Multiple concurrent tasks
await Promise.all([
  scrapeTask1(pool),
  scrapeTask2(pool),
  scrapeTask3(pool),
])

async function scrapeTask1(pool: CDPSessionPool) {
  const session = await pool.acquire()
  // ... do work
  await pool.release(session.id)  // Return to pool
}
```

### Cache Management

```typescript
// ✅ Use cache timeout for frequently-analyzed pages
const analyzer = new PageAnalyzer(page)

// First analysis: full execution
const structure1 = await analyzer.analyze({ timeout: 10000 })

// Within 10s: returns cached result
const structure2 = await analyzer.analyze({ timeout: 10000 })

// Force fresh analysis
const structure3 = await analyzer.analyze({ fresh: true })
```

### Selective Plugin Execution

```typescript
// ✅ Only run needed plugins
const analyzer = new PageAnalyzer(page)

// Register all plugins
analyzer.registerPlugin(new FormAnalyzerPlugin())
analyzer.registerPlugin(new SemanticAnalyzerPlugin())
analyzer.registerPlugin(new DataExtractionPlugin())

// Only run forms plugin (fast)
const forms = await analyzer.analyze({ plugins: ['forms'] })
```

---

## Troubleshooting

### Common Issues

**1. CDP Connection Refused**

```typescript
// ❌ Wrong CDP URL
const session = new BrowserSession({ cdpUrl: 'http://localhost:9222' })

// ✅ Correct (default Neko port)
const session = new BrowserSession({ cdpUrl: 'http://localhost:9223' })
```

**2. Element Not Found**

```typescript
// ❌ Element might not be visible yet
const element = await inspector.getElementAtPoint({ x: 100, y: 100 })

// ✅ Wait for page load
await page.waitForLoadState('networkidle')
const element = await inspector.getElementAtPoint({ x: 100, y: 100 })
```

**3. Network Interception Not Working**

```typescript
// ❌ Start interception after navigation
await page.goto('https://example.com')
await interceptor.start()  // Too late!

// ✅ Start before navigation
await interceptor.start()
await page.goto('https://example.com')
```

**4. Coordinate Mapping Off**

```typescript
// ❌ Using wrong dimensions
const mapper = new CoordinateMapper(
  { width: 900, height: 540 },
  { width: 900, height: 540 },  // Wrong! Should be video element size
  { width: 1920, height: 1080 }
)

// ✅ Use actual element dimensions
const videoEl = document.querySelector('video')
const mapper = new CoordinateMapper(
  { width: canvas.width, height: canvas.height },
  { width: videoEl.videoWidth, height: videoEl.videoHeight },
  { width: 1920, height: 1080 }
)
```

---

## API Reference Summary

### Core Modules

| Module | Purpose | Key Methods |
|--------|---------|-------------|
| **CDPSessionPool** | Connection pooling | `acquire()`, `release()`, `destroy()`, `cleanup()` |
| **ElementInspector** | Element detection | `getElementAtPoint()`, `enableHoverTracking()` |
| **NetworkInterceptor** | Network capture | `start()`, `stop()`, `getData()`, `addFilter()` |
| **ActionGraph** | Workflow execution | `addAction()`, `execute()`, `generateCode()` |
| **SessionStore** | State persistence | `extractFromPage()`, `applyToPage()`, `save()`, `load()` |
| **CoordinateMapper** | Coordinate transforms | `canvasToBrowser()`, `browserToCanvas()`, `hitTest()` |
| **PageAnalyzer** | DOM analysis | `registerPlugin()`, `analyze()`, `getPluginResult()` |

### High-Level Wrappers

| Wrapper | Purpose | Key Methods |
|---------|---------|-------------|
| **BrowserSession** | Unified API | `connect()`, `goto()`, `analyzePage()`, `saveSession()` |
| **FlowBuilder** | Fluent API | `navigate()`, `click()`, `fill()`, `loop()`, `execute()` |

### Built-In Plugins

| Plugin | Purpose | Analyzes |
|--------|---------|----------|
| **FormAnalyzerPlugin** | Form detection | Forms, inputs, submit buttons, intent classification |
| **SemanticAnalyzerPlugin** | Page understanding | Page type, main content, data patterns, AI insights |

---

## Conclusion

The CDP Core Library provides a **complete, production-ready foundation** for browser automation. All modules are **fully implemented** and **tested** in `neko-portal-cdp/src/core/`.

### Next Steps

1. **Explore Examples** - Run the advanced examples to see capabilities
2. **Build Domain Clients** - Create specialized clients for your use case
3. **Develop Plugins** - Extend PageAnalyzer with custom analyzers
4. **Integrate with NeuroForge** - Use coordinate mapping for AI overlay
5. **Generate Code** - Use FlowBuilder to prototype, then export to TypeScript

### Resources

- **Source Code:** `neko-portal-cdp/src/core/`
- **Type Definitions:** `neko-portal-cdp/src/core/types.ts`
- **Plugin Examples:** `neko-portal-cdp/src/core/plugins/`
- **Integration Examples:** `neko-portal-cdp/src/solidjs/` (SolidJS adapters)

---

**Document Version:** 2.0
**Last Updated:** 2025-10-21
**Implementation Status:** ✅ Complete
