# Quick Start - Running the Dashboard Example

This guide shows you how to run the CompleteDashboard example to see all the SolidJS components in action.

## Prerequisites

1. **Start the dev browser** (from parent directory):
   ```bash
   cd /Users/wikigen/Projects/flashbotsx/teleport-tokscope
   docker compose up -d
   ```

   This starts a Chromium browser with CDP enabled at `http://localhost:9223`

2. **Verify browser is running**:
   - Neko viewer should be accessible at: http://localhost:8080 (user: neko, pass: neko)
   - CDP endpoint should be at: http://localhost:9223

## Running the Example

The dashboard uses a **client-server architecture**:
- **Frontend** (Browser): SolidJS UI running at http://localhost:3000
- **Backend** (Node.js): Playwright server running at http://localhost:3001
- **Browser** (CDP): Chromium with CDP at http://localhost:9223

You need to start **THREE** things:

### 1. Install Dependencies

```bash
npm install
```

### 2. Start the CDP Browser

From the **parent directory**:

```bash
cd /Users/wikigen/Projects/flashbotsx/teleport-tokscope
docker compose up -d
```

Verify it's running:
- Neko viewer: http://localhost:8080 (user: neko, pass: neko)
- CDP endpoint: http://localhost:9223

### 3. Start the Backend Server

From the **neko-portal-cdp** directory:

```bash
npm run dev:server
```

This starts the Node.js server at http://localhost:3001 that runs Playwright.

### 4. Start the Frontend UI

In a **new terminal**, from the **neko-portal-cdp** directory:

```bash
npm run dev
```

The dashboard will open at http://localhost:3000

## What You'll See

The **CompleteDashboard** example includes:

### Left Sidebar (Controls)
- **BrowserController**: Connect/disconnect, URL navigation, session save/load
- **NetworkMonitor**: Real-time network request capture and display
- **PageAnalyzerPanel**: Analyze page structure, detect forms, AI insights

### Right Panel (Information)
- Current page URL
- Intercepted network data count
- Page structure analysis (forms, buttons, links)
- Page type classification (login, product, list, etc.)
- Hovered element details
- Quick action buttons

## Testing the Dashboard

### 1. Connect to Browser
- Click "Connect to CDP" in the BrowserController
- Status should change to "Connected"

### 2. Navigate to a Website
- Enter a URL in the navigation bar (e.g., `https://github.com/login`)
- Click "Go"
- Watch the Neko viewer (http://localhost:8080) to see the page load

### 3. Analyze the Page
- Click "Analyze Page" in the PageAnalyzerPanel
- View detected forms, buttons, and page type
- Check AI insights and suggestions

### 4. Monitor Network Traffic
- Navigate to a site with API calls (e.g., `https://www.tiktok.com/foryou`)
- Watch the NetworkMonitor panel populate with intercepted requests
- View request/response details

### 5. Enable Hover Tracking
- Click "Enable Hover Tracking"
- Move your mouse over elements in the Neko viewer
- See hovered element details in the right panel

### 6. Save/Load Sessions
- Click "Save Session" to save cookies and localStorage
- Sessions are saved with timestamps
- Click "Load Session" to restore a previous session

## Troubleshooting

### "Connection refused" on port 9223
- Make sure the dev browser is running: `docker compose up -d`
- Check browser status: `docker compose ps`

### Dashboard shows "Not Connected"
- Verify CDP is accessible: `curl http://localhost:9223/json/version`
- Check browser logs: `docker compose logs dev-browser`

### Network data not appearing
- Make sure you're navigating to pages that make API calls
- Check the network filter configuration in `CompleteDashboard.tsx`
- Default filter captures URLs matching `/api\//`

### Page analysis shows no data
- Click "Analyze Page" button after navigation
- Some pages may have minimal structure (check Neko viewer)

## Example Test Flow

1. **Start Everything**:
   ```bash
   # Terminal 1: Start browser
   cd /Users/wikigen/Projects/flashbotsx/teleport-tokscope
   docker compose up -d

   # Terminal 2: Start dashboard
   cd neko-portal-cdp
   npm run dev
   ```

2. **Test Login Page Analysis**:
   - Navigate to `https://github.com/login`
   - Click "Analyze Page"
   - Should detect: pageType='login', hasLogin=true, form inputs

3. **Test Network Interception**:
   - Navigate to a site with API calls
   - Scroll/interact with the page
   - Watch NetworkMonitor populate with requests

4. **Test Session Management**:
   - Login to a site manually in Neko viewer
   - Click "Save Session"
   - Disconnect and reconnect
   - Click "Load Session"
   - Verify you're still logged in

## Building the Library

To build the library (not the example):

```bash
npm run build
```

Output will be in `dist/`:
- `dist/core/` - Framework-agnostic core
- `dist/solidjs/` - SolidJS adapters
- `dist/index.js` - Main entry point

## Project Structure

```
neko-portal-cdp/
├── src/
│   ├── core/              # Framework-agnostic core modules
│   ├── solidjs/           # SolidJS adapters (hooks & components)
│   └── examples/          # Development examples
│       ├── index.html             # Dev server entry
│       ├── dev-app.tsx            # Dev app loader
│       ├── CompleteDashboard.tsx  # Main example
│       └── PuppetshowDashboard.tsx
├── dist/                  # Build output (after npm run build)
├── vite.config.ts         # Dev mode uses src/examples/ as root
└── package.json
```

## Next Steps

- Explore the code in `src/examples/CompleteDashboard.tsx`
- Modify the dashboard to add custom functionality
- Create your own components using the hooks from `src/solidjs/`
- Add new examples to `src/examples/`

## Architecture Overview

```
CompleteDashboard
  ├── useBrowserSession (hook)
  │   └── BrowserSession (core)
  │       ├── CDPSessionPool
  │       ├── NetworkInterceptor
  │       ├── PageAnalyzer
  │       ├── ElementInspector
  │       └── SessionStore
  ├── BrowserController (component)
  ├── NetworkMonitor (component)
  └── PageAnalyzerPanel (component)
```

The dashboard demonstrates the complete three-layer architecture:
1. **Core Layer**: Framework-agnostic modules
2. **Hook Layer**: SolidJS reactive wrappers
3. **Component Layer**: UI components

Each layer can be used independently or together!
