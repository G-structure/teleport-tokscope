# Simple Player Example

A minimal example demonstrating how to use Neko Portal to connect to a Neko server.

## Features

- Connection form with URL, password, and display name inputs
- Auto-connect on form submission
- Disconnect button
- Full NekoPlayer with all controls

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

Open http://localhost:3000 in your browser.

### Building for Production

```bash
npm run build
```

The built files will be in the `dist/` directory.

## Configuration

Edit the default connection values in `src/App.tsx`:

```typescript
const [url, setUrl] = createSignal('ws://localhost:8080/ws')
const [password, setPassword] = createSignal('neko')
const [displayname, setDisplayname] = createSignal('User')
```

## Usage

1. Enter your Neko server WebSocket URL
2. Enter the password
3. Enter your display name
4. Click "Connect"

You should now see the remote desktop and be able to interact with it.

## Code Structure

- `index.html` - HTML entry point
- `src/main.tsx` - Application bootstrap
- `src/App.tsx` - Main app component with connection form
- `vite.config.ts` - Vite configuration
- `tsconfig.json` - TypeScript configuration

## Troubleshooting

**Connection refused**
- Ensure your Neko server is running
- Check that the WebSocket URL is correct
- Verify the password matches your server configuration

**CORS errors**
- Neko server must allow CORS from your origin
- In development, this is typically `http://localhost:3000`

**Black screen**
- Check browser console for errors
- Verify WebRTC connection is established
- Some browsers block autoplay - click to play
