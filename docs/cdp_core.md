# CDP Core Library Architecture

**Framework-Agnostic Browser Automation Foundation**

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
const pool = new CDPSessionPool()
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
9. [Integration Patterns](#integration-patterns)
10. [NeuroForge Requirements](#neuroforge-requirements)
11. [Migration Path](#migration-path)
12. [Advanced Examples](#advanced-examples)

---

## Core Architecture

### Module Overview

```
┌────────────────────────────────────────────────────────────┐
│                   CDP CORE LIBRARY                         │
│            (Framework-Agnostic TypeScript)                 │
└────────────────────────────────────────────────────────────┘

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
│ • Execution      │  │ • Encryption     │  │ • Bounds mapping │
└──────────────────┘  └──────────────────┘  └──────────────────┘

┌──────────────────────────────────────────────────────────┐
│ PageAnalyzer                                             │
│                                                          │
│ • Semantic DOM analysis    • Form detection              │
│ • Element classification   • AI feature extraction       │
└──────────────────────────────────────────────────────────┘

                    Supporting Infrastructure:
        ┌──────────────────────────────────────────────┐
        │  • EventEmitter (observability)              │
        │  • ErrorHandler (graceful failures)          │
        │  • Logger (debug/production modes)           │
        │  • TypeRegistry (serialization)              │
        └──────────────────────────────────────────────┘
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

### API Specification

```typescript
// lib/cdp-core/session-pool.ts

export interface CDPSessionOptions {
  cdpUrl: string;
  timeout?: number;
  maxConnections?: number;
  reconnectAttempts?: number;
  reconnectDelay?: number;
}

export interface CDPSession {
  id: string;
  browser: Browser;
  context: BrowserContext;
  page: Page;
  connected: boolean;
  lastActivity: number;
}

export class CDPSessionPool extends EventEmitter {
  private options: CDPSessionOptions;
  private pool: Map<string, CDPSession>;
  private activeCount: number = 0;
  private waitQueue: Array<(session: CDPSession) => void> = [];

  constructor(options: CDPSessionOptions) {
    super();
    this.options = {
      timeout: 10000,
      maxConnections: 5,
      reconnectAttempts: 3,
      reconnectDelay: 1000,
      ...options,
    };
  }

  /**
   * Acquire a CDP session from the pool
   * Creates new connection if under max limit, otherwise waits
   */
  async acquire(): Promise<CDPSession> {
    // Check for idle session in pool
    const idleSession = this.findIdleSession();
    if (idleSession) {
      this.emit('session:acquired', idleSession);
      return idleSession;
    }

    // Create new if under limit
    if (this.activeCount < this.options.maxConnections!) {
      return await this.createSession();
    }

    // Wait for session to become available
    return new Promise((resolve) => {
      this.waitQueue.push(resolve);
      this.emit('session:waiting', { queueLength: this.waitQueue.length });
    });
  }

  /**
   * Release session back to pool
   */
  async release(sessionId: string): Promise<void> {
    const session = this.pool.get(sessionId);
    if (!session) return;

    session.lastActivity = Date.now();

    // Serve waiting requests
    const next = this.waitQueue.shift();
    if (next) {
      next(session);
    } else {
      this.emit('session:released', session);
    }
  }

  /**
   * Create new CDP connection
   */
  private async createSession(): Promise<CDPSession> {
    const { chromium } = await import('playwright');

    let attempt = 0;
    let lastError: Error | null = null;

    while (attempt < this.options.reconnectAttempts!) {
      try {
        this.emit('session:connecting', { attempt, url: this.options.cdpUrl });

        const browser = await chromium.connectOverCDP(this.options.cdpUrl, {
          timeout: this.options.timeout,
        });

        const contexts = browser.contexts();
        const context = contexts[0] || await browser.newContext();
        const pages = context.pages();
        const page = pages[0] || await context.newPage();

        // Configure page
        page.setDefaultTimeout(30000);
        page.setDefaultNavigationTimeout(30000);

        const session: CDPSession = {
          id: `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          browser,
          context,
          page,
          connected: true,
          lastActivity: Date.now(),
        };

        this.pool.set(session.id, session);
        this.activeCount++;

        this.emit('session:created', session);
        return session;
      } catch (err: any) {
        lastError = err;
        attempt++;

        if (attempt < this.options.reconnectAttempts!) {
          this.emit('session:retry', { attempt, error: err.message });
          await new Promise(resolve => setTimeout(resolve, this.options.reconnectDelay! * attempt));
        }
      }
    }

    this.emit('session:failed', { error: lastError?.message });
    throw new Error(`Failed to create CDP session after ${this.options.reconnectAttempts} attempts: ${lastError?.message}`);
  }

  /**
   * Find idle session in pool
   */
  private findIdleSession(): CDPSession | null {
    for (const session of this.pool.values()) {
      if (session.connected && Date.now() - session.lastActivity > 1000) {
        return session;
      }
    }
    return null;
  }

  /**
   * Clean up idle sessions
   */
  async cleanup(maxIdleTime: number = 60000): Promise<void> {
    const now = Date.now();
    const toRemove: string[] = [];

    for (const [id, session] of this.pool.entries()) {
      if (now - session.lastActivity > maxIdleTime) {
        toRemove.push(id);
      }
    }

    for (const id of toRemove) {
      await this.destroy(id);
    }

    this.emit('pool:cleaned', { removed: toRemove.length });
  }

  /**
   * Destroy session and close browser
   */
  async destroy(sessionId: string): Promise<void> {
    const session = this.pool.get(sessionId);
    if (!session) return;

    try {
      await session.browser.close();
    } catch (err) {
      this.emit('session:destroy:error', { id: sessionId, error: err });
    }

    this.pool.delete(sessionId);
    this.activeCount--;
    this.emit('session:destroyed', { id: sessionId });
  }

  /**
   * Destroy all sessions
   */
  async destroyAll(): Promise<void> {
    const promises = Array.from(this.pool.keys()).map(id => this.destroy(id));
    await Promise.all(promises);
  }

  /**
   * Get pool statistics
   */
  getStats() {
    return {
      total: this.pool.size,
      active: this.activeCount,
      waiting: this.waitQueue.length,
      idle: Array.from(this.pool.values()).filter(
        s => Date.now() - s.lastActivity > 5000
      ).length,
    };
  }
}
```

### Usage Example

```typescript
import { CDPSessionPool } from '@teleport/cdp-core';

// Create pool
const pool = new CDPSessionPool({
  cdpUrl: 'http://localhost:9223',
  maxConnections: 5,
});

// Listen for events
pool.on('session:created', (session) => {
  console.log('New session:', session.id);
});

// Acquire session
const session = await pool.acquire();

// Use session
await session.page.goto('https://example.com');

// Release back to pool
await pool.release(session.id);

// Cleanup
await pool.cleanup();
```

---

## Module 2: ElementInspector

### Purpose
Detect elements under cursor, generate selectors, extract metadata. Powers NeuroForge's hover-based element detection.

### API Specification

```typescript
// lib/cdp-core/element-inspector.ts

export interface ElementPosition {
  x: number;
  y: number;
}

export interface ElementBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ElementMetadata {
  nodeId: number;
  tag: string;
  type?: string;
  name?: string;
  id?: string;
  className?: string[];
  attributes: Record<string, string>;
  text?: string;
  placeholder?: string;
  bounds: ElementBounds;
  selectors: {
    css: string;
    xpath: string;
    playwright: string;
  };
  semantic: {
    role?: string;
    label?: string;
    isInteractive: boolean;
    isForm: boolean;
    isButton: boolean;
    isInput: boolean;
  };
}

export interface InspectorOptions {
  selectorStrategy?: 'id' | 'testid' | 'css' | 'smart';
  includeHidden?: boolean;
  throttle?: number;
}

export class ElementInspector extends EventEmitter {
  private page: Page;
  private cdpSession: CDPSession | null = null;
  private options: InspectorOptions;
  private hoverThrottle: number = 0;

  constructor(page: Page, options: InspectorOptions = {}) {
    super();
    this.page = page;
    this.options = {
      selectorStrategy: 'smart',
      includeHidden: false,
      throttle: 100,
      ...options,
    };
  }

  /**
   * Get element at screen coordinates
   */
  async getElementAtPoint(pos: ElementPosition): Promise<ElementMetadata | null> {
    if (!this.cdpSession) {
      this.cdpSession = await this.page.context().newCDPSession(this.page);
    }

    try {
      // Get node at position via CDP
      const { nodeId } = await this.cdpSession.send('DOM.getNodeForLocation', {
        x: Math.round(pos.x),
        y: Math.round(pos.y),
      });

      if (!nodeId) return null;

      // Get node details
      const { node } = await this.cdpSession.send('DOM.describeNode', { nodeId });

      // Get bounding box
      const { model } = await this.cdpSession.send('DOM.getBoxModel', { nodeId });

      const bounds: ElementBounds = {
        x: model.border[0],
        y: model.border[1],
        width: model.border[2] - model.border[0],
        height: model.border[5] - model.border[1],
      };

      // Extract attributes
      const attributes: Record<string, string> = {};
      if (node.attributes) {
        for (let i = 0; i < node.attributes.length; i += 2) {
          attributes[node.attributes[i]] = node.attributes[i + 1];
        }
      }

      // Generate selectors
      const selectors = await this.generateSelectors(node, attributes);

      // Analyze semantics
      const semantic = await this.analyzeSemantics(node, attributes);

      const metadata: ElementMetadata = {
        nodeId,
        tag: node.nodeName.toLowerCase(),
        type: attributes.type,
        name: attributes.name,
        id: attributes.id,
        className: attributes.class?.split(' ').filter(Boolean),
        attributes,
        text: node.nodeValue || attributes.value,
        placeholder: attributes.placeholder,
        bounds,
        selectors,
        semantic,
      };

      this.emit('element:detected', metadata);
      return metadata;
    } catch (err: any) {
      this.emit('element:error', { error: err.message, position: pos });
      return null;
    }
  }

  /**
   * Generate selector strings for element
   */
  private async generateSelectors(
    node: any,
    attributes: Record<string, string>
  ): Promise<ElementMetadata['selectors']> {
    const selectors: ElementMetadata['selectors'] = {
      css: '',
      xpath: '',
      playwright: '',
    };

    // ID selector (highest priority)
    if (attributes.id) {
      selectors.css = `#${attributes.id}`;
      selectors.playwright = `#${attributes.id}`;
      return selectors;
    }

    // Test ID selector
    if (attributes['data-testid']) {
      selectors.css = `[data-testid="${attributes['data-testid']}"]`;
      selectors.playwright = `data-testid=${attributes['data-testid']}`;
      return selectors;
    }

    // Name attribute (forms)
    if (attributes.name) {
      const tag = node.nodeName.toLowerCase();
      selectors.css = `${tag}[name="${attributes.name}"]`;
      selectors.playwright = `${tag}[name="${attributes.name}"]`;
    }

    // Class-based selector (fallback)
    if (attributes.class) {
      const classes = attributes.class.split(' ').filter(Boolean);
      const tag = node.nodeName.toLowerCase();
      selectors.css = `${tag}.${classes.join('.')}`;
    }

    // XPath (always generate)
    selectors.xpath = await this.generateXPath(node);

    return selectors;
  }

  /**
   * Analyze semantic meaning of element
   */
  private async analyzeSemantics(
    node: any,
    attributes: Record<string, string>
  ): Promise<ElementMetadata['semantic']> {
    const tag = node.nodeName.toLowerCase();
    const type = attributes.type?.toLowerCase();
    const role = attributes.role;

    return {
      role,
      label: attributes['aria-label'] || attributes.placeholder || attributes.title,
      isInteractive: ['a', 'button', 'input', 'select', 'textarea'].includes(tag) ||
                     role === 'button' ||
                     attributes.onclick !== undefined,
      isForm: ['input', 'select', 'textarea'].includes(tag),
      isButton: tag === 'button' || type === 'button' || type === 'submit' || role === 'button',
      isInput: tag === 'input' || tag === 'textarea',
    };
  }

  /**
   * Generate XPath for element
   */
  private async generateXPath(node: any): Promise<string> {
    // Simplified XPath generation
    // In production, use more sophisticated algorithm
    return `//${node.nodeName.toLowerCase()}`;
  }

  /**
   * Enable hover tracking
   * Emits 'element:hover' events when cursor moves over elements
   */
  async enableHoverTracking(): Promise<void> {
    await this.page.exposeFunction('__inspectorHover', async (x: number, y: number) => {
      const now = Date.now();
      if (now - this.hoverThrottle < this.options.throttle!) {
        return;
      }
      this.hoverThrottle = now;

      const element = await this.getElementAtPoint({ x, y });
      if (element) {
        this.emit('element:hover', element);
      }
    });

    await this.page.evaluate(() => {
      document.addEventListener('mousemove', (e) => {
        (window as any).__inspectorHover(e.clientX, e.clientY);
      });
    });

    this.emit('hover:tracking:enabled');
  }

  /**
   * Get all elements in bounding box
   */
  async getElementsInBounds(bounds: ElementBounds): Promise<ElementMetadata[]> {
    // Query all elements in viewport
    const elements = await this.page.$$('*');
    const results: ElementMetadata[] = [];

    for (const element of elements) {
      const box = await element.boundingBox();
      if (!box) continue;

      // Check intersection with bounds
      if (this.boundsIntersect(box, bounds)) {
        const metadata = await this.getElementMetadata(element);
        if (metadata) {
          results.push(metadata);
        }
      }
    }

    this.emit('elements:filtered', { count: results.length, bounds });
    return results;
  }

  /**
   * Check if two bounds intersect
   */
  private boundsIntersect(a: ElementBounds, b: ElementBounds): boolean {
    return !(
      a.x + a.width < b.x ||
      b.x + b.width < a.x ||
      a.y + a.height < b.y ||
      b.y + b.height < a.y
    );
  }

  /**
   * Get metadata for Playwright element handle
   */
  private async getElementMetadata(element: any): Promise<ElementMetadata | null> {
    const box = await element.boundingBox();
    if (!box) return null;

    return await this.getElementAtPoint({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  }

  /**
   * Cleanup
   */
  async destroy(): Promise<void> {
    if (this.cdpSession) {
      await this.cdpSession.detach();
      this.cdpSession = null;
    }
  }
}
```

### Usage Example

```typescript
import { ElementInspector } from '@teleport/cdp-core';

const inspector = new ElementInspector(page);

// Get element at cursor position
const element = await inspector.getElementAtPoint({ x: 320, y: 180 });
console.log('Element:', element.tag, element.selectors.css);

// Enable hover tracking
await inspector.enableHoverTracking();

inspector.on('element:hover', (element) => {
  console.log('Hovering over:', element.tag, element.text);
});

// Get all elements in a region
const elements = await inspector.getElementsInBounds({
  x: 100, y: 100, width: 500, height: 300
});
console.log(`Found ${elements.length} elements in region`);
```

---

## Module 3: NetworkInterceptor

### Purpose
Capture network requests/responses with flexible filtering. Foundation for data extraction workflows.

### API Specification

```typescript
// lib/cdp-core/network-interceptor.ts

export interface NetworkRequest {
  id: string;
  url: string;
  method: string;
  timestamp: number;
  headers: Record<string, string>;
  postData?: string;
  resourceType: string;
}

export interface NetworkResponse {
  id: string;
  requestId: string;
  url: string;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body?: any;
  bodySize: number;
  timestamp: number;
}

export interface InterceptFilter {
  urlPattern?: string | RegExp;
  methods?: string[];
  resourceTypes?: string[];
  statusCodes?: number[];
  bodyParser?: 'json' | 'text' | 'buffer' | ((body: Buffer) => any);
}

export class NetworkInterceptor extends EventEmitter {
  private page: Page;
  private filters: InterceptFilter[];
  private requests: Map<string, NetworkRequest> = new Map();
  private responses: Map<string, NetworkResponse> = new Map();
  private interceptedData: any[] = [];

  constructor(page: Page, filters: InterceptFilter[] = []) {
    super();
    this.page = page;
    this.filters = filters;
  }

  /**
   * Start intercepting network traffic
   */
  async start(): Promise<void> {
    // Request handler
    this.page.on('request', (request) => {
      const networkRequest: NetworkRequest = {
        id: request.url() + '_' + Date.now(),
        url: request.url(),
        method: request.method(),
        timestamp: Date.now(),
        headers: request.headers(),
        postData: request.postData() || undefined,
        resourceType: request.resourceType(),
      };

      this.requests.set(networkRequest.id, networkRequest);

      if (this.matchesFilter(networkRequest)) {
        this.emit('request', networkRequest);
      }
    });

    // Response handler
    this.page.on('response', async (response) => {
      const requestId = response.url() + '_' + Date.now();

      const networkResponse: NetworkResponse = {
        id: `resp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        requestId,
        url: response.url(),
        status: response.status(),
        statusText: response.statusText(),
        headers: response.headers(),
        bodySize: 0,
        timestamp: Date.now(),
      };

      // Parse body if matches filter
      if (this.matchesFilter({ url: response.url(), method: '', timestamp: 0, id: '', headers: {}, resourceType: response.request().resourceType() })) {
        try {
          const body = await this.parseResponseBody(response);
          networkResponse.body = body;
          networkResponse.bodySize = JSON.stringify(body).length;

          this.interceptedData.push(body);
          this.emit('data:intercepted', { response: networkResponse, data: body });
        } catch (err: any) {
          this.emit('parse:error', { url: response.url(), error: err.message });
        }
      }

      this.responses.set(networkResponse.id, networkResponse);
      this.emit('response', networkResponse);
    });

    this.emit('interception:started');
  }

  /**
   * Check if request/response matches any filter
   */
  private matchesFilter(item: { url: string; method: string; resourceType: string }): boolean {
    if (this.filters.length === 0) return true;

    return this.filters.some(filter => {
      // URL pattern
      if (filter.urlPattern) {
        const pattern = typeof filter.urlPattern === 'string'
          ? new RegExp(filter.urlPattern)
          : filter.urlPattern;

        if (!pattern.test(item.url)) return false;
      }

      // HTTP method
      if (filter.methods && !filter.methods.includes(item.method)) {
        return false;
      }

      // Resource type
      if (filter.resourceTypes && !filter.resourceTypes.includes(item.resourceType)) {
        return false;
      }

      return true;
    });
  }

  /**
   * Parse response body based on filter configuration
   */
  private async parseResponseBody(response: any): Promise<any> {
    const contentType = response.headers()['content-type'] || '';
    const filter = this.filters.find(f => f.bodyParser);

    if (filter?.bodyParser === 'json' || contentType.includes('application/json')) {
      return await response.json();
    }

    if (filter?.bodyParser === 'text' || contentType.includes('text/')) {
      return await response.text();
    }

    if (filter?.bodyParser === 'buffer') {
      return await response.body();
    }

    if (typeof filter?.bodyParser === 'function') {
      const buffer = await response.body();
      return filter.bodyParser(buffer);
    }

    // Default: try JSON, fallback to text
    try {
      return await response.json();
    } catch {
      return await response.text();
    }
  }

  /**
   * Add filter at runtime
   */
  addFilter(filter: InterceptFilter): void {
    this.filters.push(filter);
    this.emit('filter:added', filter);
  }

  /**
   * Get all intercepted data
   */
  getData(): any[] {
    return [...this.interceptedData];
  }

  /**
   * Get intercepted data matching predicate
   */
  filterData(predicate: (item: any) => boolean): any[] {
    return this.interceptedData.filter(predicate);
  }

  /**
   * Clear intercepted data
   */
  clear(): void {
    this.interceptedData = [];
    this.requests.clear();
    this.responses.clear();
    this.emit('data:cleared');
  }

  /**
   * Stop interception
   */
  stop(): void {
    this.page.removeAllListeners('request');
    this.page.removeAllListeners('response');
    this.emit('interception:stopped');
  }

  /**
   * Get statistics
   */
  getStats() {
    return {
      requests: this.requests.size,
      responses: this.responses.size,
      intercepted: this.interceptedData.length,
    };
  }
}
```

### Usage Example

```typescript
import { NetworkInterceptor } from '@teleport/cdp-core';

// Create interceptor with filters
const interceptor = new NetworkInterceptor(page, [
  {
    urlPattern: /api\/recommend\/item_list/,
    methods: ['GET', 'POST'],
    bodyParser: 'json',
  },
]);

// Listen for intercepted data
interceptor.on('data:intercepted', ({ data }) => {
  console.log('Captured API response:', data);
});

// Start intercepting
await interceptor.start();

// Navigate and collect data
await page.goto('https://tiktok.com/foryou');
await page.waitForTimeout(5000);

// Get all data
const videos = interceptor.filterData(item => item.itemList);
console.log(`Collected ${videos.length} video batches`);

// Stop
interceptor.stop();
```

---

## Module 4: ActionGraph

### Purpose
Build declarative action sequences with dependencies, conditions, loops. Enables code generation and replay.

### API Specification

```typescript
// lib/cdp-core/action-graph.ts

export type ActionType =
  | 'navigate'
  | 'click'
  | 'fill'
  | 'type'
  | 'select'
  | 'hover'
  | 'scroll'
  | 'wait'
  | 'extract'
  | 'conditional'
  | 'loop';

export interface ActionNode {
  id: string;
  type: ActionType;
  params: Record<string, any>;
  selector?: string;
  metadata?: {
    element?: ElementMetadata;
    intent?: string;
    required?: boolean;
  };
  dependencies: string[];  // IDs of actions that must complete first
  condition?: (context: ActionContext) => boolean | Promise<boolean>;
}

export interface ActionContext {
  page: Page;
  variables: Map<string, any>;
  results: Map<string, any>;
}

export interface ActionResult {
  success: boolean;
  data?: any;
  error?: string;
  duration: number;
}

export class ActionGraph extends EventEmitter {
  private nodes: Map<string, ActionNode> = new Map();
  private results: Map<string, ActionResult> = new Map();
  private executionOrder: string[] = [];

  /**
   * Add action to graph
   */
  addAction(action: Omit<ActionNode, 'id'>): string {
    const id = `action_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const node: ActionNode = { id, ...action };

    this.nodes.set(id, node);
    this.emit('action:added', node);

    return id;
  }

  /**
   * Execute action graph
   */
  async execute(context: ActionContext): Promise<Map<string, ActionResult>> {
    // Topological sort to determine execution order
    const order = this.topologicalSort();
    this.executionOrder = order;

    this.emit('execution:started', { actions: order.length });

    for (const actionId of order) {
      const node = this.nodes.get(actionId)!;

      // Check condition
      if (node.condition && !(await node.condition(context))) {
        this.emit('action:skipped', { id: actionId, reason: 'condition_false' });
        continue;
      }

      // Execute action
      const startTime = Date.now();
      this.emit('action:executing', { id: actionId, type: node.type });

      try {
        const data = await this.executeAction(node, context);
        const result: ActionResult = {
          success: true,
          data,
          duration: Date.now() - startTime,
        };

        this.results.set(actionId, result);
        context.results.set(actionId, result);

        this.emit('action:completed', { id: actionId, result });
      } catch (err: any) {
        const result: ActionResult = {
          success: false,
          error: err.message,
          duration: Date.now() - startTime,
        };

        this.results.set(actionId, result);

        this.emit('action:failed', { id: actionId, error: err.message });

        // Stop on required action failure
        if (node.metadata?.required) {
          this.emit('execution:aborted', { failedAction: actionId });
          throw err;
        }
      }
    }

    this.emit('execution:completed', { total: order.length });
    return this.results;
  }

  /**
   * Execute single action
   */
  private async executeAction(node: ActionNode, context: ActionContext): Promise<any> {
    const { page } = context;

    switch (node.type) {
      case 'navigate':
        await page.goto(node.params.url, node.params.options);
        return { url: page.url() };

      case 'click':
        await page.click(node.selector!, node.params);
        return { clicked: true };

      case 'fill':
        const value = this.resolveValue(node.params.value, context);
        await page.fill(node.selector!, value);
        return { filled: value };

      case 'type':
        const text = this.resolveValue(node.params.text, context);
        await page.type(node.selector!, text, node.params.options);
        return { typed: text };

      case 'select':
        await page.selectOption(node.selector!, node.params.value);
        return { selected: node.params.value };

      case 'hover':
        await page.hover(node.selector!);
        return { hovered: true };

      case 'scroll':
        await page.evaluate((params) => {
          window.scrollBy(params.x || 0, params.y || 0);
        }, node.params);
        return { scrolled: true };

      case 'wait':
        if (node.params.selector) {
          await page.waitForSelector(node.params.selector, node.params.options);
        } else {
          await page.waitForTimeout(node.params.timeout);
        }
        return { waited: true };

      case 'extract':
        const element = await page.$(node.selector!);
        if (!element) throw new Error(`Element not found: ${node.selector}`);

        const extracted = await element.evaluate((el, attr) => {
          if (attr === 'text') return el.textContent;
          if (attr === 'html') return el.innerHTML;
          return el.getAttribute(attr);
        }, node.params.attribute);

        return { extracted };

      case 'conditional':
        // Condition already checked before execution
        return { condition: true };

      case 'loop':
        const iterations = node.params.count || 1;
        const results = [];

        for (let i = 0; i < iterations; i++) {
          context.variables.set('iteration', i);
          // Execute child actions (would need to track sub-graph)
          results.push({ iteration: i });
        }

        return { iterations: results.length, results };

      default:
        throw new Error(`Unknown action type: ${node.type}`);
    }
  }

  /**
   * Resolve variable references in values
   */
  private resolveValue(value: any, context: ActionContext): any {
    if (typeof value === 'string' && value.startsWith('$')) {
      const varName = value.substring(1);
      return context.variables.get(varName) || value;
    }
    return value;
  }

  /**
   * Topological sort to determine execution order
   */
  private topologicalSort(): string[] {
    const visited = new Set<string>();
    const order: string[] = [];

    const visit = (id: string) => {
      if (visited.has(id)) return;
      visited.add(id);

      const node = this.nodes.get(id)!;
      for (const depId of node.dependencies) {
        visit(depId);
      }

      order.push(id);
    };

    for (const id of this.nodes.keys()) {
      visit(id);
    }

    return order;
  }

  /**
   * Generate TypeScript code from action graph
   */
  generateCode(options: { className: string; methodName: string }): string {
    let code = `class ${options.className} {\n`;
    code += `  async ${options.methodName}(page: Page`;

    // Extract parameters from 'fill' actions
    const params = new Set<string>();
    for (const node of this.nodes.values()) {
      if (node.type === 'fill' && typeof node.params.value === 'string' && node.params.value.startsWith('$')) {
        params.add(node.params.value.substring(1));
      }
    }

    if (params.size > 0) {
      code += `, { ${Array.from(params).join(', ')} }: any`;
    }

    code += `): Promise<void> {\n`;

    // Generate code for each action
    for (const actionId of this.executionOrder) {
      const node = this.nodes.get(actionId)!;
      code += this.generateActionCode(node, 4);
    }

    code += `  }\n}\n`;

    return code;
  }

  /**
   * Generate code for single action
   */
  private generateActionCode(node: ActionNode, indent: number): string {
    const spaces = ' '.repeat(indent);
    let code = '';

    switch (node.type) {
      case 'navigate':
        code += `${spaces}await page.goto('${node.params.url}');\n`;
        break;

      case 'click':
        code += `${spaces}await page.click('${node.selector}');\n`;
        break;

      case 'fill':
        const value = typeof node.params.value === 'string' && node.params.value.startsWith('$')
          ? node.params.value.substring(1)
          : `'${node.params.value}'`;
        code += `${spaces}await page.fill('${node.selector}', ${value});\n`;
        break;

      case 'wait':
        if (node.params.selector) {
          code += `${spaces}await page.waitForSelector('${node.params.selector}');\n`;
        } else {
          code += `${spaces}await page.waitForTimeout(${node.params.timeout});\n`;
        }
        break;

      // Add other action types...
    }

    return code;
  }

  /**
   * Export as JSON
   */
  toJSON() {
    return {
      nodes: Array.from(this.nodes.values()),
      executionOrder: this.executionOrder,
    };
  }

  /**
   * Import from JSON
   */
  static fromJSON(data: any): ActionGraph {
    const graph = new ActionGraph();
    for (const node of data.nodes) {
      graph.nodes.set(node.id, node);
    }
    graph.executionOrder = data.executionOrder || [];
    return graph;
  }
}
```

### Usage Example

```typescript
import { ActionGraph } from '@teleport/cdp-core';

const graph = new ActionGraph();

// Build authentication flow
const nav = graph.addAction({
  type: 'navigate',
  params: { url: 'https://example.com/login' },
  dependencies: [],
});

const fillEmail = graph.addAction({
  type: 'fill',
  selector: 'input[type="email"]',
  params: { value: '$email' },
  dependencies: [nav],
});

const fillPassword = graph.addAction({
  type: 'fill',
  selector: 'input[type="password"]',
  params: { value: '$password' },
  dependencies: [nav],
});

const submit = graph.addAction({
  type: 'click',
  selector: 'button[type="submit"]',
  dependencies: [fillEmail, fillPassword],
});

// Execute
const results = await graph.execute({
  page,
  variables: new Map([
    ['email', 'user@example.com'],
    ['password', 'secretpass'],
  ]),
  results: new Map(),
});

// Generate code
const code = graph.generateCode({
  className: 'LoginAutomation',
  methodName: 'login',
});
console.log(code);
```

---

## Module 5: SessionStore

### Purpose
Persist and restore session state (cookies, tokens, user data) across runs and frameworks.

### API Specification

```typescript
// lib/cdp-core/session-store.ts

export interface SessionData {
  user?: {
    username?: string;
    email?: string;
    userId?: string;
    [key: string]: any;
  };
  cookies?: Array<{
    name: string;
    value: string;
    domain?: string;
    path?: string;
    expires?: number;
    httpOnly?: boolean;
    secure?: boolean;
    sameSite?: 'Strict' | 'Lax' | 'None';
  }>;
  tokens?: {
    access?: string;
    refresh?: string;
    [key: string]: any;
  };
  metadata?: Record<string, any>;
  timestamp: number;
}

export interface StoreOptions {
  path?: string;
  encrypt?: boolean;
  encryptionKey?: string;
}

export class SessionStore extends EventEmitter {
  private options: StoreOptions;
  private data: SessionData;

  constructor(options: StoreOptions = {}) {
    super();
    this.options = {
      path: './output',
      encrypt: false,
      ...options,
    };

    this.data = {
      timestamp: Date.now(),
    };
  }

  /**
   * Load session from file
   */
  async load(filename: string): Promise<SessionData> {
    const fs = await import('fs/promises');
    const path = await import('path');

    const filePath = path.join(this.options.path!, filename);

    try {
      const content = await fs.readFile(filePath, 'utf-8');
      const json = this.options.encrypt
        ? this.decrypt(content)
        : content;

      this.data = JSON.parse(json);
      this.emit('session:loaded', { filename, data: this.data });

      return this.data;
    } catch (err: any) {
      this.emit('session:load:error', { filename, error: err.message });
      throw err;
    }
  }

  /**
   * Save session to file
   */
  async save(filename: string): Promise<void> {
    const fs = await import('fs/promises');
    const path = await import('path');

    this.data.timestamp = Date.now();

    const filePath = path.join(this.options.path!, filename);

    try {
      // Ensure directory exists
      await fs.mkdir(this.options.path!, { recursive: true });

      const json = JSON.stringify(this.data, null, 2);
      const content = this.options.encrypt
        ? this.encrypt(json)
        : json;

      await fs.writeFile(filePath, content, 'utf-8');

      this.emit('session:saved', { filename, data: this.data });
    } catch (err: any) {
      this.emit('session:save:error', { filename, error: err.message });
      throw err;
    }
  }

  /**
   * Extract session from browser page
   */
  async extractFromPage(page: Page): Promise<SessionData> {
    const context = page.context();

    // Extract cookies
    const cookies = await context.cookies();

    // Try to extract user data from localStorage
    const localStorage = await page.evaluate(() => {
      const data: Record<string, any> = {};
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key) {
          try {
            data[key] = JSON.parse(window.localStorage.getItem(key)!);
          } catch {
            data[key] = window.localStorage.getItem(key);
          }
        }
      }
      return data;
    });

    this.data = {
      cookies,
      metadata: { localStorage },
      timestamp: Date.now(),
    };

    this.emit('session:extracted', { data: this.data });

    return this.data;
  }

  /**
   * Apply session to browser page
   */
  async applyToPage(page: Page): Promise<void> {
    if (!this.data.cookies || this.data.cookies.length === 0) {
      this.emit('session:apply:warning', { reason: 'no_cookies' });
      return;
    }

    const context = page.context();

    try {
      await context.addCookies(this.data.cookies);
      this.emit('session:applied', { cookies: this.data.cookies.length });
    } catch (err: any) {
      this.emit('session:apply:error', { error: err.message });
      throw err;
    }
  }

  /**
   * Merge data into session
   */
  merge(data: Partial<SessionData>): void {
    this.data = {
      ...this.data,
      ...data,
      timestamp: Date.now(),
    };

    this.emit('session:merged', { data });
  }

  /**
   * Get session data
   */
  getData(): SessionData {
    return { ...this.data };
  }

  /**
   * Clear session
   */
  clear(): void {
    this.data = {
      timestamp: Date.now(),
    };

    this.emit('session:cleared');
  }

  /**
   * Encrypt data
   */
  private encrypt(data: string): string {
    if (!this.options.encryptionKey) {
      throw new Error('Encryption key not provided');
    }

    const crypto = require('crypto');
    const cipher = crypto.createCipher('aes-256-cbc', this.options.encryptionKey);

    let encrypted = cipher.update(data, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    return encrypted;
  }

  /**
   * Decrypt data
   */
  private decrypt(data: string): string {
    if (!this.options.encryptionKey) {
      throw new Error('Encryption key not provided');
    }

    const crypto = require('crypto');
    const decipher = crypto.createDecipher('aes-256-cbc', this.options.encryptionKey);

    let decrypted = decipher.update(data, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }

  /**
   * Find most recent session file in directory
   */
  async findLatest(pattern: string = '*.json'): Promise<string | null> {
    const fs = await import('fs/promises');
    const path = await import('path');

    try {
      const files = await fs.readdir(this.options.path!);
      const sessionFiles = files.filter(f => f.match(new RegExp(pattern.replace('*', '.*'))));

      if (sessionFiles.length === 0) return null;

      // Sort by modification time
      const stats = await Promise.all(
        sessionFiles.map(async (file) => ({
          file,
          mtime: (await fs.stat(path.join(this.options.path!, file))).mtime,
        }))
      );

      stats.sort((a, b) => b.mtime.getTime() - a.mtime.getTime());

      return stats[0].file;
    } catch (err: any) {
      this.emit('session:find:error', { error: err.message });
      return null;
    }
  }
}
```

### Usage Example

```typescript
import { SessionStore } from '@teleport/cdp-core';

const store = new SessionStore({
  path: './output',
  encrypt: true,
  encryptionKey: 'my-secret-key',
});

// Extract session from browser
await store.extractFromPage(page);
await store.save('my-session.json');

// Later: restore session
await store.load('my-session.json');
await store.applyToPage(page);

// Find latest session
const latest = await store.findLatest('tiktok-auth-*.json');
if (latest) {
  await store.load(latest);
}
```

---

## Module 6: CoordinateMapper

### Purpose
Transform coordinates between UI layers (overlay canvas → neko video → remote browser). Critical for NeuroForge AI overlay.

### API Specification

```typescript
// lib/cdp-core/coordinate-mapper.ts

export interface LayerDimensions {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TransformChain {
  fromCanvas: Point;
  toDisplay: Point;
  toBrowser: Point;
  scaleFactor: number;
}

export class CoordinateMapper extends EventEmitter {
  private canvasDimensions: LayerDimensions;
  private displayDimensions: LayerDimensions;
  private browserDimensions: LayerDimensions;

  constructor(
    canvas: LayerDimensions,
    display: LayerDimensions,
    browser: LayerDimensions
  ) {
    super();
    this.canvasDimensions = canvas;
    this.displayDimensions = display;
    this.browserDimensions = browser;
  }

  /**
   * Transform point from canvas to browser coordinates
   */
  canvasToBrowser(point: Point): Point {
    // Canvas → Display
    const displayPoint = this.canvasToDisplay(point);

    // Display → Browser
    return this.displayToBrowser(displayPoint);
  }

  /**
   * Transform point from canvas to display
   */
  canvasToDisplay(point: Point): Point {
    const scaleX = this.displayDimensions.width / this.canvasDimensions.width;
    const scaleY = this.displayDimensions.height / this.canvasDimensions.height;

    return {
      x: point.x * scaleX,
      y: point.y * scaleY,
    };
  }

  /**
   * Transform point from display to browser
   */
  displayToBrowser(point: Point): Point {
    const scaleX = this.browserDimensions.width / this.displayDimensions.width;
    const scaleY = this.browserDimensions.height / this.displayDimensions.height;

    return {
      x: Math.round(point.x * scaleX),
      y: Math.round(point.y * scaleY),
    };
  }

  /**
   * Transform point from browser to canvas
   */
  browserToCanvas(point: Point): Point {
    // Browser → Display
    const displayPoint = this.browserToDisplay(point);

    // Display → Canvas
    return this.displayToCanvas(displayPoint);
  }

  /**
   * Transform point from browser to display
   */
  browserToDisplay(point: Point): Point {
    const scaleX = this.displayDimensions.width / this.browserDimensions.width;
    const scaleY = this.displayDimensions.height / this.browserDimensions.height;

    return {
      x: point.x * scaleX,
      y: point.y * scaleY,
    };
  }

  /**
   * Transform point from display to canvas
   */
  displayToCanvas(point: Point): Point {
    const scaleX = this.canvasDimensions.width / this.displayDimensions.width;
    const scaleY = this.canvasDimensions.height / this.displayDimensions.height;

    return {
      x: Math.round(point.x * scaleX),
      y: Math.round(point.y * scaleY),
    };
  }

  /**
   * Transform bounds from canvas to browser
   */
  canvasBoundsToBrowser(bounds: Bounds): Bounds {
    const topLeft = this.canvasToBrowser({ x: bounds.x, y: bounds.y });
    const bottomRight = this.canvasToBrowser({
      x: bounds.x + bounds.width,
      y: bounds.y + bounds.height,
    });

    return {
      x: topLeft.x,
      y: topLeft.y,
      width: bottomRight.x - topLeft.x,
      height: bottomRight.y - topLeft.y,
    };
  }

  /**
   * Transform bounds from browser to canvas
   */
  browserBoundsToCanvas(bounds: Bounds): Bounds {
    const topLeft = this.browserToCanvas({ x: bounds.x, y: bounds.y });
    const bottomRight = this.browserToCanvas({
      x: bounds.x + bounds.width,
      y: bounds.y + bounds.height,
    });

    return {
      x: topLeft.x,
      y: topLeft.y,
      width: bottomRight.x - topLeft.x,
      height: bottomRight.y - topLeft.y,
    };
  }

  /**
   * Get complete transformation chain for debugging
   */
  getTransformChain(canvasPoint: Point): TransformChain {
    const displayPoint = this.canvasToDisplay(canvasPoint);
    const browserPoint = this.displayToBrowser(displayPoint);

    return {
      fromCanvas: canvasPoint,
      toDisplay: displayPoint,
      toBrowser: browserPoint,
      scaleFactor: this.browserDimensions.width / this.canvasDimensions.width,
    };
  }

  /**
   * Update layer dimensions (e.g., on window resize)
   */
  updateDimensions(
    layer: 'canvas' | 'display' | 'browser',
    dimensions: LayerDimensions
  ): void {
    switch (layer) {
      case 'canvas':
        this.canvasDimensions = dimensions;
        break;
      case 'display':
        this.displayDimensions = dimensions;
        break;
      case 'browser':
        this.browserDimensions = dimensions;
        break;
    }

    this.emit('dimensions:updated', { layer, dimensions });
  }

  /**
   * Get current dimensions
   */
  getDimensions() {
    return {
      canvas: { ...this.canvasDimensions },
      display: { ...this.displayDimensions },
      browser: { ...this.browserDimensions },
    };
  }

  /**
   * Hit test - check if canvas point intersects browser element bounds
   */
  hitTest(canvasPoint: Point, browserBounds: Bounds): boolean {
    const browserPoint = this.canvasToBrowser(canvasPoint);

    return (
      browserPoint.x >= browserBounds.x &&
      browserPoint.x <= browserBounds.x + browserBounds.width &&
      browserPoint.y >= browserBounds.y &&
      browserPoint.y <= browserBounds.y + browserBounds.height
    );
  }
}
```

### Usage Example

```typescript
import { CoordinateMapper } from '@teleport/cdp-core';

// Initialize mapper
const mapper = new CoordinateMapper(
  { width: 960, height: 540 },    // Canvas overlay
  { width: 960, height: 540 },    // Video display (1:1 in this case)
  { width: 1920, height: 1080 }   // Remote browser
);

// User clicks on canvas at (320, 180)
const canvasClick = { x: 320, y: 180 };

// Transform to browser coordinates
const browserPoint = mapper.canvasToBrowser(canvasClick);
console.log('Browser position:', browserPoint);  // { x: 640, y: 360 }

// Get element at browser position via CDP
const element = await inspector.getElementAtPoint(browserPoint);

// Transform element bounds back to canvas for highlight overlay
const canvasBounds = mapper.browserBoundsToCanvas(element.bounds);

// Draw highlight box on canvas at canvasBounds
canvas.drawRect(canvasBounds);

// Debug: show full transform chain
const chain = mapper.getTransformChain(canvasClick);
console.log('Transform chain:', chain);
```

---

## Module 7: PageAnalyzer

### Purpose
Semantic analysis of page structure for AI understanding. Identifies forms, buttons, data tables, navigation elements.

### API Specification

```typescript
// lib/cdp-core/page-analyzer.ts

export interface PageStructure {
  forms: FormMetadata[];
  buttons: ButtonMetadata[];
  links: LinkMetadata[];
  tables: TableMetadata[];
  inputs: InputMetadata[];
  navigation: NavigationMetadata[];
  semantic: {
    hasLogin: boolean;
    hasSearch: boolean;
    hasCheckout: boolean;
    mainContentArea?: ElementBounds;
  };
}

export interface FormMetadata {
  element: ElementMetadata;
  action?: string;
  method?: string;
  inputs: InputMetadata[];
  submitButton?: ButtonMetadata;
  intent?: 'login' | 'search' | 'registration' | 'checkout' | 'unknown';
}

export interface ButtonMetadata {
  element: ElementMetadata;
  text: string;
  type?: string;
  intent?: string;
}

export interface LinkMetadata {
  element: ElementMetadata;
  href: string;
  text: string;
}

export interface TableMetadata {
  element: ElementMetadata;
  headers: string[];
  rows: number;
}

export interface InputMetadata {
  element: ElementMetadata;
  label?: string;
  type: string;
  required: boolean;
  pattern?: string;
}

export interface NavigationMetadata {
  element: ElementMetadata;
  items: LinkMetadata[];
}

export class PageAnalyzer extends EventEmitter {
  private page: Page;
  private inspector: ElementInspector;

  constructor(page: Page) {
    super();
    this.page = page;
    this.inspector = new ElementInspector(page);
  }

  /**
   * Analyze entire page structure
   */
  async analyze(): Promise<PageStructure> {
    this.emit('analysis:started');

    const [forms, buttons, links, tables, inputs, navigation] = await Promise.all([
      this.analyzeForms(),
      this.analyzeButtons(),
      this.analyzeLinks(),
      this.analyzeTables(),
      this.analyzeInputs(),
      this.analyzeNavigation(),
    ]);

    const semantic = await this.analyzeSemantics(forms, buttons, inputs);

    const structure: PageStructure = {
      forms,
      buttons,
      links,
      tables,
      inputs,
      navigation,
      semantic,
    };

    this.emit('analysis:completed', structure);
    return structure;
  }

  /**
   * Analyze all forms on page
   */
  private async analyzeForms(): Promise<FormMetadata[]> {
    const formElements = await this.page.$$('form');
    const forms: FormMetadata[] = [];

    for (const formEl of formElements) {
      const box = await formEl.boundingBox();
      if (!box) continue;

      const metadata = await this.inspector.getElementAtPoint({
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
      });

      if (!metadata) continue;

      const action = await formEl.getAttribute('action');
      const method = await formEl.getAttribute('method');

      const inputEls = await formEl.$$('input, select, textarea');
      const inputs: InputMetadata[] = [];

      for (const inputEl of inputEls) {
        const inputBox = await inputEl.boundingBox();
        if (!inputBox) continue;

        const inputMeta = await this.inspector.getElementAtPoint({
          x: inputBox.x + inputBox.width / 2,
          y: inputBox.y + inputBox.height / 2,
        });

        if (inputMeta) {
          inputs.push({
            element: inputMeta,
            label: inputMeta.attributes['aria-label'] || inputMeta.attributes.placeholder,
            type: inputMeta.type || 'text',
            required: inputMeta.attributes.required === 'true',
            pattern: inputMeta.attributes.pattern,
          });
        }
      }

      const submitBtn = await formEl.$('button[type="submit"], input[type="submit"]');
      let submitButton: ButtonMetadata | undefined;

      if (submitBtn) {
        const btnBox = await submitBtn.boundingBox();
        if (btnBox) {
          const btnMeta = await this.inspector.getElementAtPoint({
            x: btnBox.x + btnBox.width / 2,
            y: btnBox.y + btnBox.height / 2,
          });

          if (btnMeta) {
            submitButton = {
              element: btnMeta,
              text: btnMeta.text || '',
              type: 'submit',
            };
          }
        }
      }

      const intent = this.inferFormIntent(inputs, submitButton);

      forms.push({
        element: metadata,
        action: action || undefined,
        method: method || undefined,
        inputs,
        submitButton,
        intent,
      });
    }

    return forms;
  }

  /**
   * Infer form intent from inputs and submit button
   */
  private inferFormIntent(inputs: InputMetadata[], submitButton?: ButtonMetadata): FormMetadata['intent'] {
    const inputTypes = inputs.map(i => i.type);
    const btnText = submitButton?.text?.toLowerCase() || '';

    // Login form
    if (
      inputTypes.includes('email') ||
      inputTypes.includes('password') ||
      btnText.includes('login') ||
      btnText.includes('sign in')
    ) {
      return 'login';
    }

    // Registration
    if (
      btnText.includes('register') ||
      btnText.includes('sign up') ||
      btnText.includes('create account')
    ) {
      return 'registration';
    }

    // Search
    if (
      inputTypes.includes('search') ||
      btnText.includes('search')
    ) {
      return 'search';
    }

    // Checkout
    if (
      btnText.includes('checkout') ||
      btnText.includes('purchase') ||
      btnText.includes('buy')
    ) {
      return 'checkout';
    }

    return 'unknown';
  }

  /**
   * Analyze all buttons
   */
  private async analyzeButtons(): Promise<ButtonMetadata[]> {
    const buttonElements = await this.page.$$('button, input[type="button"], input[type="submit"], [role="button"]');
    const buttons: ButtonMetadata[] = [];

    for (const btnEl of buttonElements) {
      const box = await btnEl.boundingBox();
      if (!box) continue;

      const metadata = await this.inspector.getElementAtPoint({
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
      });

      if (metadata) {
        buttons.push({
          element: metadata,
          text: metadata.text || metadata.attributes.value || '',
          type: metadata.type,
        });
      }
    }

    return buttons;
  }

  /**
   * Analyze all links
   */
  private async analyzeLinks(): Promise<LinkMetadata[]> {
    const linkElements = await this.page.$$('a[href]');
    const links: LinkMetadata[] = [];

    for (const linkEl of linkElements) {
      const href = await linkEl.getAttribute('href');
      if (!href) continue;

      const box = await linkEl.boundingBox();
      if (!box) continue;

      const metadata = await this.inspector.getElementAtPoint({
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
      });

      if (metadata) {
        links.push({
          element: metadata,
          href,
          text: metadata.text || '',
        });
      }
    }

    return links;
  }

  /**
   * Analyze tables
   */
  private async analyzeTables(): Promise<TableMetadata[]> {
    const tableElements = await this.page.$$('table');
    const tables: TableMetadata[] = [];

    for (const tableEl of tableElements) {
      const box = await tableEl.boundingBox();
      if (!box) continue;

      const metadata = await this.inspector.getElementAtPoint({
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
      });

      if (!metadata) continue;

      const headers = await tableEl.$$eval('th', (ths) => ths.map(th => th.textContent || ''));
      const rowCount = await tableEl.$$eval('tr', (trs) => trs.length);

      tables.push({
        element: metadata,
        headers,
        rows: rowCount,
      });
    }

    return tables;
  }

  /**
   * Analyze all inputs
   */
  private async analyzeInputs(): Promise<InputMetadata[]> {
    const inputElements = await this.page.$$('input, select, textarea');
    const inputs: InputMetadata[] = [];

    for (const inputEl of inputElements) {
      const box = await inputEl.boundingBox();
      if (!box) continue;

      const metadata = await this.inspector.getElementAtPoint({
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
      });

      if (metadata) {
        inputs.push({
          element: metadata,
          label: metadata.attributes['aria-label'] || metadata.attributes.placeholder,
          type: metadata.type || 'text',
          required: metadata.attributes.required === 'true',
          pattern: metadata.attributes.pattern,
        });
      }
    }

    return inputs;
  }

  /**
   * Analyze navigation elements
   */
  private async analyzeNavigation(): Promise<NavigationMetadata[]> {
    const navElements = await this.page.$$('nav, [role="navigation"]');
    const navigation: NavigationMetadata[] = [];

    for (const navEl of navElements) {
      const box = await navEl.boundingBox();
      if (!box) continue;

      const metadata = await this.inspector.getElementAtPoint({
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
      });

      if (!metadata) continue;

      const linkEls = await navEl.$$('a[href]');
      const items: LinkMetadata[] = [];

      for (const linkEl of linkEls) {
        const href = await linkEl.getAttribute('href');
        if (!href) continue;

        const linkBox = await linkEl.boundingBox();
        if (!linkBox) continue;

        const linkMeta = await this.inspector.getElementAtPoint({
          x: linkBox.x + linkBox.width / 2,
          y: linkBox.y + linkBox.height / 2,
        });

        if (linkMeta) {
          items.push({
            element: linkMeta,
            href,
            text: linkMeta.text || '',
          });
        }
      }

      navigation.push({
        element: metadata,
        items,
      });
    }

    return navigation;
  }

  /**
   * Analyze semantic features of page
   */
  private async analyzeSemantics(
    forms: FormMetadata[],
    buttons: ButtonMetadata[],
    inputs: InputMetadata[]
  ): Promise<PageStructure['semantic']> {
    const hasLogin = forms.some(f => f.intent === 'login') ||
                      buttons.some(b => b.text.toLowerCase().includes('login'));

    const hasSearch = forms.some(f => f.intent === 'search') ||
                       inputs.some(i => i.type === 'search');

    const hasCheckout = forms.some(f => f.intent === 'checkout') ||
                         buttons.some(b => b.text.toLowerCase().includes('checkout'));

    return {
      hasLogin,
      hasSearch,
      hasCheckout,
    };
  }

  /**
   * Cleanup
   */
  async destroy(): Promise<void> {
    await this.inspector.destroy();
  }
}
```

### Usage Example

```typescript
import { PageAnalyzer } from '@teleport/cdp-core';

const analyzer = new PageAnalyzer(page);

// Analyze page
await page.goto('https://example.com/login');
const structure = await analyzer.analyze();

console.log('Forms:', structure.forms.length);
console.log('Login form detected:', structure.semantic.hasLogin);

// Find email input
const emailInput = structure.inputs.find(i =>
  i.type === 'email' ||
  i.label?.toLowerCase().includes('email')
);

if (emailInput) {
  console.log('Email input selector:', emailInput.element.selectors.css);
}
```

---

## Integration Patterns

### Framework Adapters

Framework-specific packages wrap the core library:

**SolidJS Adapter** (`@teleport/cdp-solid`):
```typescript
import { createSignal, createEffect } from 'solid-js';
import { CDPSessionPool } from '@teleport/cdp-core';

export function useCDPSession(options: CDPSessionOptions) {
  const [session, setSession] = createSignal<CDPSession | null>(null);
  const [connected, setConnected] = createSignal(false);

  const pool = new CDPSessionPool(options);

  pool.on('session:created', (sess) => {
    setSession(sess);
    setConnected(true);
  });

  const acquire = async () => {
    const sess = await pool.acquire();
    setSession(sess);
  };

  return {
    session,
    connected,
    acquire,
    pool,
  };
}
```

**React Adapter** (`@teleport/cdp-react`):
```typescript
import { useState, useEffect } from 'react';
import { CDPSessionPool } from '@teleport/cdp-core';

export function useCDPSession(options: CDPSessionOptions) {
  const [session, setSession] = useState<CDPSession | null>(null);
  const [connected, setConnected] = useState(false);

  const [pool] = useState(() => new CDPSessionPool(options));

  useEffect(() => {
    pool.on('session:created', (sess) => {
      setSession(sess);
      setConnected(true);
    });

    return () => pool.destroyAll();
  }, [pool]);

  const acquire = async () => {
    const sess = await pool.acquire();
    setSession(sess);
  };

  return {
    session,
    connected,
    acquire,
    pool,
  };
}
```

---

## NeuroForge Requirements

### AI Overlay Integration

NeuroForge's AI overlay system needs:

1. **Element Detection on Hover**
```typescript
import { ElementInspector, CoordinateMapper } from '@teleport/cdp-core';

const inspector = new ElementInspector(page);
const mapper = new CoordinateMapper(canvasDims, displayDims, browserDims);

// User hovers at canvas position
const canvasPos = { x: 320, y: 180 };
const browserPos = mapper.canvasToBrowser(canvasPos);
const element = await inspector.getElementAtPoint(browserPos);

// Highlight on overlay canvas
const canvasBounds = mapper.browserBoundsToCanvas(element.bounds);
overlayCanvas.drawHighlight(canvasBounds);
```

2. **Action Recording**
```typescript
import { ActionGraph } from '@teleport/cdp-core';

const graph = new ActionGraph();

graph.on('action:added', (action) => {
  // AI analyzes action intent
  claudeSDK.analyzeAction(action);
});

// User demonstrates: clicks email input, types text
const actionId = graph.addAction({
  type: 'fill',
  selector: element.selectors.css,
  params: { value: '$email' },
  metadata: {
    element,
    intent: 'authentication',
    required: true,
  },
  dependencies: [],
});
```

3. **Code Generation**
```typescript
// After demonstration is complete
const code = graph.generateCode({
  className: 'RedditAuthClient',
  methodName: 'login',
});

// AI enhances with error handling, docs
const enhanced = await claudeSDK.enhanceCode(code);
```

4. **Page Understanding**
```typescript
import { PageAnalyzer } from '@teleport/cdp-core';

const analyzer = new PageAnalyzer(page);
const structure = await analyzer.analyze();

// AI uses structure to ask targeted questions
if (structure.semantic.hasLogin) {
  claudeSDK.ask('I detected a login form. Should I automate this?');
}
```

---

## Migration Path

### Step 1: Extract Common Patterns

Refactor existing clients to use core modules:

**Before** (`lib/browser-automation-client.ts`):
```typescript
class BrowserAutomationClient {
  async initialize() {
    this.browser = await chromium.connectOverCDP(this.cdpUrl, { timeout: 10000 });
    const contexts = this.browser.contexts();
    // ... 20 lines of boilerplate
  }

  private async setupNetworkInterception() {
    this.page.on('response', async response => {
      // ... 50 lines of interception logic
    });
  }
}
```

**After**:
```typescript
import { CDPSessionPool, NetworkInterceptor, SessionStore } from '@teleport/cdp-core';

class BrowserAutomationClient {
  private pool: CDPSessionPool;
  private interceptor: NetworkInterceptor;
  private store: SessionStore;

  constructor() {
    this.pool = new CDPSessionPool({ cdpUrl: 'http://localhost:9223' });
    this.store = new SessionStore({ path: './output' });
  }

  async initialize() {
    const session = await this.pool.acquire();
    this.page = session.page;

    // Load session
    const latest = await this.store.findLatest('tiktok-auth-*.json');
    if (latest) {
      await this.store.load(latest);
      await this.store.applyToPage(this.page);
    }

    // Setup network interception
    this.interceptor = new NetworkInterceptor(this.page, [
      {
        urlPattern: /api\/recommend\/item_list/,
        bodyParser: 'json',
      },
    ]);

    await this.interceptor.start();
  }
}
```

### Step 2: Build Adapters

Create `@teleport/cdp-solid` package:

```
cdp-solid/
├── package.json
├── src/
│   ├── index.ts
│   ├── hooks/
│   │   ├── useCDPSession.ts
│   │   ├── useElementInspector.ts
│   │   ├── useNetworkInterception.ts
│   │   └── useActionGraph.ts
│   └── stores/
│       └── cdpStore.ts  (wraps core with SolidJS store)
```

### Step 3: Update neko-portal-cdp

Replace current SolidJS-coupled code with adapter:

```typescript
// Before (coupled)
import { useCDP } from '@teleport/neko-portal-cdp';

// After (adapter-based)
import { useCDPSession } from '@teleport/cdp-solid';

const { session, connected } = useCDPSession({
  cdpUrl: 'http://localhost:9223',
});
```

---

## Advanced Examples

### Example 1: AI-Guided Automation Builder

```typescript
import {
  ElementInspector,
  ActionGraph,
  PageAnalyzer,
  CoordinateMapper,
} from '@teleport/cdp-core';

class AIAutomationBuilder {
  private inspector: ElementInspector;
  private graph: ActionGraph;
  private analyzer: PageAnalyzer;
  private mapper: CoordinateMapper;

  async onCanvasHover(canvasPos: Point) {
    // Transform to browser coordinates
    const browserPos = this.mapper.canvasToBrowser(canvasPos);

    // Get element
    const element = await this.inspector.getElementAtPoint(browserPos);
    if (!element) return;

    // AI analyzes intent
    const intent = await this.analyzeIntent(element);

    // Show AI question on overlay
    const response = await this.askUser(
      `Is this the ${intent.field} field?`,
      ['Yes', 'No', 'Skip']
    );

    if (response === 'Yes') {
      // Add to action graph
      this.graph.addAction({
        type: 'fill',
        selector: element.selectors.css,
        params: { value: `$${intent.field}` },
        metadata: { element, intent: intent.purpose },
        dependencies: [],
      });
    }
  }

  private async analyzeIntent(element: ElementMetadata) {
    // Use page structure for context
    const structure = await this.analyzer.analyze();

    // AI determines field purpose
    if (element.type === 'email') {
      return { field: 'email', purpose: 'authentication' };
    }

    if (element.type === 'password') {
      return { field: 'password', purpose: 'authentication' };
    }

    // Default
    return { field: element.name || 'unknown', purpose: 'data_entry' };
  }
}
```

### Example 2: Multi-Page Workflow

```typescript
import { ActionGraph, NetworkInterceptor, SessionStore } from '@teleport/cdp-core';

const graph = new ActionGraph();
const store = new SessionStore();
const interceptor = new NetworkInterceptor(page, [
  { urlPattern: /api\/products/, bodyParser: 'json' },
]);

// Build multi-step workflow
const nav = graph.addAction({
  type: 'navigate',
  params: { url: 'https://shop.example.com' },
  dependencies: [],
});

const search = graph.addAction({
  type: 'fill',
  selector: 'input[name="search"]',
  params: { value: '$productName' },
  dependencies: [nav],
});

const clickSearch = graph.addAction({
  type: 'click',
  selector: 'button[type="submit"]',
  dependencies: [search],
});

const waitForResults = graph.addAction({
  type: 'wait',
  params: { selector: '.product-grid', timeout: 5000 },
  dependencies: [clickSearch],
});

// Execute with variables
await graph.execute({
  page,
  variables: new Map([['productName', 'iPhone']]),
  results: new Map(),
});

// Get intercepted product data
const products = interceptor.getData();
console.log(`Found ${products.length} products`);

// Save session for later
await store.extractFromPage(page);
await store.save('shop-session.json');
```

---

## Summary

The **CDP Core Library** provides a solid foundation for:

1. **Domain-Specific Automation** (tokscope, chatgptscope)
2. **Framework Integration** (SolidJS, React, Vue)
3. **AI-Powered Automation** (NeuroForge)

### Key Benefits

- ✅ **Reusable** - DRY principle across all automation projects
- ✅ **Testable** - Pure TypeScript functions, easy to unit test
- ✅ **Framework-Agnostic** - Use with any UI framework
- ✅ **Extensible** - Plugin architecture for custom behaviors
- ✅ **Observable** - Events for monitoring, debugging, AI integration
- ✅ **Type-Safe** - Full TypeScript coverage

### Next Steps

1. ✅ **Document created** - CDP Core architecture defined
2. ⏳ **Implement core modules** - Build in `lib/cdp-core/`
3. ⏳ **Refactor existing clients** - Use core in tokscope, chatgptscope
4. ⏳ **Build framework adapters** - `@teleport/cdp-solid`, `@teleport/cdp-react`
5. ⏳ **Integrate with NeuroForge** - AI overlay system

---

**Last Updated**: 2025-10-21
**Author**: Teleport Team
**Version**: 1.0.0
