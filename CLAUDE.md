# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Teleport TikTok Nooscope (tokscope) - A tool for collecting and analyzing TikTok data to understand content recommendation patterns. Supports both development (workbench) and production (TEE enclave) modes.

**Core capabilities:**
- Sample public and authenticated For You feeds
- Collect watch history data
- QR-based TikTok authentication
- Browser automation via containerized Chromium
- TEE (Trusted Execution Environment) deployment for remote credential delegation
- **NEW: ChatGPT automation** - Automate ChatGPT conversations, batch interactions, and export conversation history

## Build & Development Commands

```bash
# Build TypeScript
npm run build              # Compile all TypeScript in lib/ and tokscope-enclave/

# Development environment
docker compose up -d       # Start dev browser container
docker compose down        # Stop containers

# Enclave (TEE) environment
npm run enclave            # Start enclave containers (docker-compose-audit.yml)
docker compose -f docker-compose-audit.yml logs  # View enclave logs

# Testing
npm run test-dev           # Test all sampling methods in dev mode
npm run test-enclave       # Test enclave with encrypted sessions
npm run check              # Syntax validation for all files

# Cleanup
npm run clean              # Stop containers and remove output files
```

## Main Entry Points

### 1. tokscope.js - TikTok Data Collection CLI
End-user tool for TikTok data collection. Uses containerized browser via CDP (port 9223).

```bash
node tokscope.js                    # Interactive menu
node tokscope.js sample             # Public For You feed (no auth)
node tokscope.js auth               # QR authentication
node tokscope.js sample --auth      # Authenticated feed
node tokscope.js watch-history      # Watch history
node tokscope.js status             # Collection status
```

**Output structure:**
- `output/nooscope/public-foryou/` - Public feed samples
- `output/nooscope/authenticated-foryou/` - Authenticated feed samples
- `output/nooscope/watch-history/` - Watch history data
- `output/tiktok-auth-*.json` - Session files

### 1b. chatgptscope.js - ChatGPT Automation CLI
End-user tool for ChatGPT automation. Uses same containerized browser via CDP (port 9223).

```bash
node chatgptscope.js                    # Interactive menu
node chatgptscope.js auth               # Authenticate with ChatGPT
node chatgptscope.js chat               # Interactive chat session
node chatgptscope.js send "message"     # Send single message
node chatgptscope.js batch messages.txt # Batch conversation from file
node chatgptscope.js export-all         # Export all existing conversations
node chatgptscope.js status             # Show status
```

**Output structure:**
- `output/chatgpt/conversations/` - Saved conversation history
- `output/chatgpt/conversations/export-{timestamp}/` - Exported conversations
- `output/chatgpt-auth-*.json` - Session files

**Batch file formats:**
- Line-by-line text file (one message per line)
- JSON array: `["message 1", "message 2", ...]`

**Export all conversations:**
The `export-all` command extracts all existing conversations from your ChatGPT sidebar and saves them to a timestamped directory with:
- Individual JSON files for each conversation (full message history)
- `_export-summary.json` with metadata and statistics

### 2. workbench.js - Development Tool
Interactive development environment for building automation scripts. Reuses same dev container as tokscope.js.

```bash
node workbench.js navigate foryou   # Navigate to For You page
node workbench.js inspect           # Analyze DOM structure
node workbench.js screenshot        # Capture screenshots
node workbench.js test "selector"   # Test CSS selectors
node workbench.js extract           # Test data extraction
node workbench.js simulate action   # Simulate user actions
node workbench.js record session    # Record interactions
```

### 3. examples/tokscope-web.js - Web Dashboard
Web UI with live browser viewer integration.

```bash
node examples/tokscope-web.js       # Start at http://localhost:8001
# Includes "Show Viewer" button for Neko browser access
```

## Architecture

### Three-Layer Browser Control System

```
Your Code (tokscope.js/workbench.js)
    ↓ (Playwright via CDP - port 9223)
Neko Container (Chromium + WebRTC streaming)
    ↓ (port 8080)
Visual Browser Viewer (watch automation in real-time)
```

**Key components:**
1. **Neko** - Containerized Chromium with WebRTC streaming (viewer at http://localhost:8080)
2. **Playwright** - Browser automation via Chrome DevTools Protocol (CDP)
3. **CDP Bridge** - socat proxy forwards external :9223 → internal 127.0.0.1:9222
   - Required because Chromium CDP doesn't reliably accept external connections
   - May be Chromium version-specific, investigate removal in future

**Why this architecture:**
- Visual debugging: watch automation via Neko while Playwright controls it
- Session persistence: cookies/localStorage persist in browser container
- Same code works in dev (single container) and production (isolated enclave)

### Development vs. Enclave Modes

**Development (docker-compose.yml):**
- Single browser container: `dev-browser` at 17.100.0.3
- Direct CDP access on port 9223
- Used by: tokscope.js, chatgptscope.js, workbench.js, examples/tokscope-web.js

**Enclave (docker-compose-audit.yml):**
- Multi-container isolation for TEE deployment
- `tokscope-enclave-api` (port 3000) - REST API server
- `tokscope-enclave-manager` (port 3001) - Browser pool orchestration
- `tokscope-browser` - Dynamically created isolated browsers
- No direct browser access, only via API

## Core TypeScript Libraries (lib/)

All TypeScript must be compiled (`npm run build`) before use. Output goes to `dist/lib/`.

### BrowserAutomationClient (`lib/browser-automation-client.ts`)
Main browser automation wrapper using Playwright.

**Key methods:**
- `initialize()` - Connect to browser via CDP, load cookies
- `sampleForYouFeed(count)` - Navigate and intercept For You API
- `sampleWatchHistory()` - Collect watch history via API interception
- `authenticateQR()` - Handle QR-based login flow
- `extractAuthData()` - Extract session cookies and user data

**Network interception:**
- Captures `/api/recommend/item_list/` for For You videos
- Captures `/tiktok/watch/history/list/` for watch history
- Stores to `this.forYouVideos` and `this.watchHistoryVideos`

### ChatGPTAutomationClient (`lib/chatgpt-automation-client.ts`)
Browser automation for ChatGPT interactions using Playwright.

**Key methods:**
- `initialize()` - Connect to browser via CDP, load cookies
- `navigateToChatGPT()` - Navigate to chatgpt.com
- `isAuthenticated()` - Check if user is logged in
- `startNewConversation()` - Begin a new chat session
- `sendMessage(message)` - Send a message and wait for response
- `batchConversation(messages)` - Send multiple messages in sequence
- `getCurrentConversation()` - Get current conversation with full history
- `exportConversation()` - Export current conversation as JSON
- `getAllConversations()` - Get list of all conversations from sidebar
- `extractConversationData(url)` - Extract full conversation from URL
- `exportAllConversations()` - Export all existing conversations

**Features:**
- Automatic response detection (waits for ChatGPT to finish typing)
- Conversation history tracking with timestamps
- Session persistence via cookies
- Support for interactive and batch modes

### WebApiClient (`lib/web-api-client.ts`)
Direct TikTok web API client (no browser needed).

### PublicApiClient (`lib/public-api-client.ts`)
Unauthenticated public feed access.

### EnclaveModuleLoader (`lib/enclave-module-loader.ts`)
Runtime module loading from GitHub gists for proprietary auth logic.

**Module publishing:**
```bash
export GITHUB_TOKEN=ghp_...
node scripts/publish-module-gist.js private-modules/web-auth.js web-auth-v1 "Description"
# Outputs raw URL for .env configuration
```

### QRExtractor (`lib/qr-extractor.ts`)
QR code extraction from browser screenshots using jsQR.

## Enclave API Server (tokscope-enclave/server.ts)

Production TEE server with multi-user session isolation.

**Key endpoints:**
- `POST /load-session` - Load encrypted session
- `POST /sample` - Execute sampling job
- `GET /status` - Check job status
- `GET /health` - System health and active sessions
- `POST /authenticate-qr` - Start QR auth flow
- `GET /auth-status/:authSessionId` - Check auth status

**Session encryption:**
- Uses DStack key derivation for user-bound encryption
- Sessions encrypted at rest, decrypted per-request
- See `enclave-examples/dashboard.js` for client usage

## Network Ports Reference

| Port | Service | Access | Environment |
|------|---------|--------|-------------|
| 8080 | Neko WebRTC | Browser viewer UI | Dev |
| 9223 | CDP (external) | Playwright connection | Dev |
| 8001 | Nooscope Web | Dashboard UI | Dev |
| 3000 | Enclave API | TEE API server | Enclave |
| 3001 | Browser Manager | Container orchestration | Enclave |

## Important Development Patterns

### Session Management
Sessions are saved as `output/tiktok-auth-{timestamp}.json`. Most recent is auto-loaded.

**Session structure:**
```json
{
  "user": {
    "username": "...",
    "sec_user_id": "...",
    "uid": "..."
  },
  "cookies": [...],
  "tokens": {...}
}
```

### Testing Browser Automation
1. Start container: `docker compose up -d`
2. Open Neko viewer: http://localhost:8080 (user: neko, pass: neko)
3. Run automation: `node tokscope.js sample`
4. Watch in browser viewer to debug

### Container Reuse
The `BrowserAutomationClient` supports `reuseContainer: true` to avoid recreating containers. The dev-browser container persists across runs.

### Proxy Support
Set `SOCKS5_PROXY=socks5://host:port` environment variable for all tools.

## Common Issues & Solutions

**"Connection refused" on CDP port 9223**
- Container not running: `docker compose ps`
- Start it: `docker compose up -d`

**"No videos collected"**
- Check Neko viewer (http://localhost:8080) to see what TikTok loaded
- TikTok may have changed page structure - update selectors in BrowserAutomationClient

**Authentication fails**
- Refresh browser in Neko viewer before running auth
- QR code may be expired - rerun `node tokscope.js auth`

**TypeScript compilation errors**
- Run `npm run build` after any lib/ changes
- Check `npm run check` for syntax issues

## Module System & Proprietary Code

The enclave supports loading proprietary authentication modules at runtime from GitHub gists. Modules are JSON packages with source code and metadata.

**Publishing workflow:**
1. Write module in `private-modules/`
2. Publish: `node scripts/publish-module-gist.js <file> <id> <desc>`
3. Add raw URL to `.env`: `WEB_AUTH_MODULE_URL=https://...`
4. Enclave loads at request time via `EnclaveModuleLoader`

**Security:**
- Module source hash in metadata
- Optional AST validation before loading
- Private gists for access control

## Related Documentation

Essential reading in `docs/`:
- `architecture.md` - Complete system architecture (Neko, Playwright, CDP)
- `module-system.md` - Proprietary module loading details
- `enclave.md` - TEE deployment and multi-container isolation
- `workbench.md` - Development workflow and debugging
- `api-spec.md` - Enclave API reference
