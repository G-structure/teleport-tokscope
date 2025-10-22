# Multi-Browser Dashboard Example

A dashboard for monitoring multiple Neko browser instances simultaneously in a grid layout.

## Features

- **Grid layout** - View multiple browsers side-by-side (2x2, 3x3, custom)
- **Independent connections** - Each instance has its own connection and state
- **Fullscreen mode** - Expand any instance to fullscreen
- **Remove instances** - Dynamically remove instances from the grid
- **Auto-reconnect** - Each instance automatically connects on load

## Running the Example

### Prerequisites

1. Multiple running Neko servers (default: ports 8080, 8081, 8082, 8083)
2. Node.js 18+ and npm

### Setting up Multiple Neko Servers

You can run multiple Neko instances using Docker:

```bash
# Browser 1
docker run -d --name neko1 -p 8080:8080 -p 8081:8081 \
  -e NEKO_SCREEN=1920x1080@30 \
  -e NEKO_PASSWORD=neko \
  -e NEKO_PASSWORD_ADMIN=admin \
  -e NEKO_EPR=8081-8081 \
  --cap-add=SYS_ADMIN \
  m1k1o/neko:chromium

# Browser 2 (different ports)
docker run -d --name neko2 -p 8082:8080 -p 8083:8081 \
  -e NEKO_SCREEN=1920x1080@30 \
  -e NEKO_PASSWORD=neko \
  -e NEKO_PASSWORD_ADMIN=admin \
  -e NEKO_EPR=8083-8083 \
  --cap-add=SYS_ADMIN \
  m1k1o/neko:chromium

# And so on for more instances...
```

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Open http://localhost:3001 in your browser.

### Building for Production

```bash
npm run build
```

## Configuration

Edit the connections array in `src/App.tsx`:

```typescript
const connections = [
  {
    id: 'browser-1',
    url: 'ws://localhost:8080/ws',
    password: 'neko',
    displayname: 'Observer-1',
    name: 'Browser 1',
  },
  // Add more connections...
]
```

### Configuration Options

- `id` - Unique identifier for the instance
- `url` - WebSocket URL of the Neko server
- `password` - Neko server password
- `displayname` - Your display name in this instance
- `name` - Display name for the instance in the dashboard header

### Grid Layout

Change the number of columns with the `gridCols` prop:

```typescript
<MultiViewerDashboard connections={connections} gridCols={3} />
```

## Usage

1. Configure your Neko server connections in `src/App.tsx`
2. Run the development server
3. All instances will auto-connect on load
4. Click the fullscreen button (⛶) to expand an instance
5. Click the remove button to remove an instance from the grid

## Features in Action

**Grid Layout**
- 2x2 grid (4 instances) - Default
- 3x3 grid (9 instances) - Set `gridCols={3}`
- Custom layouts - Adjust as needed

**Fullscreen Mode**
- Click ⛶ on any instance header
- Instance expands to full viewport
- Click ✕ to exit fullscreen

**Instance Management**
- Each instance has independent connection state
- Each instance has its own controls
- Remove instances with the "Remove" button

## Troubleshooting

**Some instances won't connect**
- Check that all Neko servers are running
- Verify WebSocket URLs and ports are correct
- Check browser console for connection errors

**Performance issues**
- Reduce the number of instances
- Lower video quality/resolution on Neko servers
- Ensure sufficient CPU/memory resources

**Instances overlap**
- Adjust `gridCols` to match your layout needs
- Check browser window size

## Use Cases

- **Browser automation testing** - Monitor multiple automation sessions
- **Multi-user observation** - Watch multiple users' sessions
- **A/B testing** - Compare different browser configurations
- **Training/demonstrations** - Show multiple scenarios simultaneously
