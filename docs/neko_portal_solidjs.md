# Neko Client Reverse Engineering Documentation for SolidJS Reimplementation

## Executive Summary

This document provides a comprehensive reverse-engineering analysis of the official Neko client (Vue 2 + Vuex) to guide its reimplementation in SolidJS for the Puppetshow dashboard. The Neko client is a sophisticated WebRTC-based remote desktop viewer with full user interaction capabilities (keyboard, mouse, touch).

**Source**: `/Users/wikigen/Projects/neko_agent/extern/neko/client`
**Version**: 2.5.0
**Architecture**: Vue 2 + Vuex + TypeScript + EventEmitter3
**Target**: SolidJS + TypeScript + Native Stores

---

## 1. Architecture Overview

### 1.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Neko Client (Browser)                     │
├─────────────────────────────────────────────────────────────┤
│  UI Layer (Vue Components)                                   │
│    ├── Video Player Component                                │
│    ├── Chat Component                                        │
│    ├── Members List                                          │
│    └── Controls & Settings                                   │
├─────────────────────────────────────────────────────────────┤
│  State Management (Vuex)                                     │
│    ├── video (stream, resolution, volume)                    │
│    ├── remote (control state, clipboard)                     │
│    ├── user (members, current user)                          │
│    ├── chat (messages, emotes)                               │
│    ├── settings (preferences)                                │
│    ├── files (file transfer)                                 │
│    └── client (UI state)                                     │
├─────────────────────────────────────────────────────────────┤
│  Client Library (NekoClient extends BaseClient)              │
│    ├── Event Handlers (59 handlers)                          │
│    ├── Business Logic                                        │
│    └── Vuex Integration                                      │
├─────────────────────────────────────────────────────────────┤
│  Base Client (WebRTC + WebSocket)                            │
│    ├── WebSocket Connection                                  │
│    ├── RTCPeerConnection (video/audio)                       │
│    ├── RTCDataChannel (input data)                           │
│    └── ICE Handling                                          │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ WebSocket (signaling)
                            │ WebRTC (media + data)
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                       Neko Server                            │
│  (Chromium/Firefox + WebRTC Server + Input Handler)          │
└─────────────────────────────────────────────────────────────┘
```

### 1.2 Component Statistics

- **Total Vue Components**: 20 components
- **Total TypeScript Files**: 48 files
- **Core Client Code**: ~1,046 lines (BaseClient 446 + NekoClient 600)
- **Main Video Component**: 668 lines
- **Store Modules**: 8 modules

---

## 2. Directory Structure Analysis

```
src/
├── neko/                     # Core client library (6 files)
│   ├── base.ts              # BaseClient - WebRTC/WebSocket foundation (446 lines)
│   ├── index.ts             # NekoClient - Event handlers + business logic (600 lines)
│   ├── data.ts              # Binary protocol opcodes (7 lines)
│   ├── events.ts            # Event constants (124 lines)
│   ├── messages.ts          # Message type definitions
│   └── types.ts             # TypeScript interfaces
├── components/              # 20 Vue components
│   ├── video.vue            # Main video player (668 lines)
│   ├── connect.vue          # Login dialog
│   ├── chat.vue             # Chat + emotes
│   ├── controls.vue         # Control buttons
│   ├── members.vue          # Member list
│   ├── menu.vue             # Settings menu
│   ├── side.vue             # Side panel
│   ├── files.vue            # File manager
│   └── ... (12 more components)
├── store/                   # 8 Vuex modules
│   ├── video.ts             # Video stream state (197 lines)
│   ├── remote.ts            # Control/hosting state (176 lines)
│   ├── user.ts              # Members + current user
│   ├── chat.ts              # Messages + emotes
│   ├── settings.ts          # User preferences
│   ├── files.ts             # File transfer
│   ├── client.ts            # UI state
│   └── emoji.ts             # Emoji data
├── plugins/                 # 6 Vue plugins
│   ├── neko.ts              # NekoClient plugin initialization
│   ├── axios.ts             # HTTP client
│   └── ...
├── utils/                   # Utilities
│   ├── guacamole-keyboard.ts  # Keyboard handler library
│   └── ...
├── app.vue                  # Root component
└── main.ts                  # Entry point (36 lines)
```

---

## 3. WebRTC Implementation Deep Dive

### 3.1 BaseClient Class (`src/neko/base.ts`)

The foundation of the entire system. Abstract class that extends EventEmitter3.

**Key Properties**:
```typescript
protected _ws?: WebSocket              // WebSocket for signaling
protected _ws_heartbeat?: number       // Heartbeat interval ID
protected _peer?: RTCPeerConnection    // WebRTC peer connection
protected _channel?: RTCDataChannel    // Data channel for input
protected _timeout?: number            // Connection timeout ID
protected _displayname?: string        // User's display name
protected _state: RTCIceConnectionState = 'disconnected'  // ICE state
protected _id = ''                     // Session ID from server
protected _candidates: RTCIceCandidate[] = []  // Buffered ICE candidates
```

### 3.2 Connection Flow

**Step-by-Step Connection Sequence** (from `base.ts:52-78`):

1. **User calls `connect(url, password, displayname)`**
2. **Check browser support** for WebRTC (`RTCPeerConnection.addTransceiver`)
3. **Create WebSocket** with query parameters:
   ```javascript
   new WebSocket(`${url}?password=${password}&username=${displayname}`)
   ```
4. **Set up WebSocket handlers**:
   - `onmessage` → `this.onMessage.bind(this)`
   - `onerror` → error handler
   - `onclose` → disconnected handler
5. **Set 15-second timeout** for connection
6. **Wait for `signal/provide` message from server**

**Server responds with** (`base.ts:347-352`):
```typescript
{
  event: 'signal/provide',
  sdp: string,      // Remote offer SDP
  lite: boolean,    // Use ICE lite mode?
  ice: RTCIceServer[],  // STUN/TURN servers
  id: string        // Session ID
}
```

7. **Create RTCPeerConnection** (`base.ts:198-298`):
   ```typescript
   if (lite !== true) {
     this._peer = new RTCPeerConnection({ iceServers: servers })
   } else {
     this._peer = new RTCPeerConnection()  // ICE lite mode
   }
   ```

8. **Set up peer connection handlers**:
   - `onconnectionstatechange` → Log state
   - `onsignalingstatechange` → Log state
   - `oniceconnectionstatechange` → Handle ICE states
   - `ontrack` → Receive media tracks
   - `onicecandidate` → Send local ICE candidates to server
   - `onnegotiationneeded` → Handle renegotiation

9. **Create data channel** (`base.ts:294-297`):
   ```typescript
   this._channel = this._peer.createDataChannel('data')
   this._channel.onerror = this.onError.bind(this)
   this._channel.onmessage = this.onData.bind(this)
   this._channel.onclose = this.onDisconnected.bind(this, new Error('peer data channel closed'))
   ```

10. **Set remote offer** (`base.ts:300-331`):
    ```typescript
    await this._peer.setRemoteDescription({ type: 'offer', sdp })

    // Add any buffered ICE candidates
    for (const candidate of this._candidates) {
      await this._peer.addIceCandidate(candidate)
    }
    this._candidates = []

    // Create answer
    const d = await this._peer.createAnswer()

    // IMPORTANT: Add stereo=1 to enable stereo audio for Chromium
    d.sdp = d.sdp?.replace(/(stereo=1;)?useinbandfec=1/, 'useinbandfec=1;stereo=1')

    this._peer!.setLocalDescription(d)

    // Send answer to server
    this._ws!.send(JSON.stringify({
      event: EVENT.SIGNAL.ANSWER,
      sdp: d.sdp,
      displayname: this._displayname,
    }))
    ```

11. **ICE candidate exchange**:
    - **Local candidates** sent to server (`base.ts:263-278`)
    - **Remote candidates** received from server (`base.ts:367-375`)
    - **Buffering strategy**: If remote description not set yet, buffer candidates

12. **Media tracks received** (`base.ts:391-399`):
    ```typescript
    private onTrack(event: RTCTrackEvent) {
      this.emit('debug', `received ${event.track.kind} track from peer: ${event.track.id}`, event)
      const stream = event.streams[0]
      if (!stream) {
        this.emit('warn', `no stream provided for track ${event.track.id}`)
        return
      }
      this[EVENT.TRACK](event)  // Abstract method implemented by NekoClient
    }
    ```

13. **Connection established** when ICE state becomes `'connected'` (`base.ts:242`)

### 3.3 ICE Connection State Machine

**State Transitions** (`base.ts:230-258`):

```typescript
switch (this._state) {
  case 'checking':
    // Clear connection timeout
    if (this._timeout) {
      clearTimeout(this._timeout)
      this._timeout = undefined
    }
    break

  case 'connected':
    this.onConnected()  // Emit CONNECTED event
    break

  case 'disconnected':
    this[EVENT.RECONNECTING]()  // Show reconnecting notification
    break

  case 'failed':
    this.onDisconnected(new Error('peer failed'))  // Full disconnect
    break

  case 'closed':
    this.onDisconnected(new Error('peer closed'))  // Full disconnect
    break
}
```

**Important**: `'disconnected'` state triggers reconnecting (temporary), but `'failed'` and `'closed'` trigger full disconnect.

### 3.4 Cleanup and Disconnection

**Comprehensive cleanup** (`base.ts:80-134`):

```typescript
protected disconnect() {
  // Clear timers
  if (this._timeout) clearTimeout(this._timeout)
  if (this._ws_heartbeat) clearInterval(this._ws_heartbeat)

  // Close WebSocket
  if (this._ws) {
    this._ws.onmessage = () => {}  // Reset handlers
    this._ws.onerror = () => {}
    this._ws.onclose = () => {}
    this._ws.close()
    this._ws = undefined
  }

  // Close data channel
  if (this._channel) {
    this._channel.onmessage = () => {}
    this._channel.onerror = () => {}
    this._channel.onclose = () => {}
    this._channel.close()
    this._channel = undefined
  }

  // Close peer connection
  if (this._peer) {
    this._peer.onconnectionstatechange = () => {}
    this._peer.onsignalingstatechange = () => {}
    this._peer.oniceconnectionstatechange = () => {}
    this._peer.ontrack = () => {}
    this._peer.close()
    this._peer = undefined
  }

  this._state = 'disconnected'
  this._displayname = undefined
  this._id = ''
}
```

---

## 4. Binary Data Protocol for User Input

### 4.1 OPCODE System (`src/neko/data.ts`)

```typescript
export const OPCODE = {
  MOVE: 0x01,       // Mouse move
  SCROLL: 0x02,     // Mouse scroll
  KEY_DOWN: 0x03,   // Key/mouse button down
  KEY_UP: 0x04,     // Key/mouse button up
} as const
```

### 4.2 Binary Message Encoding (`base.ts:136-187`)

All input sent as binary via `RTCDataChannel.send(ArrayBuffer)`.

**Format**: `[OPCODE:1byte][length:2bytes][payload:Nbytes]`

**Mouse Move** (7 bytes total):
```typescript
case 'mousemove':
  buffer = new ArrayBuffer(7)
  payload = new DataView(buffer)
  payload.setUint8(0, OPCODE.MOVE)        // Opcode: 0x01
  payload.setUint16(1, 4, true)           // Length: 4 bytes (little-endian)
  payload.setUint16(3, data.x, true)      // X coordinate (little-endian)
  payload.setUint16(5, data.y, true)      // Y coordinate (little-endian)
  break
```

**Mouse Scroll** (7 bytes total):
```typescript
case 'wheel':
  buffer = new ArrayBuffer(7)
  payload = new DataView(buffer)
  payload.setUint8(0, OPCODE.SCROLL)      // Opcode: 0x02
  payload.setUint16(1, 4, true)           // Length: 4 bytes
  payload.setInt16(3, data.x, true)       // X scroll delta (signed)
  payload.setInt16(5, data.y, true)       // Y scroll delta (signed)
  break
```

**Key/Mouse Down** (11 bytes total):
```typescript
case 'keydown':
case 'mousedown':
  buffer = new ArrayBuffer(11)
  payload = new DataView(buffer)
  payload.setUint8(0, OPCODE.KEY_DOWN)    // Opcode: 0x03
  payload.setUint16(1, 8, true)           // Length: 8 bytes
  payload.setBigUint64(3, BigInt(data.key), true)  // Key code (64-bit)
  break
```

**Key/Mouse Up** (11 bytes total):
```typescript
case 'keyup':
case 'mouseup':
  buffer = new ArrayBuffer(11)
  payload = new DataView(buffer)
  payload.setUint8(0, OPCODE.KEY_UP)      // Opcode: 0x04
  payload.setUint16(1, 8, true)           // Length: 8 bytes
  payload.setBigUint64(3, BigInt(data.key), true)  // Key code (64-bit)
  break
```

**Send to server**:
```typescript
this._channel!.send(buffer)
```

---

## 5. WebSocket Protocol for Signaling

### 5.1 Message Format

All WebSocket messages are JSON with format:
```typescript
{
  event: string,      // Event name (e.g., "signal/provide", "control/locked")
  ...properties       // Event-specific payload
}
```

### 5.2 Event Categories (`src/neko/events.ts`)

**1. System Events**:
- `system/init` - Server configuration (implicit hosting, locks, heartbeat)
- `system/disconnect` - Server disconnecting client (with reason)
- `system/error` - Error notification

**2. Client Events**:
- `client/heartbeat` - Client heartbeat (sent at server-requested interval)

**3. Signal Events** (WebRTC):
- `signal/provide` - Server provides initial offer + ICE servers
- `signal/offer` - SDP offer
- `signal/answer` - SDP answer
- `signal/candidate` - ICE candidate

**4. Member Events**:
- `member/list` - Initial member list
- `member/connected` - New member joined
- `member/disconnected` - Member left

**5. Control Events**:
- `control/locked` - User took control
- `control/release` - User released control
- `control/request` - User requested control
- `control/requesting` - User is requesting control (notification to host)
- `control/give` - Host gave control to user
- `control/clipboard` - Clipboard sync
- `control/keyboard` - Keyboard layout/modifier state sync

**6. Chat Events**:
- `chat/message` - Text message
- `chat/emote` - Emote animation

**7. Screen Events**:
- `screen/configurations` - Available resolutions
- `screen/resolution` - Current resolution changed
- `screen/set` - Request resolution change

**8. Admin Events**:
- `admin/ban` - Ban user
- `admin/kick` - Kick user
- `admin/mute` - Mute user
- `admin/unmute` - Unmute user
- `admin/lock` - Lock resource
- `admin/unlock` - Unlock resource
- `admin/control` - Force take control
- `admin/release` - Force release control
- `admin/give` - Force give control

**9. File Transfer Events**:
- `filetransfer/list` - File list
- `filetransfer/refresh` - Refresh file list

**10. Broadcast Events**:
- `broadcast/status` - Broadcast status update
- `broadcast/create` - Create broadcast
- `broadcast/destroy` - Destroy broadcast

### 5.3 Dynamic Event Dispatch Pattern

**Message Handler** (`base.ts:342-385`):

```typescript
private async onMessage(e: MessageEvent) {
  const { event, ...payload } = JSON.parse(e.data) as WebSocketMessages

  // Special handling for signal events
  if (event === EVENT.SIGNAL.PROVIDE) {
    const { sdp, lite, ice, id } = payload as SignalProvidePayload
    this._id = id
    await this.createPeer(lite, ice)
    await this.setRemoteOffer(sdp)
    return
  }

  if (event === EVENT.SIGNAL.OFFER) {
    const { sdp } = payload as SignalOfferPayload
    await this.setRemoteOffer(sdp)
    return
  }

  if (event === EVENT.SIGNAL.ANSWER) {
    const { sdp } = payload as SignalAnswerMessage
    await this.setRemoteAnswer(sdp)
    return
  }

  if (event === EVENT.SIGNAL.CANDIDATE) {
    const { data } = payload as SignalCandidatePayload
    const candidate: RTCIceCandidate = JSON.parse(data)
    if (this._peer) {
      this._peer.addIceCandidate(candidate)
    } else {
      this._candidates.push(candidate)  // Buffer until peer ready
    }
    return
  }

  // Dynamic dispatch: Call method matching event name
  // @ts-ignore
  if (typeof this[event] === 'function') {
    // @ts-ignore
    this[event](payload)
  } else {
    this[EVENT.MESSAGE](event, payload)  // Unhandled event
  }
}
```

**Example NekoClient Event Handler** (`index.ts:225-252`):

```typescript
protected [EVENT.CONTROL.LOCKED]({ id }: ControlPayload) {
  this.$accessor.remote.setHost(id)
  this.$accessor.remote.changeKeyboard()

  const member = this.member(id)
  if (!member) return

  if (this.id === id) {
    this.$vue.$notify({
      group: 'neko',
      type: 'info',
      title: this.$vue.$t('notifications.controls_taken', {
        name: member.id == this.id && this.$vue.$te('you')
          ? this.$vue.$t('you')
          : member.displayname,
      }) as string,
      duration: 5000,
      speed: 1000,
    })
  }

  this.$accessor.chat.newMessage({
    id: member.id,
    content: this.$vue.$t('notifications.controls_taken', { name: '' }) as string,
    type: 'event',
    created: new Date(),
  })
}
```

### 5.4 Sending Messages

**From BaseClient** (`base.ts:189-196`):
```typescript
public sendMessage(event: WebSocketEvents, payload?: WebSocketPayloads) {
  if (!this.connected) {
    this.emit('warn', `attempting to send message while disconnected`)
    return
  }
  this.emit('debug', `sending event '${event}' ${payload ? `with payload: ` : ''}`, payload)
  this._ws!.send(JSON.stringify({ event, ...payload }))
}
```

**Example Usage** (request control):
```typescript
$client.sendMessage(EVENT.CONTROL.REQUEST)
```

**Example with Payload** (set clipboard):
```typescript
$client.sendMessage(EVENT.CONTROL.CLIPBOARD, { text: clipboard })
```

### 5.5 Heartbeat Mechanism

**Initialized by Server** (`index.ts:137-153`):
```typescript
protected [EVENT.SYSTEM.INIT]({ implicit_hosting, locks, file_transfer, heartbeat_interval }: SystemInitPayload) {
  this.$accessor.remote.setImplicitHosting(implicit_hosting)
  this.$accessor.remote.setFileTransfer(file_transfer)

  for (const resource in locks) {
    this[EVENT.ADMIN.LOCK]({
      event: EVENT.ADMIN.LOCK,
      resource: resource as AdminLockResource,
      id: locks[resource],
    })
  }

  if (heartbeat_interval > 0) {
    if (this._ws_heartbeat) clearInterval(this._ws_heartbeat)
    this._ws_heartbeat = window.setInterval(
      () => this.sendMessage(EVENT.CLIENT.HEARTBEAT),
      heartbeat_interval * 1000
    )
  }
}
```

**Heartbeat sent every N seconds** as configured by server.

---

## 6. User Input Handling Deep Dive

### 6.1 Input Capture Strategy

**Transparent Textarea Overlay** (`video.vue:11-31`):

```vue
<textarea
  ref="overlay"
  class="overlay"
  spellcheck="false"
  tabindex="0"
  data-gramm="false"
  :style="{ pointerEvents: hosting ? 'auto' : 'none' }"
  @click.stop.prevent
  @contextmenu.stop.prevent
  @wheel.stop.prevent="onWheel"
  @mousemove.stop.prevent="onMouseMove"
  @mousedown.stop.prevent="onMouseDown"
  @mouseup.stop.prevent="onMouseUp"
  @mouseenter.stop.prevent="onMouseEnter"
  @mouseleave.stop.prevent="onMouseLeave"
  @touchmove.stop.prevent="onTouchHandler"
  @touchstart.stop.prevent="onTouchHandler"
  @touchend.stop.prevent="onTouchHandler"
  @compositionstart="onCompositionStartHandler"
  @compositionend="onCompositionEndHandler"
/>
```

**CSS** (`video.vue:190-202`):
```scss
.overlay {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 100%;
  height: 100%;
  cursor: default;
  outline: 0;
  border: 0;
  color: transparent;
  background: transparent;
  resize: none;
}
```

**Key Properties**:
- `pointerEvents: hosting ? 'auto' : 'none'` - Only capture input when hosting
- `spellcheck="false"` - Disable spell checking
- `data-gramm="false"` - Disable Grammarly
- All events call `.stop.prevent` to prevent default browser behavior

### 6.2 Keyboard Handling

**Guacamole Keyboard Library** (`video.vue:518-535`):

The Neko client uses the **Guacamole Keyboard** library for proper keyboard event handling. This library translates browser keyboard events into **X11 keysyms** (cross-platform key codes).

**Initialization**:
```typescript
import GuacamoleKeyboard from '~/utils/guacamole-keyboard.ts'

// In mounted()
this.keyboard = GuacamoleKeyboard()

this.keyboard.onkeydown = (key: number) => {
  if (!this.hosting || this.locked) {
    return true  // Don't capture
  }

  this.$client.sendData('keydown', { key: this.keyMap(key) })
  return false  // Captured
}

this.keyboard.onkeyup = (key: number) => {
  if (!this.hosting || this.locked) {
    return
  }

  this.$client.sendData('keyup', { key: this.keyMap(key) })
}

this.keyboard.listenTo(this._overlay)  // Attach to textarea
```

**macOS Keyboard Mapping** (`video.vue:543-586`):

On macOS, modifier keys behave differently. The client remaps them:

```typescript
get hasMacOSKbd() {
  return /(Mac|iPhone|iPod|iPad)/i.test(navigator.platform)
}

KeyTable = {
  XK_ISO_Level3_Shift: 0xfe03, // AltGr
  XK_Mode_switch: 0xff7e,      // Character set switch
  XK_Control_L: 0xffe3,        // Left control
  XK_Control_R: 0xffe4,        // Right control
  XK_Meta_L: 0xffe7,           // Left meta
  XK_Meta_R: 0xffe8,           // Right meta
  XK_Alt_L: 0xffe9,            // Left alt
  XK_Alt_R: 0xffea,            // Right alt
  XK_Super_L: 0xffeb,          // Left super
  XK_Super_R: 0xffec,          // Right super
}

keyMap(key: number): number {
  // Alt behaves more like AltGraph on macOS, so shuffle the
  // keys around a bit to make things more sane for the remote
  // server. This method is used by noVNC, RealVNC and TigerVNC.
  if (this.hasMacOSKbd) {
    switch (key) {
      case this.KeyTable.XK_Meta_L:
        key = this.KeyTable.XK_Control_L  // Cmd → Ctrl
        break
      case this.KeyTable.XK_Super_L:
        key = this.KeyTable.XK_Alt_L      // Win → Alt
        break
      case this.KeyTable.XK_Super_R:
        key = this.KeyTable.XK_Super_L    // Right Win → Left Win
        break
      case this.KeyTable.XK_Alt_L:
        key = this.KeyTable.XK_Mode_switch  // Alt → Mode switch
        break
      case this.KeyTable.XK_Alt_R:
        key = this.KeyTable.XK_ISO_Level3_Shift  // Right Alt → AltGr
        break
    }
  }

  return key
}
```

**Keyboard Modifier State Sync** (`video.vue:848-869`):

When mouse enters/leaves overlay, sync modifier key states:

```typescript
onMouseEnter(e: MouseEvent) {
  if (this.hosting) {
    this.$accessor.remote.syncKeyboardModifierState({
      capsLock: e.getModifierState('CapsLock'),
      numLock: e.getModifierState('NumLock'),
      scrollLock: e.getModifierState('ScrollLock'),
    })

    this.syncClipboard()
  }

  this.focused = true
}

onMouseLeave(e: MouseEvent) {
  if (this.hosting) {
    this.$accessor.remote.setKeyboardModifierState({
      capsLock: e.getModifierState('CapsLock'),
      numLock: e.getModifierState('NumLock'),
      scrollLock: e.getModifierState('ScrollLock'),
    })
  }

  this.focused = false
}
```

**Store Handler** (`remote.ts:166-174`):
```typescript
syncKeyboardModifierState({ state }, { capsLock, numLock, scrollLock }) {
  // Only send if state changed
  if (state.keyboardModifierState === keyboardModifierState(capsLock, numLock, scrollLock)) {
    return
  }

  accessor.remote.setKeyboardModifierState({ capsLock, numLock, scrollLock })
  $client.sendMessage(EVENT.CONTROL.KEYBOARD, { capsLock, numLock, scrollLock })
}

// Helper function
const keyboardModifierState = (capsLock: boolean, numLock: boolean, scrollLock: boolean) =>
  Number(capsLock) + 2 * Number(numLock) + 4 * Number(scrollLock)
```

### 6.3 Mouse Handling

**Mouse Position Sending** (`video.vue:684-692`):

```typescript
sendMousePos(e: MouseEvent) {
  const { w, h } = this.$accessor.video.resolution  // Remote resolution
  const rect = this._overlay.getBoundingClientRect()  // Overlay dimensions

  this.$client.sendData('mousemove', {
    x: Math.round((w / rect.width) * (e.clientX - rect.left)),
    y: Math.round((h / rect.height) * (e.clientY - rect.top)),
  })
}
```

**Key Points**:
1. Mouse coordinates are **scaled from CSS pixels to remote resolution**
2. Formula: `remoteX = (remoteWidth / overlayWidth) * (eventX - overlayLeft)`
3. Coordinates are rounded to integers

**Mouse Movement** (`video.vue:840-846`):
```typescript
onMouseMove(e: MouseEvent) {
  if (!this.hosting || this.locked) {
    return  // Not hosting or locked
  }

  this.sendMousePos(e)
}
```

**Mouse Buttons** (`video.vue:772-804`):

```typescript
isMouseDown = false

onMouseDown(e: MouseEvent) {
  this.isMouseDown = true

  if (this.locked) {
    return
  }

  if (!this.controlling) {
    this.implicitHostingRequest(e)  // Request control
    return
  }

  this.sendMousePos(e)
  this.$client.sendData('mousedown', { key: e.button + 1 })  // Button codes: 1, 2, 3
}

onMouseUp(e: MouseEvent) {
  if (!this.isMouseDown) return  // Only if we started the mousedown
  this.isMouseDown = false

  if (this.locked) {
    return
  }

  if (!this.controlling) {
    this.implicitHostingRequest(e)
    return
  }

  this.sendMousePos(e)
  this.$client.sendData('mouseup', { key: e.button + 1 })
}
```

**Mouse Button Codes**:
- Left button: `e.button = 0` → sent as `1`
- Middle button: `e.button = 1` → sent as `2`
- Right button: `e.button = 2` → sent as `3`

### 6.4 Scroll Handling

**Scroll Event** (`video.vue:694-731`):

```typescript
const WHEEL_LINE_HEIGHT = 19

wheelThrottle = false

onWheel(e: WheelEvent) {
  if (!this.hosting || this.locked) {
    return
  }

  let x = e.deltaX
  let y = e.deltaY

  // Pixel units unless it's non-zero.
  // Note that if deltamode is line or page won't matter since we aren't
  // sending the mouse wheel delta to the server anyway.
  // The difference between pixel and line can be important however since
  // we have a threshold that can be smaller than the line height.
  if (e.deltaMode !== 0) {
    x *= WHEEL_LINE_HEIGHT  // Convert lines to pixels
    y *= WHEEL_LINE_HEIGHT
  }

  if (this.scroll_invert) {
    x = x * -1  // Invert scroll direction
    y = y * -1
  }

  // Clamp to scroll sensitivity setting
  x = Math.min(Math.max(x, -this.scroll), this.scroll)
  y = Math.min(Math.max(y, -this.scroll), this.scroll)

  this.sendMousePos(e)  // Update mouse position first

  // Throttle to 100ms to avoid flooding server
  if (!this.wheelThrottle) {
    this.wheelThrottle = true
    this.$client.sendData('wheel', { x, y })

    window.setTimeout(() => {
      this.wheelThrottle = false
    }, 100)
  }
}
```

**Key Points**:
1. **100ms throttling** prevents flooding server with scroll events
2. **deltaMode handling**: Convert line/page units to pixels
3. **Inversion**: User preference for natural/reverse scrolling
4. **Clamping**: Limit scroll delta to sensitivity setting
5. **Position update**: Mouse position sent before scroll

### 6.5 Touch Handling

**Touch-to-Mouse Conversion** (`video.vue:733-760`):

```typescript
onTouchHandler(e: TouchEvent) {
  let first = e.changedTouches[0]
  let type = ''

  switch (e.type) {
    case 'touchstart':
      type = 'mousedown'
      break
    case 'touchmove':
      type = 'mousemove'
      break
    case 'touchend':
      type = 'mouseup'
      break
    default:
      return
  }

  // Create synthetic MouseEvent
  const simulatedEvent = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    view: window,
    screenX: first.screenX,
    screenY: first.screenY,
    clientX: first.clientX,
    clientY: first.clientY,
  })

  first.target.dispatchEvent(simulatedEvent)  // Dispatch to mouse handlers
}
```

**Strategy**: Convert touch events to mouse events and dispatch them, so mouse handlers process them.

### 6.6 Composition Events (IME)

**Input Method Editor Support** (`video.vue:762-768`):

```typescript
lastTextAreaValue = ''

onCompositionStartHandler() {
  this.lastTextAreaValue = this._overlay.value
}

onCompositionEndHandler() {
  this._overlay.value = this.lastTextAreaValue  // Restore value (discard composition)
}
```

**Purpose**: Handle Asian language input (Chinese, Japanese, Korean) that uses composition.

### 6.7 Implicit Hosting

**Implicit Hosting Mechanism** (`video.vue:823-838`):

```typescript
implicitHostingRequest(e: MouseEvent) {
  if (this.implicitHosting) {
    if (e.type === 'mousedown') {
      this.reqMouseDown = e
      this.reqMouseUp = null
      this.$accessor.remote.request()  // Automatically request control
    } else if (e.type === 'mouseup') {
      this.reqMouseUp = e
    }
    return
  }

  if (e.type === 'mousedown') {
    this.$emit('control-attempt', e)  // Notify parent
  }
}

@Watch('controlling')
onControlChange(controlling: boolean) {
  if (controlling && this.reqMouseDown) {
    this.onMouseDown(this.reqMouseDown)  // Replay buffered mousedown
  }

  if (controlling && this.reqMouseUp) {
    this.onMouseUp(this.reqMouseUp)  // Replay buffered mouseup
  }

  this.reqMouseDown = null
  this.reqMouseUp = null
}
```

**How It Works**:
1. When `implicitHosting` is enabled, clicking automatically requests control
2. Mouse events are buffered during the request
3. Once control is granted, buffered events are replayed
4. This creates a seamless "just click to control" experience

---

## 7. Video/Audio Streaming

### 7.1 Media Track Reception

**Track Event Handler** (`index.ts:122-130`):

```typescript
protected [EVENT.TRACK](event: RTCTrackEvent) {
  const { track, streams } = event

  if (track.kind === 'audio') {
    return  // Audio track ignored (handled by video element)
  }

  this.$accessor.video.addTrack([track, streams[0]])
  this.$accessor.video.setStream(0)  // Use first stream
}
```

**Video Store** (`video.ts:144-147`):
```typescript
addTrack(state, [track, stream]: [MediaStreamTrack, MediaStream]) {
  state.tracks = state.tracks.concat([track])
  state.streams = state.streams.concat([stream])
}
```

### 7.2 Video Element Binding

**Stream Assignment** (`video.vue:415-427`):

```typescript
@Watch('stream')
onStreamChanged(stream?: MediaStream) {
  if (!this._video || !stream) {
    return
  }

  if ('srcObject' in this._video) {
    this._video.srcObject = stream  // Modern browsers
  } else {
    // @ts-ignore
    this._video.src = window.URL.createObjectURL(this.stream)  // Legacy browsers
  }
}
```

### 7.3 Autoplay Strategy

**Smart Autoplay** (`video.vue:429-458`):

```typescript
@Watch('playing')
async onPlayingChanged(playing: boolean) {
  if (this._video && this._video.paused && playing) {
    // Try to play
    try {
      await this._video.play()
    } catch (err: any) {
      if (!this._video.muted) {
        // Autoplay blocked - retry with muted audio
        try {
          this.$accessor.video.setMuted(true)
          this._video.muted = true
          await this._video.play()
        } catch (err: any) {
          // Still failed - give up
          this.$accessor.video.pause()
        }
      } else {
        // Already muted and still failed
        this.$accessor.video.pause()
      }
    }
  }

  if (this._video && !this._video.paused && !playing) {
    this.pause()
  }
}
```

**Autoplay Policy Handling**:
1. Try to play with audio
2. If blocked, mute and try again
3. If still blocked, stay paused and show overlay
4. User must click to play

**Playable State** (`video.vue:487-494`):
```typescript
this._video.addEventListener('canplaythrough', () => {
  this.$accessor.video.setPlayable(true)
  if (this.autoplay) {
    this.$nextTick(() => {
      this.$accessor.video.play()
    })
  }
})
```

### 7.4 Volume and Mute Control

**Volume Sync** (`video.vue:395-402`):
```typescript
@Watch('volume')
onVolumeChanged(volume: number) {
  volume /= 100  // Convert percentage to 0-1

  if (this._video && this._video.volume != volume) {
    this._video.volume = volume
  }
}
```

**Mute Sync** (`video.vue:404-413`):
```typescript
@Watch('muted')
onMutedChanged(muted: boolean) {
  if (this._video && this._video.muted != muted) {
    this._video.muted = muted

    if (!muted) {
      this.mutedOverlay = false  // Hide "click to unmute" overlay
    }
  }
}
```

**Bi-directional Sync** (`video.vue:505-508`):
```typescript
this._video.addEventListener('volumechange', () => {
  this.$accessor.video.setMuted(this._video.muted)
  this.$accessor.video.setVolume(this._video.volume * 100)
})
```

---

## 8. State Management (Vuex → SolidJS Translation)

### 8.1 Remote Control State (`store/remote.ts`)

**Vuex State**:
```typescript
export const state = () => ({
  id: '',                      // Current controller's ID
  clipboard: '',               // Clipboard content
  locked: false,               // Remote locked by user
  implicitHosting: true,       // Auto-request control on interaction
  fileTransfer: true,          // File transfer enabled
  keyboardModifierState: -1,   // Caps/Num/Scroll lock state
})
```

**Vuex Getters** (computed values):
```typescript
export const getters = getterTree(state, {
  controlling: (state, getters, root) => {
    return root.user.id === state.id  // Am I the controller?
  },

  hosting: (state, getters, root) => {
    return root.user.id === state.id || state.implicitHosting  // Am I hosting?
  },

  hosted: (state) => {
    return state.id !== '' || state.implicitHosting  // Is anyone hosting?
  },

  host: (state, getters, root) => {
    return root.user.members[state.id] || (state.implicitHosting && root.user.id) || null
  },
})
```

**SolidJS Translation**:
```typescript
import { createStore } from 'solid-js/store'
import { createMemo } from 'solid-js'

export const createRemoteStore = (getUserId: () => string, getMembers: () => Record<string, Member>) => {
  const [remote, setRemote] = createStore({
    id: '',
    clipboard: '',
    locked: false,
    implicitHosting: true,
    fileTransfer: true,
    keyboardModifierState: -1,
  })

  // Computed values
  const controlling = createMemo(() => getUserId() === remote.id)
  const hosting = createMemo(() => getUserId() === remote.id || remote.implicitHosting)
  const hosted = createMemo(() => remote.id !== '' || remote.implicitHosting)
  const host = createMemo(() =>
    getMembers()[remote.id] || (remote.implicitHosting && getUserId()) || null
  )

  // Actions
  const setHost = (host: string | Member) => {
    setRemote('id', typeof host === 'string' ? host : host.id)
  }

  const setClipboard = (clipboard: string) => {
    setRemote('clipboard', clipboard)
  }

  const setKeyboardModifierState = ({ capsLock, numLock, scrollLock }: ModifierState) => {
    setRemote('keyboardModifierState',
      Number(capsLock) + 2 * Number(numLock) + 4 * Number(scrollLock)
    )
  }

  const reset = () => {
    setRemote({
      id: '',
      clipboard: '',
      locked: false,
    })
  }

  return {
    remote,
    setRemote,
    controlling,
    hosting,
    hosted,
    host,
    setHost,
    setClipboard,
    setKeyboardModifierState,
    reset,
  }
}
```

**Vuex Actions** (business logic with side effects):
```typescript
export const actions = actionTree(
  { state, getters, mutations },
  {
    toggle({ getters }) {
      if (!accessor.connected) return

      if (!getters.hosting) {
        $client.sendMessage(EVENT.CONTROL.REQUEST)
      } else {
        $client.sendMessage(EVENT.CONTROL.RELEASE)
      }
    },

    request({ getters }) {
      if (!accessor.connected || getters.controlling) return
      $client.sendMessage(EVENT.CONTROL.REQUEST)
    },

    release({ getters }) {
      if (!accessor.connected || !getters.hosting) return
      $client.sendMessage(EVENT.CONTROL.RELEASE)
    },

    sendClipboard({ getters }, clipboard: string) {
      if (!accessor.connected || !getters.hosting) return
      $client.sendMessage(EVENT.CONTROL.CLIPBOARD, { text: clipboard })
    },

    changeKeyboard({ getters }) {
      if (!accessor.connected || !getters.hosting) return
      $client.sendMessage(EVENT.CONTROL.KEYBOARD, {
        layout: accessor.settings.keyboard_layout
      })
    },

    syncKeyboardModifierState({ state }, { capsLock, numLock, scrollLock }) {
      const newState = Number(capsLock) + 2 * Number(numLock) + 4 * Number(scrollLock)
      if (state.keyboardModifierState === newState) return

      accessor.remote.setKeyboardModifierState({ capsLock, numLock, scrollLock })
      $client.sendMessage(EVENT.CONTROL.KEYBOARD, { capsLock, numLock, scrollLock })
    },
  },
)
```

**SolidJS Translation**:
```typescript
// Actions stay as functions, access client and stores
const toggle = () => {
  if (!connected()) return

  if (!hosting()) {
    client.sendMessage(EVENT.CONTROL.REQUEST)
  } else {
    client.sendMessage(EVENT.CONTROL.RELEASE)
  }
}

const request = () => {
  if (!connected() || controlling()) return
  client.sendMessage(EVENT.CONTROL.REQUEST)
}

const release = () => {
  if (!connected() || !hosting()) return
  client.sendMessage(EVENT.CONTROL.RELEASE)
}

const sendClipboard = (clipboard: string) => {
  if (!connected() || !hosting()) return
  client.sendMessage(EVENT.CONTROL.CLIPBOARD, { text: clipboard })
}

// etc.
```

### 8.2 Video State (`store/video.ts`)

**Vuex State**:
```typescript
export const state = () => ({
  index: -1,                              // Active stream index
  tracks: [] as MediaStreamTrack[],       // Video tracks
  streams: [] as MediaStream[],           // Media streams
  configurations: [] as ScreenResolution[], // Available resolutions
  width: 1280,
  height: 720,
  rate: 30,                               // Frame rate
  horizontal: 16,                         // Aspect ratio
  vertical: 9,
  volume: get<number>('volume', 100),     // From localStorage
  muted: get<boolean>('muted', false),    // From localStorage
  playing: false,
  playable: false,
})
```

**Vuex Getters**:
```typescript
export const getters = getterTree(state, {
  stream: (state) => state.streams[state.index],
  track: (state) => state.tracks[state.index],
  resolution: (state) => ({ w: state.width, h: state.height }),
})
```

**SolidJS Translation**:
```typescript
import { createStore } from 'solid-js/store'
import { createMemo } from 'solid-js'

export const createVideoStore = () => {
  const [video, setVideo] = createStore({
    index: -1,
    tracks: [] as MediaStreamTrack[],
    streams: [] as MediaStream[],
    configurations: [] as ScreenResolution[],
    width: 1280,
    height: 720,
    rate: 30,
    horizontal: 16,
    vertical: 9,
    volume: getLocalStorage<number>('volume', 100),
    muted: getLocalStorage<boolean>('muted', false),
    playing: false,
    playable: false,
  })

  // Computed values
  const stream = createMemo(() => video.streams[video.index])
  const track = createMemo(() => video.tracks[video.index])
  const resolution = createMemo(() => ({ w: video.width, h: video.height }))

  // Mutations
  const play = () => {
    if (video.playable) {
      setVideo('playing', true)
    }
  }

  const pause = () => {
    if (video.playable) {
      setVideo('playing', false)
    }
  }

  const setMuted = (muted: boolean) => {
    setVideo('muted', muted)
    setLocalStorage('muted', muted)
  }

  const setVolume = (volume: number) => {
    setVideo('volume', volume)
    setLocalStorage('volume', volume)
  }

  const setResolution = ({ width, height, rate }: ResolutionUpdate) => {
    setVideo({ width, height, rate })

    // Calculate aspect ratio (GCD algorithm)
    if ((height === 0 && width === 0) || (height === 0 && width !== 0) || (height !== 0 && width === 0)) {
      return
    }

    if (height === width) {
      setVideo({ horizontal: 1, vertical: 1 })
      return
    }

    let dividend = width
    let divisor = height
    let gcd = -1

    if (height > width) {
      dividend = height
      divisor = width
    }

    while (gcd === -1) {
      const remainder = dividend % divisor
      if (remainder === 0) {
        gcd = divisor
      } else {
        dividend = divisor
        divisor = remainder
      }
    }

    setVideo({
      horizontal: width / gcd,
      vertical: height / gcd,
    })
  }

  const addTrack = ([track, stream]: [MediaStreamTrack, MediaStream]) => {
    setVideo('tracks', [...video.tracks, track])
    setVideo('streams', [...video.streams, stream])
  }

  const reset = () => {
    setVideo({
      index: -1,
      tracks: [],
      streams: [],
      configurations: [],
      width: 1280,
      height: 720,
      rate: 30,
      horizontal: 16,
      vertical: 9,
      playing: false,
      playable: false,
    })
  }

  return {
    video,
    setVideo,
    stream,
    track,
    resolution,
    play,
    pause,
    setMuted,
    setVolume,
    setResolution,
    addTrack,
    reset,
  }
}
```

### 8.3 Connection State

**Vuex** (part of root store):
```typescript
// In root store
state: {
  connected: false,
  connecting: false,
  locked: {},
}
```

**SolidJS Translation**:
```typescript
import { createStore } from 'solid-js/store'

export const createConnectionStore = () => {
  const [connection, setConnection] = createStore({
    connected: false,
    connecting: false,
    locked: {} as Record<string, string>,
  })

  const setConnected = (connected: boolean) => {
    setConnection('connected', connected)
    if (connected) {
      setConnection('connecting', false)
    }
  }

  const setConnecting = () => {
    setConnection('connecting', true)
  }

  const setLocked = (resource: string) => {
    setConnection('locked', resource, true)
  }

  const setUnlocked = (resource: string) => {
    setConnection('locked', resource, false)
  }

  return {
    connection,
    setConnection,
    setConnected,
    setConnecting,
    setLocked,
    setUnlocked,
  }
}
```

---

## 9. NekoClient Event Handlers

The `NekoClient` class (`src/neko/index.ts`) extends `BaseClient` and implements **59 event handlers** organized by category.

### 9.1 Internal Events (5)

These are called by BaseClient lifecycle:

**RECONNECTING** (`index.ts:77-85`):
```typescript
protected [EVENT.RECONNECTING]() {
  this.$vue.$notify({
    group: 'neko',
    type: 'warning',
    title: this.$vue.$t('connection.reconnecting') as string,
    duration: 5000,
    speed: 1000,
  })
}
```

**CONNECTING** (`index.ts:87-89`):
```typescript
protected [EVENT.CONNECTING]() {
  this.$accessor.setConnnecting()
}
```

**CONNECTED** (`index.ts:91-107`):
```typescript
protected [EVENT.CONNECTED]() {
  this.$accessor.user.setMember(this.id)  // Store our ID
  this.$accessor.setConnected(true)

  this.$vue.$notify({
    group: 'neko',
    clean: true,  // Clear previous notifications
  })

  this.$vue.$notify({
    group: 'neko',
    type: 'success',
    title: this.$vue.$t('connection.connected') as string,
    duration: 5000,
    speed: 1000,
  })
}
```

**DISCONNECTED** (`index.ts:109-120`):
```typescript
protected [EVENT.DISCONNECTED](reason?: Error) {
  this.cleanup()  // Reset all stores

  this.$vue.$notify({
    group: 'neko',
    type: 'error',
    title: this.$vue.$t('connection.disconnected') as string,
    text: reason ? reason.message : undefined,
    duration: 5000,
    speed: 1000,
  })
}
```

**TRACK** (`index.ts:122-130`):
```typescript
protected [EVENT.TRACK](event: RTCTrackEvent) {
  const { track, streams } = event
  if (track.kind === 'audio') {
    return  // Ignore audio tracks
  }

  this.$accessor.video.addTrack([track, streams[0]])
  this.$accessor.video.setStream(0)
}
```

### 9.2 System Events (3)

**system/init** (`index.ts:137-153`):
```typescript
protected [EVENT.SYSTEM.INIT]({
  implicit_hosting,
  locks,
  file_transfer,
  heartbeat_interval
}: SystemInitPayload) {
  this.$accessor.remote.setImplicitHosting(implicit_hosting)
  this.$accessor.remote.setFileTransfer(file_transfer)

  // Set initial locks
  for (const resource in locks) {
    this[EVENT.ADMIN.LOCK]({
      event: EVENT.ADMIN.LOCK,
      resource: resource as AdminLockResource,
      id: locks[resource],
    })
  }

  // Set up heartbeat
  if (heartbeat_interval > 0) {
    if (this._ws_heartbeat) clearInterval(this._ws_heartbeat)
    this._ws_heartbeat = window.setInterval(
      () => this.sendMessage(EVENT.CLIENT.HEARTBEAT),
      heartbeat_interval * 1000
    )
  }
}
```

**system/disconnect** (`index.ts:155-169`):
```typescript
protected [EVENT.SYSTEM.DISCONNECT]({ message }: SystemMessagePayload) {
  if (message == 'kicked') {
    this.$accessor.logout()
    message = this.$vue.$t('connection.kicked') as string
  }

  this.onDisconnected(new Error(message))

  this.$vue.$swal({
    title: this.$vue.$t('connection.disconnected'),
    text: message,
    icon: 'error',
    confirmButtonText: this.$vue.$t('connection.button_confirm') as string,
  })
}
```

**system/error** (`index.ts:171-178`):
```typescript
protected [EVENT.SYSTEM.ERROR]({ title, message }: SystemMessagePayload) {
  this.$vue.$swal({
    title,
    text: message,
    icon: 'error',
    confirmButtonText: this.$vue.$t('connection.button_confirm') as string,
  })
}
```

### 9.3 Member Events (3)

**member/list** (`index.ts:183-191`):
```typescript
protected [EVENT.MEMBER.LIST]({ members }: MemberListPayload) {
  this.$accessor.user.setMembers(members)
  this.$accessor.chat.newMessage({
    id: this.id,
    content: this.$vue.$t('notifications.connected', { name: '' }) as string,
    type: 'event',
    created: new Date(),
  })
}
```

**member/connected** (`index.ts:193-204`):
```typescript
protected [EVENT.MEMBER.CONNECTED](member: MemberPayload) {
  this.$accessor.user.addMember(member)

  if (member.id !== this.id) {
    this.$accessor.chat.newMessage({
      id: member.id,
      content: this.$vue.$t('notifications.connected', { name: '' }) as string,
      type: 'event',
      created: new Date(),
    })
  }
}
```

**member/disconnected** (`index.ts:206-220`):
```typescript
protected [EVENT.MEMBER.DISCONNECTED]({ id }: MemberDisconnectPayload) {
  const member = this.member(id)
  if (!member) return

  this.$accessor.chat.newMessage({
    id: member.id,
    content: this.$vue.$t('notifications.disconnected', { name: '' }) as string,
    type: 'event',
    created: new Date(),
  })

  this.$accessor.user.delMember(id)
}
```

### 9.4 Control Events (6)

**control/locked** - User took control (`index.ts:225-252`)
**control/release** - User released control (`index.ts:254-279`)
**control/request** - User has control (notification) (`index.ts:281-295`)
**control/requesting** - User is requesting control (`index.ts:297-310`)
**control/give** - Host gave control to user (`index.ts:312-329`)
**control/clipboard** - Clipboard sync (`index.ts:331-333`)

### 9.5 SolidJS Translation Pattern

**Vuex Event Handler**:
```typescript
protected [EVENT.CONTROL.LOCKED]({ id }: ControlPayload) {
  this.$accessor.remote.setHost(id)
  this.$accessor.remote.changeKeyboard()

  const member = this.member(id)
  if (!member) return

  this.$accessor.chat.newMessage({
    id: member.id,
    content: 'User took control',
    type: 'event',
    created: new Date(),
  })
}
```

**SolidJS Event Handler**:
```typescript
// In NekoClient class
protected [EVENT.CONTROL.LOCKED]({ id }: ControlPayload) {
  remoteStore.setHost(id)
  remoteActions.changeKeyboard()

  const member = userStore.members[id]
  if (!member) return

  chatStore.addMessage({
    id: member.id,
    content: 'User took control',
    type: 'event',
    created: new Date(),
  })
}
```

---

## 10. Component Architecture

### 10.1 Video Component Structure

The main video component (`src/components/video.vue`) is **668 lines** and contains:

**Template** (79 lines):
- `<video>` element for media playback
- Transparent `<textarea>` overlay for input capture
- Emote animations layer
- Player overlay for play/unmute prompts
- Video controls (top/bottom menus)
- Resolution picker modal
- Clipboard modal

**Script** (589 lines):
- 43 computed properties (getters from stores)
- 10 watchers (reactive updates)
- Input handlers (keyboard, mouse, scroll, touch)
- Video lifecycle handlers
- Control request/release logic
- Clipboard sync
- Fullscreen/PiP support

### 10.2 SolidJS Component Translation

**Vue Component Pattern**:
```vue
<template>
  <div class="video">
    <video ref="video" />
    <textarea ref="overlay" :style="{ pointerEvents: hosting ? 'auto' : 'none' }" />
  </div>
</template>

<script lang="ts">
export default class extends Vue {
  @Ref('video') readonly _video!: HTMLVideoElement
  @Ref('overlay') readonly _overlay!: HTMLTextAreaElement

  get hosting() {
    return this.$accessor.remote.hosting
  }

  @Watch('stream')
  onStreamChanged(stream?: MediaStream) {
    if (this._video && stream) {
      this._video.srcObject = stream
    }
  }
}
</script>
```

**SolidJS Component Pattern**:
```tsx
import { Component, createEffect, Show } from 'solid-js'
import { useRemoteStore } from '~/stores/remote'
import { useVideoStore } from '~/stores/video'

export const NekoPlayer: Component = () => {
  let videoRef: HTMLVideoElement | undefined
  let overlayRef: HTMLTextAreaElement | undefined

  const { hosting } = useRemoteStore()
  const { stream } = useVideoStore()

  // Watch stream changes
  createEffect(() => {
    const currentStream = stream()
    if (videoRef && currentStream) {
      videoRef.srcObject = currentStream
    }
  })

  return (
    <div class="video">
      <video ref={videoRef} />
      <textarea
        ref={overlayRef}
        style={{ 'pointer-events': hosting() ? 'auto' : 'none' }}
      />
    </div>
  )
}
```

**Key Translation Patterns**:
- `@Ref` → `let ref` + `ref={ref}`
- Computed properties → `createMemo()` or store getters
- `@Watch` → `createEffect()`
- `this.$accessor.store.prop` → `useStore().prop`
- Vue lifecycle hooks:
  - `mounted()` → `onMount()`
  - `beforeDestroy()` → `onCleanup()`
- Event handlers stay the same: `onClick={handler}`

---

## 11. Critical Implementation Details

### 11.1 Guacamole Keyboard Integration

**Source File**: `src/utils/guacamole-keyboard.ts`

The Neko client uses a **modified version of Guacamole Keyboard**. This library:

1. **Translates browser keyboard events to X11 keysyms**
2. **Handles international keyboards**
3. **Provides proper key repeat handling**
4. **Works cross-browser**

**Usage in SolidJS**:
```typescript
import GuacamoleKeyboard from './utils/guacamole-keyboard'

const keyboard = GuacamoleKeyboard()

keyboard.onkeydown = (key: number) => {
  if (!hosting() || locked()) {
    return true  // Don't capture
  }

  client.sendData('keydown', { key: keyMap(key) })
  return false  // Captured
}

keyboard.onkeyup = (key: number) => {
  if (!hosting() || locked()) {
    return
  }

  client.sendData('keyup', { key: keyMap(key) })
}

onMount(() => {
  keyboard.listenTo(overlayRef!)
})

onCleanup(() => {
  // Guacamole doesn't provide destroy, just remove listeners
  keyboard.onkeydown = null
  keyboard.onkeyup = null
})
```

### 11.2 Resolution Scaling Algorithm

**Critical for accurate mouse positioning**:

```typescript
const sendMousePos = (e: MouseEvent) => {
  const { w, h } = resolution()  // Remote resolution (e.g., 1920x1080)
  const rect = overlayRef!.getBoundingClientRect()  // Overlay size (e.g., 960x540)

  client.sendData('mousemove', {
    x: Math.round((w / rect.width) * (e.clientX - rect.left)),
    y: Math.round((h / rect.height) * (e.clientY - rect.top)),
  })
}
```

**Example**:
- Remote resolution: 1920x1080
- Overlay size: 960x540 (50% scale)
- Click at (480, 270) in overlay
- Sent as (960, 540) to remote

### 11.3 Scroll Throttling

**Without throttling**, high-resolution trackpads generate hundreds of events per second.

```typescript
let wheelThrottle = false

const onWheel = (e: WheelEvent) => {
  if (!hosting() || locked()) return

  // Process scroll delta...

  sendMousePos(e)

  if (!wheelThrottle) {
    wheelThrottle = true
    client.sendData('wheel', { x, y })

    setTimeout(() => {
      wheelThrottle = false
    }, 100)  // 100ms = 10 events/sec max
  }
}
```

### 11.4 ICE Candidate Buffering

**Problem**: Remote ICE candidates may arrive before peer connection is created.

**Solution** (`base.ts:367-375`):
```typescript
if (event === EVENT.SIGNAL.CANDIDATE) {
  const { data } = payload as SignalCandidatePayload
  const candidate: RTCIceCandidate = JSON.parse(data)

  if (this._peer) {
    this._peer.addIceCandidate(candidate)  // Add immediately
  } else {
    this._candidates.push(candidate)  // Buffer for later
  }
  return
}
```

**Applied when peer is ready** (`base.ts:308-311`):
```typescript
await this._peer.setRemoteDescription({ type: 'offer', sdp })

for (const candidate of this._candidates) {
  await this._peer.addIceCandidate(candidate)
}
this._candidates = []
```

### 11.5 Stereo Audio Enhancement

**Chromium-specific fix** (`base.ts:316-317`):

```typescript
// Add stereo=1 to answer sdp to enable stereo audio for chromium
d.sdp = d.sdp?.replace(/(stereo=1;)?useinbandfec=1/, 'useinbandfec=1;stereo=1')
```

Without this, Chromium defaults to mono audio even if server sends stereo.

### 11.6 Touch Device Detection

**Reliable touch detection** (`video.vue:375-383`):

```typescript
get is_touch_device() {
  return (
    // Detect if the device has touch support
    ('ontouchstart' in window || navigator.maxTouchPoints > 0) &&
    // The primary input mechanism includes a pointing device of
    // limited accuracy, such as a finger on a touchscreen.
    window.matchMedia('(pointer: coarse)').matches
  )
}
```

**Why both checks?**:
- `ontouchstart` alone triggers on laptops with touchscreens
- `(pointer: coarse)` ensures touch is the **primary** input

### 11.7 Clipboard API Detection

**Different browsers, different capabilities** (`video.vue:335-349`):

```typescript
get clipboard_read_available() {
  return (
    'clipboard' in navigator &&
    typeof navigator.clipboard.readText === 'function' &&
    // Firefox 122+ incorrectly reports that it can read the clipboard
    // but it can't - instead it hangs when reading clipboard, until
    // user clicks on the page and the click itself is not handled by
    // the page at all, also the clipboard reads always fail with
    // "Clipboard read operation is not allowed."
    navigator.userAgent.indexOf('Firefox') == -1
  )
}

get clipboard_write_available() {
  return 'clipboard' in navigator && typeof navigator.clipboard.writeText === 'function'
}
```

**Clipboard Read** (`video.vue:670-682`):
```typescript
async syncClipboard() {
  if (this.clipboard_read_available && window.document.hasFocus()) {
    try {
      const text = await navigator.clipboard.readText()
      if (this.clipboard !== text) {
        this.$accessor.remote.setClipboard(text)
        this.$accessor.remote.sendClipboard(text)
      }
    } catch (err: any) {
      this.$log.error(err)
    }
  }
}
```

**Clipboard Write** (`video.vue:460-470`):
```typescript
@Watch('clipboard')
async onClipboardChanged(clipboard: string) {
  if (this.clipboard_write_available) {
    try {
      await navigator.clipboard.writeText(clipboard)
      this.$accessor.remote.setClipboard(clipboard)
    } catch (err: any) {
      this.$log.error(err)
    }
  }
}
```

---

## 12. Dependencies

### 12.1 Current Dependencies (Vue)

**Core**:
- `vue` ^2.7.13 - UI framework
- `vuex` ^3.5.1 - State management
- `typed-vuex` ^0.1.21 - Type-safe Vuex
- `vue-class-component` ^7.2.6 - Class-style components
- `vue-property-decorator` ^9.1.2 - Decorator syntax

**Libraries**:
- `eventemitter3` ^4.0.7 - Event emitter (used by BaseClient)
- `axios` ^1.2.3 - HTTP client
- `sweetalert2` 11.4.8 - Alert dialogs
- `vue-notification` ^1.3.20 - Toast notifications
- `v-tooltip` ^2.0.3 - Tooltips
- `resize-observer-polyfill` ^1.5.1 - Resize detection
- `simple-markdown` ^0.7.2 - Markdown rendering
- `date-fns` ^2.29.3 - Date formatting
- `animejs` ^3.2.0 - Animations (for emotes)
- `@fortawesome/fontawesome-free` ^6.2.0 - Icons

**Guacamole Keyboard**:
- Custom file: `src/utils/guacamole-keyboard.ts`
- No external dependency, pure TypeScript

### 12.2 SolidJS Dependencies

**Minimal Set for Puppetshow**:

```json
{
  "dependencies": {
    "solid-js": "^1.8.0",
    "eventemitter3": "^5.0.1",
    "@solidjs/router": "^0.13.0"
  },
  "devDependencies": {
    "typescript": "^5.3.0",
    "vite": "^5.0.0",
    "vite-plugin-solid": "^2.9.0"
  }
}
```

**Optional Enhancements**:
- `@kobalte/core` - Accessible UI primitives (tooltips, dialogs)
- `solid-toast` - Toast notifications
- `@solid-primitives/resize-observer` - Resize detection
- `clsx` - Class name utilities

**Keep from Original**:
- `eventemitter3` - Works perfectly with SolidJS
- Guacamole Keyboard - Pure JS, framework-agnostic

**Not Needed**:
- Vue ecosystem packages
- Vuex
- axios (use native `fetch`)

---

## 13. File Size Analysis

**Core Client Library** (reusable across any framework):
- `base.ts` - 446 lines (WebRTC/WebSocket foundation)
- `index.ts` - 600 lines (Business logic + event handlers)
- `data.ts` - 7 lines (OPCODE constants)
- `events.ts` - 124 lines (Event constants)
- `messages.ts` - ~200 lines (TypeScript interfaces)
- `types.ts` - ~100 lines (TypeScript interfaces)
- `guacamole-keyboard.ts` - ~800 lines (Keyboard handler)

**Total Core**: ~2,277 lines (framework-agnostic)

**SolidJS Components** (estimated):
- `NekoPlayer.tsx` - ~400 lines (main player)
- `VideoOverlay.tsx` - ~200 lines (input handling)
- `Controls.tsx` - ~150 lines (control UI)
- `ControlBar.tsx` - ~100 lines (bottom bar)

**Total Components**: ~850 lines

**SolidJS Stores**:
- `video.ts` - ~200 lines
- `remote.ts` - ~180 lines
- `connection.ts` - ~80 lines
- `settings.ts` - ~150 lines

**Total Stores**: ~610 lines

**Grand Total**: ~3,737 lines (vs. Vue client's ~8,000+ lines)

---

## 14. Implementation Roadmap

### Phase 1: Core Client Library (Framework-Agnostic)

**Files to Port** (copy almost as-is):
1. ✅ `src/neko/data.ts` → `lib/protocol/opcodes.ts`
2. ✅ `src/neko/events.ts` → `lib/protocol/events.ts`
3. ✅ `src/neko/messages.ts` → `lib/protocol/messages.ts`
4. ✅ `src/neko/types.ts` → `lib/types.ts`
5. ✅ `src/utils/guacamole-keyboard.ts` → `lib/utils/guacamole-keyboard.ts`

**Files to Adapt**:
6. ⚠️ `src/neko/base.ts` → `lib/client/BaseClient.ts`
   - Remove Vue dependencies
   - Keep EventEmitter3
   - Pure WebRTC/WebSocket logic

7. ⚠️ `src/neko/index.ts` → `lib/client/NekoClient.ts`
   - Remove `this.$vue`, `this.$accessor`
   - Accept callbacks or store references in constructor
   - Event handlers call callbacks instead of Vuex mutations

### Phase 2: SolidJS State Management

**Create Stores**:
1. `src/stores/video.ts` - Video stream state
2. `src/stores/remote.ts` - Control/hosting state
3. `src/stores/connection.ts` - Connection status
4. `src/stores/settings.ts` - User preferences
5. `src/stores/index.ts` - Store composition

**Translation Pattern**:
```typescript
// Vuex getter
get hosting() {
  return this.$accessor.remote.hosting
}

// SolidJS
const { hosting } = useRemoteStore()
// In JSX: {hosting() && <...>}
```

### Phase 3: SolidJS Components

**Main Components**:
1. `NekoPlayer.tsx` - Main container
   - Video element
   - Overlay
   - Emotes layer
   - Overlays (play/unmute)

2. `VideoOverlay.tsx` - Input capture
   - Transparent textarea
   - Mouse/keyboard/touch handlers
   - Position scaling

3. `Controls.tsx` - UI controls
   - Fullscreen button
   - Resolution picker
   - Control request/release
   - Volume/mute

4. `ControlBar.tsx` - Bottom controls
   - Picture-in-Picture
   - Clipboard
   - Mobile keyboard

**Component Composition**:
```tsx
<NekoPlayer>
  <Video ref={videoRef} />
  <VideoOverlay
    hosting={hosting()}
    locked={locked()}
    onMouseMove={onMouseMove}
    onMouseDown={onMouseDown}
    // ... all handlers
  />
  <EmotesLayer emotes={emotes()} />
  <Show when={!playing() && playable()}>
    <PlayOverlay onClick={playAndUnmute} />
  </Show>
  <Show when={muted()}>
    <MuteOverlay onClick={unmute} />
  </Show>
  <Controls
    hosting={hosting()}
    admin={admin()}
    fullscreen={fullscreen()}
    onRequestControl={requestControl}
    onReleaseControl={releaseControl}
  />
</NekoPlayer>
```

### Phase 4: Integration

**Client Initialization**:
```typescript
import { NekoClient } from './lib/client/NekoClient'
import { useVideoStore } from './stores/video'
import { useRemoteStore } from './stores/remote'
// ... other stores

export const useNekoClient = () => {
  const videoStore = useVideoStore()
  const remoteStore = useRemoteStore()
  const connectionStore = useConnectionStore()

  const client = new NekoClient({
    onTrack: (track, stream) => {
      videoStore.addTrack(track, stream)
      videoStore.setStream(0)
    },
    onConnected: () => {
      connectionStore.setConnected(true)
    },
    onDisconnected: (reason) => {
      connectionStore.setConnected(false)
      videoStore.reset()
      remoteStore.reset()
    },
    onControlLocked: (id) => {
      remoteStore.setHost(id)
    },
    onControlRelease: () => {
      remoteStore.reset()
    },
    // ... all other event handlers
  })

  return client
}
```

### Phase 5: Testing

**Test Checklist**:
- [ ] WebSocket connection
- [ ] WebRTC peer connection
- [ ] ICE candidate exchange
- [ ] Video stream reception
- [ ] Audio playback
- [ ] Mouse move/click
- [ ] Keyboard input
- [ ] Scroll wheel
- [ ] Touch events
- [ ] Control request/release
- [ ] Clipboard sync
- [ ] Resolution changes
- [ ] Reconnection handling
- [ ] Multiple users
- [ ] Implicit hosting
- [ ] Fullscreen
- [ ] Picture-in-Picture

---

## 15. Key Differences: Vue vs SolidJS

### 15.1 Reactivity Model

**Vue 2 (Options API + Decorators)**:
```typescript
export default class extends Vue {
  private focused = false

  get hosting() {
    return this.$accessor.remote.hosting
  }

  @Watch('hosting')
  onHostingChanged(hosting: boolean) {
    console.log('Hosting changed:', hosting)
  }
}
```

**SolidJS**:
```typescript
export const Component = () => {
  const [focused, setFocused] = createSignal(false)
  const { hosting } = useRemoteStore()

  createEffect(() => {
    console.log('Hosting changed:', hosting())
  })

  return <div>...</div>
}
```

**Key Differences**:
1. Vue uses class properties, SolidJS uses signals
2. Vue watchers are decorators, SolidJS uses `createEffect`
3. Vue getters auto-track, SolidJS requires explicit `()`
4. SolidJS is more explicit about dependencies

### 15.2 Refs

**Vue**:
```typescript
@Ref('video') readonly _video!: HTMLVideoElement
```

**SolidJS**:
```typescript
let videoRef: HTMLVideoElement | undefined

// In JSX:
<video ref={videoRef} />
```

### 15.3 Lifecycle

**Vue**:
```typescript
mounted() {
  // Setup
}

beforeDestroy() {
  // Cleanup
}
```

**SolidJS**:
```typescript
onMount(() => {
  // Setup
})

onCleanup(() => {
  // Cleanup
})
```

### 15.4 Conditional Rendering

**Vue**:
```vue
<div v-if="playing && !muted">...</div>
```

**SolidJS**:
```tsx
<Show when={playing() && !muted()}>
  <div>...</div>
</Show>
```

### 15.5 Event Handlers

**Vue**:
```vue
<textarea @click.stop.prevent="onClick" />
```

**SolidJS**:
```tsx
<textarea onClick={(e) => { e.stopPropagation(); e.preventDefault(); onClick() }} />
```

Or create a helper:
```typescript
const stopPrevent = (handler: (e: Event) => void) => (e: Event) => {
  e.stopPropagation()
  e.preventDefault()
  handler(e)
}

<textarea onClick={stopPrevent(onClick)} />
```

---

## 16. Conclusion

### 16.1 Summary

The Neko client is a **sophisticated WebRTC-based remote desktop viewer** with:

**Core Features**:
- Full keyboard/mouse/touch input
- WebRTC video/audio streaming
- Binary data channel for low-latency input
- Multi-user control system
- Implicit hosting (auto-request control)
- Clipboard sync
- Resolution management
- Reconnection handling

**Architecture**:
- Clean separation: BaseClient (WebRTC) → NekoClient (Business Logic) → UI Components
- Event-driven: 59+ event handlers
- State management: 8 Vuex modules → 4-5 SolidJS stores
- Binary protocol: 4 opcodes for input events
- WebSocket protocol: 10 event categories

**Code Quality**:
- Well-typed TypeScript
- Comprehensive error handling
- Browser compatibility checks
- Performance optimizations (throttling, buffering)
- Accessibility features

### 16.2 Advantages of SolidJS Port

1. **Smaller Bundle**: ~40% less code without Vue overhead
2. **Better Performance**: Fine-grained reactivity, no virtual DOM
3. **Simpler State**: No Vuex boilerplate, just stores and signals
4. **TypeScript First**: Better type inference
5. **Modern**: Uses latest Web APIs and patterns

### 16.3 Implementation Estimate

**Total Effort**: ~40-60 hours

**Breakdown**:
- Phase 1 (Core Library): 8-12 hours
- Phase 2 (Stores): 6-8 hours
- Phase 3 (Components): 16-24 hours
- Phase 4 (Integration): 4-6 hours
- Phase 5 (Testing): 6-10 hours

**Timeline**: 1-2 weeks for single developer

### 16.4 Next Steps

1. ✅ **Documentation Complete**
2. 🔄 **Set up SolidJS project structure**
3. 🔄 **Port core client library**
4. 🔄 **Create SolidJS stores**
5. 🔄 **Build components**
6. 🔄 **Test and integrate**

---

## Appendix A: Quick Reference

### Event Names

**Control**:
- `control/locked` - User took control
- `control/release` - User released control
- `control/request` - Request control
- `control/give` - Give control to user
- `control/clipboard` - Clipboard sync
- `control/keyboard` - Keyboard state sync

**Signal (WebRTC)**:
- `signal/provide` - Initial offer from server
- `signal/offer` - SDP offer
- `signal/answer` - SDP answer
- `signal/candidate` - ICE candidate

**System**:
- `system/init` - Server configuration
- `system/disconnect` - Disconnecting
- `system/error` - Error message

### Binary Opcodes

```typescript
OPCODE.MOVE = 0x01       // Mouse move (7 bytes)
OPCODE.SCROLL = 0x02     // Mouse scroll (7 bytes)
OPCODE.KEY_DOWN = 0x03   // Key/button down (11 bytes)
OPCODE.KEY_UP = 0x04     // Key/button up (11 bytes)
```

### Important Constants

```typescript
WHEEL_LINE_HEIGHT = 19          // Scroll line height in pixels
SCROLL_THROTTLE = 100           // Scroll throttle in ms
CONNECTION_TIMEOUT = 15000      // Initial connection timeout in ms
```

### Key Methods

**BaseClient**:
- `connect(url, password, displayname)` - Connect to server
- `disconnect()` - Disconnect from server
- `sendData(event, data)` - Send binary input data
- `sendMessage(event, payload?)` - Send WebSocket message
- `createPeer(lite, servers)` - Create RTCPeerConnection
- `setRemoteOffer(sdp)` - Set remote SDP offer
- `setRemoteAnswer(sdp)` - Set remote SDP answer

**NekoClient**:
- `init(vue)` - Initialize with Vue instance
- `login(password, displayname)` - Connect to server
- `logout()` - Disconnect and cleanup

### Store Structure

**video**:
```typescript
{
  streams: MediaStream[]
  tracks: MediaStreamTrack[]
  width: number
  height: number
  volume: number
  muted: boolean
  playing: boolean
  playable: boolean
}
```

**remote**:
```typescript
{
  id: string              // Controller ID
  clipboard: string       // Clipboard content
  locked: boolean         // Remote locked
  implicitHosting: boolean // Auto-request control
}
```

**connection**:
```typescript
{
  connected: boolean
  connecting: boolean
  locked: Record<string, boolean>
}
```

---

## Appendix B: Binary Protocol Examples

### Mouse Move (7 bytes)

```
Byte 0: 0x01 (OPCODE.MOVE)
Byte 1-2: 0x04 0x00 (length = 4, little-endian)
Byte 3-4: X coordinate (little-endian uint16)
Byte 5-6: Y coordinate (little-endian uint16)
```

**Example**: Move to (1920, 1080)
```
01 04 00 80 07 38 04
```

### Mouse Scroll (7 bytes)

```
Byte 0: 0x02 (OPCODE.SCROLL)
Byte 1-2: 0x04 0x00 (length = 4)
Byte 3-4: X delta (little-endian int16)
Byte 5-6: Y delta (little-endian int16)
```

**Example**: Scroll down 100 pixels
```
02 04 00 00 00 64 00
```

### Key Down (11 bytes)

```
Byte 0: 0x03 (OPCODE.KEY_DOWN)
Byte 1-2: 0x08 0x00 (length = 8)
Byte 3-10: Key code (little-endian uint64)
```

**Example**: Press 'A' (XK keysym 0x61)
```
03 08 00 61 00 00 00 00 00 00 00
```

### Mouse Button Down (11 bytes)

```
Byte 0: 0x03 (OPCODE.KEY_DOWN)
Byte 1-2: 0x08 0x00 (length = 8)
Byte 3-10: Button code (little-endian uint64)
```

**Example**: Left click (button 1)
```
03 08 00 01 00 00 00 00 00 00 00
```

---

**End of Documentation**

This document provides all necessary information to reimplement the Neko client in SolidJS. The core WebRTC/WebSocket logic can be ported almost as-is, while the UI layer will be completely rewritten using SolidJS patterns.
