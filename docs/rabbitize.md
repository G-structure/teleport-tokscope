# Rabbitize: Visual Browser Automation Platform

## Executive Summary

**Rabbitize** is a revolutionary browser automation platform that transforms Playwright into a **live, stateful REST service** with comprehensive visual feedback. Unlike traditional browser automation tools that operate as "black boxes," Rabbitize provides **video recording, screenshots, and DOM snapshots for every action**, making automation visible, debuggable, and accessible to both humans and AI agents.

**Core Principle:** "Point. Click. Rabbitize." — Turn any browser interaction into an automated workflow without writing code.

Your understanding is **partially correct** but incomplete. Yes, Rabbitize allows for **mapping out and authoring browser automations with a flow-based editor** and **demonstrations** (via visual recording), but it's much more than that:

1. **Visual-First Automation**: Every action produces before/after screenshots, video clips, and DOM snapshots
2. **REST API for AI Agents**: Stateful sessions accessible via HTTP, perfect for LLM-driven automation
3. **Flow Builder**: No-code visual editor for creating automations by clicking
4. **MCP Integration**: Model Context Protocol server for Claude and other AI assistants
5. **Recon Module**: Computer vision and OCR-based feedback system for AI agents
6. **Real Coordinates**: Uses actual mouse movements and visual coordinates instead of fragile DOM selectors
7. **Persistent State**: Sessions remain alive between API calls for true interactive automation

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Core Components](#core-components)
3. [Flow Builder: No-Code Automation Designer](#flow-builder)
4. [MCP Server: AI Integration](#mcp-server)
5. [Recon Module: Visual Intelligence](#recon-module)
6. [API Reference](#api-reference)
7. [Use Cases and Workflows](#use-cases)
8. [Comparison to Teleport-TokScope](#comparison)
9. [Data Output and Artifacts](#data-output)
10. [Advanced Features](#advanced-features)
11. [Development and Testing](#development)
12. [Future Directions](#future-directions)

---

## Architecture Overview

### Design Philosophy

Rabbitize solves two fundamental problems in browser automation:

1. **Visibility Problem**: Traditional automation is blind — you write scripts, run them, and hope they work
2. **Accessibility Problem**: Automation tools require coding skills, creating barriers for non-developers

**Solution Architecture:**

```
┌─────────────────────────────────────────────────────────────┐
│                     RABBITIZE PLATFORM                       │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ Flow Builder │  │  REST API    │  │  MCP Server  │      │
│  │ (No-Code UI) │  │ (Stateful)   │  │  (AI Tools)  │      │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘      │
│         │                  │                  │              │
│         └──────────────────┼──────────────────┘              │
│                            │                                 │
│                  ┌─────────▼─────────┐                       │
│                  │  Express Server   │                       │
│                  │  (Port 3037)      │                       │
│                  └─────────┬─────────┘                       │
│                            │                                 │
│                  ┌─────────▼─────────┐                       │
│                  │ PlaywrightSession │                       │
│                  │ (State Manager)   │                       │
│                  └─────────┬─────────┘                       │
│                            │                                 │
│         ┌──────────────────┼──────────────────┐             │
│         │                  │                  │             │
│  ┌──────▼───────┐  ┌──────▼──────┐  ┌───────▼──────┐      │
│  │   Playwright │  │   Recorder  │  │   Metrics    │      │
│  │  (Browser)   │  │   (Video)   │  │  (Tracking)  │      │
│  └──────────────┘  └─────────────┘  └──────────────┘      │
│                                                              │
└──────────────────────────────────────────────────────────────┘
         │                  │                  │
         ▼                  ▼                  ▼
    Screenshots          Video.webm      DOM Snapshots
    (Before/After)      (Commands)      (Markdown)
```

### Three Interaction Modes

#### 1. **Interactive Mode** (Flow Builder)
- Visual point-and-click interface
- Real-time browser preview
- Command palette with visual feedback
- Export to JSON, CLI, or cURL
- **Target Users**: Non-developers, QA teams, business users

#### 2. **API Mode** (REST)
- Stateful HTTP endpoints
- Session persistence between calls
- Visual artifacts as file paths
- **Target Users**: Developers, AI agents, integration scripts

#### 3. **Batch Mode** (CLI)
- One-shot execution with commands
- Auto-exit on completion
- Optimized for CI/CD
- **Target Users**: DevOps, automated testing pipelines

---

## Core Components

### 1. PlaywrightSession (`src/PlaywrightSession.js`)

The heart of Rabbitize — manages browser lifecycle, command execution, and visual recording.

**Key Responsibilities:**
- Browser initialization and cleanup
- Command interpretation and execution
- Screenshot capture (before/after every action)
- Video recording with command overlays
- DOM snapshot extraction as markdown
- Performance metrics tracking
- Session state persistence

**Critical Features:**

```javascript
class PlaywrightSession {
  // Session lifecycle
  async initialize(url)        // Start browser, navigate to URL
  async executeCommand(command) // Execute visual command
  async end()                   // Cleanup, process video

  // Visual artifacts
  async captureScreenshot(type) // Before/after/zoom screenshots
  async captureDOM()            // DOM as markdown
  async recordVideoFrame()      // Continuous video recording

  // State management
  this.commandCounter           // Track execution progress
  this.totalCommands           // Batch mode: total expected
  this.currentPhase            // initializing/executing/cleanup/completed
}
```

**Visual Recording System:**
- **Before/After Screenshots**: Captured for every command
- **Zoom Screenshots**: Close-up of action area with visual annotations
- **Video with Overlays**: Command text overlaid on video frames
- **DOM Snapshots**: Page content as searchable markdown

**Stability Detection:**
- Optional visual comparison between frames
- Waits for page to stabilize before executing next command
- Configurable sensitivity and timeout
- Uses `pixelmatch` for image comparison

### 2. Express Server (`src/index.js`)

RESTful API server providing stateful session management.

**Port**: 3037 (default, configurable via `--port`)

**Key Endpoints:**

```javascript
POST /start              // Create new session
POST /execute            // Queue command for execution
POST /execute-batch      // Queue multiple commands
POST /end                // End session, process artifacts
GET  /status             // Session state and queue status
POST /feedback           // AI feedback loop (Recon integration)

// Flow Builder specific
POST /spawn-session      // Create isolated Flow Builder session
POST /kill-session/:id   // Terminate spawned session

// Dashboard/Viewer
GET  /streaming          // Main dashboard (all sessions)
GET  /flow-builder       // Interactive automation designer
GET  /stream/:client/:test/:session  // mJPEG live stream
GET  /stream-viewer/:client/:test/:session // Video/stream viewer

// Re-run/Replay
POST /api/rerun          // Spawn new process with saved commands
GET  /api/sessions       // List all sessions (active + historical)
GET  /api/session/:client/:test/:session // Session details + zoom images
GET  /api/session/.../step/:index  // Individual step details
```

**Session State Tracking:**
```javascript
{
  clientId: "flow-builder",
  testId: "dancing-rabbit-42",
  sessionId: "2025-01-15T12-00-00-123Z",
  status: "active" | "finished",
  startTime: 1737806400000,
  commandCount: 15,
  totalCommands: 20,
  phase: "executing",
  initialUrl: "https://example.com"
}
```

**Queue Management:**
- Commands queued and processed sequentially
- Non-blocking API responses
- Session persistence across API calls
- Graceful error handling with state preservation

### 3. Queue Manager (`src/utils/queueManager.js`)

Asynchronous command queue for non-blocking execution.

**Features:**
- FIFO command execution
- State preservation between commands
- Callbacks for lifecycle events (start/execute/end)
- Bootstrap mode for session chaining

**Queue Operations:**
```javascript
queueManager.enqueue('execute', { command: [':click', ':at', 100, 200] })
queueManager.enqueue('end', { quickCleanup: true })
queueManager.setOnCommandExecutedCallback(callback)
queueManager.setOnSessionEndCallback(callback)
```

### 4. Command System

Rabbitize uses a **declarative JSON command format** for all browser actions.

**Command Structure:**
```json
[":action", ...arguments]
```

**Complete Command Reference:**

#### Navigation
```json
[":url", "https://example.com"]   // Navigate to URL
[":back"]                          // Browser back button
[":forward"]                       // Browser forward button
```

#### Mouse Actions
```json
[":click", ":at", 100, 200]       // Click at coordinates
[":move-mouse", ":to", 100, 200]  // Move cursor to position
[":right-click", ":at", 100, 200] // Right-click menu
[":middle-click", ":at", 100, 200] // Middle mouse button
[":drag", ":from", 100, 200, ":to", 300, 400] // Drag and drop
[":click-hold", ":at", 100, 200]  // Mouse down (start drag)
[":click-release", ":at", 100, 200] // Mouse up (end drag)
```

#### Scrolling
```json
[":scroll-wheel-up", 3]           // Scroll up N clicks
[":scroll-wheel-down", 5]          // Scroll down N clicks
```

#### Keyboard
```json
[":keypress", "Enter"]             // Single key
[":keypress", "Control+a"]         // Key combination
[":type", "Hello World"]           // Type text string
```

#### File Handling
```json
[":set-upload-file", "/path/to/file.pdf"]  // Prepare for upload
[":set-download-path", "./downloads"]       // Set download dir
```

#### Extraction
```json
[":extract", 100, 200, 500, 600]  // Extract text from rectangle
[":extract-page"]                  // Extract all page content
```

#### Utility
```json
[":wait", 2]                       // Wait N seconds
[":width", 1920]                   // Set viewport width
[":height", 1080]                  // Set viewport height
[":print-pdf"]                     // Save page as PDF
```

**Why This Format?**
- **Human-readable**: Easy to understand and debug
- **AI-friendly**: LLMs can generate valid commands
- **Versionable**: Store in Git as JSON
- **Composable**: Build complex workflows from simple primitives

---

## Flow Builder

### Overview

The **Flow Builder** is Rabbitize's killer feature — a **no-code visual automation designer** that records user interactions and generates executable automation scripts.

**Access**: `http://localhost:3037/flow-builder`

### Architecture

```
┌────────────────────────────────────────────────────────┐
│              FLOW BUILDER INTERFACE                     │
├────────────────────────────────────────────────────────┤
│                                                          │
│  ┌──────────────────────┐  ┌──────────────────────┐   │
│  │   Browser Viewport   │  │  Command Palette     │   │
│  │  ┌────────────────┐  │  │  ┌────────────────┐ │   │
│  │  │                │  │  │  │ ○ Navigation   │ │   │
│  │  │  Live Stream   │  │  │  │ ○ Mouse Actions│ │   │
│  │  │  (mJPEG)       │  │  │  │ ○ Scrolling    │ │   │
│  │  │                │  │  │  │ ○ Keyboard     │ │   │
│  │  │  Click Overlay │  │  │  │ ○ File Ops     │ │   │
│  │  │  (Coordinates) │  │  │  │ ○ Utilities    │ │   │
│  │  └────────────────┘  │  │  └────────────────┘ │   │
│  └──────────────────────┘  └──────────────────────┘   │
│                                                          │
│  ┌──────────────────────────────────────────────────┐  │
│  │          Monaco Code Editor                       │  │
│  │  ┌────────────────────────────────────────────┐  │  │
│  │  │ [                                           │  │  │
│  │  │   [":url", "https://example.com"],         │  │  │
│  │  │   [":click", ":at", 240, 350],             │  │  │
│  │  │   [":type", "search query"],               │  │  │
│  │  │   [":keypress", "Enter"]                   │  │  │
│  │  │ ]                                           │  │  │
│  │  └────────────────────────────────────────────┘  │  │
│  │  [Replay] [Export ▼] [Clear]                     │  │
│  └──────────────────────────────────────────────────┘  │
│                                                          │
└────────────────────────────────────────────────────────┘
```

### Workflow

1. **Start Session**
   - Enter URL in address bar
   - Press Enter
   - Flow Builder spawns isolated Rabbitize instance on dynamic port
   - Browser viewport shows live mJPEG stream

2. **Build Automation**
   - **Click Mode**: Click anywhere on the browser viewport → captures coordinates
   - **Command Palette**: Select action (click, type, scroll, etc.)
   - **Parameters**: Modal prompts for additional inputs (text, counts, etc.)
   - **Execution**: Command sent to backend, visible in real-time
   - **Recording**: Command appended to Monaco editor with syntax highlighting

3. **Export**
   - **JSON**: Copy command array for API use
   - **CLI**: Generate `rabbitize --batch-commands='[...]'` command
   - **cURL**: HTTP requests for direct API integration

4. **Replay**
   - Test entire flow from start
   - Spawns new session with all recorded commands
   - Visual verification of automation

5. **End Session**
   - Saves all artifacts (screenshots, video, commands)
   - Session appears in Dashboard
   - Can be re-run from Dashboard with one click

### Technical Implementation

**Key Files:**
- `resources/streaming/flow-builder.html` — Main UI template
- `resources/streaming/flow-builder.css` — Cyberpunk-themed styling
- `src/index.js:288-418` — `/spawn-session` endpoint for isolated instances

**Live Streaming:**
- mJPEG stream from Playwright screenshots
- Frame emitter broadcasts to all connected viewers
- Unique connection IDs prevent browser pooling
- Keepalive frames prevent timeout

**Click Overlay System:**
```html
<div id="click-overlay" class="click-overlay">
  <div id="cursor-indicator"></div>  <!-- Visual cursor -->
  <div id="position-marker"></div>    <!-- Coordinate marker -->
</div>
```

**Coordinate Capture:**
```javascript
// Translates viewport click to actual browser coordinates
// Accounts for image scaling and viewport offset
const actualX = Math.round((clickX / imgWidth) * naturalWidth)
const actualY = Math.round((clickY / imgHeight) * naturalHeight)
```

**Monaco Editor Integration:**
- Syntax highlighting for JSON commands
- Real-time validation
- Copy/paste support
- Editable for manual tweaks

**Session Isolation:**
Each Flow Builder session runs as a **separate detached Node process**:
```bash
node src/index.js \
  --client-id "flow-builder" \
  --test-id "dancing-rabbit-42" \
  --session-id "2025-01-15T..." \
  --port 4567 \              # Dynamic port
  --exit-on-end true         # Auto-cleanup
```

This prevents interference between multiple users/sessions.

### Export Formats

#### JSON (API)
```json
[
  [":url", "https://news.ycombinator.com"],
  [":wait", 2],
  [":click", ":at", 150, 200],
  [":wait", 1]
]
```

#### CLI (Batch Mode)
```bash
rabbitize \
  --client-id "my-test" \
  --test-id "automation-1" \
  --batch-url "https://news.ycombinator.com" \
  --batch-commands='[
    [":wait", 2],
    [":click", ":at", 150, 200],
    [":wait", 1]
  ]' \
  --exit-on-end true
```

#### cURL (HTTP API)
```bash
# Start session
curl -X POST http://localhost:3037/start \
  -H "Content-Type: application/json" \
  -d '{"url": "https://news.ycombinator.com"}'

# Execute commands
curl -X POST http://localhost:3037/execute \
  -d '{"command": [":click", ":at", 150, 200]}'

# End session
curl -X POST http://localhost:3037/end
```

---

## MCP Server

### Overview

The **Model Context Protocol (MCP) Server** bridges Rabbitize with AI assistants like Claude, enabling LLMs to control browsers through natural language.

**Protocol**: JSON-RPC 2.0 over stdin/stdout
**Specification**: [MCP 2024-11-05](https://modelcontextprotocol.io/)

### Architecture

```
┌─────────────────────────────────────────────────────────┐
│                   Claude Desktop                         │
│  "Start a browser session at example.com and click      │
│   the login button at coordinates 300, 150"             │
└────────────────┬────────────────────────────────────────┘
                 │ MCP Protocol (JSON-RPC)
                 ▼
┌─────────────────────────────────────────────────────────┐
│          rabbitize_mcp_server.py                         │
│  ┌──────────────────────────────────────────────────┐   │
│  │  MCP Tools (5):                                  │   │
│  │  - rabbitize_start_session                       │   │
│  │  - rabbitize_execute                             │   │
│  │  - rabbitize_get_screenshot                      │   │
│  │  - rabbitize_end_session                         │   │
│  │  - rabbitize_status                              │   │
│  └──────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────┐   │
│  │  RabbitizeSession (State Manager):               │   │
│  │  - HTTP client for Rabbitize API                 │   │
│  │  - Session lifecycle management                  │   │
│  │  - Screenshot base64 conversion                  │   │
│  │  - Automatic cleanup                             │   │
│  └──────────────────────────────────────────────────┘   │
└────────────────┬────────────────────────────────────────┘
                 │ HTTP REST API
                 ▼
┌─────────────────────────────────────────────────────────┐
│          Rabbitize Server (localhost:3037)               │
│  POST /start, /execute, /end, /status                   │
└─────────────────────────────────────────────────────────┘
```

### Tools Provided

#### 1. `rabbitize_start_session`
**Purpose**: Initialize browser session and navigate to URL

**Parameters:**
```json
{
  "url": "https://example.com"  // Required
}
```

**Returns:**
```json
{
  "success": true,
  "sessionId": "mcp-session-abc123",
  "clientId": "mcp-client-xyz",
  "testId": "mcp-test-789",
  "url": "https://example.com",
  "screenshot": "data:image/jpeg;base64,/9j/4AAQ...",  // Base64
  "message": "Session started successfully"
}
```

#### 2. `rabbitize_execute`
**Purpose**: Execute browser command with visual feedback

**Parameters:**
```json
{
  "command": [":click", ":at", 300, 150]  // Any valid Rabbitize command
}
```

**Returns:**
```json
{
  "success": true,
  "command": [":click", ":at", 300, 150],
  "commandIndex": 5,
  "screenshot": "data:image/jpeg;base64,/9j/4AAQ...",
  "message": "Command executed successfully"
}
```

#### 3. `rabbitize_get_screenshot`
**Purpose**: Get current browser state without executing command

**Parameters:** None

**Returns:**
```json
{
  "success": true,
  "screenshot": "data:image/jpeg;base64,/9j/4AAQ..."
}
```

#### 4. `rabbitize_status`
**Purpose**: Check session state

**Returns:**
```json
{
  "isActive": true,
  "sessionId": "mcp-session-abc123",
  "commandCount": 5
}
```

#### 5. `rabbitize_end_session`
**Purpose**: Cleanup and finalize session

**Returns:**
```json
{
  "success": true,
  "message": "Session ended successfully",
  "commandCount": 12,
  "videoPath": "/rabbitize-runs/.../video/session.webm"
}
```

### Usage with Claude Desktop

**Configuration** (`claude_desktop_config.json`):
```json
{
  "mcpServers": {
    "rabbitize": {
      "command": "python3",
      "args": ["/path/to/rabbitize/rabbitize_mcp_server.py"]
    }
  }
}
```

**Example Conversation:**
```
User: "Start a browser session at https://news.ycombinator.com
       and click the first story"

Claude: I'll help you automate that. Let me start a browser session.

[Uses rabbitize_start_session tool]
→ Returns screenshot showing HN homepage

Claude: I can see the Hacker News homepage. Now I'll click on the
        first story at approximately coordinates 150, 200.

[Uses rabbitize_execute with [":click", ":at", 150, 200]]
→ Returns screenshot showing clicked story

Claude: Successfully clicked the first story. The page has loaded.
        Would you like me to do anything else?
```

### Screenshot Handling

**Automatic Base64 Conversion:**
- MCP server reads screenshot files from Rabbitize output
- Converts JPEG to base64 string
- Embeds in MCP response as `ImageContent`
- Claude receives and displays image directly in conversation

**File Path Convention:**
```
rabbitize-runs/
  └── {clientId}/
      └── {testId}/
          └── {sessionId}/
              └── screenshots/
                  ├── latest.jpg        # Most recent screenshot
                  ├── 0-pre-click.jpg   # Before command 0
                  ├── 0-post-click.jpg  # After command 0
                  └── ...
```

### Testing

**Comprehensive Test Suite:**
- `simple_mcp_test.py` — Protocol compliance (JSON-RPC)
- `mcp_tool_testing.py` — Tool schema validation
- `test_mcp_server.py` — Full workflow integration

**Test Coverage:**
- ✅ JSON-RPC 2.0 compliance
- ✅ Tool schema validation (all 5 tools)
- ✅ Parameter validation (required/optional)
- ✅ Response structure (MCP format)
- ✅ Error handling (proper error codes)
- ✅ Performance (sub-second response times)

---

## Recon Module

### Overview

**Recon** (`recon/`) is a **visual intelligence layer** that provides computer vision and OCR capabilities for AI-driven browser automation. It enables feedback loops where AI agents can analyze screenshots and make decisions based on visual content.

**Technology Stack:**
- **FastAPI** — Async HTTP server
- **OpenCV** — Computer vision
- **Tesseract OCR** — Text extraction
- **Pillow** — Image processing
- **Rich** — Beautiful console logging

### Architecture

```
┌─────────────────────────────────────────────────────────┐
│              AI Agent (e.g., LLM)                        │
│  "Is there a login button on the page?"                 │
└────────────────┬────────────────────────────────────────┘
                 │ HTTP Request with screenshot
                 ▼
┌─────────────────────────────────────────────────────────┐
│           Recon Service (FastAPI)                        │
│  ┌──────────────────────────────────────────────────┐   │
│  │  Vision Operators:                               │   │
│  │  - text_exists: OCR search                       │   │
│  │  - image_similarity: Visual comparison           │   │
│  │  - element_visible: Coordinate validation        │   │
│  │  - color_detection: RGB/HSV analysis             │   │
│  └──────────────────────────────────────────────────┘   │
└────────────────┬────────────────────────────────────────┘
                 │ Structured JSON response
                 ▼
┌─────────────────────────────────────────────────────────┐
│              Rabbitize Feedback Endpoint                 │
│  POST /feedback                                          │
│  Stores AI decision logs for session replay              │
└─────────────────────────────────────────────────────────┘
```

### Operators (Vision Functions)

Recon implements "operators" — reusable vision analysis functions that can be chained together.

**Available Operators:**

1. **`text_exists`** — OCR-based text detection
   ```json
   {
     "operator": "text_exists",
     "params": {
       "text": "Login",
       "case_sensitive": false
     }
   }
   ```
   Returns: `{"found": true, "confidence": 0.95}`

2. **`image_similarity`** — Compare screenshots
   ```json
   {
     "operator": "image_similarity",
     "params": {
       "reference_image": "base64_string",
       "threshold": 0.85
     }
   }
   ```
   Returns: `{"similarity": 0.92, "is_similar": true}`

3. **`element_visible`** — Check coordinates
   ```json
   {
     "operator": "element_visible",
     "params": {
       "x": 300,
       "y": 150,
       "region": [x, y, width, height]
     }
   }
   ```
   Returns: `{"visible": true, "coordinates": [...]}`

4. **`color_detection`** — Analyze colors
   ```json
   {
     "operator": "color_detection",
     "params": {
       "color": [255, 0, 0],  // RGB
       "tolerance": 20
     }
   }
   ```
   Returns: `{"found": true, "percentage": 5.2}`

### Feedback Loop Integration

**Rabbitize → Recon → AI Agent → Rabbitize**

```javascript
// 1. AI Agent analyzes screenshot via Recon
const reconResponse = await fetch('http://localhost:8000/analyze', {
  method: 'POST',
  body: JSON.stringify({
    screenshot: screenshotBase64,
    operators: [
      { operator: 'text_exists', params: { text: 'Login' } }
    ]
  })
})

// 2. AI makes decision based on Recon results
const { found } = await reconResponse.json()

// 3. AI logs decision to Rabbitize feedback endpoint
await fetch('http://localhost:3037/feedback', {
  method: 'POST',
  body: JSON.stringify({
    client_id: 'ai-agent',
    test_id: 'login-automation',
    session_id: sessionId,
    operator: 'actor',
    payload: {
      event_type: 'llm_model_response_message',
      content: `Found login button: ${found}`,
      timestamp: Date.now()
    }
  })
})

// 4. AI executes next command in Rabbitize
await fetch('http://localhost:3037/execute', {
  method: 'POST',
  body: JSON.stringify({
    command: found ? [':click', ':at', 300, 150] : [':wait', 1]
  })
})
```

### Feedback File Format

Rabbitize stores AI feedback logs as JSON arrays:

**File**: `rabbitize-runs/{client}/{test}/{session}/feedback_actor.json`

```json
[
  {
    "timestamp": "2025-01-15T12:00:00.000Z",
    "payload": {
      "event_type": "llm_current_user_message",
      "content": "Click the login button if visible"
    }
  },
  {
    "timestamp": "2025-01-15T12:00:01.500Z",
    "payload": {
      "event_type": "llm_model_response_message",
      "content": "Detected login button at (300, 150). Clicking now.",
      "operator_result": { "found": true, "confidence": 0.95 }
    }
  }
]
```

**Use Cases:**
- Debugging AI agent decisions
- Replay automation with visual context
- Training data for agent improvement
- Audit trail for safety-critical automations

---

## API Reference

### REST API Endpoints

**Base URL:** `http://localhost:3037` (configurable via `--port`)

#### Session Management

**`POST /start`**
Start new browser session
```json
Request:
{
  "url": "https://example.com",
  "clientId": "my-app",      // Optional, auto-generated
  "testId": "test-1",        // Optional, auto-generated
  "sessionId": "custom-id",  // Optional, timestamp-based
  "command": [":click", ":at", 100, 200]  // Optional, queue first command
}

Response:
{
  "success": true,
  "clientId": "my-app",
  "testId": "test-1",
  "sessionId": "2025-01-15T12-00-00-123Z",
  "message": "Session started successfully"
}
```

**`POST /execute`**
Execute single command (queued, non-blocking)
```json
Request:
{
  "command": [":click", ":at", 100, 200]
}

Response:
{
  "success": true,
  "message": "Execute command queued"
}
```

**`POST /execute-batch`**
Execute multiple commands sequentially
```json
Request:
{
  "commands": [
    [":click", ":at", 100, 200],
    [":type", "hello world"],
    [":keypress", "Enter"]
  ]
}

Response:
{
  "success": true,
  "message": "Queued 3 commands for execution",
  "queuedCommands": 3
}
```

**`POST /end`**
End session and process artifacts
```json
Request:
{
  "bootstrap": {              // Optional: chain to new session
    "url": "https://next.com",
    "commands": [...]
  }
}

Response:
{
  "success": true,
  "message": "End command queued"
}
```

**`GET /status`**
Get current session state
```json
Response:
{
  "hasSession": true,
  "heartbeat": 1737806400000,
  "pid": 12345,
  "currentState": {
    "phase": "executing",
    "commandsExecuted": 5,
    "totalCommands": 10,
    "isProcessing": true,
    "queueLength": 2
  },
  "options": {
    "clientId": "my-app",
    "testId": "test-1",
    "hostname": "macbook-pro",
    "port": 3037,
    "showOverlay": true,
    "clipSegments": false,
    "processVideo": true,
    "exitOnEnd": false,
    "system-meta": {
      "totalMemoryGB": 16,
      "cpuCount": 8,
      "platform": "darwin"
    }
  }
}
```

#### Feedback System

**`POST /feedback`**
Store AI agent feedback/logs
```json
Request:
{
  "client_id": "ai-agent",
  "test_id": "automation-1",
  "session_id": "2025-01-15T12-00-00-123Z",
  "operator": "actor",         // Creates feedback_actor.json
  "payload": {
    "event_type": "llm_model_response_message",
    "content": "Detected button, clicking...",
    "metadata": {...}
  }
}

Response:
{
  "success": true,
  "message": "Feedback recorded successfully",
  "timestamp": "2025-01-15T12:00:01.500Z"
}
```

**`GET /api/session/:client/:test/:session/feedback`**
Retrieve AI feedback logs
```json
Query Parameters:
?operator=actor  // Default: "actor"

Response:
{
  "exists": true,
  "latestUser": { ... },        // Last user message
  "latestModel": { ... },       // Last model response
  "totalUserMessages": 5,
  "totalModelMessages": 5
}
```

#### Dashboard & Viewer

**`GET /streaming`**
Main dashboard (all sessions)

**`GET /flow-builder`**
Interactive automation designer

**`GET /stream/:client/:test/:session`**
mJPEG live stream (for embedding)

**`GET /stream-viewer/:client/:test/:session`**
Full-page stream viewer (live or video)

**`GET /api/sessions`**
List all sessions (active + historical)
```json
Response: [
  {
    "clientId": "my-app",
    "testId": "test-1",
    "sessionId": "2025-01-15T12-00-00-123Z",
    "status": "active",
    "startTime": 1737806400000,
    "commandCount": 15,
    "totalCommands": 20,
    "phase": "executing",
    "initialUrl": "https://example.com",
    "hasVideo": false,
    "hasScreenshots": true,
    "isExternal": false,
    "port": 3037
  }
]
```

**`GET /api/session/:client/:test/:session`**
Session details with zoom images
```json
Response:
{
  "clientId": "my-app",
  "testId": "test-1",
  "sessionId": "2025-01-15T...",
  "zoomImages": [
    {
      "filename": "0_zoom.jpg",
      "url": "/rabbitize-runs/.../0_zoom.jpg",
      "index": 0
    }
  ],
  "commands": [ [...], [...], ... ],
  "hasCommands": true,
  "timingData": [ ... ],
  "totalDuration": 15234,
  "initialUrl": "https://example.com",
  "isActive": false,
  "commandsExecuted": 20,
  "totalCommands": 20
}
```

**`GET /api/session/:client/:test/:session/step/:index`**
Individual step details
```json
Response:
{
  "index": 5,
  "command": [":click", ":at", 300, 150],
  "screenshots": {
    "pre": "/rabbitize-runs/.../5-pre-click.jpg",
    "post": "/rabbitize-runs/.../5-post-click.jpg"
  },
  "timing": {
    "start": 1737806405000,
    "end": 1737806406200,
    "duration": 1200
  },
  "metrics": { ... },
  "dom": "# Page Title\n\n## Section 1\n...",
  "videoClip": "/rabbitize-runs/.../command_5.mp4"
}
```

#### Re-run & Process Management

**`POST /api/rerun`**
Spawn new process to replay session
```json
Request:
{
  "clientId": "my-app",
  "testId": "test-1",
  "url": "https://example.com",
  "commands": [ [...], [...], ... ]
}

Response:
{
  "success": true,
  "pid": 45678,
  "port": 4567,             // Dynamic port for new instance
  "sessionId": "2025-01-15T13-00-00-456Z",
  "message": "Re-run started for my-app/test-1 on port 4567"
}
```

**`GET /api/processes`**
List spawned processes
```json
Response:
{
  "processes": [
    {
      "pid": 45678,
      "port": 4567,
      "clientId": "my-app",
      "testId": "test-1",
      "sessionId": "2025-01-15T13-00-00-456Z",
      "startTime": 1737810000000,
      "status": "running",
      "logsDir": ".../logs"
    }
  ]
}
```

**`POST /api/process/:pid/terminate`**
Kill spawned process

**`GET /api/process/:pid/logs`**
Retrieve stdout/stderr logs

### CLI Arguments

```bash
rabbitize [options]
```

**Session Options:**
```bash
--client-id, -c <id>        Client identifier (default: "interactive")
--test-id, -t <id>          Test identifier (default: "interactive")
--session-id <id>           Session ID (default: timestamp)
--hostname <name>           Hostname identifier (default: "unknown")
--port, -p <port>           Server port (default: 3037)
```

**Visual Options:**
```bash
--show-overlay, -o          Show command text overlay in video (default: true)
--clip-segments             Create individual video clips per command (default: false)
--process-video             Convert webm to mp4 + speed variants (default: true)
--live-screenshots          Enable live screenshot streaming (default: true)
```

**Batch Mode:**
```bash
--batch-url <url>           Starting URL for batch execution
--batch-commands <json>     JSON array or file path with commands
--exit-on-end               Exit process after batch completion (default: false)
```

**Stability Detection:**
```bash
--stability-detection, -sd  Enable visual stability detection (default: false)
--stability-wait <sec>      Seconds to wait for stability (default: 3)
--stability-sensitivity <n> Difference threshold 0-1 (default: 0.33)
--stability-timeout <sec>   Max seconds to wait for stability (default: 60)
--stability-interval <ms>   Milliseconds between checks (default: 500)
```

**Metadata:**
```bash
--meta <string>             Additional metadata for the run
```

**Quick Start:**
```bash
--url <url>                 Auto-start session with URL
--commands <json>           Auto-queue commands after start
```

---

## Use Cases

### 1. QA Testing
```javascript
// Automated regression testing with visual proof
const session = await fetch('/start', {
  method: 'POST',
  body: JSON.stringify({ url: 'https://staging.app.com' })
})

// Execute test scenario
await fetch('/execute-batch', {
  method: 'POST',
  body: JSON.stringify({
    commands: [
      [':click', ':at', 300, 150],  // Click login
      [':type', 'testuser@example.com'],
      [':keypress', 'Tab'],
      [':type', 'password123'],
      [':keypress', 'Enter'],
      [':wait', 3],
      [':extract-page']  // Capture final state
    ]
  })
})

// All screenshots, video, and DOM snapshots saved automatically
// Can replay exact same scenario anytime
```

### 2. Web Scraping with Visual Validation
```javascript
// AI agent decides actions based on screenshots
const screenshot = await getScreenshot()
const { found } = await reconAnalyze(screenshot, 'Next Page')

if (found) {
  await execute([':click', ':at', nextButtonCoords])
} else {
  await execute([':scroll-wheel-down', 5])
}
```

### 3. Business Process Automation
**Use Flow Builder to record:**
- Invoice data entry
- Report generation
- Scheduled monitoring
- Cross-site workflows

**Export as cron job:**
```bash
*/15 * * * * cd /path/to/rabbitize && ./run-invoice-automation.sh
```

### 4. Developer Documentation
Record user flows with visual proof:
```bash
rabbitize \
  --batch-url "https://docs.example.com" \
  --batch-commands='[
    [":click", ":at", 200, 100],
    [":wait", 2],
    [":screenshot"]
  ]' \
  --process-video true
```
→ Generates video + screenshots for embedding in docs

### 5. AI Agent Control
```python
# Claude Desktop with MCP
"Create a Hacker News account"

# Claude uses rabbitize_start_session
# Claude analyzes screenshot via vision
# Claude executes [':click', ':at', ...] commands
# Claude verifies success via screenshots
# All interactions saved for replay/debugging
```

---

## Comparison to Teleport-TokScope

### Similarities

Both Rabbitize and TokScope are part of the **Teleport ecosystem** and share:

1. **Browser Automation**: Playwright-based automation
2. **Visual Feedback**: Screenshots and video recording
3. **Session Management**: Stateful browser instances
4. **REST API**: HTTP endpoints for programmatic control
5. **Output Structure**: Hierarchical file organization
6. **Docker Support**: Containerized browser environments
7. **Authentication Handling**: QR code flows, cookie persistence

### Key Differences

| Aspect | Rabbitize | TokScope |
|--------|-----------|----------|
| **Purpose** | General browser automation platform | TikTok data collection tool |
| **Target Domain** | Any website | Specifically TikTok |
| **Interaction Model** | Visual coordinates (x, y) | API interception + DOM selectors |
| **User Interface** | Flow Builder (no-code) | CLI only |
| **Command System** | Declarative JSON commands | Method calls on `BrowserAutomationClient` |
| **AI Integration** | MCP server + Recon vision | N/A |
| **Export Formats** | JSON, CLI, cURL | Authenticated session files |
| **Primary Use Case** | Create reusable automations | Collect For You feed, watch history |
| **Data Output** | Screenshots, video, DOM snapshots | Video metadata, user data, API responses |

### When to Use Which?

**Use Rabbitize when:**
- Building general web automation (any site)
- Non-developers need to create automations
- AI agents need browser control
- Visual debugging is critical
- Creating reusable automation workflows

**Use TokScope when:**
- Specifically collecting TikTok data
- Need authenticated TikTok sessions
- Analyzing recommendation algorithms
- TEE/enclave deployment for privacy
- Intercepting TikTok API calls

### Integration Potential

Rabbitize and TokScope **could be integrated**:

```javascript
// Use Rabbitize's visual automation for TikTok auth
const rabbitizeSession = await startRabbitizeSession('https://tiktok.com')
await rabbitizeExecute([':click', ':at', qrCodeCoords])
await rabbitizeExecute([':wait-for', 'authentication'])
const cookies = await rabbitizeExtractCookies()

// Pass authenticated session to TokScope
const tokScopeClient = new BrowserAutomationClient({ cookies })
await tokScopeClient.sampleForYouFeed(50)
```

This would combine:
- Rabbitize's visual QR code handling
- TokScope's specialized TikTok API interception

---

## Data Output

### File Structure

Every Rabbitize session creates a comprehensive artifact directory:

```
rabbitize-runs/
└── {clientId}/
    └── {testId}/
        └── {sessionId}/
            ├── screenshots/
            │   ├── latest.jpg                # Most recent screenshot
            │   ├── 0-pre-click.jpg           # Before command 0
            │   ├── 0-post-click.jpg          # After command 0
            │   ├── 0_zoom.jpg                # Zoomed action area
            │   ├── 1-pre-type.jpg
            │   ├── 1-post-type.jpg
            │   ├── 1_zoom.jpg
            │   └── ...
            ├── video/
            │   ├── session.webm              # Full session recording
            │   ├── session.mp4               # Converted (if --process-video)
            │   ├── session_2x.mp4            # 2x speed variant
            │   ├── session_4x.mp4            # 4x speed variant
            │   └── command_videos/           # Individual clips (if --clip-segments)
            │       ├── command_0.mp4
            │       ├── command_1.mp4
            │       └── ...
            ├── dom_snapshots/
            │   ├── dom_0.md                  # Page content as markdown
            │   ├── dom_1.md
            │   └── ...
            ├── dom_coords/
            │   ├── coords_0.json             # DOM element coordinates
            │   ├── coords_1.json
            │   └── ...
            ├── commands.json                 # Command execution log
            ├── metrics.json                  # Performance metrics
            ├── session-metadata.json         # Session summary
            ├── status.json                   # Live status (for external processes)
            ├── feedback_actor.json           # AI feedback logs (if used)
            ├── logs/
            │   ├── stdout.log                # Process stdout (if spawned)
            │   └── stderr.log                # Process stderr (if spawned)
            └── spawn-command.txt             # Exact CLI command (if re-run)
```

### Key Files

#### `commands.json`
Complete audit trail of executed commands with timing and results:
```json
[
  {
    "command": [":click", ":at", 300, 150],
    "output": {
      "success": true,
      "timing": {
        "start": 1737806405000,
        "end": 1737806406200,
        "duration": 1200
      },
      "metrics": {
        "memoryUsage": 123456789,
        "cpuUsage": 15.2
      },
      "screenshots": {
        "pre": "0-pre-click.jpg",
        "post": "0-post-click.jpg",
        "zoom": "0_zoom.jpg"
      },
      "dom_snapshot": "dom_0.md"
    }
  }
]
```

#### `session-metadata.json`
High-level session summary:
```json
{
  "clientId": "my-app",
  "testId": "test-1",
  "sessionId": "2025-01-15T12-00-00-123Z",
  "status": "finished",
  "startTime": 1737806400000,
  "endTime": 1737806430000,
  "duration": 30000,
  "commandCount": 15,
  "phase": "completed",
  "initialUrl": "https://example.com",
  "hasVideo": true,
  "hasScreenshots": true
}
```

#### `status.json`
Live status for external process monitoring:
```json
{
  "status": "active",
  "sessionId": "2025-01-15T12-00-00-123Z",
  "clientId": "my-app",
  "testId": "test-1",
  "lastUpdate": 1737806425000,
  "commandCount": 10,
  "commandsExecuted": 10,
  "totalCommands": 15,
  "phase": "executing",
  "currentCommand": [":wait", 2],
  "pid": 12345,
  "hostname": "macbook-pro",
  "port": 3037,
  "initialUrl": "https://example.com",
  "videoProcessing": false
}
```

### Screenshot Annotations

**Zoom Screenshots** include visual annotations:
- Red circle around action area
- Coordinate labels
- Command text overlay
- Timestamp

**Video Overlays** (if `--show-overlay true`):
- Command text in top-left corner
- Timestamp
- Command index

---

## Advanced Features

### 1. Stability Detection

**Problem**: Web pages with animations/loading states can cause automation to fail if commands execute before page is ready.

**Solution**: Visual comparison between consecutive frames to detect when page has stabilized.

**Usage:**
```bash
rabbitize \
  --stability-detection true \
  --stability-wait 3 \          # Wait 3 seconds before checking
  --stability-sensitivity 0.33 \ # 33% difference threshold
  --stability-timeout 60 \       # Max 60 seconds wait
  --stability-interval 500       # Check every 500ms
```

**How It Works:**
1. After each command, wait `stability-wait` seconds
2. Capture screenshot every `stability-interval` milliseconds
3. Compare with previous screenshot using `pixelmatch`
4. If difference < `stability-sensitivity`, page is stable
5. If not stable within `stability-timeout`, proceed anyway

**Implementation:**
- `src/stability/StabilityDetector.js` — Core detection logic
- `src/stability/imageComparison.js` — Pixel-by-pixel comparison
- `src/stability/CircularBuffer.js` — Rolling window of frames

### 2. Bootstrap Mode (Session Chaining)

**Use Case**: Chain multiple automation sessions together.

**Example:**
```javascript
// First session: Login
await fetch('/start', {
  method: 'POST',
  body: JSON.stringify({ url: 'https://app.com' })
})

await fetch('/execute', {
  method: 'POST',
  body: JSON.stringify({
    command: [':type', 'user@example.com']
  })
})

// End first session and immediately start second with new URL
await fetch('/end', {
  method: 'POST',
  body: JSON.stringify({
    bootstrap: {
      url: 'https://app.com/dashboard',
      commands: [
        [':click', ':at', 200, 100],
        [':wait', 2]
      ]
    }
  })
})
```

**Queue Flow:**
1. End current session (quick cleanup)
2. Start new session with bootstrap URL
3. Execute bootstrap commands
4. Session cookies/state preserved (same browser instance)

### 3. Re-run System

**Feature**: Replay any historical session with one click from Dashboard.

**How It Works:**
1. Dashboard shows all sessions (active + historical)
2. Click "Re-run" button
3. Backend spawns **new detached Node process**
4. New process runs identical commands on dynamic port
5. Original session remains untouched
6. New session gets unique timestamp

**Benefits:**
- No interference with active sessions
- Full isolation (separate process)
- Exact reproducibility
- Parallel execution (multiple re-runs simultaneously)

**Process Tracking:**
- `rabbitize-runs/process-tracking.json` — Active process registry
- Automatic cleanup of dead processes
- `/api/processes` endpoint for monitoring

### 4. Live Streaming (mJPEG)

**Feature**: Real-time browser stream for monitoring automation.

**Implementation:**
```javascript
// Frame emitter (global event bus)
global.frameEmitter.emit('frame', {
  sessionKey: 'client/test/session',
  buffer: jpegBuffer
})

// Stream endpoint
app.get('/stream/:client/:test/:session', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'multipart/x-mixed-replace; boundary=frame'
  })

  frameEmitter.on('frame', (data) => {
    if (data.sessionKey === requestedSession) {
      res.write('--frame\r\n')
      res.write('Content-Type: image/jpeg\r\n\r\n')
      res.write(data.buffer)
      res.write('\r\n')
    }
  })
})
```

**Features:**
- No connection pooling (each viewer gets unique stream)
- Keepalive frames prevent timeout
- Non-blocking writes handle slow clients
- Backpressure handling
- Automatic cleanup on disconnect

### 5. Dashboard Themes

**Location**: `resources/streaming/themes/`

**Available Themes:**
- **Cyberpunk** (default) — Neon pink/cyan, glitch effects
- **Debug** — High contrast, monospace, technical
- Custom themes via CSS variables

**Theme System:**
```css
/* theme-variables.css */
:root {
  --primary-color: #ff0066;
  --secondary-color: #00ffff;
  --bg-color: #0a0a0a;
  --text-color: #ffffff;
  --border-color: #ff0066;
  /* ... */
}
```

**Theme Switcher:**
- Live theme switching without reload
- Persists in localStorage
- Custom theme upload support

---

## Development and Testing

### Running Locally

```bash
# Clone repository
cd rabbitize

# Install dependencies
npm install

# Install Playwright browsers
sudo npx playwright install-deps
npx playwright install chromium

# Start server
npm start
# OR
npx rabbitize

# Access interfaces
# Dashboard: http://localhost:3037/streaming
# Flow Builder: http://localhost:3037/flow-builder
```

### Testing

**Unit Tests:**
```bash
npm test                    # Run all Jest tests
npm run test:watch          # Watch mode
npm run test:coverage       # Coverage report
```

**Test Files:**
- `test/PlaywrightSession.test.js` — Core session logic
- `test/server.test.js` — API endpoints
- `test/queueManager.test.js` — Command queue
- `test/stability.test.js` — Stability detection
- `test/metrics.test.js` — Performance tracking

**MCP Testing:**
```bash
# Protocol compliance
python3 simple_mcp_test.py

# Tool validation
python3 mcp_tool_testing.py

# Integration test (requires Rabbitize running)
python3 test_mcp_server.py
```

**Manual Testing:**
```bash
# Test batch mode
./batch-test.sh

# Test specific workflow
curl -X POST http://localhost:3037/start \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com"}'

curl -X POST http://localhost:3037/execute \
  -d '{"command": [":click", ":at", 100, 200]}'
```

### Configuration

**Environment Variables:**
```bash
LOG_LEVEL=DEBUG          # Logging verbosity (Recon)
BATCH_URL=https://...    # Default batch URL
BATCH_COMMANDS=[...]     # Default batch commands
```

**CLI Overrides:**
All CLI arguments override defaults and can be combined:
```bash
rabbitize \
  --port 4000 \
  --client-id my-app \
  --show-overlay false \
  --stability-detection true \
  --exit-on-end true
```

### Debugging

**Console Logging:**
- Rich logging in Recon (`recon/main.py`)
- Colored output with `chalk` in main server
- Structured logs in `SimpleLogger`

**Visual Debugging:**
- Every action creates before/after screenshots
- Zoom screenshots show exact action area
- Video with command overlays
- DOM snapshots for page content analysis

**Process Monitoring:**
```bash
# Check active processes
curl http://localhost:3037/api/processes

# View process logs
curl http://localhost:3037/api/process/12345/logs

# Kill stuck process
curl -X POST http://localhost:3037/api/process/12345/terminate
```

---

## Future Directions

### Planned Features

1. **Multi-Browser Support**
   - Firefox, Safari, Edge
   - Mobile browser emulation
   - Cross-browser test suites

2. **Visual Selectors**
   - Click-by-image (template matching)
   - OCR-based element targeting
   - Fuzzy visual matching

3. **Record & Replay**
   - Browser DevTools-style recording
   - Edit recorded sessions in Flow Builder
   - Merge/split sessions

4. **AI Enhancements**
   - GPT-4V integration for screenshot analysis
   - Natural language commands ("click the blue button")
   - Autonomous error recovery

5. **Collaboration Features**
   - Share Flow Builder sessions
   - Team dashboards
   - Role-based access control

6. **Performance Optimization**
   - Parallel command execution (when safe)
   - Smart screenshot caching
   - Video compression tuning

7. **Cloud Deployment**
   - Docker Compose stack
   - Kubernetes manifests
   - Scalable worker pools

8. **Plugin System**
   - Custom operators (Recon)
   - Custom commands
   - Pre/post hooks

### Research Directions

1. **Reinforcement Learning**
   - Train agents on Rabbitize sessions
   - Learn optimal click sequences
   - Generalize across websites

2. **Differential Testing**
   - Compare visual outputs across sessions
   - Detect UI regressions automatically
   - A/B test different automation strategies

3. **Privacy-Preserving Automation**
   - TEE integration (like TokScope)
   - Encrypted session storage
   - Zero-knowledge automation proofs

4. **Semantic Understanding**
   - Combine vision + DOM semantics
   - Intent-aware automation
   - Context-aware commands

---

## Conclusion

**Rabbitize** represents a paradigm shift in browser automation:

✅ **Visual-First**: Every action produces screenshots, video, and DOM snapshots
✅ **Accessible**: No-code Flow Builder for non-developers
✅ **AI-Ready**: MCP integration + Recon vision for LLM control
✅ **Debuggable**: Complete audit trails with visual proof
✅ **Composable**: Declarative commands, easy to version/share
✅ **Real Coordinates**: Robust to DOM changes
✅ **Stateful**: Sessions persist across API calls
✅ **Production-Ready**: Tested, documented, actively maintained

**Key Innovations:**

1. **Flow Builder** — First-class visual automation designer
2. **MCP Server** — Native AI assistant integration
3. **Recon Module** — Computer vision feedback loops
4. **mJPEG Streaming** — Real-time automation monitoring
5. **Re-run System** — One-click session replay
6. **Bootstrap Chaining** — Multi-stage automation workflows

**Relationship to TokScope:**

While **TokScope** is a specialized tool for TikTok data collection with TEE capabilities, **Rabbitize** is a general-purpose automation platform that prioritizes visual feedback and accessibility. They share core technologies (Playwright, session management) but serve different primary use cases.

**Potential Integration:**

Rabbitize's visual automation (especially QR code handling) could enhance TokScope's authentication flows, while TokScope's API interception expertise could add network monitoring capabilities to Rabbitize.

---

## Quick Reference

### Common Commands

```bash
# Start interactive server
npx rabbitize

# Batch mode
rabbitize --batch-url "https://example.com" \
  --batch-commands='[[":click", ":at", 100, 200]]' \
  --exit-on-end true

# Custom settings
rabbitize --port 4000 --show-overlay false

# With stability detection
rabbitize --stability-detection true --stability-wait 5
```

### API Quick Start

```javascript
// Start session
await fetch('http://localhost:3037/start', {
  method: 'POST',
  body: JSON.stringify({ url: 'https://example.com' })
})

// Execute command
await fetch('http://localhost:3037/execute', {
  method: 'POST',
  body: JSON.stringify({
    command: [':click', ':at', 300, 150]
  })
})

// End session
await fetch('http://localhost:3037/end', { method: 'POST' })
```

### File Paths

```
rabbitize-runs/{clientId}/{testId}/{sessionId}/
  screenshots/    # Before/after/zoom images
  video/          # session.webm, session.mp4, variants
  dom_snapshots/  # Markdown page content
  commands.json   # Execution log
  status.json     # Live status
```

### URLs

- **Dashboard**: http://localhost:3037/streaming
- **Flow Builder**: http://localhost:3037/flow-builder
- **Live Stream**: http://localhost:3037/stream/{client}/{test}/{session}
- **API Docs**: http://localhost:3037/status

---

**Author**: Ryan Robitaille ([@ryrobes](https://github.com/ryrobes))
**License**: MIT
**Repository**: [github.com/ryrobes/rabbitize](https://github.com/ryrobes/rabbitize)
**Documentation**: This file
**Version**: 0.1.18 (as of package.json)

**Stop writing blind browser automation. Start seeing what actually happens.**

🐰👀
