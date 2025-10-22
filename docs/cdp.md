# Chrome DevTools Protocol (CDP) in Teleport TokScope

## Overview

Teleport TokScope uses **Chrome DevTools Protocol (CDP)** to enable programmatic browser automation via Playwright while simultaneously providing visual debugging through the Neko WebRTC viewer. This document explains the complete CDP architecture, configuration, and usage patterns.

## Architecture

### Three-Layer Browser Control System

```
┌─────────────────────────────────────────────────┐
│  Automation Layer (Playwright)                  │
│  - tokscope.js                                  │
│  - chatgptscope.js                              │
│  - workbench.js                                 │
│  - BrowserAutomationClient                      │
│  - ChatGPTAutomationClient                      │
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

## Why CDP + Neko?

**The Power of Dual Access**:

1. **CDP (Playwright)** - Programmatic Control
   - Navigate pages
   - Click elements
   - Extract data
   - Intercept network requests
   - Manage cookies/sessions
   - Fast, headless automation

2. **WebRTC (Neko)** - Visual Debugging
   - Watch what Playwright is doing
   - Debug authentication flows
   - See exactly what the browser sees
   - No "headless browser blindness"

3. **Session Persistence**
   - Both access the same browser instance
   - Cookies and localStorage persist
   - Automation resumes where you left off

**Example Workflow**:
```bash
# 1. Start automation
node tokscope.js auth

# 2. Watch it live (in another terminal)
open http://localhost:8080
# Login: neko / Password: neko

# 3. See QR code appear in browser
# 4. Scan with phone
# 5. Watch authentication complete
# 6. Session saved automatically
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
Host Machine                    Container
─────────────                   ─────────
Playwright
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

### Why Not Direct Connection?

**Historical Issues**:
- Chromium versions inconsistently handle `--remote-debugging-address=0.0.0.0`
- Some versions ignore the flag and only bind to 127.0.0.1
- Even when accepted, external connections sometimes fail
- Container networking adds complexity

**socat Advantages**:
- Guaranteed to work across Chromium versions
- Simple, reliable TCP forwarding
- Minimal performance overhead
- Easy to monitor and debug
- No race conditions or timing issues

**Future Investigation**:
- TODO: Test if newer Chromium versions (139+) handle external CDP properly
- May be able to remove socat in future
- Keep for now as it's stable and proven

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

### Why Localhost Only?

**Security**: Binding CDP to 0.0.0.0 would expose full browser control to the network. Anyone who can reach the port can:
- Navigate to any URL
- Execute JavaScript
- Read/write cookies
- Access all browser storage
- Download/upload files
- Full remote code execution potential

**Defense in Depth**:
1. Chromium binds only to 127.0.0.1 (localhost)
2. socat proxy runs inside container (isolated network)
3. Docker exposes 9223 only to host, not entire network
4. Host firewall can further restrict access

### Other Important Flags

| Flag | Purpose |
|------|---------|
| `--no-sandbox` | Required for containerized Chromium |
| `--disable-gpu` | Avoid GPU issues in container |
| `--disable-dev-shm-usage` | Prevent /dev/shm size issues |
| `--bwsi` | Guest mode, no user profile |
| `--no-first-run` | Skip first-run wizard |
| `--start-maximized` | Full screen for Neko viewer |

---

## Supervisord Integration

### Process Management

**Supervisor** manages multiple services inside the container:

1. **Chromium** (priority 800) - Browser itself
2. **debug-proxy** (priority 900) - socat CDP bridge
3. **openbox** (priority 300) - Window manager
4. **Neko services** - WebRTC streaming

**Priority Order**:
- Lower numbers start first
- Ensures openbox (window manager) starts before Chromium
- socat starts after Chromium to ensure CDP is ready

### Health Monitoring

**Auto-restart**: All services have `autorestart=true`

If any service crashes:
1. Supervisord detects exit
2. Waits briefly
3. Restarts the service
4. Logs restart to stdout

**Logging**:
```ini
stdout_logfile=/dev/stdout
stdout_logfile_maxbytes=0
redirect_stderr=true
```

All logs go to Docker stdout, visible via:
```bash
docker compose logs dev-browser
docker compose logs -f dev-browser  # Follow
```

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

### WebSocket Connection

**Direct WebSocket** (for custom tools):
```javascript
const WebSocket = require('ws');

// Get WebSocket URL
const response = await fetch('http://localhost:9223/json/version');
const { webSocketDebuggerUrl } = await response.json();

// Connect
const ws = new WebSocket(webSocketDebuggerUrl);

ws.on('open', () => {
  // Send command
  ws.send(JSON.stringify({
    id: 1,
    method: 'Page.navigate',
    params: { url: 'https://example.com' }
  }));
});

ws.on('message', (data) => {
  const message = JSON.parse(data);
  console.log('Received:', message);
});
```

---

## Playwright Integration

### Connection Setup

**Basic Connection** (`lib/browser-automation-client.ts:62-77`):

```typescript
import { chromium } from 'playwright';

const cdpUrl = 'http://localhost:9223';
const browser = await chromium.connectOverCDP(cdpUrl, {
  timeout: 10000
});

// Get existing context (don't create new one)
const contexts = browser.contexts();
const context = contexts[0] || await browser.newContext();

// Get existing page (don't create new tab)
const pages = context.pages();
const page = pages[0] || await context.newPage();

// Configure timeouts
page.setDefaultTimeout(30000);
page.setDefaultNavigationTimeout(30000);
```

### Why connectOverCDP vs launch?

**`chromium.launch()`**:
- Starts a new browser instance
- Full control over flags
- Isolated environment
- No visual debugging

**`chromium.connectOverCDP()`**:
- Connects to existing browser
- Browser already running in Neko container
- Visual debugging via Neko viewer
- Session persistence
- **Used by TokScope**

### Connection Options

```typescript
interface ConnectOverCDPOptions {
  timeout?: number;           // Connection timeout (ms)
  slowMo?: number;            // Slow down actions for debugging
  headers?: Record<string, string>;  // Custom HTTP headers
}

await chromium.connectOverCDP('http://localhost:9223', {
  timeout: 15000,  // 15 seconds
  slowMo: 100,     // 100ms delay between actions
});
```

### Multiple Connections

**Same Browser, Multiple Scripts**:

CDP allows multiple simultaneous connections to the same browser:

```javascript
// Script 1 (tokscope.js)
const browser1 = await chromium.connectOverCDP('http://localhost:9223');
const page1 = browser1.contexts()[0].pages()[0];

// Script 2 (workbench.js) - Same browser!
const browser2 = await chromium.connectOverCDP('http://localhost:9223');
const page2 = browser2.contexts()[0].pages()[0];

// page1 and page2 reference the SAME page in the browser
```

**Caveat**: Both scripts see the same browser state. Actions in one affect the other.

---

## Network Interception via CDP

### Setup

**Location**: `lib/browser-automation-client.ts:79-130`

```typescript
page.on('response', async response => {
  const url = response.url();

  // Intercept TikTok For You API
  if (url.includes('/api/recommend/item_list/')) {
    try {
      const data = await response.json();

      if (data.itemList && Array.isArray(data.itemList)) {
        console.log(`Captured ${data.itemList.length} videos`);

        data.itemList.forEach((item) => {
          this.forYouVideos.push({
            id: item.id,
            description: item.desc || '',
            author: item.author?.uniqueId || '',
            url: `https://www.tiktok.com/@${item.author?.uniqueId}/video/${item.id}`,
            method: 'browser_interception'
          });
        });
      }
    } catch (err) {
      console.error('Failed to parse response:', err);
    }
  }
});
```

### How It Works

1. **Browser makes request** to TikTok API
2. **Response flows through** Chromium's network stack
3. **CDP emits `Network.responseReceived` event**
4. **Playwright's `page.on('response')` handler** receives it
5. **Script extracts JSON** from response
6. **Data captured** without modifying requests

### Advantages

- **No proxy needed** - Direct browser interception
- **JavaScript execution** - Handles XHR, Fetch, WebSocket
- **Full headers** - See everything browser sees
- **Tamper detection resistant** - Same as real browser traffic

### Limitations

- **Response only** - Cannot modify before browser processes
- **Memory intensive** - Large responses consume RAM
- **Timing sensitive** - Must register before navigation

---

## Security Considerations

### Threat Model

**CDP provides FULL browser control**. An attacker with CDP access can:

1. **Execute arbitrary JavaScript**
   ```javascript
   await page.evaluate(() => {
     // Any code here runs in browser context
     localStorage.clear();
     document.cookie = "...";
   });
   ```

2. **Steal credentials**
   ```javascript
   const cookies = await context.cookies();
   // Exfiltrate session tokens
   ```

3. **Download/upload files**
   ```javascript
   await page.setInputFiles('input[type=file]', '/etc/passwd');
   ```

4. **Navigate to malicious sites**
   ```javascript
   await page.goto('https://evil.com/malware');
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

**Layer 4: Authentication** (Future)
- Add authentication to socat proxy
- Require token/password for CDP access
- Rate limiting

### Best Practices

1. **Never expose CDP to public internet**
2. **Use SSH tunnel** for remote access:
   ```bash
   ssh -L 9223:localhost:9223 user@remote-host
   ```
3. **Monitor access logs**
4. **Use separate browser profile** for sensitive work
5. **Clear cookies** after automation

---

## Development Workflows

### Workflow 1: Visual Debugging

**Use Case**: Debugging why automation fails

```bash
# 1. Start browser container
docker compose up -d

# 2. Open Neko viewer
open http://localhost:8080
# Login: neko / neko

# 3. Run automation script (watch in viewer)
node tokscope.js sample

# 4. See exactly what browser does
# - Scrolling behavior
# - Element selection
# - Network timing
```

### Workflow 2: Headless Automation

**Use Case**: Production data collection

```bash
# 1. Start container (detached)
docker compose up -d

# 2. Run automation (no viewer needed)
node tokscope.js sample --auth

# 3. Check output
cat output/nooscope/authenticated-foryou/*.json
```

### Workflow 3: Interactive Exploration

**Use Case**: Developing new automation

```bash
# 1. Start container
docker compose up -d

# 2. Open viewer for context
open http://localhost:8080

# 3. Run workbench interactively
node workbench.js

# Choose commands from menu:
# 1. Navigate
# 2. Inspect DOM
# 3. Test selectors
# 4. Extract data
# 5. Screenshot
```

### Workflow 4: Network Analysis

**Use Case**: Understanding API endpoints

```bash
# 1. Start container
docker compose up -d

# 2. Run network monitor
node workbench-tools/network-interceptor.js

# 3. Manually browse in Neko viewer
open http://localhost:8080

# 4. See all requests/responses logged
```

---

## Troubleshooting

### Connection Refused (Port 9223)

**Symptom**:
```
Error: connect ECONNREFUSED 127.0.0.1:9223
```

**Diagnosis**:
```bash
# Check container running
docker compose ps

# Check CDP endpoint
curl http://localhost:9223/json/version

# Check socat running
docker compose exec dev-browser ps aux | grep socat
```

**Solutions**:

1. **Container not running**:
   ```bash
   docker compose up -d
   ```

2. **socat crashed**:
   ```bash
   docker compose restart dev-browser
   ```

3. **Port conflict**:
   ```bash
   # Check what's using 9223
   lsof -i :9223

   # Kill conflicting process or change port
   ```

### WebSocket Timeout

**Symptom**:
```
Error: Timeout 10000ms exceeded while connecting to CDP
```

**Diagnosis**:
```bash
# Test WebSocket connection
wscat -c ws://localhost:9223/devtools/browser/$(curl -s http://localhost:9223/json/version | jq -r '.webSocketDebuggerUrl' | cut -d/ -f5-)
```

**Solutions**:

1. **Increase timeout**:
   ```javascript
   await chromium.connectOverCDP('http://localhost:9223', {
     timeout: 30000  // 30 seconds
   });
   ```

2. **Restart container**:
   ```bash
   docker compose restart dev-browser
   ```

### Browser Hung/Unresponsive

**Symptom**: CDP connected but commands don't execute

**Diagnosis**:
```bash
# Check browser process
docker compose exec dev-browser ps aux | grep chromium

# Check CPU usage
docker stats dev-browser
```

**Solutions**:

1. **Kill hung tabs**:
   ```javascript
   const targets = await fetch('http://localhost:9223/json/list');
   const tabs = await targets.json();

   for (const tab of tabs) {
     if (tab.url.includes('hung-site.com')) {
       await fetch(`http://localhost:9223/json/close/${tab.id}`);
     }
   }
   ```

2. **Restart Chromium** (via supervisord):
   ```bash
   docker compose exec dev-browser supervisorctl restart chromium
   ```

3. **Full container restart**:
   ```bash
   docker compose restart dev-browser
   ```

### Memory Issues

**Symptom**: Container OOM (Out of Memory)

**Diagnosis**:
```bash
# Check container memory
docker stats dev-browser

# Check browser memory
docker compose exec dev-browser ps aux --sort=-%mem | head
```

**Solutions**:

1. **Increase container memory**:
   ```yaml
   # docker-compose.yml
   services:
     dev-browser:
       deploy:
         resources:
           limits:
             memory: 4G
   ```

2. **Close unused tabs**:
   ```javascript
   const targets = await fetch('http://localhost:9223/json/list');
   const tabs = await targets.json();

   // Keep only active tab
   for (const tab of tabs.slice(1)) {
     await fetch(`http://localhost:9223/json/close/${tab.id}`);
   }
   ```

3. **Restart browser periodically**:
   ```bash
   docker compose exec dev-browser supervisorctl restart chromium
   ```

### Port Already in Use

**Symptom**:
```
Error: bind: address already in use
```

**Diagnosis**:
```bash
# Find process using 9223
lsof -i :9223

# Or on Linux
netstat -tulpn | grep 9223
```

**Solutions**:

1. **Kill existing process**:
   ```bash
   # Find PID
   lsof -i :9223

   # Kill it
   kill -9 PID
   ```

2. **Change port**:
   ```yaml
   # docker-compose.yml
   ports:
     - "9224:9223"  # Use 9224 on host
   ```

   ```javascript
   // Update code
   const cdpUrl = 'http://localhost:9224';
   ```

---

## Advanced Usage

### Custom CDP Commands

**Direct CDP Protocol**:

```javascript
import { chromium } from 'playwright';

const browser = await chromium.connectOverCDP('http://localhost:9223');
const cdpSession = await browser.contexts()[0].newCDPSession(page);

// Enable network tracking
await cdpSession.send('Network.enable');

// Listen for requests
cdpSession.on('Network.requestWillBeSent', (params) => {
  console.log('Request:', params.request.url);
});

// Set download directory
await cdpSession.send('Browser.setDownloadBehavior', {
  behavior: 'allow',
  downloadPath: '/tmp/downloads'
});

// Take heap snapshot
await cdpSession.send('HeapProfiler.takeHeapSnapshot');
```

### Performance Profiling

```javascript
const cdpSession = await browser.contexts()[0].newCDPSession(page);

// Start profiling
await cdpSession.send('Profiler.enable');
await cdpSession.send('Profiler.start');

// Run automation
await page.goto('https://example.com');

// Stop profiling
const { profile } = await cdpSession.send('Profiler.stop');

// Save profile
fs.writeFileSync('profile.cpuprofile', JSON.stringify(profile));
```

### Network Throttling

```javascript
const cdpSession = await browser.contexts()[0].newCDPSession(page);

// Emulate 3G
await cdpSession.send('Network.emulateNetworkConditions', {
  offline: false,
  downloadThroughput: 750 * 1024 / 8,  // 750kb/s
  uploadThroughput: 250 * 1024 / 8,    // 250kb/s
  latency: 100  // 100ms RTT
});
```

### Device Emulation

```javascript
await page.emulate({
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X) ...',
  viewport: { width: 375, height: 812 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true
});
```

---

## Monitoring and Observability

### Health Checks

**CDP Health**:
```bash
#!/bin/bash
# cdp-health.sh

# Check version endpoint
if curl -s -f http://localhost:9223/json/version > /dev/null; then
  echo "CDP: OK"
  exit 0
else
  echo "CDP: FAILED"
  exit 1
fi
```

**Automated Monitoring**:
```bash
# crontab -e
*/5 * * * * /path/to/cdp-health.sh || docker compose restart dev-browser
```

### Logging

**Enable verbose CDP logging**:

```javascript
// Set DEBUG environment variable
process.env.DEBUG = 'pw:browser,pw:protocol';

const browser = await chromium.connectOverCDP('http://localhost:9223');
// Logs all CDP commands and responses
```

**Supervisord logs**:
```bash
# Follow all logs
docker compose logs -f dev-browser

# Just Chromium
docker compose exec dev-browser supervisorctl tail -f chromium

# Just socat
docker compose exec dev-browser supervisorctl tail -f debug-proxy
```

### Metrics Collection

```javascript
// Get browser metrics
const cdpSession = await browser.contexts()[0].newCDPSession(page);

const metrics = await cdpSession.send('Performance.getMetrics');
console.log('Metrics:', metrics);

// Example output:
// {
//   Timestamp: 1234567890.123,
//   TaskDuration: 0.001,
//   JSHeapUsedSize: 12345678,
//   JSHeapTotalSize: 23456789,
//   ...
// }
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

### Production/Enclave Mode (`tokscope-enclave/chromium.conf`)

```ini
[program:chromium]
command=/usr/bin/chromium \
  --remote-debugging-port=9222 \
  --remote-debugging-address=127.0.0.1 \
  --user-data-dir=/home/neko/.config/chromium \
  --no-first-run \
  --start-maximized \
  --bwsi \
  --disable-file-system \
  --disable-gpu \
  --disable-dev-shm-usage \
  --no-sandbox
autorestart=true
priority=800

[program:debug-proxy]
command=/usr/bin/socat TCP-LISTEN:9223,fork,reuseaddr TCP:127.0.0.1:9222
autorestart=true
priority=900
```

**Key Differences**:
- Production uses `--user-data-dir` for persistence
- Production adds `--disable-file-system` for security
- Development allows downloads via `--explicitly-allowed-ports=8020`

---

## Related Documentation

- [architecture.md](./architecture.md) - Overall system architecture
- [neko_portal.md](./neko_portal.md) - Neko WebRTC viewer details
- [workbench.md](./workbench.md) - Interactive development workflow
- [chatgpt/chatgpt-api-extraction-via-cdp.md](./chatgpt/chatgpt-api-extraction-via-cdp.md) - ChatGPT API mapping via CDP

## External Resources

- [Chrome DevTools Protocol Documentation](https://chromedevtools.github.io/devtools-protocol/)
- [Playwright CDP API](https://playwright.dev/docs/api/class-cdpsession)
- [socat Man Page](https://linux.die.net/man/1/socat)
- [Neko GitHub](https://github.com/m1k1o/neko)

---

**Last Updated**: 2025-10-21
**Chromium Version**: 139.0.7258.154
**CDP Protocol Version**: 1.3
