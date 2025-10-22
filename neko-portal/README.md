# Neko Portal

A SolidJS WebRTC remote desktop client for Neko server with multi-browser dashboard support.

## Features

- **Full-featured remote desktop viewer** with WebRTC video/audio streaming
- **Complete input handling** - mouse, keyboard, touch, scroll
- **Multi-user control system** with implicit hosting
- **Chat with emotes**
- **File transfer** (upload/download)
- **Admin controls** (kick, ban, mute, lock)
- **Clipboard sync**
- **Resolution management**
- **Multi-browser dashboard** - control multiple instances simultaneously
- **Fullscreen + Picture-in-Picture**
- **Reconnection handling**

## Installation

```bash
npm install @teleport/neko-portal
```

## Quick Start

### Simple Player

```tsx
import { NekoPlayer } from '@teleport/neko-portal'
import '@teleport/neko-portal/styles'

function App() {
  return (
    <NekoPlayer
      url="ws://localhost:8080"
      password="neko"
      displayname="User"
    />
  )
}
```

### Multi-Browser Dashboard

```tsx
import { MultiViewerDashboard } from '@teleport/neko-portal'

function App() {
  const connections = [
    { url: 'ws://browser1:8080', password: 'neko', name: 'Browser 1' },
    { url: 'ws://browser2:8080', password: 'neko', name: 'Browser 2' },
  ]

  return <MultiViewerDashboard connections={connections} />
}
```

## Development

```bash
# Install dependencies
npm install

# Run examples
npm run example:simple
npm run example:dashboard
npm run example:app

# Build library
npm run build

# Type check
npm run type-check
```

## Architecture

- **Core** - Framework-agnostic WebRTC/WebSocket client
- **Stores** - SolidJS reactive state management
- **Components** - Full-featured UI components
- **Hooks** - Reusable composition utilities

## License

MIT
