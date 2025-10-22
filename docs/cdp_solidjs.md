# Chrome DevTools Protocol (CDP) with SolidJS - Teleport TokScope

## Overview

This document explains how to integrate **Chrome DevTools Protocol (CDP)** with **SolidJS** for programmatic browser automation while maintaining visual debugging through the Neko WebRTC viewer. All code examples use SolidJS patterns including signals, effects, and reactive primitives.

## Architecture

### Three-Layer Browser Control System

```
┌─────────────────────────────────────────────────┐
│  SolidJS UI Layer (Puppetshow)                  │
│  - NekoPlayer component                         │
│  - CDP automation hooks                         │
│  - Reactive browser state                       │
│  - Real-time network monitoring                 │
└──────────────┬──────────────────────────────────┘
               │
               │ CDP over HTTP
               │ http://localhost:9223
               ▼
┌─────────────────────────────────────────────────┐
│  Neko Container (dev-browser)                   │
│  ┌───────────────────────────────────────────┐  │
│  │ socat Proxy (debug-proxy)                 │  │
│  │ Port 9223 → 127.0.0.1:9222                │  │
│  └─────────────┬─────────────────────────────┘  │
│                │                                │
│                ▼                                │
│  ┌───────────────────────────────────────────┐  │
│  │ Chromium Browser                          │  │
│  │ --remote-debugging-port=9222              │  │
│  │ --remote-debugging-address=127.0.0.1      │  │
│  └─────────────┬─────────────────────────────┘  │
│                │                                │
│                │ GStreamer                      │
│                ▼                                │
│  ┌───────────────────────────────────────────┐  │
│  │ WebRTC Server (Neko)                      │  │
│  │ Port 8080                                 │  │
│  └───────────────────────────────────────────┘  │
└─────────────────────────────────────────────────┘
               │
               │ WebRTC (H.264 video stream)
               ▼
┌─────────────────────────────────────────────────┐
│  Visual Debug Layer                             │
│  http://localhost:8080                          │
│  (Watch automation in real-time)                │
└─────────────────────────────────────────────────┘
```

## Why CDP + Neko + SolidJS?

**The Triple Threat**:

1. **CDP (Playwright)** - Programmatic Control
   - Navigate pages
   - Click elements
   - Extract data
   - Intercept network requests
   - Manage cookies/sessions

2. **WebRTC (Neko)** - Visual Debugging
   - Watch what automation is doing
   - Debug authentication flows
   - See exactly what the browser sees
   - Real-time visual feedback

3. **SolidJS** - Reactive UI
   - Fine-grained reactivity for browser state
   - Zero virtual DOM overhead
   - Real-time network monitoring
   - Interactive automation controls

**Example Workflow**:
```bash
# 1. Start browser container
docker compose up -d

# 2. Open Puppetshow dashboard
npm run dev
open http://localhost:3000

# 3. Watch automation in embedded Neko viewer
# 4. Control browser via SolidJS UI
# 5. See network requests in real-time
# 6. All state updates instantly via signals
```

---

## Port Configuration

### Port Overview

| Port | Internal/External | Service | Purpose | Access |
|------|------------------|---------|---------|--------|
| 9222 | Internal only | Chromium CDP | Chrome's native debugging port | 127.0.0.1 only |
| 9223 | External | socat proxy | CDP access from host | 0.0.0.0 |
| 8080 | External | Neko WebRTC | Visual browser viewer | 0.0.0.0 |
| 56000 | External | WebRTC TCP | WebRTC data channel | 0.0.0.0 |
| 3000 | External | Puppetshow UI | SolidJS dashboard | localhost |

### Port Mapping (docker-compose.yml)

```yaml
services:
  dev-browser:
    ports:
      - "8080:8080"    # Neko WebRTC viewer
      - "9223:9223"    # CDP (via socat proxy)
      - "56000:56000/tcp"  # WebRTC TCP mux
```

---

## The socat Bridge

### Why We Need socat

**Problem**: Chromium's CDP doesn't reliably accept external connections, even when configured with `--remote-debugging-address=0.0.0.0`.

**Solution**: Use `socat` TCP proxy to bridge external connections to Chromium's localhost-only CDP port.

### Configuration

**Location**: `tokscope-dev/chromium.conf` (lines 14-21)

```ini
# DevTools proxy - forwards external connections to Chrome's internal port
[program:debug-proxy]
command=/usr/bin/socat TCP-LISTEN:9223,fork,reuseaddr TCP:127.0.0.1:9222
autorestart=true
priority=900
user=neko
stdout_logfile=/dev/stdout
stdout_logfile_maxbytes=0
redirect_stderr=true
```

**What it does**:
- Listens on `0.0.0.0:9223` (accessible from host)
- Forwards all traffic to `127.0.0.1:9222` (Chromium's CDP)
- `fork` - Creates new process for each connection
- `reuseaddr` - Allows immediate restart without "address already in use" errors
- Managed by `supervisord` - Auto-restarts if crashes

### Connection Flow

```
SolidJS App                     Container
───────────                     ─────────
Playwright Hook
    │
    │ HTTP/WebSocket
    │ http://localhost:9223
    ▼
┌─────────────┐
│ socat       │ 0.0.0.0:9223
│ TCP Proxy   │
└──────┬──────┘
       │
       │ TCP Forward
       ▼
┌─────────────┐
│ Chromium    │ 127.0.0.1:9222
│ CDP         │
└─────────────┘
```

---

## Chromium CDP Configuration

### Command Line Flags

**Location**: `tokscope-dev/chromium.conf` (line 4)

```bash
/usr/bin/chromium \
  --remote-debugging-port=9222 \
  --remote-debugging-address=127.0.0.1 \
  --window-position=0,0 \
  --display=:99 \
  --no-first-run \
  --start-maximized \
  --bwsi \
  --disable-gpu \
  --disable-dev-shm-usage \
  --no-sandbox \
  --disable-setuid-sandbox \
  --explicitly-allowed-ports=8020 \
  --disable-features=InsecureDownloadWarnings \
  $CHROMIUM_PROXY_ARG
```

### Key CDP Flags

| Flag | Value | Purpose |
|------|-------|---------|
| `--remote-debugging-port` | 9222 | Enable CDP on port 9222 |
| `--remote-debugging-address` | 127.0.0.1 | Bind only to localhost (security) |

---

## CDP Protocol Details

### What is CDP?

**Chrome DevTools Protocol** is a WebSocket-based protocol that allows tools to:
- Instrument Chromium-based browsers
- Inspect pages
- Debug JavaScript
- Control browser behavior
- Intercept network traffic

**Protocol Characteristics**:
- **Transport**: WebSocket (ws://) or HTTP (http://)
- **Format**: JSON-RPC 2.0
- **Domains**: Page, Network, Runtime, DOM, etc.
- **Events**: Browser pushes events to client
- **Commands**: Client sends commands to browser

### CDP Endpoints

**Version Info**:
```bash
curl http://localhost:9223/json/version
```

**Response**:
```json
{
  "Browser": "Chrome/139.0.7258.154",
  "Protocol-Version": "1.3",
  "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) ...",
  "V8-Version": "13.9.205.21",
  "WebKit-Version": "537.36 (...)",
  "webSocketDebuggerUrl": "ws://localhost:9223/devtools/browser/..."
}
```

**List Targets** (pages, tabs):
```bash
curl http://localhost:9223/json/list
```

**Response**:
```json
[
  {
    "description": "",
    "devtoolsFrontendUrl": "/devtools/inspector.html?ws=localhost:9223/devtools/page/...",
    "id": "4A3C6194-7451-43D0-8B0A-27AD02C51215",
    "title": "ChatGPT",
    "type": "page",
    "url": "https://chatgpt.com/",
    "webSocketDebuggerUrl": "ws://localhost:9223/devtools/page/..."
  }
]
```

**New Tab**:
```bash
curl http://localhost:9223/json/new?https://example.com
```

**Close Tab**:
```bash
curl http://localhost:9223/json/close/PAGE_ID
```

### WebSocket Connection with SolidJS

**Direct WebSocket with Signals**:

```tsx
import { createSignal, createEffect, onCleanup } from 'solid-js';

export const useCDPWebSocket = () => {
  const [connected, setConnected] = createSignal(false);
  const [messages, setMessages] = createSignal<any[]>([]);
  let ws: WebSocket | undefined;

  const connect = async () => {
    // Get WebSocket URL
    const response = await fetch('http://localhost:9223/json/version');
    const { webSocketDebuggerUrl } = await response.json();

    // Connect
    ws = new WebSocket(webSocketDebuggerUrl);

    ws.onopen = () => {
      setConnected(true);
      // Send command
      ws?.send(JSON.stringify({
        id: 1,
        method: 'Page.navigate',
        params: { url: 'https://example.com' }
      }));
    };

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      setMessages(prev => [...prev, message]);
      console.log('Received:', message);
    };

    ws.onclose = () => {
      setConnected(false);
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      setConnected(false);
    };
  };

  onCleanup(() => {
    ws?.close();
  });

  return {
    connected,
    messages,
    connect,
  };
};
```

**Usage in Component**:

```tsx
import { Component } from 'solid-js';
import { useCDPWebSocket } from './hooks/useCDPWebSocket';

export const CDPMonitor: Component = () => {
  const { connected, messages, connect } = useCDPWebSocket();

  return (
    <div>
      <button onClick={connect} disabled={connected()}>
        {connected() ? 'Connected' : 'Connect to CDP'}
      </button>

      <div>
        <For each={messages()}>
          {(msg, i) => (
            <div>
              <strong>Message {i() + 1}:</strong>
              <pre>{JSON.stringify(msg, null, 2)}</pre>
            </div>
          )}
        </For>
      </div>
    </div>
  );
};
```

---

## SolidJS CDP Integration Patterns

### Pattern 1: CDP Hook with Playwright

**Create a reactive CDP connection hook**:

```tsx
// hooks/useCDP.ts
import { createSignal, createEffect, onMount, onCleanup } from 'solid-js';
import { chromium, Browser, Page } from 'playwright';

export interface CDPOptions {
  cdpUrl?: string;
  timeout?: number;
  autoConnect?: boolean;
}

export const useCDP = (options: CDPOptions = {}) => {
  const [browser, setBrowser] = createSignal<Browser | null>(null);
  const [page, setPage] = createSignal<Page | null>(null);
  const [connected, setConnected] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  const cdpUrl = options.cdpUrl || 'http://localhost:9223';
  const timeout = options.timeout || 10000;

  const connect = async () => {
    try {
      setError(null);
      console.log(`Connecting to CDP: ${cdpUrl}...`);

      // Connect to browser
      const browserInstance = await chromium.connectOverCDP(cdpUrl, { timeout });
      setBrowser(browserInstance);

      // Get existing context (don't create new one)
      const contexts = browserInstance.contexts();
      const context = contexts[0] || await browserInstance.newContext();

      // Get existing page (don't create new tab)
      const pages = context.pages();
      const pageInstance = pages[0] || await context.newPage();

      // Configure timeouts
      pageInstance.setDefaultTimeout(30000);
      pageInstance.setDefaultNavigationTimeout(30000);

      setPage(pageInstance);
      setConnected(true);
      console.log('✅ Connected to CDP');
    } catch (err: any) {
      console.error('CDP connection failed:', err);
      setError(err.message);
      setConnected(false);
    }
  };

  const disconnect = async () => {
    const browserInstance = browser();
    if (browserInstance) {
      await browserInstance.close();
      setBrowser(null);
      setPage(null);
      setConnected(false);
    }
  };

  // Auto-connect if requested
  if (options.autoConnect) {
    onMount(() => {
      connect();
    });
  }

  // Cleanup on unmount
  onCleanup(() => {
    disconnect();
  });

  return {
    browser,
    page,
    connected,
    error,
    connect,
    disconnect,
  };
};
```

**Usage in Component**:

```tsx
import { Component, Show } from 'solid-js';
import { useCDP } from './hooks/useCDP';

export const BrowserController: Component = () => {
  const { page, connected, error, connect, disconnect } = useCDP();

  const navigateTo = async (url: string) => {
    const pageInstance = page();
    if (pageInstance) {
      await pageInstance.goto(url);
    }
  };

  return (
    <div>
      <Show when={!connected()}>
        <button onClick={connect}>Connect to Browser</button>
      </Show>

      <Show when={connected()}>
        <button onClick={disconnect}>Disconnect</button>
        <button onClick={() => navigateTo('https://example.com')}>
          Go to Example.com
        </button>
      </Show>

      <Show when={error()}>
        <div class="error">Error: {error()}</div>
      </Show>
    </div>
  );
};
```

### Pattern 2: Network Interception with Reactive State

**Hook for network monitoring**:

```tsx
// hooks/useNetworkInterception.ts
import { createSignal, createEffect } from 'solid-js';
import { Page } from 'playwright';

export interface NetworkRequest {
  id: string;
  url: string;
  method: string;
  timestamp: number;
  response?: any;
}

export const useNetworkInterception = (page: () => Page | null) => {
  const [requests, setRequests] = createSignal<NetworkRequest[]>([]);
  const [interceptedData, setInterceptedData] = createSignal<any[]>([]);

  createEffect(() => {
    const pageInstance = page();
    if (!pageInstance) return;

    console.log('🕸️ Setting up network interception...');

    // Intercept responses
    const responseHandler = async (response: any) => {
      const url = response.url();
      const requestId = Math.random().toString(36);

      // Add to requests list
      setRequests(prev => [...prev, {
        id: requestId,
        url,
        method: response.request().method(),
        timestamp: Date.now(),
      }]);

      // Intercept specific APIs (e.g., TikTok For You)
      if (url.includes('/api/recommend/item_list/')) {
        try {
          const data = await response.json();

          if (data.itemList && Array.isArray(data.itemList)) {
            console.log(`📱 Captured ${data.itemList.length} videos`);

            const videos = data.itemList.map((item: any) => ({
              id: item.id,
              description: item.desc || '',
              author: item.author?.uniqueId || '',
              url: `https://www.tiktok.com/@${item.author?.uniqueId}/video/${item.id}`,
              method: 'browser_interception'
            }));

            setInterceptedData(prev => [...prev, ...videos]);
          }
        } catch (err) {
          console.error('Failed to parse response:', err);
        }
      }
    };

    pageInstance.on('response', responseHandler);

    // Cleanup
    return () => {
      pageInstance.off('response', responseHandler);
    };
  });

  const clearRequests = () => setRequests([]);
  const clearData = () => setInterceptedData([]);

  return {
    requests,
    interceptedData,
    clearRequests,
    clearData,
  };
};
```

**Component with Network Monitor**:

```tsx
import { Component, For, Show } from 'solid-js';
import { useCDP } from './hooks/useCDP';
import { useNetworkInterception } from './hooks/useNetworkInterception';

export const NetworkMonitor: Component = () => {
  const { page, connected } = useCDP({ autoConnect: true });
  const { requests, interceptedData, clearRequests } = useNetworkInterception(page);

  return (
    <div class="network-monitor">
      <h2>Network Monitor</h2>

      <Show when={connected()}>
        <div class="stats">
          <p>Total Requests: {requests().length}</p>
          <p>Intercepted Items: {interceptedData().length}</p>
          <button onClick={clearRequests}>Clear</button>
        </div>

        <div class="requests-list">
          <h3>Recent Requests</h3>
          <For each={requests().slice(-10)}>
            {(req) => (
              <div class="request-item">
                <span class="method">{req.method}</span>
                <span class="url">{req.url}</span>
              </div>
            )}
          </For>
        </div>

        <div class="intercepted-data">
          <h3>Captured Data</h3>
          <For each={interceptedData()}>
            {(item) => (
              <div class="data-item">
                <strong>@{item.author}</strong>
                <p>{item.description}</p>
                <a href={item.url} target="_blank">View on TikTok →</a>
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
};
```

### Pattern 3: Browser State Store

**Create a global browser state store**:

```tsx
// stores/browserStore.ts
import { createStore } from 'solid-js/store';
import { Browser, Page, BrowserContext } from 'playwright';

export interface BrowserState {
  browser: Browser | null;
  context: BrowserContext | null;
  page: Page | null;
  connected: boolean;
  currentUrl: string;
  loading: boolean;
  error: string | null;
}

export const createBrowserStore = () => {
  const [state, setState] = createStore<BrowserState>({
    browser: null,
    context: null,
    page: null,
    connected: false,
    currentUrl: '',
    loading: false,
    error: null,
  });

  const setBrowser = (browser: Browser | null) => {
    setState('browser', browser);
  };

  const setPage = (page: Page | null) => {
    setState('page', page);
    if (page) {
      // Track page URL changes
      page.on('load', () => {
        setState('currentUrl', page.url());
        setState('loading', false);
      });

      page.on('framenavigated', (frame) => {
        if (frame === page.mainFrame()) {
          setState('currentUrl', page.url());
        }
      });
    }
  };

  const setConnected = (connected: boolean) => {
    setState('connected', connected);
  };

  const setLoading = (loading: boolean) => {
    setState('loading', loading);
  };

  const setError = (error: string | null) => {
    setState('error', error);
  };

  const reset = () => {
    setState({
      browser: null,
      context: null,
      page: null,
      connected: false,
      currentUrl: '',
      loading: false,
      error: null,
    });
  };

  return {
    state,
    setBrowser,
    setPage,
    setConnected,
    setLoading,
    setError,
    reset,
  };
};
```

**Usage with Context**:

```tsx
// contexts/BrowserContext.tsx
import { createContext, useContext, ParentComponent } from 'solid-js';
import { createBrowserStore } from '../stores/browserStore';

const BrowserContext = createContext();

export const BrowserProvider: ParentComponent = (props) => {
  const store = createBrowserStore();

  return (
    <BrowserContext.Provider value={store}>
      {props.children}
    </BrowserContext.Provider>
  );
};

export const useBrowserStore = () => {
  const context = useContext(BrowserContext);
  if (!context) {
    throw new Error('useBrowserStore must be used within BrowserProvider');
  }
  return context;
};
```

**Component using store**:

```tsx
import { Component } from 'solid-js';
import { useBrowserStore } from './contexts/BrowserContext';

export const BrowserStatus: Component = () => {
  const { state } = useBrowserStore();

  return (
    <div class="browser-status">
      <div class={`status-indicator ${state.connected ? 'connected' : 'disconnected'}`} />
      <span>{state.connected ? 'Connected' : 'Disconnected'}</span>

      <Show when={state.connected}>
        <div class="current-url">
          <strong>Current:</strong> {state.currentUrl}
        </div>
      </Show>

      <Show when={state.loading}>
        <div class="loading">Loading...</div>
      </Show>

      <Show when={state.error}>
        <div class="error">{state.error}</div>
      </Show>
    </div>
  );
};
```

### Pattern 4: CDP Session for Advanced Control

**Hook for CDP Session**:

```tsx
// hooks/useCDPSession.ts
import { createSignal, createEffect } from 'solid-js';
import { Page, CDPSession } from 'playwright';

export const useCDPSession = (page: () => Page | null) => {
  const [session, setSession] = createSignal<CDPSession | null>(null);
  const [enabled, setEnabled] = createSignal(false);

  const enableNetwork = async () => {
    const cdpSession = session();
    if (cdpSession) {
      await cdpSession.send('Network.enable');
      setEnabled(true);
    }
  };

  const sendCommand = async (method: string, params?: any) => {
    const cdpSession = session();
    if (cdpSession) {
      return await cdpSession.send(method, params);
    }
  };

  createEffect(async () => {
    const pageInstance = page();
    if (pageInstance) {
      const browserContext = pageInstance.context();
      const cdpSession = await browserContext.newCDPSession(pageInstance);
      setSession(cdpSession);
    }
  });

  return {
    session,
    enabled,
    enableNetwork,
    sendCommand,
  };
};
```

**Advanced CDP Commands**:

```tsx
import { Component } from 'solid-js';
import { useCDP } from './hooks/useCDP';
import { useCDPSession } from './hooks/useCDPSession';

export const AdvancedCDPControl: Component = () => {
  const { page } = useCDP({ autoConnect: true });
  const { sendCommand } = useCDPSession(page);

  const enableNetworkTracking = async () => {
    await sendCommand('Network.enable');
    console.log('Network tracking enabled');
  };

  const setDownloadBehavior = async () => {
    await sendCommand('Browser.setDownloadBehavior', {
      behavior: 'allow',
      downloadPath: '/tmp/downloads'
    });
  };

  const takeHeapSnapshot = async () => {
    await sendCommand('HeapProfiler.takeHeapSnapshot');
  };

  const emulate3G = async () => {
    await sendCommand('Network.emulateNetworkConditions', {
      offline: false,
      downloadThroughput: 750 * 1024 / 8,  // 750kb/s
      uploadThroughput: 250 * 1024 / 8,    // 250kb/s
      latency: 100  // 100ms RTT
    });
  };

  return (
    <div class="advanced-controls">
      <h3>Advanced CDP Controls</h3>
      <button onClick={enableNetworkTracking}>Enable Network Tracking</button>
      <button onClick={setDownloadBehavior}>Configure Downloads</button>
      <button onClick={takeHeapSnapshot}>Take Heap Snapshot</button>
      <button onClick={emulate3G}>Emulate 3G Network</button>
    </div>
  );
};
```

### Pattern 5: Performance Profiling

**Profiling Hook**:

```tsx
// hooks/usePerformanceProfiler.ts
import { createSignal } from 'solid-js';
import { useCDPSession } from './useCDPSession';

export const usePerformanceProfiler = (page: () => Page | null) => {
  const { sendCommand } = useCDPSession(page);
  const [profiling, setProfiling] = createSignal(false);
  const [profile, setProfile] = createSignal<any>(null);

  const startProfiling = async () => {
    await sendCommand('Profiler.enable');
    await sendCommand('Profiler.start');
    setProfiling(true);
  };

  const stopProfiling = async () => {
    const result = await sendCommand('Profiler.stop');
    setProfiling(false);
    setProfile(result?.profile);
    return result?.profile;
  };

  const saveProfile = () => {
    const profileData = profile();
    if (profileData) {
      const blob = new Blob([JSON.stringify(profileData)], {
        type: 'application/json'
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'profile.cpuprofile';
      a.click();
    }
  };

  return {
    profiling,
    profile,
    startProfiling,
    stopProfiling,
    saveProfile,
  };
};
```

**Profiler Component**:

```tsx
import { Component } from 'solid-js';
import { useCDP } from './hooks/useCDP';
import { usePerformanceProfiler } from './hooks/usePerformanceProfiler';

export const PerformanceProfiler: Component = () => {
  const { page } = useCDP({ autoConnect: true });
  const { profiling, profile, startProfiling, stopProfiling, saveProfile } = usePerformanceProfiler(page);

  const runProfiledNavigation = async () => {
    await startProfiling();
    await page()?.goto('https://example.com');
    await stopProfiling();
  };

  return (
    <div class="profiler">
      <h3>Performance Profiler</h3>

      <Show when={!profiling()}>
        <button onClick={runProfiledNavigation}>
          Profile Navigation
        </button>
      </Show>

      <Show when={profiling()}>
        <div class="profiling-indicator">
          Profiling in progress...
        </div>
      </Show>

      <Show when={profile()}>
        <div class="profile-results">
          <p>Profile captured!</p>
          <button onClick={saveProfile}>
            Download Profile
          </button>
        </div>
      </Show>
    </div>
  );
};
```

---

## Security Considerations

### Threat Model

**CDP provides FULL browser control**. An attacker with CDP access can:

1. **Execute arbitrary JavaScript**
   ```tsx
   // In a SolidJS component
   const executeScript = async () => {
     await page()?.evaluate(() => {
       // Any code here runs in browser context
       localStorage.clear();
       document.cookie = "...";
     });
   };
   ```

2. **Steal credentials**
   ```tsx
   const extractCookies = async () => {
     const context = page()?.context();
     if (context) {
       const cookies = await context.cookies();
       // Cookies exposed in reactive state
       setCookies(cookies);
     }
   };
   ```

3. **Download/upload files**
   ```tsx
   const uploadFile = async (filePath: string) => {
     await page()?.setInputFiles('input[type=file]', filePath);
   };
   ```

4. **Navigate to malicious sites**
   ```tsx
   const navigate = async (url: string) => {
     await page()?.goto(url);
   };
   ```

### Defense Layers

**Layer 1: Localhost Binding**
```bash
--remote-debugging-address=127.0.0.1
```
- Chromium only accepts connections from localhost
- Network cannot reach CDP directly

**Layer 2: Container Isolation**
```yaml
# docker-compose.yml
networks:
  auth-network:
    ipam:
      config:
        - subnet: 17.100.0.0/24
```
- Container runs in isolated Docker network
- Only exposed ports accessible from host

**Layer 3: Host Firewall**
```bash
# Only accept from localhost
iptables -A INPUT -p tcp --dport 9223 ! -s 127.0.0.1 -j DROP
```
- Restrict 9223 to localhost only
- No external network access

**Layer 4: Authentication** (SolidJS Implementation)

```tsx
// components/CDPAuthGuard.tsx
import { Component, Show, createSignal } from 'solid-js';

export const CDPAuthGuard: Component<{ children: any }> = (props) => {
  const [authenticated, setAuthenticated] = createSignal(false);
  const [token, setToken] = createSignal('');

  const authenticate = () => {
    // Verify token
    if (token() === import.meta.env.VITE_CDP_TOKEN) {
      setAuthenticated(true);
    } else {
      alert('Invalid token');
    }
  };

  return (
    <Show
      when={authenticated()}
      fallback={
        <div class="auth-guard">
          <h2>CDP Access Authentication</h2>
          <input
            type="password"
            placeholder="Enter CDP token"
            value={token()}
            onInput={(e) => setToken(e.currentTarget.value)}
          />
          <button onClick={authenticate}>Authenticate</button>
        </div>
      }
    >
      {props.children}
    </Show>
  );
};
```

### Best Practices

1. **Never expose CDP to public internet**
2. **Use SSH tunnel** for remote access:
   ```bash
   ssh -L 9223:localhost:9223 user@remote-host
   ```
3. **Monitor access logs** in SolidJS:
   ```tsx
   const [accessLogs, setAccessLogs] = createSignal<AccessLog[]>([]);

   createEffect(() => {
     if (connected()) {
       setAccessLogs(prev => [...prev, {
         timestamp: Date.now(),
         action: 'CDP_CONNECT',
         ip: 'localhost'
       }]);
     }
   });
   ```
4. **Use separate browser profile** for sensitive work
5. **Clear cookies** after automation

---

## Development Workflows with SolidJS

### Workflow 1: Visual Debugging Dashboard

**Complete SolidJS Dashboard**:

```tsx
// App.tsx
import { Component } from 'solid-js';
import { BrowserProvider } from './contexts/BrowserContext';
import { BrowserController } from './components/BrowserController';
import { NetworkMonitor } from './components/NetworkMonitor';
import { NekoViewer } from './components/NekoViewer';

export const App: Component = () => {
  return (
    <BrowserProvider>
      <div class="app">
        <header>
          <h1>🎭 Puppetshow - CDP Dashboard</h1>
          <BrowserController />
        </header>

        <div class="main-content">
          <div class="left-panel">
            <NetworkMonitor />
          </div>

          <div class="right-panel">
            <NekoViewer url="http://localhost:8080" />
          </div>
        </div>
      </div>
    </BrowserProvider>
  );
};
```

### Workflow 2: Automated Data Collection

**SolidJS Automation Component**:

```tsx
import { Component, createSignal } from 'solid-js';
import { useCDP } from './hooks/useCDP';
import { useNetworkInterception } from './hooks/useNetworkInterception';

export const AutomatedSampling: Component = () => {
  const { page, connected } = useCDP({ autoConnect: true });
  const { interceptedData } = useNetworkInterception(page);
  const [running, setRunning] = createSignal(false);

  const runSampling = async () => {
    setRunning(true);
    const pageInstance = page();

    if (pageInstance) {
      // Navigate to For You page
      await pageInstance.goto('https://www.tiktok.com/foryou');

      // Wait for page load
      await pageInstance.waitForLoadState('networkidle');

      // Scroll to load videos
      for (let i = 0; i < 10; i++) {
        await pageInstance.keyboard.press('ArrowDown');
        await pageInstance.waitForTimeout(1000);
      }
    }

    setRunning(false);
  };

  return (
    <div class="automated-sampling">
      <button onClick={runSampling} disabled={!connected() || running()}>
        {running() ? 'Sampling...' : 'Start Sampling'}
      </button>

      <div class="results">
        <h3>Captured Videos: {interceptedData().length}</h3>
        <For each={interceptedData()}>
          {(video) => (
            <div class="video-item">
              <p><strong>@{video.author}</strong></p>
              <p>{video.description}</p>
            </div>
          )}
        </For>
      </div>
    </div>
  );
};
```

---

## Troubleshooting with SolidJS

### Connection Refused (Port 9223)

**Diagnostic Component**:

```tsx
import { Component, createSignal, onMount } from 'solid-js';

export const CDPDiagnostics: Component = () => {
  const [status, setStatus] = createSignal<string>('Checking...');
  const [details, setDetails] = createSignal<any>(null);

  const checkCDP = async () => {
    try {
      const response = await fetch('http://localhost:9223/json/version');
      const data = await response.json();
      setStatus('✅ CDP Available');
      setDetails(data);
    } catch (err: any) {
      setStatus('❌ CDP Unavailable');
      setDetails({ error: err.message });
    }
  };

  onMount(() => {
    checkCDP();
  });

  return (
    <div class="diagnostics">
      <h3>CDP Diagnostics</h3>
      <p><strong>Status:</strong> {status()}</p>
      <button onClick={checkCDP}>Recheck</button>

      <Show when={details()}>
        <pre>{JSON.stringify(details(), null, 2)}</pre>
      </Show>
    </div>
  );
};
```

### WebSocket Timeout

**Timeout Handling Hook**:

```tsx
// hooks/useCDPWithRetry.ts
import { createSignal } from 'solid-js';
import { chromium, Browser } from 'playwright';

export const useCDPWithRetry = (cdpUrl: string, maxRetries = 3) => {
  const [browser, setBrowser] = createSignal<Browser | null>(null);
  const [retryCount, setRetryCount] = createSignal(0);
  const [error, setError] = createSignal<string | null>(null);

  const connectWithRetry = async (timeout = 10000): Promise<void> => {
    if (retryCount() >= maxRetries) {
      setError(`Failed after ${maxRetries} retries`);
      return;
    }

    try {
      const browserInstance = await chromium.connectOverCDP(cdpUrl, {
        timeout: timeout
      });
      setBrowser(browserInstance);
      setRetryCount(0);
      setError(null);
    } catch (err: any) {
      console.error(`Retry ${retryCount() + 1}/${maxRetries}:`, err);
      setRetryCount(prev => prev + 1);

      if (retryCount() < maxRetries) {
        // Exponential backoff
        const delay = Math.min(1000 * Math.pow(2, retryCount()), 10000);
        await new Promise(resolve => setTimeout(resolve, delay));
        return connectWithRetry(timeout * 1.5); // Increase timeout
      } else {
        setError(err.message);
      }
    }
  };

  return {
    browser,
    retryCount,
    error,
    connectWithRetry,
  };
};
```

---

## Monitoring and Observability

### Health Check Component

```tsx
import { Component, createSignal, onMount, onCleanup } from 'solid-js';

export const CDPHealthMonitor: Component = () => {
  const [healthy, setHealthy] = createSignal(false);
  const [lastCheck, setLastCheck] = createSignal<Date | null>(null);
  let interval: number;

  const checkHealth = async () => {
    try {
      const response = await fetch('http://localhost:9223/json/version');
      if (response.ok) {
        setHealthy(true);
      } else {
        setHealthy(false);
      }
    } catch {
      setHealthy(false);
    }
    setLastCheck(new Date());
  };

  onMount(() => {
    checkHealth();
    interval = setInterval(checkHealth, 5000); // Check every 5s
  });

  onCleanup(() => {
    clearInterval(interval);
  });

  return (
    <div class={`health-monitor ${healthy() ? 'healthy' : 'unhealthy'}`}>
      <span class="status-dot" />
      <span>CDP: {healthy() ? 'OK' : 'FAILED'}</span>
      <Show when={lastCheck()}>
        <span class="last-check">
          Last check: {lastCheck()?.toLocaleTimeString()}
        </span>
      </Show>
    </div>
  );
};
```

### Metrics Collection

```tsx
import { Component, createSignal, onMount } from 'solid-js';
import { useCDP } from './hooks/useCDP';
import { useCDPSession } from './hooks/useCDPSession';

export const MetricsCollector: Component = () => {
  const { page } = useCDP({ autoConnect: true });
  const { sendCommand } = useCDPSession(page);
  const [metrics, setMetrics] = createSignal<any>(null);

  const collectMetrics = async () => {
    const result = await sendCommand('Performance.getMetrics');
    setMetrics(result);
  };

  return (
    <div class="metrics">
      <button onClick={collectMetrics}>Collect Metrics</button>

      <Show when={metrics()}>
        <div class="metrics-display">
          <h4>Browser Metrics</h4>
          <For each={metrics()?.metrics || []}>
            {(metric: any) => (
              <div class="metric-item">
                <strong>{metric.name}:</strong> {metric.value}
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
};
```

---

## Complete Example: Puppetshow Dashboard

**Main Application**:

```tsx
// App.tsx - Complete CDP-enabled SolidJS Dashboard
import { Component } from 'solid-js';
import { BrowserProvider } from './contexts/BrowserContext';
import { BrowserController } from './components/BrowserController';
import { NetworkMonitor } from './components/NetworkMonitor';
import { NekoViewer } from './components/NekoViewer';
import { CDPHealthMonitor } from './components/CDPHealthMonitor';
import { PerformanceProfiler } from './components/PerformanceProfiler';
import { AutomatedSampling } from './components/AutomatedSampling';

export const App: Component = () => {
  return (
    <BrowserProvider>
      <div class="puppetshow-app">
        <header class="app-header">
          <h1>🎭 Puppetshow</h1>
          <p>CDP-Powered Browser Automation with SolidJS</p>
          <CDPHealthMonitor />
        </header>

        <main class="app-main">
          <aside class="sidebar">
            <BrowserController />
            <AutomatedSampling />
            <PerformanceProfiler />
          </aside>

          <section class="content">
            <div class="viewer-container">
              <h2>Live Browser View (Neko)</h2>
              <NekoViewer url="http://localhost:8080" />
            </div>

            <div class="network-container">
              <h2>Network Activity</h2>
              <NetworkMonitor />
            </div>
          </section>
        </main>
      </div>
    </BrowserProvider>
  );
};
```

---

## Configuration Reference

### Development Mode (`tokscope-dev/chromium.conf`)

```ini
[program:chromium]
command=/usr/bin/chromium \
  --remote-debugging-port=9222 \
  --remote-debugging-address=127.0.0.1 \
  --window-position=0,0 \
  --display=:99 \
  --no-first-run \
  --start-maximized \
  --bwsi \
  --disable-gpu \
  --disable-dev-shm-usage \
  --no-sandbox \
  --disable-setuid-sandbox \
  --explicitly-allowed-ports=8020
autorestart=true
priority=800

[program:debug-proxy]
command=/usr/bin/socat TCP-LISTEN:9223,fork,reuseaddr TCP:127.0.0.1:9222
autorestart=true
priority=900
```

### SolidJS Environment Variables

```bash
# .env
VITE_CDP_URL=http://localhost:9223
VITE_NEKO_URL=http://localhost:8080
VITE_CDP_TOKEN=your-secret-token
VITE_CDP_TIMEOUT=10000
```

---

## Related Documentation

- [neko_portal_solidjs.md](./neko_portal_solidjs.md) - Neko WebRTC viewer with SolidJS
- [architecture.md](./architecture.md) - Overall system architecture
- [workbench.md](./workbench.md) - Interactive development workflow

## External Resources

- [Chrome DevTools Protocol Documentation](https://chromedevtools.github.io/devtools-protocol/)
- [Playwright CDP API](https://playwright.dev/docs/api/class-cdpsession)
- [SolidJS Documentation](https://www.solidjs.com/docs/latest)
- [SolidJS Reactivity](https://www.solidjs.com/tutorial/introduction_signals)

---

**Last Updated**: 2025-10-21
**Chromium Version**: 139.0.7258.154
**CDP Protocol Version**: 1.3
**SolidJS Version**: 1.8.0
