# Synthex's NeuroForge ⼾

## AI-Powered Automation API Generator

---

## Executive Summary

**Synthex's NeuroForge** is an **AI-powered visual programming environment** that transforms browser demonstrations into production-ready automation APIs. Instead of manually writing browser automation code, users **demonstrate** what they want to automate through a visual interface, and NeuroForge's AI observes, understands intent, and **generates complete TypeScript libraries** like `chatgptscope.js` or `tokscope.js`.

### The Vision

**Traditional Approach (Manual):**
```typescript
// Developer spends hours writing this
class TikTokAutomationClient {
  async initialize() { /* 100 lines */ }
  async authenticateQR() { /* 200 lines */ }
  async sampleForYouFeed() { /* 300 lines */ }
  // ... weeks of work
}
```

**NeuroForge Approach (AI-Generated):**
```
1. User: "I want to automate TikTok data collection"
2. User demonstrates: Opens TikTok → Scans QR code → Scrolls feed
3. AI observes: Understands authentication flow, feed structure
4. AI asks: "Should I extract video metadata?" → User: "Yes"
5. AI generates: Complete TikTokAutomationClient.ts library
6. User: npm install, use the API
```

**Time Saved:** Weeks → Hours
**Expertise Required:** Senior developer → Anyone who can use a browser

### Core Goals

1. **Generate Delegated Access APIs** — Create reusable automation libraries for any web service
2. **Zero-Code Demonstration** — Show the AI what to do, not how to code it
3. **AI-Powered Understanding** — Claude Code SDK interprets intent, not just actions
4. **Production-Ready Output** — TypeScript libraries with error handling, docs, tests
5. **Visual Programming** — Dynamic AI overlay that guides users through the process

### Key Innovation: AI Dynamic Overlay

Unlike Rabbitize's static command palette, NeuroForge features an **AI-controlled HTML canvas overlay** that:
- Renders **contextual UI elements** (text inputs, buttons, annotations)
- **Adapts in real-time** based on user actions and browser state
- **Asks targeted questions** to understand intent ("Is this what you want to scrape?")
- **Highlights elements** visually as user hovers
- **Maps 1:1** with Neko browser viewport for pixel-perfect interaction

---

## Table of Contents

1. [System Architecture](#system-architecture)
2. [Neko Portal: The Visual Interface](#neko-portal)
3. [AI Overlay System](#ai-overlay-system)
4. [Demonstration Workflow](#demonstration-workflow)
5. [Coordinate Mapping](#coordinate-mapping)
6. [AI-Powered Interaction Patterns](#ai-interaction-patterns)
7. [Code Generation Pipeline](#code-generation-pipeline)
8. [Output API Structure](#output-api-structure)
9. [Technical Implementation](#technical-implementation)
10. [Integration with Existing Stack](#integration-with-existing-stack)
11. [Comparison to Rabbitize](#comparison-to-rabbitize)
12. [Use Cases](#use-cases)
13. [Development Roadmap](#development-roadmap)
14. [Example: Building RedditScope](#example-redditscope)

---

## System Architecture

### High-Level Overview

```
┌─────────────────────────────────────────────────────────────┐
│                 SYNTHEX'S NEUROFORGE                        │
│          AI-Powered Automation API Generator                │
└─────────────────────────────────────────────────────────────┘

┌──────────────┐   ┌──────────────┐   ┌──────────────┐
│   User       │──▶│ Neko Portal  │──▶│ AI Overlay   │
│ (Demonstr.)  │   │ (SolidJS UI) │   │ (Canvas)     │
└──────────────┘   └──────┬───────┘   └──────┬───────┘
                          │                  │
                          │    ┌─────────────▼─────────┐
                          │    │  Claude Code SDK      │
                          │    │  (AI Orchestrator)    │
                          │    └──────────┬────────────┘
                          │               │
                 ┌────────▼───────────────▼─────────┐
                 │    Demonstration Recorder        │
                 │    (Action Graph Builder)        │
                 └────────┬─────────────────────────┘
                          │
                 ┌────────▼─────────────────────────┐
                 │     Code Generator               │
                 │  (TypeScript API Builder)        │
                 └────────┬─────────────────────────┘
                          │
                 ┌────────▼─────────────────────────┐
                 │    Output: Automation Library    │
                 │  chatgptscope.js, redditscope.js │
                 └──────────────────────────────────┘

                    Supporting Infrastructure:
        ┌──────────────────────────────────────────────┐
        │  • Neko Browser (WebRTC streaming)           │
        │  • Playwright CDP (Element inspection)       │
        │  • Session Manager (State persistence)       │
        │  • Package Builder (npm module creation)     │
        └──────────────────────────────────────────────┘
```

### Component Stack

#### Layer 1: Visual Interface (Neko Portal)
**Technology:** SolidJS + WebRTC
**Purpose:** Stream browser view, capture user input
**Location:** New SolidJS application (separate from existing Express server)

**Responsibilities:**
- Render Neko WebRTC stream
- Capture keyboard/mouse events
- Host AI overlay canvas
- Handle hotkey triggers
- Manage viewport dimensions

#### Layer 2: AI Overlay System
**Technology:** HTML Canvas + Claude Code SDK
**Purpose:** Dynamic, AI-controlled UI over browser stream

**Responsibilities:**
- Render contextual UI elements
- Handle user input to overlay widgets
- Communicate with Claude Code SDK
- Coordinate mapping (viewport ↔ browser)
- Element highlighting/annotation

#### Layer 3: AI Orchestration
**Technology:** Claude Code SDK (MCP-based)
**Purpose:** Understand intent, guide user, make decisions

**Responsibilities:**
- Analyze browser state via CDP
- Ask clarifying questions
- Understand user intent from demonstrations
- Build semantic action graph
- Generate TypeScript code
- Create documentation

#### Layer 4: Demonstration Recorder
**Technology:** Custom state machine + CDP integration
**Purpose:** Capture actions with semantic meaning

**Responsibilities:**
- Record user actions (clicks, types, scrolls)
- Capture browser state at each step
- Extract element metadata (selectors, text, attributes)
- Build action dependency graph
- Identify patterns (loops, conditions)

#### Layer 5: Code Generator
**Technology:** TypeScript AST builder + Templates
**Purpose:** Generate production-ready automation libraries

**Responsibilities:**
- Transform action graph → TypeScript methods
- Generate error handling
- Create session management code
- Build authentication flows
- Package as npm module
- Generate README + examples

---

## Neko Portal

### Overview

**Neko Portal** is the **SolidJS-based visual interface** that provides the foundation for NeuroForge. It renders the Neko browser stream and hosts the AI overlay system.

### Architecture

```
┌────────────────────────────────────────────────────────┐
│              NEKO PORTAL (SolidJS App)                 │
├────────────────────────────────────────────────────────┤
│                                                        │
│  ┌────────────────────────────────────────────────┐    │
│  │          WebRTC Stream Container               │    │
│  │  ┌──────────────────────────────────────────┐  │    │
│  │  │                                          │  │    │
│  │  │     Neko Browser Stream (video)          │  │    │
│  │  │     1920x1080 (configurable)             │  │    │
│  │  │                                          │  │    │
│  │  └──────────────────────────────────────────┘  │    │
│  │                                                │    │
│  │  ┌──────────────────────────────────────────┐  │    │
│  │  │   AI Overlay Canvas (absolute position)  │  │    │
│  │  │   • Semi-transparent background          │  │    │
│  │  │   • Dynamic UI rendering                 │  │    │
│  │  │   • Click/hover event capture            │  │    │
│  │  │   • 1:1 coordinate mapping               │  │    │
│  │  └──────────────────────────────────────────┘  │    │
│  └────────────────────────────────────────────────┘    │
│                                                        │
│  ┌────────────────────────────────────────────────┐    │
│  │            Control Panel (Bottom)              │    │
│  │  [Start Demo] [Pause] [Generate API] [Export]  │    │
│  │  Status: Recording step 3/12...                │    │
│  └────────────────────────────────────────────────┘    │
│                                                        │
│  ┌────────────────────────────────────────────────┐    │
│  │          Session Info (Top Right)              │    │
│  │  API Name: RedditScope                         │    │
│  │  Target: reddit.com                            │    │
│  │  Actions: 8 recorded                           │    │
│  └────────────────────────────────────────────────┘    │
│                                                        │
└────────────────────────────────────────────────────────┘
```

### Three-Layer Integration Architecture

**Critical Understanding:** NeuroForge's AI overlay sits **on top of** Neko Portal's WebRTC streaming layer, which itself provides a view into the actual browser controlled by Playwright/CDP.

```
┌─────────────────────────────────────────────────────────────┐
│         LAYER 1: AI Overlay Canvas (NeuroForge)             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │  • Semi-transparent HTML canvas                       │  │
│  │  • Dynamic AI-generated UI (buttons, inputs, hints)   │  │
│  │  • Element highlights and annotations                 │  │
│  │  • Contextual widgets based on AI analysis            │  │
│  │  • Captures user clicks/hovers for automation         │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│         LAYER 2: Neko Portal Video Stream (SolidJS)         │
│  ┌───────────────────────────────────────────────────────┐  │
│  │  • WebRTC video stream from Neko browser              │  │
│  │  • Live browser rendering (1920x1080 or custom)       │  │
│  │  • Read-only visual representation                    │  │
│  │  • No direct user input (overlay handles this)        │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│         LAYER 3: Actual Browser (Playwright/CDP)            │
│  ┌───────────────────────────────────────────────────────┐  │
│  │  • Chromium running in Neko container                 │  │
│  │  • Playwright commands execute actions                │  │
│  │  • CDP provides element inspection                    │  │
│  │  • State changes reflected in video stream (Layer 2)  │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

**Key Distinctions:**

| Aspect | Neko's Native Input System | NeuroForge AI Overlay |
|--------|---------------------------|----------------------|
| **Purpose** | Direct browser control (remote desktop) | AI-powered automation recording |
| **Protocol** | Binary OPCODE (MOVE, SCROLL, KEY_DOWN, KEY_UP) | HTTP/CDP (Playwright commands) |
| **Transmission** | WebRTC DataChannel → Neko backend | REST API → Playwright |
| **Use Case** | Real-time remote control | Generate automation code |
| **User Sees** | Direct manipulation of browser | AI guidance and contextual questions |
| **Output** | Immediate browser state changes | TypeScript automation library |

**Why This Matters:**

NeuroForge **does not use** Neko's binary input system for automation. Instead:

1. **User interacts with AI overlay** (Layer 1) — clicks contextual buttons, confirms elements
2. **AI queries browser via CDP** (Layer 3) — gets element metadata at coordinates
3. **Playwright executes commands** (Layer 3) — performs actual browser actions
4. **Changes appear in Neko stream** (Layer 2) — user sees results automatically
5. **AI records actions** — builds automation code from demonstrated intent

This separation allows NeuroForge to:
- Ask intelligent questions ("Is this the login button?")
- Understand semantic intent (authentication flow vs data extraction)
- Generate reusable automation code (not just replay mouse movements)
- Provide visual guidance without interfering with the browser

### SolidJS Implementation

**Why SolidJS?**
- **Fine-grained reactivity** — Efficient updates for canvas rendering
- **No virtual DOM** — Direct manipulation for overlay performance
- **Small bundle size** — Fast loading
- **Excellent TypeScript support** — Type-safe development
- **Server-side rendering** — Can pre-render portal UI

**Core Components:**

```typescript
// src/portal/App.tsx
import { createSignal, onMount } from 'solid-js'
import { NekoStream } from './components/NekoStream'
import { AIOverlay } from './components/AIOverlay'
import { ControlPanel } from './components/ControlPanel'

export function App() {
  const [nekoConnected, setNekoConnected] = createSignal(false)
  const [overlayActive, setOverlayActive] = createSignal(false)
  const [viewportDimensions, setViewportDimensions] = createSignal({
    width: 1920,
    height: 1080
  })

  return (
    <div class="neuroforge-portal">
      <div class="stream-container">
        <NekoStream
          url="ws://localhost:8080"
          onConnect={() => setNekoConnected(true)}
          onDimensionsChange={setViewportDimensions}
        />

        <AIOverlay
          active={overlayActive()}
          dimensions={viewportDimensions()}
          nekoConnected={nekoConnected()}
        />
      </div>

      <ControlPanel
        onStartDemo={() => setOverlayActive(true)}
        onStopDemo={() => setOverlayActive(false)}
      />
    </div>
  )
}
```

### Neko WebRTC Integration

**Connection Flow:**

1. **Portal loads** → Establishes WebSocket connection to Neko
2. **Neko responds** → Provides WebRTC offer (video/audio/data channels)
3. **Portal accepts** → Creates WebRTC peer connection
4. **Stream established** → Video frames rendered to `<video>` element
5. **Dimensions detected** → Read from video metadata

**Implementation:**

```typescript
// src/portal/components/NekoStream.tsx
import { createSignal, onMount, onCleanup } from 'solid-js'

interface NekoStreamProps {
  url: string
  onConnect: () => void
  onDimensionsChange: (dims: { width: number; height: number }) => void
}

export function NekoStream(props: NekoStreamProps) {
  let videoRef: HTMLVideoElement
  const [ws, setWs] = createSignal<WebSocket | null>(null)
  const [peerConnection, setPeerConnection] = createSignal<RTCPeerConnection | null>(null)

  onMount(() => {
    // Connect to Neko WebSocket
    const websocket = new WebSocket(props.url)

    websocket.onmessage = async (event) => {
      const message = JSON.parse(event.data)

      if (message.event === 'webrtc/offer') {
        // Create WebRTC peer connection
        const pc = new RTCPeerConnection({
          iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
        })

        // Handle incoming video stream
        pc.ontrack = (event) => {
          if (videoRef && event.streams[0]) {
            videoRef.srcObject = event.streams[0]
          }
        }

        // Set remote description (Neko's offer)
        await pc.setRemoteDescription(message.sdp)

        // Create answer
        const answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)

        // Send answer back to Neko
        websocket.send(JSON.stringify({
          event: 'webrtc/answer',
          sdp: answer
        }))

        setPeerConnection(pc)
        props.onConnect()
      }
    }

    setWs(websocket)
  })

  // Detect video dimensions
  const handleLoadedMetadata = () => {
    if (videoRef) {
      props.onDimensionsChange({
        width: videoRef.videoWidth,
        height: videoRef.videoHeight
      })
    }
  }

  onCleanup(() => {
    peerConnection()?.close()
    ws()?.close()
  })

  return (
    <video
      ref={videoRef!}
      autoplay
      playsinline
      onLoadedMetadata={handleLoadedMetadata}
      class="neko-stream"
    />
  )
}
```

### Hotkey System

**User triggers AI overlay with keyboard shortcuts:**

```typescript
// src/portal/hooks/useHotkeys.ts
import { onMount, onCleanup } from 'solid-js'

export function useHotkeys(callbacks: {
  onActivateOverlay?: (event: KeyboardEvent) => void
  onCaptureElement?: (event: KeyboardEvent) => void
  onAskQuestion?: (event: KeyboardEvent) => void
}) {
  const handleKeyDown = (event: KeyboardEvent) => {
    // Alt+Space: Activate AI overlay
    if (event.altKey && event.code === 'Space') {
      event.preventDefault()
      callbacks.onActivateOverlay?.(event)
    }

    // Alt+C: Capture current element (under cursor)
    if (event.altKey && event.code === 'KeyC') {
      event.preventDefault()
      callbacks.onCaptureElement?.(event)
    }

    // Alt+Q: Ask AI a question
    if (event.altKey && event.code === 'KeyQ') {
      event.preventDefault()
      callbacks.onAskQuestion?.(event)
    }
  }

  onMount(() => {
    window.addEventListener('keydown', handleKeyDown)
  })

  onCleanup(() => {
    window.removeEventListener('keydown', handleKeyDown)
  })
}
```

**Hotkey Reference:**

| Shortcut | Action |
|----------|--------|
| `Alt+Space` | Activate AI overlay at cursor position |
| `Alt+C` | Capture element under cursor + ask "What should I do with this?" |
| `Alt+Q` | Open AI question dialog |
| `Alt+S` | Take snapshot of current state |
| `Alt+Enter` | Confirm current step, move to next |
| `Esc` | Dismiss overlay |

---

## AI Overlay System

### The Magic Layer

The **AI Overlay** is where NeuroForge's intelligence manifests visually. It's a **semi-transparent HTML canvas** rendered **over** the Neko stream that:

1. **Dynamically generates UI** based on context (Claude Code SDK decides what to show)
2. **Highlights elements** as user hovers
3. **Renders interactive widgets** (text inputs, buttons, dropdowns)
4. **Provides visual guidance** (arrows, annotations, step indicators)
5. **Maps coordinates 1:1** with the actual browser viewport

### Architecture

```
User hovers over element
         │
         ▼
┌─────────────────────┐
│   Mouse Event       │
│   (x: 450, y: 230)  │
└─────────┬───────────┘
          │
          ▼
┌─────────────────────────────┐
│  Coordinate Mapper          │
│  Canvas (900x540)           │
│  → Browser (1800x1080)      │
│  Scaling: 2x                │
└─────────┬───────────────────┘
          │
          ▼
┌─────────────────────────────┐
│  CDP Element Inspector      │
│  getElementAt(900, 460)     │
│  → <button class="login">   │
└─────────┬───────────────────┘
          │
          ▼
┌─────────────────────────────┐
│  Claude Code SDK            │
│  "User hovering over login  │
│   button. Ask if this is    │
│   the authentication flow." │
└─────────┬───────────────────┘
          │
          ▼
┌─────────────────────────────┐
│  Overlay Renderer           │
│  Draw:                      │
│  • Highlight around button  │
│  • Text: "Is this the login │
│    button?"                 │
│  • Buttons: [Yes] [No]      │
└─────────────────────────────┘
```

### Canvas Rendering

**Implementation:**

```typescript
// src/portal/components/AIOverlay.tsx
import { createSignal, onMount, createEffect } from 'solid-js'
import { OverlayRenderer } from '../services/OverlayRenderer'
import { ClaudeCodeSDK } from '../services/ClaudeCodeSDK'

interface AIOverlayProps {
  active: boolean
  dimensions: { width: number; height: number }
  nekoConnected: boolean
}

export function AIOverlay(props: AIOverlayProps) {
  let canvasRef: HTMLCanvasElement
  const [renderer, setRenderer] = createSignal<OverlayRenderer | null>(null)
  const [ai, setAi] = createSignal<ClaudeCodeSDK | null>(null)
  const [currentElement, setCurrentElement] = createSignal<ElementInfo | null>(null)

  onMount(() => {
    const ctx = canvasRef.getContext('2d')
    if (!ctx) return

    const overlayRenderer = new OverlayRenderer(ctx)
    const claudeAI = new ClaudeCodeSDK()

    setRenderer(overlayRenderer)
    setAi(claudeAI)
  })

  // Update canvas size when Neko dimensions change
  createEffect(() => {
    if (canvasRef && props.dimensions) {
      canvasRef.width = props.dimensions.width
      canvasRef.height = props.dimensions.height
    }
  })

  // Handle mouse movement
  const handleMouseMove = async (event: MouseEvent) => {
    if (!props.active) return

    const rect = canvasRef.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top

    // Scale coordinates to match browser viewport
    const scaledX = (x / rect.width) * props.dimensions.width
    const scaledY = (y / rect.height) * props.dimensions.height

    // Get element at position via CDP
    const element = await getElementAtPosition(scaledX, scaledY)
    setCurrentElement(element)

    // Ask AI what to render
    const aiResponse = await ai()?.analyzeElement(element)

    // Render overlay
    renderer()?.clear()
    renderer()?.drawElementHighlight(element.bounds)
    renderer()?.drawContextualUI(aiResponse.widgets, x, y)
  }

  // Handle clicks on overlay widgets
  const handleClick = async (event: MouseEvent) => {
    const widget = renderer()?.getWidgetAt(event.offsetX, event.offsetY)

    if (widget?.type === 'button') {
      const response = await ai()?.handleUserInput(widget.action, widget.value)
      // Re-render based on AI response
      renderer()?.update(response.widgets)
    }
  }

  return (
    <canvas
      ref={canvasRef!}
      class="ai-overlay"
      classList={{ active: props.active }}
      onMouseMove={handleMouseMove}
      onClick={handleClick}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        'pointer-events': props.active ? 'auto' : 'none',
        background: props.active ? 'rgba(0, 0, 0, 0.3)' : 'transparent',
        'backdrop-filter': props.active ? 'blur(2px)' : 'none'
      }}
    />
  )
}
```

### Overlay Renderer Service

**Purpose:** Draws UI elements on canvas based on AI instructions

```typescript
// src/portal/services/OverlayRenderer.ts

export interface Widget {
  type: 'text-input' | 'button' | 'label' | 'dropdown' | 'highlight' | 'arrow'
  x: number
  y: number
  width?: number
  height?: number
  text?: string
  action?: string
  style?: {
    color?: string
    backgroundColor?: string
    borderColor?: string
    fontSize?: number
  }
}

export class OverlayRenderer {
  private ctx: CanvasRenderingContext2D
  private widgets: Widget[] = []

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx
  }

  clear() {
    this.ctx.clearRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height)
    this.widgets = []
  }

  drawElementHighlight(bounds: DOMRect) {
    this.ctx.strokeStyle = '#00ffff'
    this.ctx.lineWidth = 3
    this.ctx.shadowColor = '#00ffff'
    this.ctx.shadowBlur = 10

    this.ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height)

    this.ctx.shadowBlur = 0
  }

  drawTextInput(widget: Widget) {
    const x = widget.x
    const y = widget.y
    const width = widget.width || 300
    const height = widget.height || 40

    // Background
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.8)'
    this.ctx.fillRect(x, y, width, height)

    // Border (cyberpunk style)
    this.ctx.strokeStyle = '#ff0066'
    this.ctx.lineWidth = 2
    this.ctx.strokeRect(x, y, width, height)

    // Placeholder text
    this.ctx.fillStyle = '#00ffff'
    this.ctx.font = '16px "Courier New", monospace'
    this.ctx.fillText(widget.text || 'Enter text...', x + 10, y + 25)

    this.widgets.push({ ...widget, type: 'text-input' })
  }

  drawButton(widget: Widget) {
    const x = widget.x
    const y = widget.y
    const width = widget.width || 100
    const height = widget.height || 35

    // Background
    this.ctx.fillStyle = '#ff0066'
    this.ctx.fillRect(x, y, width, height)

    // Border
    this.ctx.strokeStyle = '#00ffff'
    this.ctx.lineWidth = 2
    this.ctx.strokeRect(x, y, width, height)

    // Text
    this.ctx.fillStyle = '#ffffff'
    this.ctx.font = 'bold 14px "Courier New", monospace'
    this.ctx.textAlign = 'center'
    this.ctx.fillText(widget.text || 'OK', x + width / 2, y + 22)
    this.ctx.textAlign = 'left'

    this.widgets.push({ ...widget, type: 'button' })
  }

  drawLabel(widget: Widget) {
    this.ctx.fillStyle = widget.style?.color || '#00ffff'
    this.ctx.font = `${widget.style?.fontSize || 16}px "Courier New", monospace`
    this.ctx.fillText(widget.text || '', widget.x, widget.y)

    this.widgets.push({ ...widget, type: 'label' })
  }

  drawArrow(from: { x: number; y: number }, to: { x: number; y: number }) {
    const headLength = 10
    const angle = Math.atan2(to.y - from.y, to.x - from.x)

    // Line
    this.ctx.strokeStyle = '#00ffff'
    this.ctx.lineWidth = 3
    this.ctx.beginPath()
    this.ctx.moveTo(from.x, from.y)
    this.ctx.lineTo(to.x, to.y)
    this.ctx.stroke()

    // Arrowhead
    this.ctx.beginPath()
    this.ctx.moveTo(to.x, to.y)
    this.ctx.lineTo(
      to.x - headLength * Math.cos(angle - Math.PI / 6),
      to.y - headLength * Math.sin(angle - Math.PI / 6)
    )
    this.ctx.lineTo(
      to.x - headLength * Math.cos(angle + Math.PI / 6),
      to.y - headLength * Math.sin(angle + Math.PI / 6)
    )
    this.ctx.closePath()
    this.ctx.fillStyle = '#00ffff'
    this.ctx.fill()
  }

  drawContextualUI(widgets: Widget[], centerX: number, centerY: number) {
    // Draw all widgets provided by AI
    widgets.forEach((widget) => {
      // Offset widgets relative to cursor position
      const offsetWidget = {
        ...widget,
        x: centerX + (widget.x || 0),
        y: centerY + (widget.y || 0)
      }

      switch (widget.type) {
        case 'text-input':
          this.drawTextInput(offsetWidget)
          break
        case 'button':
          this.drawButton(offsetWidget)
          break
        case 'label':
          this.drawLabel(offsetWidget)
          break
        case 'highlight':
          this.drawElementHighlight(widget as any)
          break
      }
    })
  }

  getWidgetAt(x: number, y: number): Widget | null {
    // Check if click is within any widget bounds
    for (const widget of this.widgets) {
      const wx = widget.x
      const wy = widget.y
      const ww = widget.width || 0
      const wh = widget.height || 0

      if (x >= wx && x <= wx + ww && y >= wy && y <= wy + wh) {
        return widget
      }
    }
    return null
  }

  update(widgets: Widget[]) {
    this.clear()
    widgets.forEach((w) => this.drawContextualUI([w], 0, 0))
  }
}
```

### Visual Examples

**Example 1: Element Hover**

User hovers over a login button:

```
┌────────────────────────────────────────────┐
│  Browser View (via Neko)                   │
│                                             │
│  ┌──────────────┐                          │
│  │    Login     │  ← User hovering here    │
│  └──────────────┘                          │
│                                             │
│  AI Overlay Renders:                       │
│  ┌────────────────────────────────┐        │
│  │ ╔══════════════════════════╗   │        │
│  │ ║       Login              ║   │ ← Cyan highlight
│  │ ╚══════════════════════════╝   │        │
│  │                                 │        │
│  │  Is this the login button?     │ ← AI question
│  │  [Yes] [No] [Skip]             │ ← Buttons
│  └────────────────────────────────┘        │
└────────────────────────────────────────────┘
```

**Example 2: Data Extraction**

User hovers over post title:

```
┌────────────────────────────────────────────┐
│  Reddit Post                                │
│  ╔═══════════════════════════════════════╗ │
│  ║ "Best practices for TypeScript"      ║ │ ← Highlighted
│  ╚═══════════════════════════════════════╝ │
│                                             │
│  AI Overlay:                               │
│  ┌────────────────────────────────────┐   │
│  │ What data should I extract?        │   │
│  │ ┌───────────────────────────────┐  │   │
│  │ │ Title text                    │  │   │
│  │ └───────────────────────────────┘  │   │
│  │ [✓] Title  [ ] Author  [ ] Score  │   │
│  │ [ ] Comments  [ ] Timestamp       │   │
│  │                                    │   │
│  │ [Confirm Selection]                │   │
│  └────────────────────────────────────┘   │
└────────────────────────────────────────────┘
```

**Example 3: Loop Detection**

User scrolls through multiple posts:

```
┌────────────────────────────────────────────┐
│  Post 1 (clicked)                          │
│  Post 2 (clicked)                          │
│  Post 3 (clicked)                          │
│                                             │
│  AI Overlay:                               │
│  ┌────────────────────────────────────┐   │
│  │  I noticed you're clicking          │   │
│  │  multiple posts in sequence.        │   │
│  │                                      │   │
│  │  Should I repeat this for all       │   │
│  │  visible posts?                     │   │
│  │                                      │   │
│  │  [Yes, loop through all]            │   │
│  │  [No, just these 3]                 │   │
│  │  [Ask me for each one]              │   │
│  └────────────────────────────────────┘   │
└────────────────────────────────────────────┘
```

---

## Coordinate Mapping

### The Challenge

**Problem:** Three coordinate systems must align perfectly

```
1. AI Overlay Canvas (displayed):  2. Neko Display (viewport):  3. Browser (actual):
┌──────────────┐                   ┌──────────────┐            ┌────────────────────┐
│  900x540     │                   │  960x540     │            │   1920x1080        │
│  (canvas)    │                   │  (video)     │            │   (remote)         │
└──────────────┘                   └──────────────┘            └────────────────────┘

User clicks at (450, 270) on canvas
→ Scale to (480, 270) in video element
  → Transform to (960, 540) in remote browser
    → Query CDP at (960, 540)
      → Return element metadata
        → AI analyzes → Renders UI back at (450, 270) on canvas
```

**Solution:** Multi-stage coordinate transformation chain

### The Complete Coordinate Flow

**Inspired by Neko Portal's coordinate mapping** (from `neko_portal_solidjs.md`):

```typescript
// Neko's native coordinate transformation
const sendMousePos = (e: MouseEvent) => {
  const { w, h } = resolution()  // Remote resolution (1920x1080)
  const rect = overlayRef!.getBoundingClientRect()  // Overlay size (960x540)

  return {
    x: Math.round((w / rect.width) * (e.clientX - rect.left)),
    y: Math.round((h / rect.height) * (e.clientY - rect.top))
  }
}
```

**NeuroForge extends this with AI analysis:**

```
[1] User Action           →  Mouse click at (450, 270) on AI canvas

[2] Canvas to Display     →  Scale to video element dimensions
                             (450, 270) → (480, 270)

[3] Display to Browser    →  Transform to remote browser coordinates
                             (480, 270) → (960, 540)
                             Using: (w / rect.width) * x

[4] CDP Element Query     →  getElementAtPosition(960, 540)
                             Returns: { tag: 'button', text: 'Login', ... }

[5] AI Analysis           →  Claude Code SDK processes element
                             "This appears to be authentication flow"

[6] Dynamic UI Render     →  Draw contextual UI at original canvas position
                             Overlay renderer draws at (450, 270):
                             • Highlight around button
                             • "Is this the login button? [Yes][No]"

[7] User Response         →  User clicks [Yes]

[8] Action Recording      →  Save to automation graph:
                             { action: 'click', selector: '.login-btn', intent: 'auth' }
```

**Solution:** Mathematical coordinate transformation with AI feedback loop

### Mapping Algorithm

```typescript
// src/portal/services/CoordinateMapper.ts

export interface Dimensions {
  width: number
  height: number
}

export class CoordinateMapper {
  private canvasDimensions: Dimensions
  private browserDimensions: Dimensions
  private scaleX: number
  private scaleY: number

  constructor(canvasDimensions: Dimensions, browserDimensions: Dimensions) {
    this.canvasDimensions = canvasDimensions
    this.browserDimensions = browserDimensions

    // Calculate scaling factors
    this.scaleX = browserDimensions.width / canvasDimensions.width
    this.scaleY = browserDimensions.height / canvasDimensions.height
  }

  /**
   * Convert canvas coordinates to browser coordinates
   */
  canvasToBrowser(x: number, y: number): { x: number; y: number } {
    return {
      x: Math.round(x * this.scaleX),
      y: Math.round(y * this.scaleY)
    }
  }

  /**
   * Convert browser coordinates to canvas coordinates
   */
  browserToCanvas(x: number, y: number): { x: number; y: number } {
    return {
      x: Math.round(x / this.scaleX),
      y: Math.round(y / this.scaleY)
    }
  }

  /**
   * Convert browser bounding box to canvas bounding box
   */
  browserBoundsToCanvas(bounds: DOMRect): DOMRect {
    const topLeft = this.browserToCanvas(bounds.x, bounds.y)
    const bottomRight = this.browserToCanvas(
      bounds.x + bounds.width,
      bounds.y + bounds.height
    )

    return new DOMRect(
      topLeft.x,
      topLeft.y,
      bottomRight.x - topLeft.x,
      bottomRight.y - topLeft.y
    )
  }

  /**
   * Update dimensions if viewport changes
   */
  updateDimensions(canvasDimensions: Dimensions, browserDimensions: Dimensions) {
    this.canvasDimensions = canvasDimensions
    this.browserDimensions = browserDimensions
    this.scaleX = browserDimensions.width / canvasDimensions.width
    this.scaleY = browserDimensions.height / canvasDimensions.height
  }
}
```

### CDP Element Inspector

**Get element at browser coordinates:**

```typescript
// src/portal/services/CDPInspector.ts
import { CDP } from 'chrome-remote-interface'

export interface ElementInfo {
  nodeId: number
  tagName: string
  attributes: Record<string, string>
  textContent: string
  bounds: DOMRect
  selector: string
}

export class CDPInspector {
  private cdp: CDP.Client

  constructor(cdpClient: CDP.Client) {
    this.cdp = cdpClient
  }

  /**
   * Get element at specific browser coordinates
   */
  async getElementAtPosition(x: number, y: number): Promise<ElementInfo | null> {
    try {
      // Get node at position
      const { nodeId } = await this.cdp.DOM.getNodeForLocation({
        x: Math.round(x),
        y: Math.round(y)
      })

      if (!nodeId) return null

      // Get node details
      const { node } = await this.cdp.DOM.describeNode({ nodeId })

      // Get bounding box
      const { model } = await this.cdp.DOM.getBoxModel({ nodeId })

      // Calculate bounds from box model
      const bounds = new DOMRect(
        model.content[0], // x
        model.content[1], // y
        model.content[2] - model.content[0], // width
        model.content[5] - model.content[1]  // height
      )

      // Get CSS selector
      const selector = await this.generateSelector(nodeId)

      // Get text content
      const { outerHTML } = await this.cdp.DOM.getOuterHTML({ nodeId })
      const textContent = this.extractTextContent(outerHTML)

      return {
        nodeId,
        tagName: node.nodeName,
        attributes: this.parseAttributes(node.attributes || []),
        textContent,
        bounds,
        selector
      }
    } catch (error) {
      console.error('Failed to get element at position:', error)
      return null
    }
  }

  /**
   * Generate unique CSS selector for element
   */
  private async generateSelector(nodeId: number): Promise<string> {
    const path = []
    let currentNodeId = nodeId

    while (currentNodeId) {
      const { node } = await this.cdp.DOM.describeNode({ nodeId: currentNodeId })

      // Build selector part
      let part = node.nodeName.toLowerCase()

      if (node.attributes) {
        const attrs = this.parseAttributes(node.attributes)
        if (attrs.id) {
          part = `#${attrs.id}`
          path.unshift(part)
          break // ID is unique, stop here
        }
        if (attrs.class) {
          const classes = attrs.class.split(' ').filter(c => c)
          if (classes.length > 0) {
            part += `.${classes.join('.')}`
          }
        }
      }

      path.unshift(part)

      // Move to parent
      if (node.parentId) {
        currentNodeId = node.parentId
      } else {
        break
      }
    }

    return path.join(' > ')
  }

  private parseAttributes(attrArray: string[]): Record<string, string> {
    const attrs: Record<string, string> = {}
    for (let i = 0; i < attrArray.length; i += 2) {
      attrs[attrArray[i]] = attrArray[i + 1]
    }
    return attrs
  }

  private extractTextContent(html: string): string {
    // Simple text extraction (could use DOMParser in real implementation)
    return html.replace(/<[^>]*>/g, '').trim()
  }
}
```

### Integration Example

```typescript
// src/portal/components/AIOverlay.tsx (enhanced)

const handleMouseMove = async (event: MouseEvent) => {
  if (!props.active) return

  const rect = canvasRef.getBoundingClientRect()

  // Canvas coordinates (where user moved mouse)
  const canvasX = event.clientX - rect.left
  const canvasY = event.clientY - rect.top

  // Map to browser coordinates
  const mapper = new CoordinateMapper(
    { width: rect.width, height: rect.height },
    props.dimensions
  )
  const browserCoords = mapper.canvasToBrowser(canvasX, canvasY)

  // Get element at browser position via CDP
  const element = await cdpInspector.getElementAtPosition(
    browserCoords.x,
    browserCoords.y
  )

  if (!element) return

  // Convert element bounds back to canvas for rendering
  const canvasBounds = mapper.browserBoundsToCanvas(element.bounds)

  // Ask AI what to do
  const aiResponse = await ai()?.analyzeElement(element)

  // Render on canvas using canvas coordinates
  renderer()?.clear()
  renderer()?.drawElementHighlight(canvasBounds)
  renderer()?.drawContextualUI(aiResponse.widgets, canvasX, canvasY)
}
```

---

## AI-Powered Interaction Patterns

### Claude Code SDK Integration

**Purpose:** The AI orchestrator that decides what to show, what to ask, and what code to generate.

```typescript
// src/portal/services/ClaudeCodeSDK.ts

export interface AIAnalysisResult {
  intent: string // What AI thinks user is trying to do
  confidence: number // 0-1
  widgets: Widget[] // UI elements to render
  suggestions: string[]
  questions?: {
    question: string
    options: string[]
  }[]
}

export class ClaudeCodeSDK {
  private demonstrationHistory: DemonstrationStep[] = []
  private currentAPIName: string = ''

  /**
   * Analyze element and determine what UI to show
   */
  async analyzeElement(element: ElementInfo): Promise<AIAnalysisResult> {
    // Send element info + demonstration history to Claude Code SDK
    const prompt = this.buildAnalysisPrompt(element)

    const response = await this.callClaudeAPI({
      model: 'claude-3-5-sonnet-20250129',
      messages: [{
        role: 'user',
        content: prompt
      }],
      tools: [
        {
          name: 'render_overlay_ui',
          description: 'Render UI elements on the overlay canvas',
          input_schema: {
            type: 'object',
            properties: {
              widgets: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    type: { enum: ['text-input', 'button', 'label', 'dropdown'] },
                    text: { type: 'string' },
                    x: { type: 'number' },
                    y: { type: 'number' }
                  }
                }
              },
              intent: { type: 'string' },
              confidence: { type: 'number' }
            }
          }
        }
      ]
    })

    // Parse AI response
    const toolUse = response.content.find(c => c.type === 'tool_use')

    if (toolUse) {
      return {
        intent: toolUse.input.intent,
        confidence: toolUse.input.confidence,
        widgets: toolUse.input.widgets,
        suggestions: []
      }
    }

    // Fallback: generic question
    return {
      intent: 'unknown',
      confidence: 0.5,
      widgets: [
        {
          type: 'label',
          text: 'What would you like to do with this element?',
          x: 20,
          y: -50
        },
        {
          type: 'text-input',
          text: 'Describe your intent...',
          x: 20,
          y: -20,
          width: 300
        }
      ],
      suggestions: []
    }
  }

  /**
   * Handle user response to AI question
   */
  async handleUserInput(action: string, value: string): Promise<AIAnalysisResult> {
    // Record demonstration step
    this.demonstrationHistory.push({
      action,
      value,
      timestamp: Date.now()
    })

    // Analyze next step
    const prompt = this.buildNextStepPrompt(action, value)
    const response = await this.callClaudeAPI({
      model: 'claude-3-5-sonnet-20250129',
      messages: [{ role: 'user', content: prompt }]
    })

    // Return next overlay state
    return this.parseAIResponse(response)
  }

  /**
   * Generate final API code
   */
  async generateAPI(apiName: string): Promise<string> {
    const prompt = `
Based on the following demonstration steps, generate a TypeScript automation library:

API Name: ${apiName}
Steps:
${this.demonstrationHistory.map((step, i) => `${i + 1}. ${step.action}: ${step.value}`).join('\n')}

Generate a complete TypeScript class with:
1. Session management
2. Authentication methods (if demonstrated)
3. Data extraction methods
4. Error handling
5. TypeScript types
6. JSDoc documentation

Output should be production-ready code in the style of chatgptscope.js.
`

    const response = await this.callClaudeAPI({
      model: 'claude-3-5-sonnet-20250129',
      messages: [{ role: 'user', content: prompt }]
    })

    return this.extractCodeFromResponse(response)
  }

  private buildAnalysisPrompt(element: ElementInfo): string {
    return `
You are helping a user create a browser automation API.

Current element under cursor:
- Tag: ${element.tagName}
- Text: ${element.textContent}
- Attributes: ${JSON.stringify(element.attributes)}
- Selector: ${element.selector}

Previous demonstration steps:
${this.demonstrationHistory.map((s, i) => `${i + 1}. ${s.action}: ${s.value}`).join('\n')}

Analyze this element and decide what UI to render on the overlay canvas to help the user.

Consider:
1. Is this an authentication element (login, QR code)?
2. Is this data to be extracted (post title, comment, etc.)?
3. Is this a navigation element (button, link)?
4. Have they clicked similar elements before (pattern detection)?

Use the render_overlay_ui tool to specify exactly what widgets to show.
`
  }

  private buildNextStepPrompt(action: string, value: string): string {
    return `
User just performed:
Action: ${action}
Value: ${value}

What should we do next? What UI should we render?
`
  }

  private async callClaudeAPI(request: any): Promise<any> {
    // Implementation: Call Claude API via MCP or direct HTTP
    // For now, mock response
    return {
      content: [{
        type: 'tool_use',
        name: 'render_overlay_ui',
        input: {
          intent: 'authentication',
          confidence: 0.9,
          widgets: [
            {
              type: 'label',
              text: 'Is this the login button?',
              x: 20,
              y: -50
            },
            {
              type: 'button',
              text: 'Yes',
              x: 20,
              y: -10,
              action: 'confirm_login',
              value: 'yes'
            },
            {
              type: 'button',
              text: 'No',
              x: 130,
              y: -10,
              action: 'confirm_login',
              value: 'no'
            }
          ]
        }
      }]
    }
  }

  private parseAIResponse(response: any): AIAnalysisResult {
    // Parse Claude's response into overlay state
    return {
      intent: 'continue',
      confidence: 0.8,
      widgets: [],
      suggestions: []
    }
  }

  private extractCodeFromResponse(response: any): string {
    // Extract TypeScript code from Claude's response
    const codeBlock = response.content.find((c: any) =>
      c.type === 'text' && c.text.includes('```typescript')
    )

    if (!codeBlock) return ''

    const match = codeBlock.text.match(/```typescript\n([\s\S]*?)\n```/)
    return match ? match[1] : ''
  }
}
```

### Common AI Patterns

#### Pattern 1: Authentication Detection

**Trigger:** User hovers over login/signup button

**AI Decision Tree:**
```
Element = <button>Login</button>
  → Intent: Authentication
    → Ask: "Is this the login flow?"
      → Yes: Record auth_start
        → Ask: "Does this use QR code, password, or OAuth?"
          → QR: Generate QRAuthenticationMethod
          → Password: Generate PasswordAuthMethod
          → OAuth: Generate OAuthMethod
      → No: Continue
```

**Generated Code:**
```typescript
async authenticateWithQR(): Promise<void> {
  await this.page.click('button:has-text("Login")')
  await this.page.waitForSelector('.qr-code', { timeout: 10000 })

  console.log('Please scan QR code to authenticate')

  await this.page.waitForNavigation({ timeout: 60000 })

  // Save session cookies
  this.cookies = await this.context.cookies()
}
```

#### Pattern 2: Loop Detection

**Trigger:** User performs same action 3+ times

**AI Detection:**
```
Action history:
1. Click post at (150, 200)
2. Click post at (150, 350)
3. Click post at (150, 500)

Pattern detected:
  - Same element type: <article class="post">
  - Vertical sequence (y-axis increasing)
  - Regular intervals (~150px)

Intent: Extract from multiple posts
```

**AI Question:**
> "I noticed you're clicking multiple posts. Should I loop through all visible posts?"

**Generated Code:**
```typescript
async extractAllPosts(): Promise<Post[]> {
  const posts = await this.page.$$('article.post')
  const results: Post[] = []

  for (const post of posts) {
    const title = await post.$eval('h2', el => el.textContent)
    const author = await post.$eval('.author', el => el.textContent)
    results.push({ title, author })
  }

  return results
}
```

#### Pattern 3: Data Extraction

**Trigger:** User highlights text or clicks element multiple times

**AI Analysis:**
```
Element: <h2 class="post-title">Best practices...</h2>
Action: User selected text

Intent: Data extraction
  → Type: Text content
  → Field: Post title
```

**AI Question:**
> "What should I call this field?"
> [Text input: "title"]

**Generated Code:**
```typescript
interface Post {
  title: string
}

async getPostTitle(): Promise<string> {
  return await this.page.$eval('h2.post-title', el => el.textContent || '')
}
```

---

## Demonstration Workflow

### Complete User Journey

**Scenario:** User wants to create a Reddit automation API

#### Step 1: Initialize

```
User: Opens NeuroForge portal
Portal: Shows Neko stream of browser
User: Enters "RedditScope" as API name
Portal: Creates new demonstration session
```

#### Step 2: Navigate

```
User: Navigates Neko browser to reddit.com
Portal: Records initial URL
AI: "Is this the starting URL for the automation?" [Yes] [No]
User: Clicks [Yes]
```

**Recorded:**
```typescript
const BASE_URL = 'https://reddit.com'
```

#### Step 3: Authentication (Optional)

```
User: Clicks "Login" button
AI: Activates overlay
AI: "Is this the login flow?" [Yes] [No] [Skip]
User: Clicks [Yes]

AI: "What authentication method?"
    [Password] [Google OAuth] [Other]
User: Clicks [Google OAuth]

User: Completes OAuth flow in browser
AI: "Authentication successful. I'll generate OAuth handling code."
```

**Recorded:**
```typescript
async authenticate(): Promise<void> {
  await this.page.click('button:has-text("Login")')
  await this.page.click('button:has-text("Continue with Google")')
  // Wait for OAuth redirect
  await this.page.waitForURL(/reddit\.com/, { timeout: 60000 })
}
```

#### Step 4: Navigate to Subreddit

```
User: Navigates to /r/programming
AI: "I see you navigated to a subreddit. Should this be parameterized?"
    ┌─────────────────────────────────┐
    │ Method name: [visitSubreddit]   │
    │ Parameter: [subreddit]          │
    │ [Confirm]                       │
    └─────────────────────────────────┘
User: Fills form, clicks [Confirm]
```

**Recorded:**
```typescript
async visitSubreddit(subreddit: string): Promise<void> {
  await this.page.goto(`https://reddit.com/r/${subreddit}`)
}
```

#### Step 5: Extract Post Data

```
User: Hovers over post title (Alt+C)
AI: Highlights element
AI: "What should I extract?"
    [✓] Title
    [ ] Author
    [ ] Score
    [ ] Comments count
    [ ] URL
User: Checks all boxes

User: Hovers over author
AI: "I see you're selecting author too. Added to extraction."

User: Clicks 3 different posts in sequence
AI: "Pattern detected! You're clicking multiple posts."
    "Should I loop through all posts?"
    [Yes, all visible] [Yes, up to N] [No, just these]
User: [Yes, up to N]
AI: "How many posts?"
    ┌──────────────────┐
    │ Count: [25]      │
    │ [Confirm]        │
    └──────────────────┘
```

**Recorded:**
```typescript
interface RedditPost {
  title: string
  author: string
  score: number
  commentsCount: number
  url: string
}

async extractPosts(limit: number = 25): Promise<RedditPost[]> {
  const posts = await this.page.$$('article.post')
  const results: RedditPost[] = []

  for (let i = 0; i < Math.min(posts.length, limit); i++) {
    const post = posts[i]
    const title = await post.$eval('h3', el => el.textContent || '')
    const author = await post.$eval('[data-testid="post-author"]', el => el.textContent || '')
    const score = await post.$eval('[data-testid="vote-count"]', el => parseInt(el.textContent || '0'))
    const commentsCount = await post.$eval('[data-testid="comment-count"]', el => parseInt(el.textContent || '0'))
    const url = await post.$eval('a[data-testid="post-url"]', el => el.href)

    results.push({ title, author, score, commentsCount, url })
  }

  return results
}
```

#### Step 6: Export Options

```
User: Clicks "Generate API" button
AI: "I've generated your RedditScope API. What format?"
    [TypeScript Class] [NPM Package] [Standalone Script]
User: [NPM Package]

AI: "Package name: [@yourorg/redditscope]"
AI: "Include tests? [Yes] [No]"
User: [Yes]

Portal: Generates complete package
Portal: Shows download link + preview
```

### Demonstration Session State

```typescript
// Internal state structure
interface DemonstrationSession {
  id: string
  apiName: string
  startUrl: string
  steps: DemonstrationStep[]
  extractedFields: ExtractedField[]
  generatedCode: string
  packageConfig: PackageConfig
}

interface DemonstrationStep {
  type: 'navigate' | 'click' | 'type' | 'extract' | 'auth' | 'wait'
  timestamp: number
  element?: ElementInfo
  value?: string
  aiIntent: string
  userConfirmed: boolean
}

interface ExtractedField {
  name: string
  selector: string
  type: 'string' | 'number' | 'boolean' | 'array'
  transform?: string // Optional transformation code
}
```

---

## Code Generation Pipeline

### Architecture

```
Demonstration Steps
        │
        ▼
┌─────────────────────┐
│  Step Analyzer      │
│  (Pattern detect)   │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  Intent Graph       │
│  (Semantic model)   │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  Code Generator     │
│  (TypeScript AST)   │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  Package Builder    │
│  (npm module)       │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  Output Files       │
│  • src/index.ts     │
│  • package.json     │
│  • README.md        │
│  • tests/           │
└─────────────────────┘
```

### Step Analyzer

**Purpose:** Converts raw demonstration steps into semantic actions

```typescript
// src/codegen/StepAnalyzer.ts

export interface SemanticAction {
  type: 'authentication' | 'navigation' | 'extraction' | 'interaction' | 'loop'
  method: string // Generated method name
  params: Parameter[]
  implementation: ActionImplementation
}

export interface Parameter {
  name: string
  type: string
  required: boolean
  default?: string
}

export interface ActionImplementation {
  steps: CodeStep[]
  returnType: string
}

export interface CodeStep {
  action: 'click' | 'type' | 'wait' | 'extract' | 'navigate'
  selector?: string
  value?: string
  waitFor?: { selector?: string; timeout?: number }
}

export class StepAnalyzer {
  analyze(demonstrationSteps: DemonstrationStep[]): SemanticAction[] {
    const actions: SemanticAction[] = []

    // Group steps by intent
    const grouped = this.groupByIntent(demonstrationSteps)

    for (const group of grouped) {
      switch (group.intent) {
        case 'authentication':
          actions.push(this.buildAuthAction(group.steps))
          break
        case 'navigation':
          actions.push(this.buildNavigationAction(group.steps))
          break
        case 'extraction':
          actions.push(this.buildExtractionAction(group.steps))
          break
        case 'loop':
          actions.push(this.buildLoopAction(group.steps))
          break
      }
    }

    return actions
  }

  private groupByIntent(steps: DemonstrationStep[]): Array<{ intent: string; steps: DemonstrationStep[] }> {
    const groups: Array<{ intent: string; steps: DemonstrationStep[] }> = []
    let currentGroup: DemonstrationStep[] = []
    let currentIntent = steps[0]?.aiIntent || 'unknown'

    for (const step of steps) {
      if (step.aiIntent !== currentIntent) {
        groups.push({ intent: currentIntent, steps: currentGroup })
        currentGroup = [step]
        currentIntent = step.aiIntent
      } else {
        currentGroup.push(step)
      }
    }

    if (currentGroup.length > 0) {
      groups.push({ intent: currentIntent, steps: currentGroup })
    }

    return groups
  }

  private buildAuthAction(steps: DemonstrationStep[]): SemanticAction {
    // Analyze authentication flow
    const hasQR = steps.some(s => s.element?.textContent.includes('QR'))
    const hasPassword = steps.some(s => s.type === 'type' && s.element?.tagName === 'INPUT')
    const hasOAuth = steps.some(s => s.element?.textContent.includes('Google') || s.element?.textContent.includes('OAuth'))

    const method = hasQR ? 'authenticateWithQR' :
                   hasOAuth ? 'authenticateWithOAuth' :
                   'authenticateWithPassword'

    return {
      type: 'authentication',
      method,
      params: [],
      implementation: {
        steps: steps.map(s => ({
          action: s.type as any,
          selector: s.element?.selector,
          value: s.value,
          waitFor: { timeout: 60000 }
        })),
        returnType: 'Promise<void>'
      }
    }
  }

  private buildExtractionAction(steps: DemonstrationStep[]): SemanticAction {
    const extractedFields = steps
      .filter(s => s.element)
      .map(s => ({
        name: this.inferFieldName(s.element!),
        selector: s.element!.selector,
        type: this.inferFieldType(s.element!)
      }))

    return {
      type: 'extraction',
      method: 'extract',
      params: [],
      implementation: {
        steps: [{
          action: 'extract',
          selector: extractedFields[0]?.selector
        }],
        returnType: `Promise<{ ${extractedFields.map(f => `${f.name}: ${f.type}`).join('; ')} }>`
      }
    }
  }

  private buildLoopAction(steps: DemonstrationStep[]): SemanticAction {
    return {
      type: 'loop',
      method: 'extractAll',
      params: [
        { name: 'limit', type: 'number', required: false, default: '25' }
      ],
      implementation: {
        steps: [{
          action: 'extract',
          selector: steps[0]?.element?.selector
        }],
        returnType: 'Promise<Array<...>>'
      }
    }
  }

  private inferFieldName(element: ElementInfo): string {
    // Use AI or heuristics to infer field name
    if (element.attributes.class?.includes('title')) return 'title'
    if (element.attributes.class?.includes('author')) return 'author'
    if (element.tagName === 'H1' || element.tagName === 'H2') return 'title'
    return 'field'
  }

  private inferFieldType(element: ElementInfo): string {
    // Infer TypeScript type from element
    if (element.textContent.match(/^\d+$/)) return 'number'
    if (element.textContent.match(/^(true|false)$/)) return 'boolean'
    return 'string'
  }
}
```

### Code Generator

**Purpose:** Generate TypeScript code from semantic actions

```typescript
// src/codegen/CodeGenerator.ts
import * as ts from 'typescript'

export class CodeGenerator {
  generate(apiName: string, actions: SemanticAction[]): string {
    const sourceFile = ts.createSourceFile(
      'index.ts',
      '',
      ts.ScriptTarget.Latest,
      false,
      ts.ScriptKind.TS
    )

    const printer = ts.createPrinter()

    // Generate class
    const classDecl = this.createClassDeclaration(apiName, actions)

    // Print to string
    const result = printer.printNode(
      ts.EmitHint.Unspecified,
      classDecl,
      sourceFile
    )

    // Add imports
    const imports = this.generateImports()

    return `${imports}\n\n${result}`
  }

  private generateImports(): string {
    return `import { chromium, Browser, Page, BrowserContext } from 'playwright'`
  }

  private createClassDeclaration(apiName: string, actions: SemanticAction[]): ts.ClassDeclaration {
    const methods = actions.map(action => this.createMethod(action))

    const classDecl = ts.factory.createClassDeclaration(
      [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
      ts.factory.createIdentifier(`${apiName}Client`),
      undefined,
      undefined,
      [
        // Properties
        this.createProperty('browser', 'Browser | null', 'null'),
        this.createProperty('context', 'BrowserContext | null', 'null'),
        this.createProperty('page', 'Page | null', 'null'),

        // Constructor
        this.createConstructor(),

        // Initialize method
        this.createInitializeMethod(),

        // User-generated methods
        ...methods,

        // Cleanup method
        this.createCleanupMethod()
      ]
    )

    return classDecl
  }

  private createMethod(action: SemanticAction): ts.MethodDeclaration {
    // Generate method from semantic action
    // This is simplified - real implementation would use TypeScript AST factory
    const methodBody = this.generateMethodBody(action)

    return ts.factory.createMethodDeclaration(
      [ts.factory.createModifier(ts.SyntaxKind.AsyncKeyword)],
      undefined,
      ts.factory.createIdentifier(action.method),
      undefined,
      undefined,
      action.params.map(p =>
        ts.factory.createParameterDeclaration(
          undefined,
          undefined,
          ts.factory.createIdentifier(p.name),
          p.required ? undefined : ts.factory.createToken(ts.SyntaxKind.QuestionToken),
          ts.factory.createTypeReferenceNode(p.type),
          p.default ? ts.factory.createStringLiteral(p.default) : undefined
        )
      ),
      ts.factory.createTypeReferenceNode(action.implementation.returnType),
      ts.factory.createBlock(methodBody, true)
    )
  }

  private generateMethodBody(action: SemanticAction): ts.Statement[] {
    // Generate statements from action steps
    const statements: ts.Statement[] = []

    for (const step of action.implementation.steps) {
      switch (step.action) {
        case 'click':
          statements.push(this.createClickStatement(step.selector!))
          break
        case 'type':
          statements.push(this.createTypeStatement(step.selector!, step.value!))
          break
        case 'wait':
          statements.push(this.createWaitStatement(step.waitFor!))
          break
        case 'extract':
          statements.push(this.createExtractStatement(step.selector!))
          break
      }
    }

    return statements
  }

  private createClickStatement(selector: string): ts.Statement {
    // await this.page.click('selector')
    return ts.factory.createExpressionStatement(
      ts.factory.createAwaitExpression(
        ts.factory.createCallExpression(
          ts.factory.createPropertyAccessExpression(
            ts.factory.createPropertyAccessExpression(
              ts.factory.createThis(),
              'page'
            ),
            'click'
          ),
          undefined,
          [ts.factory.createStringLiteral(selector)]
        )
      )
    )
  }

  // ... other statement generators

  private createProperty(name: string, type: string, initializer: string): ts.PropertyDeclaration {
    return ts.factory.createPropertyDeclaration(
      [ts.factory.createModifier(ts.SyntaxKind.PrivateKeyword)],
      ts.factory.createIdentifier(name),
      undefined,
      ts.factory.createTypeReferenceNode(type),
      ts.factory.createIdentifier(initializer)
    )
  }

  private createConstructor(): ts.ConstructorDeclaration {
    return ts.factory.createConstructorDeclaration(
      undefined,
      [],
      ts.factory.createBlock([], true)
    )
  }

  private createInitializeMethod(): ts.MethodDeclaration {
    // async initialize(url: string): Promise<void> { ... }
    return ts.factory.createMethodDeclaration(
      [ts.factory.createModifier(ts.SyntaxKind.AsyncKeyword)],
      undefined,
      'initialize',
      undefined,
      undefined,
      [
        ts.factory.createParameterDeclaration(
          undefined,
          undefined,
          'url',
          undefined,
          ts.factory.createTypeReferenceNode('string')
        )
      ],
      ts.factory.createTypeReferenceNode('Promise<void>'),
      ts.factory.createBlock([
        // this.browser = await chromium.launch()
        // this.context = await this.browser.newContext()
        // this.page = await this.context.newPage()
        // await this.page.goto(url)
      ], true)
    )
  }

  private createCleanupMethod(): ts.MethodDeclaration {
    return ts.factory.createMethodDeclaration(
      [ts.factory.createModifier(ts.SyntaxKind.AsyncKeyword)],
      undefined,
      'close',
      undefined,
      undefined,
      [],
      ts.factory.createTypeReferenceNode('Promise<void>'),
      ts.factory.createBlock([
        // await this.browser?.close()
      ], true)
    )
  }
}
```

### Package Builder

**Purpose:** Create complete npm package structure

```typescript
// src/codegen/PackageBuilder.ts

export class PackageBuilder {
  async build(apiName: string, generatedCode: string, config: PackageConfig): Promise<void> {
    const packageDir = path.join(process.cwd(), 'generated', apiName.toLowerCase())

    // Create directory structure
    await fs.mkdir(path.join(packageDir, 'src'), { recursive: true })
    await fs.mkdir(path.join(packageDir, 'dist'), { recursive: true })
    await fs.mkdir(path.join(packageDir, 'test'), { recursive: true })

    // Write source file
    await fs.writeFile(
      path.join(packageDir, 'src', 'index.ts'),
      generatedCode
    )

    // Generate package.json
    const packageJson = this.generatePackageJson(apiName, config)
    await fs.writeFile(
      path.join(packageDir, 'package.json'),
      JSON.stringify(packageJson, null, 2)
    )

    // Generate tsconfig.json
    const tsconfig = this.generateTsConfig()
    await fs.writeFile(
      path.join(packageDir, 'tsconfig.json'),
      JSON.stringify(tsconfig, null, 2)
    )

    // Generate README.md
    const readme = this.generateReadme(apiName, config)
    await fs.writeFile(
      path.join(packageDir, 'README.md'),
      readme
    )

    // Generate tests if requested
    if (config.includeTests) {
      const testCode = this.generateTests(apiName)
      await fs.writeFile(
        path.join(packageDir, 'test', 'index.test.ts'),
        testCode
      )
    }

    // Generate example usage
    const example = this.generateExample(apiName)
    await fs.writeFile(
      path.join(packageDir, 'examples', 'basic.ts'),
      example
    )
  }

  private generatePackageJson(apiName: string, config: PackageConfig) {
    return {
      name: `@${config.org}/${apiName.toLowerCase()}`,
      version: '1.0.0',
      description: `Automated ${apiName} client library`,
      main: 'dist/index.js',
      types: 'dist/index.d.ts',
      scripts: {
        build: 'tsc',
        test: 'jest',
        prepublishOnly: 'npm run build'
      },
      dependencies: {
        playwright: '^1.41.0'
      },
      devDependencies: {
        '@types/node': '^20.0.0',
        typescript: '^5.3.0',
        jest: '^29.7.0',
        '@types/jest': '^29.5.0'
      },
      keywords: ['automation', 'browser', 'playwright', apiName.toLowerCase()],
      author: config.author,
      license: 'MIT',
      repository: {
        type: 'git',
        url: config.repoUrl
      }
    }
  }

  private generateReadme(apiName: string, config: PackageConfig): string {
    return `# ${apiName}

Auto-generated browser automation library.

## Installation

\`\`\`bash
npm install @${config.org}/${apiName.toLowerCase()}
\`\`\`

## Usage

\`\`\`typescript
import { ${apiName}Client } from '@${config.org}/${apiName.toLowerCase()}'

const client = new ${apiName}Client()

await client.initialize('${config.startUrl}')

// Your methods here

await client.close()
\`\`\`

## API Reference

[Auto-generated documentation]

## License

MIT

---

*Generated by Synthex's NeuroForge*
`
  }

  private generateTests(apiName: string): string {
    return `import { ${apiName}Client } from '../src'

describe('${apiName}Client', () => {
  let client: ${apiName}Client

  beforeEach(() => {
    client = new ${apiName}Client()
  })

  afterEach(async () => {
    await client.close()
  })

  test('should initialize', async () => {
    await expect(client.initialize('https://example.com')).resolves.not.toThrow()
  })

  // More tests...
})
`
  }

  private generateExample(apiName: string): string {
    return `import { ${apiName}Client } from '../src'

async function main() {
  const client = new ${apiName}Client()

  try {
    await client.initialize('https://example.com')

    // Example usage
    const data = await client.extractData()
    console.log(data)

  } finally {
    await client.close()
  }
}

main().catch(console.error)
`
  }
}
```

---

## Output API Structure

### Generated File Structure

```
@yourorg/redditscope/
├── src/
│   └── index.ts          # Generated TypeScript class
├── dist/
│   ├── index.js          # Compiled JavaScript
│   └── index.d.ts        # Type definitions
├── test/
│   └── index.test.ts     # Auto-generated tests
├── examples/
│   └── basic.ts          # Usage example
├── package.json
├── tsconfig.json
├── README.md
└── .gitignore
```

### Example Generated API (RedditScope)

```typescript
// src/index.ts (generated by NeuroForge)

import { chromium, Browser, Page, BrowserContext } from 'playwright'

export interface RedditPost {
  title: string
  author: string
  score: number
  commentsCount: number
  url: string
}

/**
 * RedditScope - Automated Reddit data collection client
 *
 * @example
 * const client = new RedditScopeClient()
 * await client.initialize()
 * await client.authenticateWithOAuth()
 * const posts = await client.extractPosts('programming', 25)
 * console.log(posts)
 */
export class RedditScopeClient {
  private browser: Browser | null = null
  private context: BrowserContext | null = null
  private page: Page | null = null

  /**
   * Initialize browser and navigate to Reddit
   */
  async initialize(url: string = 'https://reddit.com'): Promise<void> {
    this.browser = await chromium.launch({ headless: false })
    this.context = await this.browser.newContext()
    this.page = await this.context.newPage()
    await this.page.goto(url)
  }

  /**
   * Authenticate using Google OAuth
   *
   * This will open the Google OAuth flow and wait for user to complete authentication.
   * Session cookies will be automatically saved for future use.
   */
  async authenticateWithOAuth(): Promise<void> {
    if (!this.page) throw new Error('Not initialized')

    // Click login button
    await this.page.click('button:has-text("Login")')

    // Click Google OAuth
    await this.page.click('button:has-text("Continue with Google")')

    // Wait for OAuth redirect (timeout 60s)
    await this.page.waitForURL(/reddit\.com/, { timeout: 60000 })

    // Save session cookies
    const cookies = await this.context!.cookies()
    console.log('Authentication successful. Session saved.')
  }

  /**
   * Navigate to specific subreddit
   *
   * @param subreddit - Subreddit name (without /r/ prefix)
   */
  async visitSubreddit(subreddit: string): Promise<void> {
    if (!this.page) throw new Error('Not initialized')
    await this.page.goto(`https://reddit.com/r/${subreddit}`)
  }

  /**
   * Extract posts from current subreddit page
   *
   * @param limit - Maximum number of posts to extract (default: 25)
   * @returns Array of RedditPost objects
   */
  async extractPosts(limit: number = 25): Promise<RedditPost[]> {
    if (!this.page) throw new Error('Not initialized')

    // Wait for posts to load
    await this.page.waitForSelector('article.post', { timeout: 10000 })

    // Get all post elements
    const posts = await this.page.$$('article.post')
    const results: RedditPost[] = []

    // Extract data from each post (up to limit)
    for (let i = 0; i < Math.min(posts.length, limit); i++) {
      const post = posts[i]

      try {
        const title = await post.$eval('h3', el => el.textContent || '')
        const author = await post.$eval('[data-testid="post-author"]', el => el.textContent || '')
        const scoreText = await post.$eval('[data-testid="vote-count"]', el => el.textContent || '0')
        const score = parseInt(scoreText.replace(/[^0-9]/g, ''))
        const commentsText = await post.$eval('[data-testid="comment-count"]', el => el.textContent || '0')
        const commentsCount = parseInt(commentsText.replace(/[^0-9]/g, ''))
        const url = await post.$eval('a[data-testid="post-url"]', el => (el as HTMLAnchorElement).href)

        results.push({
          title,
          author,
          score,
          commentsCount,
          url
        })
      } catch (error) {
        console.warn(`Failed to extract post ${i}:`, error)
      }
    }

    return results
  }

  /**
   * Close browser and cleanup resources
   */
  async close(): Promise<void> {
    await this.page?.close()
    await this.context?.close()
    await this.browser?.close()
  }
}

// Auto-generated by Synthex's NeuroForge
// Demonstration recorded: 2025-01-15T12:00:00Z
```

### Usage Example

```typescript
// examples/basic.ts

import { RedditScopeClient } from '@yourorg/redditscope'

async function main() {
  const client = new RedditScopeClient()

  try {
    // Initialize
    await client.initialize()

    // Authenticate (one-time, saves session)
    await client.authenticateWithOAuth()

    // Navigate to subreddit
    await client.visitSubreddit('programming')

    // Extract posts
    const posts = await client.extractPosts(50)

    // Display results
    console.log(`Extracted ${posts.length} posts:`)
    posts.forEach((post, i) => {
      console.log(`${i + 1}. ${post.title}`)
      console.log(`   by u/${post.author} | ${post.score} points | ${post.commentsCount} comments`)
      console.log(`   ${post.url}`)
      console.log()
    })

    // Save to JSON
    const fs = require('fs')
    fs.writeFileSync('reddit-posts.json', JSON.stringify(posts, null, 2))

  } finally {
    await client.close()
  }
}

main().catch(console.error)
```

**Output matches style of:**
- `chatgptscope.js` — ChatGPT automation
- `tokscope.js` — TikTok automation (BrowserAutomationClient)

---

## Technical Implementation

### Integration with Existing Stack

**NeuroForge reuses Teleport infrastructure:**

```
┌────────────────────────────────────────┐
│      Neko Container (unchanged)        │
│  • Chromium browser                    │
│  • WebRTC streaming (port 8080)        │
│  • CDP server (port 9222)              │
└────────────┬───────────────────────────┘
             │
             ▼
┌────────────────────────────────────────┐
│  Playwright CDP Connection (existing)  │
│  • Element inspection                  │
│  • DOM queries                         │
│  • Network interception                │
└────────────┬───────────────────────────┘
             │
             ▼
┌────────────────────────────────────────┐
│      NeuroForge (NEW)                  │
│  ┌──────────────────────────────────┐  │
│  │  Neko Portal (SolidJS)           │  │
│  │  • WebRTC client                 │  │
│  │  • AI Overlay canvas             │  │
│  │  • Hotkey system                 │  │
│  └──────────────────────────────────┘  │
│  ┌──────────────────────────────────┐  │
│  │  Claude Code SDK Integration     │  │
│  │  • Element analysis              │  │
│  │  • Intent understanding          │  │
│  │  • Code generation               │  │
│  └──────────────────────────────────┘  │
│  ┌──────────────────────────────────┐  │
│  │  Code Generation Pipeline        │  │
│  │  • TypeScript AST builder        │  │
│  │  • Package builder               │  │
│  │  • Documentation generator       │  │
│  └──────────────────────────────────┘  │
└────────────────────────────────────────┘
```

**Shared Components:**
- ✅ Neko browser container
- ✅ Playwright CDP connection
- ✅ Session management patterns
- ✅ Cookie/authentication persistence
- ✅ Docker Compose setup

**New Components:**
- 🆕 SolidJS portal application
- 🆕 AI overlay rendering system
- 🆕 Claude Code SDK integration
- 🆕 TypeScript code generator
- 🆕 npm package builder

### Directory Structure

```
teleport-tokscope/
├── lib/                          # Existing TikTok/ChatGPT automation
│   ├── browser-automation-client.ts
│   ├── chatgpt-automation-client.ts
│   └── ...
├── tokscope.js                   # Existing TikTok CLI
├── chatgptscope.js               # Existing ChatGPT CLI
├── neuroforge/                   # NEW: NeuroForge system
│   ├── portal/                   # SolidJS application
│   │   ├── src/
│   │   │   ├── App.tsx
│   │   │   ├── components/
│   │   │   │   ├── NekoStream.tsx
│   │   │   │   ├── AIOverlay.tsx
│   │   │   │   └── ControlPanel.tsx
│   │   │   ├── services/
│   │   │   │   ├── ClaudeCodeSDK.ts
│   │   │   │   ├── OverlayRenderer.ts
│   │   │   │   ├── CDPInspector.ts
│   │   │   │   └── CoordinateMapper.ts
│   │   │   ├── hooks/
│   │   │   │   └── useHotkeys.ts
│   │   │   └── index.tsx
│   │   ├── package.json
│   │   └── vite.config.ts
│   ├── codegen/                  # Code generation
│   │   ├── StepAnalyzer.ts
│   │   ├── CodeGenerator.ts
│   │   ├── PackageBuilder.ts
│   │   └── templates/
│   ├── server/                   # Backend API
│   │   ├── index.ts
│   │   ├── routes/
│   │   └── storage/
│   ├── generated/                # Output directory
│   │   ├── redditscope/
│   │   ├── instagramscope/
│   │   └── ...
│   └── package.json
├── docker-compose.yml            # Existing (dev-browser)
└── docs/
    ├── rabbitize.md
    └── neuroforge.md             # This file
```

### Technology Stack

**Frontend:**
- **SolidJS** — Reactive UI framework
- **TypeScript** — Type-safe development
- **Vite** — Fast build tool
- **WebRTC** — Neko streaming

**Backend:**
- **Node.js** — Server runtime
- **Express** — REST API (or new server for NeuroForge)
- **TypeScript** — Code generation
- **Playwright** — CDP integration

**AI:**
- **Claude Code SDK** — AI orchestration
- **MCP Protocol** — Tool integration
- **Anthropic API** — Claude 3.5 Sonnet

**Code Generation:**
- **TypeScript Compiler API** — AST manipulation
- **Template literals** — Code templates
- **npm** — Package publishing

---

## Comparison to Rabbitize

### Philosophical Differences

| Aspect | Rabbitize | NeuroForge |
|--------|-----------|------------|
| **Goal** | Record and replay automations | Generate reusable APIs |
| **Output** | JSON commands + video | TypeScript npm packages |
| **User Type** | Anyone (no-code) | Developers + non-developers |
| **Reusability** | Session-specific | Generalizable libraries |
| **AI Role** | None | Central orchestrator |
| **Learning Curve** | Very low | Low (AI guides) |
| **Use Case** | QA testing, demos, monitoring | API generation, delegation |

### Technical Differences

**Rabbitize:**
- **Static command palette** — Fixed set of actions
- **Coordinate-based** — Click at (x, y)
- **Replay-focused** — Run exact same sequence
- **No code generation** — Commands stay as JSON

**NeuroForge:**
- **Dynamic AI overlay** — Contextual UI based on AI analysis
- **Semantic understanding** — AI interprets *intent*, not just actions
- **Generalization** — Creates parameterized methods
- **Code generation** — Outputs production TypeScript libraries

### When to Use Which

**Use Rabbitize when:**
- Quick automation needed
- One-off testing scenarios
- Visual proof required
- No coding desired

**Use NeuroForge when:**
- Building reusable automation library
- Creating delegated access API
- Need TypeScript npm package
- Want AI-assisted development

### Could They Integrate?

**Yes!** Potential integration:

```
NeuroForge uses Rabbitize as demonstration engine
         │
         ▼
User demonstrates in Rabbitize Flow Builder
         │
         ▼
NeuroForge AI analyzes Rabbitize session
         │
         ▼
Generates TypeScript API from commands
```

**Benefits:**
- Leverage Rabbitize's mature Flow Builder
- Add NeuroForge's code generation on top
- Keep visual feedback from Rabbitize
- Get production APIs from NeuroForge

---

## Use Cases

### 1. Building ChatGPT Automation API

**Scenario:** User wants to create `chatgptscope.js` equivalent

**NeuroForge Workflow:**

1. **Navigate** to chatgpt.com
2. **Authenticate** (AI detects Google OAuth flow)
3. **Start conversation** (AI: "Should this accept a message parameter?")
4. **Extract response** (AI: "Should I wait for completion indicator?")
5. **Export conversation** (AI: "Should I extract full conversation history?")

**Generated Code:**

```typescript
export class ChatGPTScopeClient {
  async initialize(): Promise<void> { /* ... */ }
  async authenticateWithGoogle(): Promise<void> { /* ... */ }
  async sendMessage(message: string): Promise<string> { /* ... */ }
  async exportConversation(): Promise<Conversation> { /* ... */ }
  async getAllConversations(): Promise<Conversation[]> { /* ... */ }
}
```

**Output:** Complete npm package matching existing `chatgptscope.js` functionality

### 2. Instagram Post Scraper

**Demonstration:**
1. Navigate to instagram.com/explore
2. Scroll through posts
3. Click 3 posts → AI: "Loop detected?"
4. Hover over image → AI: "Extract image URL?"
5. Hover over caption → AI: "Extract caption text?"

**Generated:**

```typescript
export class InstagramScopeClient {
  async scrapePosts(hashtag: string, limit: number): Promise<InstagramPost[]>
  async downloadImages(posts: InstagramPost[]): Promise<void>
}
```

### 3. LinkedIn Job Scraper

**Demonstration:**
1. Navigate to linkedin.com/jobs
2. Search for "TypeScript developer"
3. Scroll through results
4. Extract: title, company, location, salary

**Generated:**

```typescript
export class LinkedInScopeClient {
  async searchJobs(query: string): Promise<Job[]>
  async extractJobDetails(jobUrl: string): Promise<JobDetails>
}
```

### 4. Custom E-commerce Automation

**Demonstration:**
1. Navigate to shop.example.com
2. Search for product
3. Add to cart
4. Extract: product name, price, availability

**Generated:**

```typescript
export class ShopScopeClient {
  async searchProduct(query: string): Promise<Product[]>
  async addToCart(productId: string): Promise<void>
  async getCartTotal(): Promise<number>
}
```

---

## Development Roadmap

### Phase 1: Neko Portal Foundation (Weeks 1-2)

**Goal:** Basic visual interface with Neko streaming

- [ ] Setup SolidJS project structure
- [ ] Implement WebRTC Neko connection
- [ ] Create basic overlay canvas
- [ ] Add hotkey system
- [ ] Implement coordinate mapping
- [ ] Test with existing Neko setup

**Deliverable:** Portal that streams Neko and can render basic overlays

### Phase 2: AI Overlay System (Weeks 3-4)

**Goal:** Dynamic AI-controlled UI rendering

- [ ] Integrate Claude Code SDK
- [ ] Implement OverlayRenderer service
- [ ] Create widget system (text-input, button, label)
- [ ] Add CDP element inspector
- [ ] Test contextual UI generation

**Deliverable:** Overlay that highlights elements and shows AI-generated questions

### Phase 3: Demonstration Recording (Weeks 5-6)

**Goal:** Capture and analyze user actions

- [ ] Build demonstration session manager
- [ ] Record user actions (click, type, scroll)
- [ ] Capture element metadata via CDP
- [ ] Implement pattern detection (loops, auth)
- [ ] Build semantic action graph

**Deliverable:** System that records demonstrations with semantic meaning

### Phase 4: Code Generation (Weeks 7-9)

**Goal:** Generate TypeScript from demonstrations

- [ ] Implement StepAnalyzer
- [ ] Build TypeScript AST code generator
- [ ] Create method templates
- [ ] Add error handling generation
- [ ] Generate TypeScript types

**Deliverable:** Basic TypeScript class generation

### Phase 5: Package Builder (Weeks 10-11)

**Goal:** Create complete npm packages

- [ ] Implement PackageBuilder
- [ ] Generate package.json
- [ ] Add README generation
- [ ] Create example files
- [ ] Generate test scaffolding

**Deliverable:** Full npm package output

### Phase 6: AI Enhancement (Weeks 12-13)

**Goal:** Improve AI understanding and code quality

- [ ] Fine-tune AI prompts
- [ ] Add more interaction patterns
- [ ] Improve code generation quality
- [ ] Add documentation generation
- [ ] Implement AI code review

**Deliverable:** Production-quality generated code

### Phase 7: Integration & Polish (Weeks 14-15)

**Goal:** Production-ready system

- [ ] Integrate with existing Teleport stack
- [ ] Add session persistence
- [ ] Create dashboard for managing APIs
- [ ] Add export/import functionality
- [ ] Write comprehensive documentation

**Deliverable:** Shippable NeuroForge v1.0

### Phase 8: Advanced Features (Post-v1.0)

- [ ] Multi-browser support (Firefox, Safari)
- [ ] Mobile browser emulation
- [ ] Visual regression testing generation
- [ ] AI code optimization
- [ ] Collaborative demonstration editing
- [ ] Cloud deployment

---

## Example: Building RedditScope

### Complete Walkthrough

**Time Required:** ~10 minutes
**Output:** Production-ready npm package

#### Step 1: Open NeuroForge Portal

```bash
cd neuroforge/portal
npm run dev
# Opens http://localhost:3000
```

Portal shows:
```
┌────────────────────────────────────────┐
│  SYNTHEX'S NEUROFORGE                  │
│                                        │
│  API Name: [RedditScope]               │
│  [Start Demonstration]                 │
│                                        │
│  ┌─────────────────────────────────┐   │
│  │                                 │   │
│  │    Neko Browser Stream          │   │
│  │    (Waiting for connection...)  │   │
│  │                                 │   │
│  └─────────────────────────────────┘   │
└────────────────────────────────────────┘
```

#### Step 2: Start Demonstration

User clicks "Start Demonstration"

AI Overlay appears:
```
┌────────────────────────────────────────┐
│  Let's build RedditScope!              │
│                                        │
│  First, navigate to the website        │
│  you want to automate.                 │
│                                        │
│  [I'm ready] [Cancel]                  │
└────────────────────────────────────────┘
```

#### Step 3: Navigate to Reddit

User navigates Neko browser to reddit.com

AI: "Is this the starting URL?" [Yes] [No]
User: [Yes]

**Recorded:**
```typescript
const BASE_URL = 'https://reddit.com'
```

#### Step 4: Authentication Flow

User clicks "Login"

AI Overlay:
```
┌────────────────────────────────────────┐
│  I see you clicked a login button.     │
│                                        │
│  Should I include authentication       │
│  in the generated API?                 │
│                                        │
│  [Yes, required]                       │
│  [Yes, optional]                       │
│  [No, skip auth]                       │
└────────────────────────────────────────┘
```

User: [Yes, optional]

AI: "What authentication method?"
```
┌────────────────────────────────────────┐
│  Choose authentication method:         │
│                                        │
│  ( ) Username + Password               │
│  (•) Google OAuth                      │
│  ( ) GitHub OAuth                      │
│  ( ) Other                             │
│                                        │
│  [Continue]                            │
└────────────────────────────────────────┘
```

User completes OAuth flow

AI: "✓ Authentication captured. I'll generate an OAuth method."

**Recorded:**
```typescript
async authenticateWithOAuth(): Promise<void> {
  await this.page.click('button:has-text("Login")')
  await this.page.click('button:has-text("Continue with Google")')
  await this.page.waitForURL(/reddit\.com/, { timeout: 60000 })
}
```

#### Step 5: Navigate to Subreddit

User types "/r/programming" in address bar

AI: "I see you navigated to a subreddit."
```
┌────────────────────────────────────────┐
│  Should I create a method to visit     │
│  different subreddits?                 │
│                                        │
│  Method name: [visitSubreddit]         │
│  Parameter: [subreddit (string) ]      │
│                                        │
│  [Yes, create method] [No, hardcode]   │
└────────────────────────────────────────┘
```

User: [Yes, create method]

**Recorded:**
```typescript
async visitSubreddit(subreddit: string): Promise<void> {
  await this.page.goto(`https://reddit.com/r/${subreddit}`)
}
```

#### Step 6: Extract Post Data

User hovers over post title (Alt+C)

AI highlights element:
```
┌────────────────────────────────────────┐
│  ╔══════════════════════════════════╗  │
│  ║ "Best practices for TypeScript"  ║  │ ← Highlighted
│  ╚══════════════════════════════════╝  │
│                                        │
│  What should I extract?                │
│  ┌────────────────────────────────┐    │
│  │ Field name: [title]            │    │
│  └────────────────────────────────┘    │
│  [ ] String  [•] Text content          │
│  [Confirm]                             │
└────────────────────────────────────────┘
```

User confirms → AI records

User hovers over author name (Alt+C)

AI: "Should I extract author too?" [Yes]

User hovers over score (Alt+C)

AI: "I see this is a number. Field name?" [score]

**After 3 selections, AI detects pattern:**

User clicks 3 different posts

AI:
```
┌────────────────────────────────────────┐
│  Pattern detected!                     │
│                                        │
│  You're extracting data from multiple  │
│  posts. Should I create a loop?        │
│                                        │
│  [✓] Extract from all posts            │
│  [ ] Just these 3                      │
│                                        │
│  Max posts: [25]                       │
│                                        │
│  [Generate extraction method]          │
└────────────────────────────────────────┘
```

**Recorded:**
```typescript
interface RedditPost {
  title: string
  author: string
  score: number
}

async extractPosts(limit: number = 25): Promise<RedditPost[]> {
  const posts = await this.page.$$('article.post')
  const results: RedditPost[] = []

  for (let i = 0; i < Math.min(posts.length, limit); i++) {
    const post = posts[i]
    const title = await post.$eval('h3', el => el.textContent || '')
    const author = await post.$eval('[data-testid="author"]', el => el.textContent || '')
    const score = await post.$eval('[data-testid="score"]', el => parseInt(el.textContent || '0'))
    results.push({ title, author, score })
  }

  return results
}
```

#### Step 7: Generate API

User clicks "Generate API" button

AI:
```
┌────────────────────────────────────────┐
│  Generating RedditScope API...         │
│                                        │
│  ✓ Analyzed 8 demonstration steps      │
│  ✓ Generated 3 methods                 │
│  ✓ Created TypeScript types            │
│  ✓ Added error handling                │
│  ✓ Generated documentation             │
│                                        │
│  [Preview Code] [Download Package]     │
└────────────────────────────────────────┘
```

User clicks [Download Package]

**Downloads:** `redditscope.tar.gz`

#### Step 8: Use Generated API

```bash
# Extract package
tar -xzf redditscope.tar.gz
cd redditscope

# Install dependencies
npm install

# Build
npm run build

# Use in project
```

```typescript
import { RedditScopeClient } from './redditscope'

const client = new RedditScopeClient()
await client.initialize()
await client.authenticateWithOAuth()
await client.visitSubreddit('programming')
const posts = await client.extractPosts(50)
console.log(posts)
```

**Total Time:** 10 minutes
**Lines of Code Written:** 0
**Production-Ready API:** ✅

---

## Conclusion

**Synthex's NeuroForge** transforms browser automation from a coding task into a **visual demonstration process**. By combining:

1. **Neko Portal** — SolidJS visual interface
2. **AI Overlay** — Dynamic, context-aware UI
3. **Claude Code SDK** — Intent understanding
4. **Code Generation** — TypeScript API builder
5. **Existing Infrastructure** — Playwright, Neko, CDP

NeuroForge enables **anyone** to create production-ready automation libraries by simply **showing the AI what they want to automate**.

### Key Differentiators

✅ **AI-Powered** — Claude understands *intent*, not just actions
✅ **Code Generation** — Outputs real TypeScript npm packages
✅ **Dynamic UI** — Overlay adapts to context
✅ **Production Quality** — Generates error handling, types, docs
✅ **Accessible** — "Grandma with Neuralink" can use it

### Next Steps

1. **Build Neko Portal** (SolidJS + WebRTC)
2. **Integrate Claude Code SDK** (AI orchestration)
3. **Implement Code Generator** (TypeScript AST)
4. **Test with Real Scenarios** (Reddit, ChatGPT, TikTok)
5. **Ship v1.0** 🚀

---

**"So easy your cyberpunk 2077 grandma can use it with her Neuralink"**

*⎛ Synthex's NeuroForge Team ⎞*

🧠🔨
