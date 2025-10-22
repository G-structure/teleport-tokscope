# Neko Portal - WebRTC Browser Viewer

## Overview

The Neko Portal is a WebRTC-based browser viewer that provides real-time visual access to the containerized Chromium browser used by TikTok Nooscope. It allows developers and users to watch automation scripts execute in real-time, making debugging and monitoring significantly easier.

## Architecture

The Neko Portal implements a three-layer architecture:

```
User's Web Browser (viewer-client.html)
    ↓ WebRTC (video/audio streams)
Neko Container (Chromium + WebRTC streaming)
    ↓ Chrome DevTools Protocol (CDP)
Automation Scripts (Playwright)
```

### Components

1. **Viewer Client** (`examples/viewer-client.html`)
   - HTML5 video element that receives WebRTC streams
   - WebSocket connection for signaling
   - RTCPeerConnection for media streaming

2. **Neko Server** (Docker container)
   - Chromium browser with WebRTC capabilities
   - WebSocket API at `/api/ws` for signaling
   - HTTP API at `/api/login` for authentication

3. **Integration Layer** (`examples/tokscope-web.js`)
   - Embeds viewer in iframe
   - Provides toggle UI for showing/hiding viewer
   - Manages connection lifecycle

## Technical Implementation

### Video Element

Located at `examples/viewer-client.html:14`:

```html
<video id="video" autoplay playsinline muted></video>
```

**Attributes:**
- `autoplay` - Automatically plays when stream is received
- `playsinline` - Prevents fullscreen on mobile devices
- `muted` - Required for autoplay to work in modern browsers

**Styling:**
```css
#video {
  width: 100vw;
  height: 100vh;
  object-fit: contain;
}
```

### WebRTC Connection Flow

#### 1. Authentication (Line 22-30)

```javascript
async function login() {
  const response = await fetch(NEKO_URL + '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'neko', password: 'neko' })
  });
  const data = await response.json();
  return data.token;
}
```

**Default Credentials:**
- Username: `neko`
- Password: `neko`
- Returns JWT token for WebSocket authentication

#### 2. WebSocket Signaling (Line 38-46)

```javascript
const wsUrl = NEKO_URL.replace('http://', 'ws://').replace('https://', 'wss://')
  + '/api/ws?token=' + token;
ws = new WebSocket(wsUrl);

ws.onopen = () => {
  ws.send(JSON.stringify({ event: 'screen/set', payload: { width: 1280, height: 720 } }));
  ws.send(JSON.stringify({ event: 'control/request' }));
  ws.send(JSON.stringify({ event: 'signal/request', payload: { video: {}, audio: {} } }));
};
```

**Signaling Messages:**
- `screen/set` - Requests 1280x720 resolution
- `control/request` - Requests input control (keyboard/mouse)
- `signal/request` - Initiates WebRTC negotiation

#### 3. SDP Offer/Answer Exchange (Line 86-257)

```javascript
async function handleOffer(offer) {
  const config = {
    iceServers: offer.iceServers || offer.ice || [],
    iceTransportPolicy: 'all'
  };

  pc = new RTCPeerConnection(config);

  // Set up event handlers
  pc.ontrack = (event) => {
    if (event.streams && event.streams[0]) {
      video.srcObject = event.streams[0];
    }
  };

  // Exchange SDP
  await pc.setRemoteDescription(new RTCSessionDescription({
    type: offer.type || 'offer',
    sdp: offer.sdp
  }));

  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);

  ws.send(JSON.stringify({
    event: 'signal/answer',
    payload: {
      type: pc.localDescription.type,
      sdp: pc.localDescription.sdp
    }
  }));
}
```

#### 4. ICE Candidate Exchange (Line 167-190)

```javascript
pc.onicecandidate = (event) => {
  if (event.candidate) {
    ws.send(JSON.stringify({
      event: 'signal/candidate',
      payload: {
        candidate: event.candidate.candidate,
        sdpMLineIndex: event.candidate.sdpMLineIndex,
        sdpMid: event.candidate.sdpMid
      }
    }));
  }
};
```

**Buffering Strategy:**
- ICE candidates received before remote description are buffered
- Applied after `setRemoteDescription` completes (Line 234-245)

### Connection States

The viewer monitors multiple connection states:

#### ICE Connection States (Line 193-215)

```javascript
pc.oniceconnectionstatechange = async () => {
  console.log('ICE connection state:', pc.iceConnectionState);

  if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
    // Connection successful
  } else if (pc.iceConnectionState === 'failed') {
    // Auto-retry with exponential backoff
    setTimeout(() => connect(retryCount + 1), 1000);
  } else if (pc.iceConnectionState === 'disconnected') {
    // Show disconnected status
  }
};
```

**State Transitions:**
1. `new` → `checking` → `connected`/`completed` (success)
2. `new` → `checking` → `failed` (retry)
3. `connected` → `disconnected` (network issue)

#### Video States (Line 94-125)

Monitored events:
- `loadstart` - Video loading begins
- `loadeddata` - First frame loaded
- `loadedmetadata` - Video dimensions available
- `canplay` - Buffered enough to play
- `playing` - Actually playing
- `error` - Playback error
- `stalled` - Network stalling
- `waiting` - Waiting for data

### Autoplay Handling (Line 110-124)

Modern browsers block autoplay without user interaction:

```javascript
video.onloadedmetadata = () => {
  video.play().then(() => {
    status.style.display = 'none';
  }).catch(e => {
    // Autoplay blocked - require user click
    status.textContent = 'Click to play';
    status.style.cursor = 'pointer';
    const tryPlay = () => {
      video.play().then(() => {
        status.style.display = 'none';
        document.removeEventListener('click', tryPlay);
      });
    };
    document.addEventListener('click', tryPlay);
  });
};
```

## Integration with TikTok Nooscope

### Embedding in Dashboard

From `examples/tokscope-web.js:392-394`:

```html
<div class="viewer-panel" id="viewerPanel">
  <iframe class="viewer-frame" id="viewerFrame"></iframe>
</div>
```

### Toggle Viewer Function (Line 411-430)

```javascript
function toggleViewer() {
  const container = document.querySelector('.container');
  const panel = document.getElementById('viewerPanel');
  const btn = document.getElementById('viewerBtn');
  const frame = document.getElementById('viewerFrame');

  if (panel.classList.contains('show')) {
    // Dispose iframe to close WebRTC connection
    frame.src = '';
    panel.classList.remove('show');
    container.classList.remove('viewer-active');
    btn.textContent = '👁️ Show Viewer';
  } else {
    // Load iframe
    frame.src = '/viewer?neko=' + encodeURIComponent(NEKO_URL);
    panel.classList.add('show');
    container.classList.add('viewer-active');
    btn.textContent = '✖️ Hide Viewer';
  }
}
```

**Key Design Decisions:**
1. **Lazy Loading** - Viewer iframe only loads when toggled on
2. **Connection Cleanup** - Setting `src = ''` closes WebRTC connections
3. **Responsive Layout** - Container adjusts when viewer is shown
4. **State Persistence** - Button text reflects current state

### Layout Behavior

```css
.sidebar {
  width: 100%;
  max-width: 800px;
  margin: 0 auto;
}

.container.viewer-active .sidebar {
  width: 400px;
  max-width: 400px;
  margin: 0;
  flex-shrink: 0;
}

.viewer-panel {
  flex: 1;
  display: none;
}

.viewer-panel.show {
  display: block;
}
```

**Behavior:**
- **Viewer Hidden**: Sidebar centered, full width (max 800px)
- **Viewer Shown**: Sidebar pinned left (400px), viewer takes remaining space

## Configuration

### Environment Variables

```javascript
const NEKO_URL = new URLSearchParams(window.location.search).get('neko') || 'http://localhost:8080';
```

**Default**: `http://localhost:8080`
**Override**: Pass `?neko=http://custom:port` in URL

### Server Configuration

From `examples/tokscope-web.js:25-26`:

```javascript
const NEKO_URL = process.env.NEKO_URL || 'http://localhost:8080';
const CDP_URL = process.env.CDP_URL || 'http://localhost:9223';
```

**Environment Variables:**
- `NEKO_URL` - Neko server URL (default: `http://localhost:8080`)
- `CDP_URL` - Chrome DevTools Protocol endpoint (default: `http://localhost:9223`)

## Network Ports

| Port | Service | Purpose |
|------|---------|---------|
| 8080 | Neko HTTP/WebSocket | API endpoint and viewer UI |
| 8001 | Dashboard | Main web interface |
| 9223 | CDP (external) | Playwright browser control |

## Cleanup and Resource Management

### Page Unload Handler (Line 260-270)

```javascript
window.addEventListener('beforeunload', () => {
  console.log('Page unloading, cleaning up...');
  if (pc) {
    console.log('Closing peer connection, state:', pc.connectionState);
    pc.close();
  }
  if (ws) {
    console.log('Closing WebSocket, state:', ws.readyState);
    ws.close();
  }
});
```

**Purpose:**
- Closes WebRTC peer connection
- Closes WebSocket connection
- Prevents resource leaks

### Visibility Change Detection (Line 273-275)

```javascript
document.addEventListener('visibilitychange', () => {
  console.log('Page visibility changed:', document.visibilityState);
});
```

**Use Cases:**
- Debug connection issues when tab is backgrounded
- Detect when browser throttles background tabs
- Monitor performance impacts

## Debugging

### Console Logging

The viewer provides extensive console logging for debugging:

**Connection States:**
```javascript
console.log('ICE connection state:', pc.iceConnectionState);
console.log('Peer connection state:', pc.connectionState);
console.log('ICE gathering state:', pc.iceGatheringState);
console.log('Signaling state:', pc.signalingState);
```

**Video Events:**
```javascript
console.log('Video metadata loaded:', {
  videoWidth: video.videoWidth,
  videoHeight: video.videoHeight,
  duration: video.duration,
  readyState: video.readyState
});
```

**ICE Candidates:**
```javascript
console.log('ICE candidate:', {
  type: event.candidate.type,
  protocol: event.candidate.protocol,
  address: event.candidate.address,
  port: event.candidate.port
});
```

### Status Display (Line 13)

```html
<div id="status">Connecting...</div>
```

**Status Messages:**
1. `Connecting...` - Initial state
2. `Retrying (N)...` - Connection retry attempt N
3. `Logging in...` - Authenticating with Neko
4. `Connecting WebSocket...` - Opening WebSocket
5. `Connected, requesting stream...` - WebSocket connected
6. `Setting up WebRTC...` - Processing SDP offer
7. `Video track received, loading...` - Video track added
8. `ICE: [state]` - ICE connection state
9. `Click to play` - Autoplay blocked, needs interaction
10. `Disconnected` - Connection lost
11. `Error: [message]` - Error occurred

### Common Issues

**"Click to play" appears:**
- **Cause**: Browser autoplay policy
- **Solution**: User must click anywhere on page
- **Prevention**: Not possible due to browser security

**Video shows black screen:**
- **Cause**: Video track not received or Chromium not rendering
- **Debug**: Check console for track events
- **Solution**: Refresh viewer or restart container

**"Connection failed, retrying...":**
- **Cause**: ICE connection failed
- **Debug**: Check network, firewalls, NAT
- **Solution**: Auto-retries with backoff

**"WebSocket error":**
- **Cause**: Cannot connect to Neko server
- **Debug**: Verify `NEKO_URL` and container is running
- **Solution**: `docker compose up -d`

## Usage Examples

### Standalone Viewer

Access directly at:
```
http://localhost:8001/viewer?neko=http://localhost:8080
```

### Embedded in Dashboard

1. Start dashboard: `node examples/tokscope-web.js`
2. Visit: `http://localhost:8001`
3. Click "👁️ Show Viewer" button
4. Viewer appears in right panel

### Custom Neko URL

```
http://localhost:8001/viewer?neko=http://custom-host:8080
```

### With SOCKS5 Proxy

```bash
export SOCKS5_PROXY=socks5://host:port
node examples/tokscope-web.js
```

## Security Considerations

### Default Credentials

**Current**: Username `neko`, password `neko` (hardcoded)
**Risk**: Anyone with network access can view browser
**Mitigation**: Deploy in trusted network or use firewall rules

### WebRTC Security

**Data Channels**: Not used (video only)
**Encryption**: DTLS encryption for media streams
**Topology**: Direct peer-to-peer connection

### CORS and Same-Origin

**Viewer Client**: Must be served from same origin or configure CORS
**Neko Server**: Handles CORS headers for API endpoints

## Performance Considerations

### Bandwidth

- **Video**: ~1-5 Mbps depending on screen activity
- **Resolution**: 1280x720 (configurable)
- **Codec**: VP8/VP9 (browser dependent)

### CPU Usage

- **Viewer**: Minimal (video decoding)
- **Neko**: Moderate (Chromium rendering + encoding)
- **Network**: Local network recommended for best performance

### Resource Cleanup

**Important**: Always close viewer when not in use:
1. Reduces Neko server CPU usage
2. Frees WebRTC connections
3. Saves bandwidth

## Related Documentation

- `architecture.md` - Overall system architecture
- `workbench.md` - Development workflow using viewer
- `docker-compose.yml` - Container configuration
- `examples/tokscope-web.js` - Dashboard integration

## Future Enhancements

Potential improvements to the Neko Portal:

1. **Authentication**: Replace hardcoded credentials with secure auth
2. **Resolution Control**: Dynamic resolution adjustment
3. **Recording**: Capture video streams for debugging
4. **Input Control**: Send mouse/keyboard events to browser
5. **Multiple Viewers**: Support multiple simultaneous connections
6. **Quality Settings**: Adjustable video quality/bitrate
7. **Reconnection**: Smarter reconnection with exponential backoff
8. **Health Monitoring**: Connection quality indicators
9. **Mobile Support**: Touch input and responsive design
10. **Audio**: Enable audio streaming for multimedia content

## Troubleshooting

### Container Not Running

```bash
# Check container status
docker compose ps

# Start container
docker compose up -d

# Check logs
docker compose logs dev-browser
```

### Port Already in Use

```bash
# Find process using port 8080
lsof -i :8080

# Kill process or change NEKO_URL
export NEKO_URL=http://localhost:8081
```

### WebRTC Connection Fails

```bash
# Check network connectivity
curl http://localhost:8080/api/health

# Verify WebSocket
wscat -c ws://localhost:8080/api/ws?token=YOURTOKEN

# Check firewall rules
# Ensure ports 8080, 8001 are open
```

### Video Freezes

1. Check browser console for errors
2. Verify network stability
3. Restart Neko container
4. Refresh viewer page

## Summary

The Neko Portal provides a powerful visual debugging tool for browser automation workflows. Its WebRTC-based architecture enables real-time, low-latency viewing of automation scripts executing in containerized browsers, making it invaluable for development, debugging, and monitoring of TikTok Nooscope operations.

**Key Benefits:**
- Real-time visual feedback
- No polling or refresh needed
- Low latency via WebRTC
- Easy integration via iframe
- Minimal resource overhead when hidden
- Comprehensive debugging logging
