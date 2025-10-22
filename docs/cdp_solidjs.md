# CDP SolidJS Adapters

**SolidJS Integration for CDP Core Library**

**Last Updated:** 2025-10-21
**Implementation Location:** `neko-portal-cdp/src/solidjs/`

---

## Overview

The CDP SolidJS Adapters provide reactive wrappers around the framework-agnostic CDP Core Library. They integrate CDP automation capabilities seamlessly into SolidJS applications with full reactivity, automatic cleanup, and type safety.

### Architecture

```
┌────────────────────────────────────────────────────────┐
│            SolidJS Application Layer                   │
│  (Components, createEffect, onMount, onCleanup)        │
└────────────────────────────────────────────────────────┘
                        ↓
┌────────────────────────────────────────────────────────┐
│           SolidJS Adapters (this package)              │
│  • Hooks: useBrowserSession, useCDP, etc.              │
│  • Components: BrowserController, NetworkMonitor, etc. │
└────────────────────────────────────────────────────────┘
                        ↓
┌────────────────────────────────────────────────────────┐
│              CDP Core Library                          │
│  • BrowserSession                                      │
│  • CDPSessionPool                                      │
│  • NetworkInterceptor                                  │
│  • PageAnalyzer                                        │
│  • ActionGraph                                         │
│  • All framework-agnostic modules                     │
└────────────────────────────────────────────────────────┘
```

### Design Principles

1. **Reactive by Default** - All state exposed as SolidJS signals/accessors
2. **Automatic Cleanup** - Uses `onCleanup` to prevent memory leaks
3. **Event-Driven** - Core events mapped to reactive state updates
4. **Type-Safe** - Full TypeScript coverage with exported types
5. **Composable** - Hooks and components work together or independently

---

## Table of Contents

1. [Installation & Setup](#installation--setup)
2. [Hooks](#hooks)
   - [useBrowserSession](#usebrowsersession)
   - [useCDP](#usecd)
   - [useNetworkInterception](#usenetworkinterception)
   - [usePageAnalyzer](#usepageanalyzer)
3. [Components](#components)
   - [BrowserController](#browsercontroller)
   - [NetworkMonitor](#networkmonitor)
   - [PageAnalyzerPanel](#pageanalyzerpanel)
4. [Complete Examples](#complete-examples)
5. [Best Practices](#best-practices)

---

## Installation & Setup

### Installation

```bash
npm install @teleport/neko-portal-cdp
# or
yarn add @teleport/neko-portal-cdp
```

### Basic Usage

```tsx
import { BrowserController, NetworkMonitor } from '@teleport/neko-portal-cdp/solidjs'

export function App() {
  return (
    <div>
      <BrowserController
        options={{
          cdpUrl: 'http://localhost:9223',
          networkFilters: [{ urlPattern: /api\//, bodyParser: 'json' }]
        }}
      />
      {/* More components */}
    </div>
  )
}
```

---

## Hooks

### useBrowserSession

**Purpose:** High-level reactive hook for browser automation with all CDP core modules integrated.

**Location:** `neko-portal-cdp/src/solidjs/hooks/useBrowserSession.ts`

#### Interface

```typescript
export interface UseBrowserSessionReturn {
  // Reactive State
  connected: Accessor<boolean>
  page: Accessor<Page | null>
  error: Accessor<string | null>
  loading: Accessor<boolean>
  currentUrl: Accessor<string>
  interceptedData: Accessor<any[]>
  pageStructure: Accessor<PageStructure | null>
  hoveredElement: Accessor<ElementMetadata | null>

  // Actions
  connect: () => Promise<void>
  disconnect: () => Promise<void>
  goto: (url: string) => Promise<void>
  analyzePage: (options?: { plugins?: string[]; fresh?: boolean }) => Promise<PageStructure>
  saveSession: (filename?: string) => Promise<string>
  loadSession: (filename: string) => Promise<void>
  enableHoverTracking: () => Promise<void>
  disableHoverTracking: () => Promise<void>
  getElementAt: (x: number, y: number) => Promise<ElementMetadata | null>
  clearInterceptedData: () => void

  // Core Instance
  session: BrowserSession
}
```

#### Features

1. **Auto-Initialization** - Connects to CDP and initializes all modules
2. **Network Interception** - Reactive `interceptedData` updates automatically
3. **Page Analysis** - Reactive `pageStructure` with semantic analysis
4. **Hover Tracking** - Reactive `hoveredElement` for UI highlighting
5. **URL Tracking** - Reactive `currentUrl` updates on navigation
6. **Session Management** - Save/load authenticated sessions
7. **Automatic Cleanup** - Disconnects on component unmount

#### Usage Example

```tsx
import { Component, createEffect, Show } from 'solid-js'
import { useBrowserSession } from '@teleport/neko-portal-cdp/solidjs'

export const MyAutomation: Component = () => {
  const session = useBrowserSession({
    cdpUrl: 'http://localhost:9223',
    autoLoad: true,
    networkFilters: [
      { urlPattern: /\/api\/recommend/, bodyParser: 'json' }
    ],
    enablePlugins: true,
  })

  // Auto-connect on mount
  createEffect(() => {
    session.connect()
  })

  // React to connection state
  createEffect(() => {
    if (session.connected()) {
      console.log('Connected to page:', session.currentUrl())
    }
  })

  // React to intercepted data
  createEffect(() => {
    const data = session.interceptedData()
    if (data.length > 0) {
      console.log(`Captured ${data.length} API responses`)
    }
  })

  const handleNavigate = async () => {
    await session.goto('https://example.com')

    // Analyze page
    const structure = await session.analyzePage()
    console.log('Page type:', structure.semantic.pageType)
  }

  return (
    <div>
      <Show when={session.connected()} fallback={<div>Connecting...</div>}>
        <button onClick={handleNavigate}>Navigate to Example</button>

        <div>Current URL: {session.currentUrl()}</div>
        <div>Intercepted: {session.interceptedData().length} items</div>

        <Show when={session.error()}>
          <div style={{ color: 'red' }}>Error: {session.error()}</div>
        </Show>
      </Show>
    </div>
  )
}
```

#### Event Forwarding

The hook automatically subscribes to BrowserSession events and updates reactive state:

```tsx
// Events automatically handled:
session.on('connected', () => setConnected(true))
session.on('disconnected', () => setConnected(false))
session.on('error', ({ error }) => setError(error.message))
session.on('network:data', () => setInterceptedData(session.getInterceptedData()))
session.on('element:hover', ({ element }) => setHoveredElement(element))
session.on('page:analyzed', ({ structure }) => setPageStructure(structure))
```

---

### useCDP

**Purpose:** Low-level reactive hook for basic CDP connectivity. Use this for simple cases; use `useBrowserSession` for full automation features.

**Location:** `neko-portal-cdp/src/solidjs/hooks/useCDP.ts`

#### Interface

```typescript
export interface CDPOptions {
  cdpUrl?: string          // Default: http://localhost:9223
  timeout?: number          // Default: 10000ms
  autoConnect?: boolean     // Default: false
}

export interface UseCDPReturn {
  browser: Accessor<Browser | null>
  page: Accessor<Page | null>
  connected: Accessor<boolean>
  error: Accessor<string | null>
  connect: () => Promise<void>
  disconnect: () => Promise<void>
}
```

#### Features

1. **Simple CDP Connection** - Single session from CDPSessionPool
2. **Auto-Connect** - Optional auto-connect on mount
3. **Reactive State** - Browser, page, and connection status as signals
4. **Automatic Cleanup** - Destroys session pool on unmount

#### Usage Example

```tsx
import { Component, Show, createEffect } from 'solid-js'
import { useCDP } from '@teleport/neko-portal-cdp/solidjs'

export const SimpleCDP: Component = () => {
  const { browser, page, connected, error, connect, disconnect } = useCDP({
    cdpUrl: 'http://localhost:9223',
    autoConnect: true,
  })

  createEffect(() => {
    const pageInstance = page()
    if (pageInstance) {
      console.log('Connected to:', pageInstance.url())
    }
  })

  return (
    <div>
      <Show when={!connected()}>
        <button onClick={connect}>Connect</button>
      </Show>

      <Show when={connected()}>
        <button onClick={disconnect}>Disconnect</button>
        <div>Page URL: {page()?.url()}</div>
      </Show>

      <Show when={error()}>
        <div style={{ color: 'red' }}>Error: {error()}</div>
      </Show>
    </div>
  )
}
```

---

### useNetworkInterception

**Purpose:** Reactive hook for network request/response capture.

**Location:** `neko-portal-cdp/src/solidjs/hooks/useNetworkInterception.ts`

#### Interface

```typescript
export interface UseNetworkInterceptionReturn {
  requests: Accessor<NetworkRequest[]>
  responses: Accessor<NetworkResponse[]>
  interceptedData: Accessor<any[]>
  active: Accessor<boolean>
  start: () => Promise<void>
  stop: () => void
  clearRequests: () => void
  clearData: () => void
  clearAll: () => void
  addFilter: (filter: InterceptFilter) => void
}
```

#### Features

1. **Reactive Collections** - Requests, responses, and data as signals
2. **Auto-Start** - Starts interception when page is available
3. **Event-Driven Updates** - Updates signals on network events
4. **Filter Management** - Dynamically add filters
5. **Automatic Cleanup** - Stops interception on unmount

#### Usage Example

```tsx
import { Component, createEffect, For } from 'solid-js'
import { useCDP, useNetworkInterception } from '@teleport/neko-portal-cdp/solidjs'

export const NetworkCapture: Component = () => {
  const { page } = useCDP({ autoConnect: true })

  const {
    requests,
    interceptedData,
    active,
    clearAll,
  } = useNetworkInterception(page, [
    { urlPattern: /\/api\//, bodyParser: 'json' },
    { urlPattern: /\/graphql/, bodyParser: 'json' },
  ])

  createEffect(() => {
    const data = interceptedData()
    if (data.length > 0) {
      console.log(`Captured ${data.length} API responses`)
    }
  })

  return (
    <div>
      <div>Status: {active() ? 'Active' : 'Inactive'}</div>
      <div>Requests: {requests().length}</div>
      <div>Data: {interceptedData().length}</div>

      <button onClick={clearAll}>Clear All</button>

      <For each={interceptedData()}>
        {(data, index) => (
          <div>
            <strong>Data #{index() + 1}:</strong>
            <pre>{JSON.stringify(data, null, 2)}</pre>
          </div>
        )}
      </For>
    </div>
  )
}
```

#### Dynamic Filtering

```tsx
const { addFilter } = useNetworkInterception(page)

// Add new filter at runtime
const handleAddFilter = () => {
  addFilter({
    urlPattern: /\/videos\//,
    bodyParser: 'json',
  })
}
```

---

### usePageAnalyzer

**Purpose:** Reactive hook for page structure analysis with plugin support.

**Location:** `neko-portal-cdp/src/solidjs/hooks/usePageAnalyzer.ts`

#### Interface

```typescript
export interface UsePageAnalyzerReturn {
  structure: Accessor<PageStructure | null>
  analyzing: Accessor<boolean>
  error: Accessor<string | null>
  analyze: (options?: { plugins?: string[]; fresh?: boolean }) => Promise<PageStructure>
  registerPlugin: (plugin: AnalyzerPlugin) => void
  unregisterPlugin: (name: string) => boolean
  clearCache: () => void
  getPlugins: () => Array<{ name: string; version?: string; dependencies?: string[] }>
}
```

#### Features

1. **Reactive Analysis** - Page structure as signal
2. **Default Plugins** - Automatically registers FormAnalyzerPlugin and SemanticAnalyzerPlugin
3. **Plugin Management** - Register custom plugins dynamically
4. **Cache Control** - Manual cache invalidation
5. **Event Subscription** - Updates signals on analysis events
6. **Automatic Cleanup** - Destroys analyzer on unmount

#### Usage Example

```tsx
import { Component, createEffect, Show, For } from 'solid-js'
import { useCDP, usePageAnalyzer } from '@teleport/neko-portal-cdp/solidjs'

export const PageAnalysis: Component = () => {
  const { page } = useCDP({ autoConnect: true })

  const {
    structure,
    analyzing,
    analyze,
    registerPlugin,
  } = usePageAnalyzer(page, {
    enableDefaultPlugins: true,
  })

  const handleAnalyze = async () => {
    await analyze({ fresh: true })
  }

  createEffect(() => {
    const pageStructure = structure()
    if (pageStructure) {
      console.log('Page type:', pageStructure.semantic.pageType)
      console.log('Forms:', pageStructure.forms.length)
    }
  })

  return (
    <div>
      <button onClick={handleAnalyze} disabled={analyzing()}>
        {analyzing() ? 'Analyzing...' : 'Analyze Page'}
      </button>

      <Show when={structure()}>
        <div>
          <h3>Semantic Analysis</h3>
          <div>Page Type: {structure()!.semantic.pageType}</div>
          <div>Has Login: {structure()!.semantic.hasLogin ? 'Yes' : 'No'}</div>
          <div>Primary Action: {structure()!.semantic.primaryAction || 'None'}</div>

          <h3>Forms</h3>
          <For each={structure()!.forms}>
            {(form, index) => (
              <div>
                <strong>Form #{index() + 1}</strong>
                <div>Intent: {form.intent}</div>
                <div>Inputs: {form.inputs.length}</div>
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  )
}
```

#### Custom Plugin Registration

```tsx
import { AnalyzerPlugin } from '@teleport/neko-portal-cdp'

class CustomPlugin implements AnalyzerPlugin {
  name = 'custom-analyzer'
  version = '1.0.0'

  async analyze(page, inspector) {
    // Custom analysis logic
    return { customData: 'value' }
  }
}

export const AnalysisWithCustomPlugin: Component = () => {
  const { page } = useCDP({ autoConnect: true })
  const { registerPlugin, analyze, structure } = usePageAnalyzer(page)

  // Register plugin
  createEffect(() => {
    if (page()) {
      registerPlugin(new CustomPlugin())
    }
  })

  // Access custom plugin results
  createEffect(() => {
    const customResult = structure()?.custom?.['custom-analyzer']
    console.log('Custom analysis:', customResult)
  })

  return <div>...</div>
}
```

---

## Components

### BrowserController

**Purpose:** UI component for CDP connection, navigation, and session management.

**Location:** `neko-portal-cdp/src/solidjs/components/BrowserController.tsx`

#### Interface

```typescript
export interface BrowserControllerProps {
  options?: BrowserSessionOptions  // Browser session options
  class?: string                    // Custom CSS class
  showSessionControls?: boolean     // Show save/load session buttons (default: true)
}
```

#### Features

1. **Connection Controls** - Connect/disconnect buttons with status
2. **Navigation Bar** - URL input, back/forward/reload buttons
3. **Current URL Display** - Shows active page URL
4. **Session Management** - Save/load session buttons
5. **Error Display** - Shows connection/navigation errors
6. **Loading Indicator** - Visual feedback during operations

#### Usage Example

```tsx
import { Component } from 'solid-js'
import { BrowserController } from '@teleport/neko-portal-cdp/solidjs'

export const App: Component = () => {
  return (
    <BrowserController
      options={{
        cdpUrl: 'http://localhost:9223',
        autoLoad: true,
        networkFilters: [
          { urlPattern: /\/api\//, bodyParser: 'json' }
        ],
      }}
      showSessionControls={true}
      class="my-custom-class"
    />
  )
}
```

#### Visual Features

- **Connect Button** - Blue, enabled when disconnected
- **Disconnect Button** - Red, enabled when connected
- **Save Session Button** - Purple, saves cookies/localStorage
- **Navigation Controls** - Back (←), Forward (→), Reload (↻)
- **URL Input** - Press Enter to navigate
- **Current URL** - Gray box showing active URL
- **Intercepted Data Counter** - Shows captured network data count

---

### NetworkMonitor

**Purpose:** UI component for monitoring and displaying captured network requests and data.

**Location:** `neko-portal-cdp/src/solidjs/components/NetworkMonitor.tsx`

#### Interface

```typescript
export interface NetworkMonitorProps {
  page: Accessor<Page | null>       // Reactive page instance
  filter?: InterceptFilter | InterceptFilter[]  // Network filters
  maxDisplay?: number                // Max requests to show (default: 50)
  class?: string                     // Custom CSS class
}
```

#### Features

1. **Request List** - Shows captured HTTP requests with method badges
2. **Intercepted Data Display** - Collapsible JSON viewer for API responses
3. **Statistics** - Request count, data count, active status
4. **Controls** - Start/stop monitoring, clear all, toggle details
5. **Auto-Scroll** - Shows most recent items
6. **Timestamp Display** - Shows request capture time

#### Usage Example

```tsx
import { Component } from 'solid-js'
import { useCDP } from '@teleport/neko-portal-cdp/solidjs'
import { NetworkMonitor } from '@teleport/neko-portal-cdp/solidjs'

export const Monitoring: Component = () => {
  const { page } = useCDP({ autoConnect: true })

  return (
    <NetworkMonitor
      page={page}
      filter={[
        { urlPattern: /\/api\//, bodyParser: 'json' },
        { urlPattern: /\.json$/, bodyParser: 'json' },
      ]}
      maxDisplay={50}
    />
  )
}
```

#### Visual Features

- **Start/Stop Buttons** - Green (start), Orange (stop)
- **Clear All Button** - Red, clears all captured data
- **Show/Hide Details** - Toggle visibility of request list
- **Method Badges** - Color-coded: GET (blue), POST (green), others (orange)
- **Request List** - Scrollable with timestamp and URL
- **Data Viewer** - Collapsible `<details>` with JSON formatted data

---

### PageAnalyzerPanel

**Purpose:** UI component for page structure analysis with semantic insights and form detection.

**Location:** `neko-portal-cdp/src/solidjs/components/PageAnalyzerPanel.tsx`

#### Interface

```typescript
export interface PageAnalyzerPanelProps {
  page: Accessor<Page | null>       // Reactive page instance
  enableDefaultPlugins?: boolean     // Enable built-in plugins (default: true)
  class?: string                     // Custom CSS class
}
```

#### Features

1. **Analyze Button** - Triggers fresh page analysis
2. **Semantic Analysis Display** - Page type, login/search/checkout detection, primary action
3. **AI Insights** - Intent, confidence, and suggestions
4. **Forms List** - Detected forms with intent classification
5. **Data Patterns** - Repeated structures (lists, grids) detection
6. **Plugin Count** - Shows registered analyzers
7. **Statistics** - Forms, buttons, links count

#### Usage Example

```tsx
import { Component } from 'solid-js'
import { useCDP } from '@teleport/neko-portal-cdp/solidjs'
import { PageAnalyzerPanel } from '@teleport/neko-portal-cdp/solidjs'

export const Analysis: Component = () => {
  const { page } = useCDP({ autoConnect: true })

  return (
    <PageAnalyzerPanel
      page={page}
      enableDefaultPlugins={true}
    />
  )
}
```

#### Visual Features

- **Analyze Button** - Blue, triggers analysis
- **Show/Hide Details** - Toggle visibility of form/pattern lists
- **Page Type Badge** - Color-coded badge (login, product, article, etc.)
- **Semantic Flags** - Checkmarks for login/search/checkout
- **AI Insights Card** - Green background with intent, confidence, suggestions
- **Forms List** - Shows intent, input count, submit button text
- **Data Patterns** - Shows pattern type (list/grid) and item count

---

## Complete Examples

### Example 1: Full Dashboard

```tsx
import { Component } from 'solid-js'
import {
  BrowserController,
  NetworkMonitor,
  PageAnalyzerPanel,
  useCDP,
} from '@teleport/neko-portal-cdp/solidjs'

export const Dashboard: Component = () => {
  const { page } = useCDP({ autoConnect: true })

  return (
    <div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr', gap: '16px' }}>
      <div>
        <BrowserController
          options={{
            cdpUrl: 'http://localhost:9223',
            networkFilters: [
              { urlPattern: /\/api\//, bodyParser: 'json' }
            ],
          }}
        />
      </div>

      <div>
        <NetworkMonitor page={page} maxDisplay={50} />
      </div>

      <div style={{ 'grid-column': '1 / -1' }}>
        <PageAnalyzerPanel page={page} />
      </div>
    </div>
  )
}
```

### Example 2: Reddit Scraper

```tsx
import { Component, createSignal, createEffect } from 'solid-js'
import { useBrowserSession } from '@teleport/neko-portal-cdp/solidjs'

export const RedditScraper: Component = () => {
  const session = useBrowserSession({
    cdpUrl: 'http://localhost:9223',
  })

  const [posts, setPosts] = createSignal<any[]>([])

  const handleScrape = async () => {
    await session.connect()
    await session.goto('https://reddit.com/r/typescript')

    // Scroll to load posts
    const pageInstance = session.page()
    if (pageInstance) {
      for (let i = 0; i < 5; i++) {
        await pageInstance.evaluate(() => window.scrollBy(0, 1000))
        await pageInstance.waitForTimeout(1500)
      }

      // Extract posts
      const extractedPosts = await pageInstance.$$eval('.Post', (elements) => {
        return elements.map(el => ({
          title: el.querySelector('h3')?.textContent,
          author: el.querySelector('[data-testid="post-author"]')?.textContent,
        }))
      })

      setPosts(extractedPosts)
    }
  }

  return (
    <div>
      <button onClick={handleScrape}>Scrape r/typescript</button>

      <div>Scraped {posts().length} posts</div>

      <For each={posts()}>
        {(post) => (
          <div>
            <strong>{post.title}</strong>
            <div>by {post.author}</div>
          </div>
        )}
      </For>
    </div>
  )
}
```

### Example 3: Form Auto-Fill

```tsx
import { Component, createSignal, Show } from 'solid-js'
import { useBrowserSession } from '@teleport/neko-portal-cdp/solidjs'

export const AutoFill: Component = () => {
  const session = useBrowserSession({
    cdpUrl: 'http://localhost:9223',
  })

  const [formData] = createSignal({
    email: 'user@example.com',
    password: 'SecurePassword123',
  })

  const handleAutoFill = async () => {
    await session.connect()
    await session.goto('https://example.com/login')

    // Analyze page to find form
    const structure = await session.analyzePage()

    const loginForm = structure.forms.find(f => f.intent === 'login')

    if (loginForm && session.page()) {
      // Fill inputs
      for (const input of loginForm.inputs) {
        const name = input.name || input.type
        const value = formData()[name as keyof typeof formData()]

        if (value && input.element.selectors.smart) {
          await session.page()!.fill(input.element.selectors.smart, value)
        }
      }

      // Submit
      if (loginForm.submitButton?.element.selectors.smart) {
        await session.page()!.click(loginForm.submitButton.element.selectors.smart)
        await session.page()!.waitForNavigation()
      }

      // Save session
      await session.saveSession('login-session.json')
    }
  }

  return (
    <div>
      <button onClick={handleAutoFill}>Auto-Fill Login Form</button>

      <Show when={session.pageStructure()}>
        <div>
          Forms detected: {session.pageStructure()!.forms.length}
        </div>
      </Show>
    </div>
  )
}
```

---

## Best Practices

### 1. Resource Management

```tsx
// ✅ Good: useBrowserSession auto-cleans up on unmount
const MyComponent: Component = () => {
  const session = useBrowserSession({ ... })

  // Cleanup happens automatically via onCleanup
  return <div>...</div>
}

// ❌ Bad: Manual cleanup needed
const BadComponent: Component = () => {
  const coreSession = new BrowserSession({ ... })

  // No automatic cleanup!
  return <div>...</div>
}
```

### 2. Reactive Effects

```tsx
// ✅ Good: Use createEffect for reactive operations
const MyComponent: Component = () => {
  const session = useBrowserSession({ ... })

  createEffect(() => {
    const data = session.interceptedData()
    console.log(`Captured ${data.length} items`)
  })

  return <div>...</div>
}

// ❌ Bad: Direct access without reactivity
const BadComponent: Component = () => {
  const session = useBrowserSession({ ... })

  // This won't react to changes!
  const count = session.interceptedData().length

  return <div>{count}</div>
}
```

### 3. Error Handling

```tsx
// ✅ Good: Display errors reactively
const MyComponent: Component = () => {
  const session = useBrowserSession({ ... })

  return (
    <div>
      <Show when={session.error()}>
        <div style={{ color: 'red' }}>Error: {session.error()}</div>
      </Show>
    </div>
  )
}

// ✅ Good: Handle errors in async operations
const handleNavigate = async () => {
  try {
    await session.goto('https://example.com')
  } catch (err) {
    console.error('Navigation failed:', err)
  }
}
```

### 4. Conditional Rendering

```tsx
// ✅ Good: Use Show for conditional content
const MyComponent: Component = () => {
  const session = useBrowserSession({ ... })

  return (
    <Show when={session.connected()} fallback={<div>Connecting...</div>}>
      <div>Connected to: {session.currentUrl()}</div>
    </Show>
  )
}

// ❌ Bad: JavaScript ternary (works but less efficient)
const BadComponent: Component = () => {
  const session = useBrowserSession({ ... })

  return session.connected()
    ? <div>Connected</div>
    : <div>Connecting</div>
}
```

### 5. Network Interception

```tsx
// ✅ Good: Define filters upfront
const MyComponent: Component = () => {
  const { page } = useCDP({ autoConnect: true })

  const { interceptedData } = useNetworkInterception(page, [
    { urlPattern: /\/api\//, bodyParser: 'json' },
    { urlPattern: /\.json$/, bodyParser: 'json' },
  ])

  return <div>...</div>
}

// ✅ Good: Add filters dynamically
const handleAddFilter = () => {
  addFilter({ urlPattern: /\/graphql/, bodyParser: 'json' })
}
```

### 6. Plugin Management

```tsx
// ✅ Good: Register plugins when page is ready
const MyComponent: Component = () => {
  const { page } = useCDP({ autoConnect: true })
  const { registerPlugin } = usePageAnalyzer(page)

  createEffect(() => {
    if (page()) {
      registerPlugin(new CustomPlugin())
    }
  })

  return <div>...</div>
}
```

---

## TypeScript Integration

### Type Exports

```tsx
import type {
  UseBrowserSessionReturn,
  UseCDPReturn,
  UseNetworkInterceptionReturn,
  UsePageAnalyzerReturn,
  BrowserControllerProps,
  NetworkMonitorProps,
  PageAnalyzerPanelProps,
} from '@teleport/neko-portal-cdp/solidjs'
```

### Component Props Typing

```tsx
import type { Component } from 'solid-js'
import type { BrowserSessionOptions } from '@teleport/neko-portal-cdp'

interface MyComponentProps {
  sessionOptions?: BrowserSessionOptions
  onDataCaptured?: (data: any[]) => void
}

export const MyComponent: Component<MyComponentProps> = (props) => {
  const session = useBrowserSession(props.sessionOptions || {})

  createEffect(() => {
    const data = session.interceptedData()
    if (data.length > 0) {
      props.onDataCaptured?.(data)
    }
  })

  return <div>...</div>
}
```

---

## Performance Considerations

### 1. Memoization

```tsx
// ✅ Good: Use createMemo for expensive computations
import { createMemo } from 'solid-js'

const MyComponent: Component = () => {
  const session = useBrowserSession({ ... })

  const filteredData = createMemo(() => {
    return session.interceptedData().filter(item => item.type === 'video')
  })

  return <div>Filtered: {filteredData().length}</div>
}
```

### 2. Batch Updates

```tsx
// ✅ Good: Use batch for multiple state updates
import { batch } from 'solid-js'

const handleMultipleUpdates = () => {
  batch(() => {
    setData1(...)
    setData2(...)
    setData3(...)
  })
}
```

### 3. Selective Effects

```tsx
// ✅ Good: Only react to specific changes
createEffect(() => {
  const url = session.currentUrl()
  console.log('URL changed:', url)
})

// Instead of:
createEffect(() => {
  console.log('Something changed:', session)  // Runs on any change
})
```

---

## Troubleshooting

### Common Issues

**1. Hook not updating**

```tsx
// ❌ Problem: Accessing value directly
const data = session.interceptedData()  // Static snapshot

// ✅ Solution: Use accessor in reactive context
createEffect(() => {
  const data = session.interceptedData()  // Reactive
  console.log(data)
})
```

**2. Memory leaks**

```tsx
// ❌ Problem: Manual event listeners without cleanup
onMount(() => {
  session.on('event', handler)
  // No cleanup!
})

// ✅ Solution: Use hooks (they auto-cleanup)
const session = useBrowserSession({ ... })
// Automatically cleaned up on unmount
```

**3. Stale closures**

```tsx
// ❌ Problem: Closure captures old value
const handler = () => {
  console.log(session.interceptedData())  // May be stale
}

// ✅ Solution: Access signal inside function
const handler = () => {
  const data = session.interceptedData()  // Always fresh
  console.log(data)
}
```

---

## API Reference Summary

### Hooks

| Hook | Purpose | Returns |
|------|---------|---------|
| **useBrowserSession** | Full automation features | Reactive state + actions + BrowserSession instance |
| **useCDP** | Basic CDP connection | Browser, page, connection status |
| **useNetworkInterception** | Network capture | Requests, data, controls |
| **usePageAnalyzer** | Page analysis | Structure, plugins, analysis controls |

### Components

| Component | Purpose | Key Features |
|-----------|---------|-------------|
| **BrowserController** | Connection & navigation UI | Connect/disconnect, URL nav, session save/load |
| **NetworkMonitor** | Network monitoring UI | Request list, data viewer, statistics |
| **PageAnalyzerPanel** | Page analysis UI | Semantic analysis, forms, AI insights |

---

## Migration from Direct Core Usage

### Before: Using Core Directly

```tsx
// ❌ Manual setup, no reactivity
import { BrowserSession } from '@teleport/neko-portal-cdp'

const MyComponent: Component = () => {
  const [connected, setConnected] = createSignal(false)
  const [data, setData] = createSignal([])

  const session = new BrowserSession({ ... })

  onMount(async () => {
    await session.connect()
    setConnected(true)

    session.on('network:data', () => {
      setData(session.getInterceptedData())
    })
  })

  onCleanup(async () => {
    await session.disconnect()
  })

  return <div>...</div>
}
```

### After: Using Hooks

```tsx
// ✅ Automatic setup, full reactivity
import { useBrowserSession } from '@teleport/neko-portal-cdp/solidjs'

const MyComponent: Component = () => {
  const session = useBrowserSession({ ... })

  onMount(() => {
    session.connect()
  })

  // Reactive state automatically managed
  // Cleanup automatically handled

  return <div>...</div>
}
```

---

## Conclusion

The CDP SolidJS Adapters provide a **complete, reactive integration** of the CDP Core Library into SolidJS applications. All hooks and components are **fully implemented** and **production-ready**.

### Key Takeaways

1. **Use `useBrowserSession`** for full automation features
2. **Use `useCDP`** for simple CDP connectivity
3. **Compose hooks** for custom workflows
4. **Leverage components** for rapid UI development
5. **Always handle errors** reactively with `Show` and error signals
6. **Trust automatic cleanup** - hooks handle resource management

### Resources

- **Source Code:** `neko-portal-cdp/src/solidjs/`
- **Core Library:** `neko-portal-cdp/src/core/`
- **Type Definitions:** Exported from both packages
- **Example App:** `neko-portal-cdp/src/solidjs/examples/CompleteDashboard.tsx`

---

**Document Version:** 2.0
**Last Updated:** 2025-10-21
**Implementation Status:** ✅ Complete
