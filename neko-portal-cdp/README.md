# Neko Portal CDP

**Framework-Agnostic CDP Core Library** for browser automation + optional SolidJS adapters.

Programmatic browser control with Playwright, network interception, page analysis, action graphs, session management, and NeuroForge AI integration.

## 🚀 Features

### Core Modules (Framework-Agnostic)

- **CDPSessionPool** - Connection pooling, reconnection logic, resource cleanup
- **ElementInspector** - Hover-based element detection, selector generation (ID/testid/CSS/smart)
- **NetworkInterceptor** - Request/response capture with flexible filtering
- **ActionGraph** - Declarative action sequences with dependencies, loops, conditionals
- **SessionStore** - Cookie/token persistence with optional encryption
- **CoordinateMapper** - Multi-layer coordinate transforms (canvas → display → browser)
- **PageAnalyzer** - Modular plugin-based page structure analysis

### High-Level Wrappers

- **BrowserSession** - All-in-one wrapper integrating all core modules
- **FlowBuilder** - Fluent API for declarative automation workflows

### Advanced Features

- ✅ **50+ Action Types** - Navigate, click, fill, type, wait, extract, intercept, and more
- ✅ **Network Interception** - Capture API requests/responses with automatic parsing
- ✅ **Session Management** - Save/load cookies, localStorage, sessionStorage
- ✅ **AI-Powered Analysis** - Semantic page understanding, intent inference
- ✅ **Coordinate Mapping** - Perfect for NeuroForge AI overlay integration
- ✅ **Plugin System** - Extend PageAnalyzer with custom analyzers
- ✅ **Code Generation** - Generate TypeScript from ActionGraphs

## 📦 Installation

```bash
npm install @teleport/neko-portal-cdp playwright
```

## 🎯 Quick Start

### Option 1: High-Level BrowserSession (Recommended)

```typescript
import { BrowserSession } from '@teleport/neko-portal-cdp'

// Create session
const session = new BrowserSession({
  cdpUrl: 'http://localhost:9223',
  autoLoad: true,  // Auto-load latest saved session
  networkFilters: [
    { urlPattern: /api\/recommend/, bodyParser: 'json' }
  ]
})

// Connect
await session.connect()

// Navigate
await session.goto('https://example.com')

// Analyze page
const structure = await session.analyzePage()
console.log('Page type:', structure.semantic.pageType)
console.log('Has login:', structure.semantic.hasLogin)

// Get element at coordinates
const element = await session.getElementAt(450, 270)
console.log('Element:', element.tag, element.selectors.css)

// Save session
await session.saveSession('my-session.json')

// Cleanup
await session.disconnect()
```

### Option 2: FlowBuilder (Declarative)

```typescript
import { BrowserSession, FlowBuilder } from '@teleport/neko-portal-cdp'

const session = new BrowserSession()
await session.connect()

const flow = new FlowBuilder()
  .navigate('https://reddit.com/r/typescript')
  .wait(2000)
  .loop(5, (loop) => {
    loop
      .click('.Post')
      .wait(1000)
      .extract('.title', { type: 'text' })
  })
  .saveSession('./reddit-session.json')

const results = await flow.execute(session)
console.log('Extracted titles:', results)
```

### Option 3: Low-Level Modules (Full Control)

```typescript
import {
  CDPSessionPool,
  NetworkInterceptor,
  PageAnalyzer,
  registerDefaultPlugins,
} from '@teleport/neko-portal-cdp'

// Create connection pool
const pool = new CDPSessionPool({
  cdpUrl: 'http://localhost:9223',
  maxConnections: 3,
})

const session = await pool.acquire()
const { page } = session

// Setup network interception
const interceptor = new NetworkInterceptor(page, [
  { urlPattern: /api\//, bodyParser: 'json' }
])

interceptor.on('data:intercepted', ({ data }) => {
  console.log('API data:', data)
})

await interceptor.start()

// Analyze page
const analyzer = new PageAnalyzer(page)
registerDefaultPlugins(analyzer)

const structure = await analyzer.analyze()
console.log(structure.semantic)

// Cleanup
await pool.release(session.id)
```

## 📚 Comprehensive API

### Core Modules

#### 1. CDPSessionPool

Connection pooling with automatic reconnection:

```typescript
const pool = new CDPSessionPool({
  cdpUrl: 'http://localhost:9223',
  maxConnections: 5,
  timeout: 30000,
  idleTimeout: 60000,
  reconnectAttempts: 3,
})

// Acquire session
const session = await pool.acquire()

// Use session
await session.page.goto('https://example.com')

// Release back to pool
await pool.release(session.id)

// Destroy specific session
await pool.destroy(session.id)

// Cleanup idle sessions
await pool.cleanup(60000)

// Destroy all
await pool.destroyAll()

// Statistics
console.log(pool.getStats())
```

#### 2. ElementInspector

Hover detection and selector generation:

```typescript
const inspector = new ElementInspector(page)

// Get element at coordinates
const element = await inspector.getElementAtPoint({ x: 450, y: 270 })

console.log(element.tag)           // 'button'
console.log(element.selectors.id)  // '#login-btn'
console.log(element.selectors.css) // 'button.primary'
console.log(element.text)          // 'Sign In'

// Enable hover tracking
await inspector.enableHoverTracking()

inspector.on('element:hover', ({ element, position }) => {
  console.log('Hovering over:', element.tag)
})

// Cleanup
await inspector.destroy()
```

#### 3. NetworkInterceptor

Capture and filter network requests:

```typescript
const interceptor = new NetworkInterceptor(page, [
  {
    urlPattern: /api\/recommend/,
    resourceTypes: ['xhr', 'fetch'],
    methods: ['GET', 'POST'],
    bodyParser: 'json',
  }
])

interceptor.on('data:intercepted', ({ response, data }) => {
  console.log('Captured:', data)
})

await interceptor.start()

// Get all intercepted data
const allData = interceptor.getData()

// Clear data
interceptor.clearAll()

// Stop interception
interceptor.stop()
```

#### 4. ActionGraph

Declarative automation with 50+ action types:

```typescript
const graph = new ActionGraph()

// Add actions
const navId = graph.addAction({
  type: 'navigate',
  params: { url: 'https://example.com' },
  dependencies: [],
})

const fillId = graph.addAction({
  type: 'fill',
  selector: '#email',
  params: { value: '$userEmail' },  // Variable reference
  dependencies: [navId],
})

const clickId = graph.addAction({
  type: 'click',
  selector: 'button[type="submit"]',
  dependencies: [fillId],
})

// Execute graph
const results = await graph.execute({
  page,
  variables: new Map([['userEmail', 'user@example.com']]),
  results: new Map(),
})

// Generate TypeScript code
const code = graph.generateCode({
  className: 'LoginAutomation',
  methodName: 'login',
})
```

**Supported Action Types:**

```typescript
// Navigation & Interaction
'navigate', 'click', 'fill', 'type', 'select', 'hover', 'scroll', 'press-key'

// Waiting
'wait', 'wait-selector', 'wait-visible', 'wait-hidden', 'wait-request', 'wait-all', 'wait-custom'

// Data Extraction
'extract',           // text, html, attribute, property, screenshot, bounds
'extract-api',       // From intercepted network data
'extract-state',     // cookies, localStorage, sessionStorage
'screenshot',        // Page or element screenshot
'pdf'                // Generate PDF

// Network
'intercept'          // Start network interception

// Session Management
'save-session',      // Save cookies/storage to file
'load-session'       // Restore session from file

// Control Flow
'conditional',       // If/else execution
'loop'               // For/forEach loops with break conditions

// Custom
'custom',            // Execute custom function
'javascript'         // Execute JS in page context

// File Operations
'download',          // Handle downloads
'upload'             // Upload files

// Frame/Tab Management
'switch-frame', 'new-tab', 'close-tab'
```

**Advanced Loop Example:**

```typescript
graph.addAction({
  type: 'loop',
  loop: {
    items: 'messages',      // Variable containing array
    variable: 'message',    // Current item variable
    breakOn: 'results.get("errorAction").success === false'
  },
  params: {
    action: {
      type: 'fill',
      selector: 'textarea',
      params: { value: '$message' }  // References loop variable
    }
  },
  dependencies: [setupId],
})
```

**Extract Types:**

```typescript
// Text content
{ type: 'extract', selector: '.title', params: { type: 'text' } }

// HTML
{ type: 'extract', selector: '.content', params: { type: 'html' } }

// Attribute
{ type: 'extract', selector: 'a', params: { type: 'attribute', attribute: 'href' } }

// Property
{ type: 'extract', selector: 'input', params: { type: 'property', property: 'value' } }

// Element screenshot
{ type: 'extract', selector: '.chart', params: { type: 'screenshot', path: './chart.png' } }

// Bounding box
{ type: 'extract', selector: '.modal', params: { type: 'bounds' } }
```

#### 5. SessionStore

Persist and restore browser state:

```typescript
const store = new SessionStore({ path: './sessions' })

// Extract from page
const session = await store.extractFromPage(page)

// Save to file
await store.save('login-session.json')

// Load from file
await store.load('login-session.json')

// Apply to page
await store.applyToPage(page)

// Find latest session
const latest = await store.findLatest('*-session.json')

// List all sessions
const sessions = await store.list()
```

#### 6. CoordinateMapper

Multi-layer coordinate transformation:

```typescript
const mapper = new CoordinateMapper(
  { width: 900, height: 540 },   // Canvas (AI overlay)
  { width: 960, height: 540 },   // Display (video)
  { width: 1920, height: 1080 }  // Browser (remote)
)

// Canvas → Browser (one-step)
const browserPoint = mapper.canvasToBrowser({ x: 450, y: 270 })
// → { x: 960, y: 540 }

// Browser → Canvas (inverse)
const canvasPoint = mapper.browserToCanvas({ x: 960, y: 540 })
// → { x: 450, y: 270 }

// Transform bounds
const canvasBounds = mapper.browserBoundsToCanvas({
  x: 100, y: 100, width: 200, height: 50
})

// Hit test
const hit = mapper.hitTest(
  { x: 450, y: 270 },  // Canvas click
  { x: 900, y: 500, width: 100, height: 50 }  // Browser element
)

// Update dimensions on resize
mapper.updateDimensions({ canvas: { width: 1200, height: 720 } })
```

#### 7. PageAnalyzer

Modular plugin-based analysis:

```typescript
const analyzer = new PageAnalyzer(page)

// Register built-in plugins
import { registerDefaultPlugins, FormAnalyzerPlugin } from '@teleport/neko-portal-cdp'

registerDefaultPlugins(analyzer)

// Or register individually
analyzer.registerPlugin(new FormAnalyzerPlugin())

// Analyze page
const structure = await analyzer.analyze()

console.log(structure.forms)         // FormMetadata[]
console.log(structure.buttons)       // ButtonMetadata[]
console.log(structure.semantic.pageType)  // 'login' | 'product' | 'list' | ...
console.log(structure.semantic.aiInsights)  // AI-generated suggestions

// Run specific plugins only
const structure2 = await analyzer.analyze({ plugins: ['forms', 'semantic'] })

// Force fresh analysis (bypass cache)
const structure3 = await analyzer.analyze({ fresh: true })
```

**Built-in Plugins:**

- **FormAnalyzerPlugin** - Detects forms with intent inference (login, registration, search, checkout, contact)
- **SemanticAnalyzerPlugin** - AI-powered page type classification, data pattern detection

**Create Custom Plugin:**

```typescript
import type { AnalyzerPlugin } from '@teleport/neko-portal-cdp'

class RedditAnalyzerPlugin implements AnalyzerPlugin {
  name = 'reddit'
  version = '1.0.0'
  dependencies = ['semantic']  // Runs after semantic analyzer

  async analyze(page: Page, inspector: ElementInspector): Promise<any> {
    const posts = await page.$$('.Post')

    return {
      subreddit: await page.$('h1').textContent(),
      postCount: posts.length,
      // ... more Reddit-specific data
    }
  }
}

analyzer.registerPlugin(new RedditAnalyzerPlugin())

const structure = await analyzer.analyze()
console.log(structure.custom.reddit)  // Custom plugin results
```

### High-Level Wrappers

#### BrowserSession

All-in-one convenience wrapper:

```typescript
const session = new BrowserSession({
  cdpUrl: 'http://localhost:9223',
  sessionPath: './sessions',
  autoLoad: true,
  networkFilters: [{ urlPattern: /api\//, bodyParser: 'json' }],
  enablePlugins: true,
  maxConnections: 3,
  timeout: 30000,
})

await session.connect()

// All modules are ready:
session.page          // Playwright Page
session.interceptor   // NetworkInterceptor
session.sessionStore  // SessionStore
session.analyzer      // PageAnalyzer
session.inspector     // ElementInspector
session.mapper        // CoordinateMapper (after initializeMapper)

// High-level methods:
await session.goto('https://example.com')
await session.analyzePage()
await session.saveSession()
await session.loadSession('session.json')
await session.enableHoverTracking()
const element = await session.getElementAt(x, y)
const data = session.getInterceptedData()

// Cleanup:
await session.disconnect()  // Destroy session
await session.release()     // Return to pool (keep alive)
await session.destroy()     // Destroy pool
```

#### FlowBuilder

Fluent API for workflows:

```typescript
const flow = new FlowBuilder()
  .navigate('https://chatgpt.com')
  .waitFor('.login-button', { state: 'visible' })
  .click('.login-button')
  .fill('#email', 'user@example.com')
  .fill('#password', 'secret')
  .click('button[type="submit"]')
  .waitAll([
    { type: 'selector', selector: '.dashboard', state: 'visible' },
    { type: 'timeout', timeout: 2000 }
  ])
  .saveSession('./chatgpt-session.json')

// Execute
const results = await flow.execute(session)

// Or generate TypeScript code
const code = flow.generateCode('ChatGPTLogin', 'login')
console.log(code)
```

**FlowBuilder API:**

```typescript
// Navigation
.navigate(url)
.click(selector)
.fill(selector, value)
.type(selector, text, delay)
.select(selector, value)
.hover(selector)
.scroll({ x, y, key })
.pressKey(key)

// Waiting
.wait(ms)
.waitFor(selector, { state, timeout })
.waitAll([conditions])

// Data
.extract(selector, { type, attribute })
.screenshot(path, { fullPage })
.saveSession(path)
.loadSession(path)
.intercept(urlPattern)

// Control Flow
.loop(count, callback)
.forEach(itemsVar, loopVar, callback)
.if(condition, thenCallback, elseCallback)

// Custom
.custom(fn, description)
.evaluate(code, args)
.setVariable(name, value)

// Build & Execute
.build()          // Returns ActionGraph
.execute(session) // Runs and returns results
.generateCode(className, methodName)  // TypeScript code generation
```

## 🎨 Use Cases

### 1. TikTok For You Feed Sampling

```typescript
const session = new BrowserSession({
  networkFilters: [{ urlPattern: /api\/recommend\/item_list/, bodyParser: 'json' }]
})

await session.connect()
await session.loadSession('tiktok-auth.json')

await session.goto('https://www.tiktok.com/foryou')

// Scroll and intercept
for (let i = 0; i < 20; i++) {
  await session.page.keyboard.press('ArrowDown')
  await session.page.waitForTimeout(1000)
}

const videos = session.getInterceptedData()
console.log(`Captured ${videos.length} videos`)

await session.saveSession('tiktok-session.json')
```

### 2. ChatGPT Automation

```typescript
const flow = new FlowBuilder()
  .navigate('https://chatgpt.com')
  .loadSession('./chatgpt-auth.json')
  .forEach('messages', 'message', (loop) => {
    loop
      .fill('textarea', '$message')
      .click('button[type="submit"]')
      .waitAll([
        { type: 'selector', selector: 'button:has-text("Stop")', state: 'hidden' },
        { type: 'timeout', timeout: 1000 }
      ])
      .extract('.last-message', { type: 'text' })
  })
  .saveSession('./conversation-session.json')

const session = new BrowserSession()
await session.connect()

flow.setVariable('messages', [
  'What is TypeScript?',
  'How do I use generics?',
  'Explain type inference'
])

const results = await flow.execute(session)
console.log('Responses:', results)
```

### 3. NeuroForge AI Overlay Integration

```typescript
const session = new BrowserSession()
await session.connect()

// Initialize coordinate mapper for AI overlay
session.initializeMapper(
  { width: 900, height: 540 },   // AI canvas
  { width: 960, height: 540 },   // Neko video
  { width: 1920, height: 1080 }  // Remote browser
)

// Enable hover tracking
await session.enableHoverTracking()

session.on('element:hover', ({ element, position }) => {
  // AI analyzes element
  console.log(`User hovering over ${element.tag}`)
  console.log('Selectors:', element.selectors)

  // Render AI overlay UI at canvas position
  const canvasPos = session.mapper.browserToCanvas(position)
  renderOverlayUI(canvasPos, element)
})

// User clicks on AI overlay
const canvasClick = { x: 450, y: 270 }
const browserPoint = session.mapper.canvasToBrowser(canvasClick)

const element = await session.getElementAt(browserPoint.x, browserPoint.y)
console.log('Clicked element:', element)

// Build action graph from demonstration
const graph = new ActionGraph()
graph.addAction({
  type: 'click',
  selector: element.selectors.smart,
  metadata: { intent: 'user-demonstrated-action' }
})
```

### 4. Reddit Scraping with Custom Plugin

```typescript
// Custom analyzer plugin
class RedditPostAnalyzer implements AnalyzerPlugin {
  name = 'reddit-posts'

  async analyze(page: Page): Promise<any> {
    const posts = await page.$$('.Post')
    const postData = []

    for (const post of posts) {
      const title = await post.$eval('h3', el => el.textContent)
      const score = await post.$eval('[aria-label*="upvote"]', el => el.textContent)

      postData.push({ title, score })
    }

    return postData
  }
}

// Use it
const session = new BrowserSession()
await session.connect()

session.analyzer.registerPlugin(new RedditPostAnalyzer())

await session.goto('https://reddit.com/r/typescript')

const structure = await session.analyzePage()
console.log(structure.custom['reddit-posts'])
```

## 🔌 Framework Integration

### SolidJS (Built-in Support)

This library includes first-class SolidJS adapters with reactive hooks and pre-built components.

**Installation:**

```bash
npm install @teleport/neko-portal-cdp playwright solid-js
```

**Quick Start:**

```tsx
import { useBrowserSession } from '@teleport/neko-portal-cdp/solidjs'
import { Show } from 'solid-js'

export const MyComponent = () => {
  const session = useBrowserSession({
    cdpUrl: 'http://localhost:9223',
    autoLoad: true,
    networkFilters: [{ urlPattern: /api\//, bodyParser: 'json' }]
  })

  return (
    <div>
      <Show when={!session.connected()}>
        <button onClick={session.connect}>Connect to Browser</button>
      </Show>

      <Show when={session.connected()}>
        <div>Current URL: {session.currentUrl()}</div>
        <div>Intercepted Data: {session.interceptedData().length} items</div>

        <Show when={session.pageStructure()}>
          <div>Page Type: {session.pageStructure()!.semantic.pageType}</div>
          <div>Has Login: {session.pageStructure()!.semantic.hasLogin ? 'Yes' : 'No'}</div>
        </Show>
      </Show>
    </div>
  )
}
```

**SolidJS Hooks:**

1. **useBrowserSession** - Main hook wrapping BrowserSession with reactive state

```tsx
import { useBrowserSession } from '@teleport/neko-portal-cdp/solidjs'

const session = useBrowserSession({
  cdpUrl: 'http://localhost:9223',
  autoLoad: true,
  enablePlugins: true
})

// Reactive signals
session.connected()          // boolean
session.currentUrl()         // string
session.interceptedData()    // any[]
session.pageStructure()      // PageStructure | null
session.hoveredElement()     // ElementMetadata | null
session.error()              // string | null
session.loading()            // boolean

// Methods
await session.connect()
await session.disconnect()
await session.goto(url)
await session.analyzePage()
await session.saveSession(filename)
await session.loadSession(filename)
await session.enableHoverTracking()
session.clearInterceptedData()

// Access core instance
session.session.page          // Playwright Page
session.session.interceptor   // NetworkInterceptor
session.session.analyzer      // PageAnalyzer
```

2. **useNetworkInterception** - Dedicated hook for network monitoring

```tsx
import { useNetworkInterception } from '@teleport/neko-portal-cdp/solidjs'

const session = useBrowserSession()
const network = useNetworkInterception(session.page, [
  { urlPattern: /api\//, bodyParser: 'json' }
])

// Reactive state
network.requests()          // NetworkRequest[]
network.interceptedData()   // any[]

// Methods
network.clearAll()
network.addFilter(filter)
```

3. **usePageAnalyzer** - Hook for page analysis

```tsx
import { usePageAnalyzer } from '@teleport/neko-portal-cdp/solidjs'

const session = useBrowserSession()
const analyzer = usePageAnalyzer(session.page, {
  enableDefaultPlugins: true
})

// Reactive state
analyzer.structure()        // PageStructure | null
analyzer.analyzing()        // boolean
analyzer.error()            // string | null

// Methods
await analyzer.analyze({ fresh: true })
analyzer.getPlugins()       // AnalyzerPlugin[]
```

4. **useCDP** - Low-level CDP connection hook

```tsx
import { useCDP } from '@teleport/neko-portal-cdp/solidjs'

const { page, connected, connect, disconnect } = useCDP({
  cdpUrl: 'http://localhost:9223'
})
```

**Pre-Built SolidJS Components:**

```tsx
import {
  BrowserController,
  NetworkMonitor,
  PageAnalyzerPanel
} from '@teleport/neko-portal-cdp/solidjs'

export const Dashboard = () => {
  const session = useBrowserSession({ cdpUrl: 'http://localhost:9223' })

  return (
    <div style={{ display: 'flex' }}>
      <aside>
        {/* Browser control panel */}
        <BrowserController
          options={{ cdpUrl: 'http://localhost:9223', autoLoad: true }}
          showSessionControls={true}
        />

        {/* Network request monitor */}
        <NetworkMonitor
          page={session.page}
          filters={[{ urlPattern: /api\//, bodyParser: 'json' }]}
          maxDisplay={50}
        />

        {/* Page analyzer panel */}
        <PageAnalyzerPanel
          page={session.page}
          enableDefaultPlugins={true}
        />
      </aside>

      <main>
        <Show when={session.connected()}>
          <div>URL: {session.currentUrl()}</div>
          <div>Intercepted: {session.interceptedData().length}</div>
        </Show>
      </main>
    </div>
  )
}
```

See `src/examples/CompleteDashboard.tsx` for a complete working example.

**Running the example:**

```bash
# Start dev browser (from parent directory)
cd .. && docker compose up -d

# Start dashboard dev server
npm run dev
# Opens at http://localhost:3000
```

### React Example

```tsx
import { BrowserSession } from '@teleport/neko-portal-cdp'
import { useState, useEffect } from 'react'

function BrowserControl() {
  const [session] = useState(() => new BrowserSession())
  const [element, setElement] = useState(null)

  useEffect(() => {
    session.connect()

    session.on('element:hover', ({ element }) => {
      setElement(element)
    })

    return () => session.disconnect()
  }, [])

  return (
    <div>
      {element && <div>Hovering: {element.tag}</div>}
    </div>
  )
}
```

### Vue Example

```vue
<script setup>
import { BrowserSession } from '@teleport/neko-portal-cdp'
import { ref, onMounted, onUnmounted } from 'vue'

const session = new BrowserSession()
const element = ref(null)

onMounted(async () => {
  await session.connect()

  session.on('element:hover', ({ element: el }) => {
    element.value = el
  })
})

onUnmounted(() => session.disconnect())
</script>

<template>
  <div v-if="element">Hovering: {{ element.tag }}</div>
</template>
```

## 📖 Documentation

See `docs/` for comprehensive documentation:

- `docs/cdp_core.md` - Core library architecture
- `docs/follow_qa.md` - Design Q&A and rationale
- `docs/neuroforge.md` - NeuroForge AI integration guide

## 🛠️ Development

```bash
# Install dependencies
npm install

# Type check
npm run type-check

# Build
npm run build

# Build output: dist/
```

## 📄 License

MIT

## 🙏 Credits

Built by the Teleport team for browser automation, visual debugging, and AI-powered workflow generation.
