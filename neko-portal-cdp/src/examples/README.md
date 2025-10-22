# Neko Portal CDP - Development Examples

This directory contains browser-based examples for the neko-portal-cdp library.

## Architecture

The examples use a **client-server architecture** to work around the fact that Playwright cannot run in a browser:

```
┌─────────────────────────────────────────────────────────┐
│  Browser (http://localhost:3000)                        │
│  ┌──────────────────────────────────────────────────┐  │
│  │  SimpleDashboard (SolidJS)                       │  │
│  │  - UI components                                 │  │
│  │  - Reactive state                                │  │
│  └──────────────────────────────────────────────────┘  │
└─────────────────┬───────────────────────────────────────┘
                  │ HTTP API
┌─────────────────▼───────────────────────────────────────┐
│  Node.js Server (http://localhost:3001)                 │
│  ┌──────────────────────────────────────────────────┐  │
│  │  dev-server.js                                   │  │
│  │  - BrowserSession (Playwright)                   │  │
│  │  - REST API endpoints                            │  │
│  └──────────────────────────────────────────────────┘  │
└─────────────────┬───────────────────────────────────────┘
                  │ CDP (Chrome DevTools Protocol)
┌─────────────────▼───────────────────────────────────────┐
│  CDP Browser (http://localhost:9223)                    │
│  - Chromium in Docker                                   │
│  - Neko WebRTC viewer (http://localhost:8080)           │
└─────────────────────────────────────────────────────────┘
```

## Quick Start

### Terminal 1: Start CDP Browser

```bash
cd /Users/wikigen/Projects/flashbotsx/teleport-tokscope
docker compose up -d
```

Verify: http://localhost:8080 (Neko viewer)

### Terminal 2: Start Backend Server

```bash
cd neko-portal-cdp
npm run dev:server
```

Backend runs at: http://localhost:3001

### Terminal 3: Start Frontend UI

```bash
cd neko-portal-cdp
npm run dev
```

Frontend opens at: http://localhost:3000

## Files

### Examples

- **SimpleDashboard.tsx** - Main browser-compatible dashboard
  - Uses `browser-client.ts` to communicate with backend
  - Demonstrates navigation, page analysis, network monitoring
  - Run with `npm run dev`

- **CompleteDashboard.tsx** - Full-featured example (Node.js only)
  - Uses Playwright directly (won't work in browser)
  - Shows all SolidJS hooks and components
  - For reference only

- **PuppetshowDashboard.tsx** - Custom dashboard variant

### Infrastructure

- **dev-server.js** - Node.js backend server
  - Runs Playwright via BrowserSession
  - Provides REST API for browser UI
  - Start with `npm run dev:server`

- **browser-client.ts** - Browser-compatible API client
  - Communicates with dev-server.js via HTTP
  - Provides same interface as BrowserSession
  - Used by SimpleDashboard

- **dev-app.tsx** - Vite entry point
  - Renders SimpleDashboard
  - Auto-loaded by `npm run dev`

- **index.html** - HTML entry point

## Usage

1. **Start all three servers** (see Quick Start above)

2. **Open http://localhost:3000** in your browser

3. **Click "Connect to CDP"** to initialize the session

4. **Enter a URL** and click "Go" to navigate

5. **Click "Analyze Page"** to see page structure

6. **Watch the browser** at http://localhost:8080 (Neko viewer)

## API Endpoints

The dev server exposes these endpoints:

- `POST /api/session/connect` - Create CDP session
- `POST /api/session/navigate` - Navigate to URL
- `POST /api/session/analyze` - Analyze page structure
- `GET /api/session/data` - Get intercepted network data
- `POST /api/session/disconnect` - Close session

## Troubleshooting

### "Failed to connect" error

- Make sure dev server is running: `npm run dev:server`
- Check http://localhost:3001 is accessible

### "Connection refused" on port 9223

- Start CDP browser: `cd ../.. && docker compose up -d`
- Verify: `curl http://localhost:9223/json/version`

### Vite errors about Playwright

- This is expected - Playwright can't run in browser
- Make sure you're using SimpleDashboard, not CompleteDashboard
- SimpleDashboard uses browser-client.ts which talks to dev-server.js

## Development

To modify the dashboard:

1. Edit `SimpleDashboard.tsx`
2. Vite will hot-reload automatically
3. No need to restart dev server unless you modify backend code

To add new backend functionality:

1. Edit `dev-server.js` to add new endpoints
2. Edit `browser-client.ts` to add client methods
3. Use new methods in `SimpleDashboard.tsx`

## Next Steps

- Explore the SimpleDashboard code
- Try navigating to different pages
- Analyze login pages (e.g., github.com/login)
- Watch network requests in real-time
- Build your own custom dashboard!
