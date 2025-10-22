# Standalone Full-Featured App Example

A complete Neko client application demonstrating all features in a production-ready layout.

## Features

- **Connection management** - Form-based connection with validation
- **Video player** - Full-featured remote desktop with all controls
- **Chat** - Real-time chat with message history
- **Members list** - See all connected users with admin badges
- **File transfer** - (Coming soon) Upload/download files
- **Settings** - (Coming soon) Customize client behavior
- **Responsive sidebar** - Tabbed interface with hide/show toggle
- **Clean UI** - Professional dark theme

## Running the Example

### Prerequisites

1. A running Neko server (default: `ws://localhost:8080/ws`)
2. Node.js 18+ and npm

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Open http://localhost:3002 in your browser.

### Building for Production

```bash
npm run build
```

## Features Overview

### Main Player

- Full NekoPlayer component with all controls
- Auto-hide controls on inactivity
- Fullscreen and Picture-in-Picture support
- Volume control with slider
- Resolution picker
- Play/pause controls

### Chat Tab

- Real-time message display
- Message count indicator
- Automatic scrolling
- Event messages (user join/leave, control changes)

### Members Tab

- Live member list
- Connection status indicators
- Admin badges
- Member count

### Sidebar

- Tabbed interface (Chat, Members, Files, Settings)
- Toggle visibility with button
- Responsive layout
- Scrollable content

## Customization

### Change Default Connection

Edit `src/App.tsx`:

```typescript
const [url, setUrl] = createSignal('ws://your-server:8080/ws')
const [password, setPassword] = createSignal('your-password')
const [displayname, setDisplayname] = createSignal('Your Name')
```

### Adjust Sidebar Width

In the `Sidebar` component:

```typescript
<div style={{ width: '400px', ... }}>
```

### Change Default Tab

```typescript
const [activeTab, setActiveTab] = createSignal('members') // or 'files', 'settings'
```

## Code Structure

- `index.html` - HTML entry point with global styles
- `src/main.tsx` - Application bootstrap
- `src/App.tsx` - Main app with layout, connection form, and sidebar
- `vite.config.ts` - Vite configuration
- `tsconfig.json` - TypeScript configuration

## Extending the Example

### Adding Custom Features

The sidebar can be extended with additional tabs:

```typescript
const [activeTab, setActiveTab] = createSignal<'chat' | 'members' | 'files' | 'settings' | 'custom'>('chat')

// Add your tab button and content
<Show when={activeTab() === 'custom'}>
  <YourCustomComponent />
</Show>
```

### Styling

All styles are inline for simplicity. For a real app, consider:

1. Extracting to CSS modules
2. Using a CSS-in-JS library
3. Creating a theme system
4. Adding dark/light mode toggle

### State Management

The example uses Neko Portal's built-in stores:

- `useNekoClient()` - Client instance and methods
- `useConnectionStore()` - Connection status
- `useChatStore()` - Chat messages and emotes
- `useUserStore()` - Members and current user
- `useVideoStore()` - Video stream and playback
- `useRemoteStore()` - Control and hosting state

See the main README for full API documentation.

## Production Considerations

For a production deployment:

1. **Error handling** - Add error boundaries and graceful fallbacks
2. **Loading states** - Show loading spinners during connection
3. **Reconnection** - Handle disconnections gracefully
4. **Notifications** - Toast notifications for events
5. **Accessibility** - Add ARIA labels and keyboard navigation
6. **Performance** - Lazy load components, virtualize long lists
7. **Security** - Validate user input, sanitize display names
8. **Logging** - Add analytics and error tracking

## Troubleshooting

**Sidebar not showing**
- Check that `showSidebar()` is true
- Verify component is rendered in the DOM
- Check browser console for errors

**Chat messages not appearing**
- Ensure WebSocket connection is established
- Check that messages are being received (browser dev tools)
- Verify chat store is populated

**Members list empty**
- Wait for `member/list` event from server
- Check server sends member data on connection
- Verify user store is updated

## License

MIT
