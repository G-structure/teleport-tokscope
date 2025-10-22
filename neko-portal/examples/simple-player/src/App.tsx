/**
 * Simple Player Example
 *
 * Demonstrates basic usage of NekoPlayer with connection form.
 */
import { Component, createSignal, Show, onMount } from 'solid-js'
import { NekoProvider, NekoPlayer, useNekoClient, useConnectionStore } from '@teleport/neko-portal'

/**
 * Connection form component
 */
const ConnectionForm: Component<{
  onConnect: (url: string, password: string, displayname: string) => void
}> = (props) => {
  const [url, setUrl] = createSignal('ws://localhost:8080/ws')
  const [password, setPassword] = createSignal('neko')
  const [displayname, setDisplayname] = createSignal('User')

  const handleSubmit = (e: Event) => {
    e.preventDefault()
    props.onConnect(url(), password(), displayname())
  }

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'center',
        width: '100%',
        height: '100%',
        'background-color': '#1a1a1a',
      }}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          'background-color': '#2a2a2a',
          padding: '32px',
          'border-radius': '8px',
          'box-shadow': '0 4px 12px rgba(0, 0, 0, 0.3)',
          'max-width': '400px',
          width: '100%',
        }}
      >
        <h1
          style={{
            'margin-bottom': '24px',
            'font-size': '24px',
            'text-align': 'center',
            color: '#ffffff',
          }}
        >
          Connect to Neko
        </h1>

        <div style={{ 'margin-bottom': '16px' }}>
          <label
            style={{
              display: 'block',
              'margin-bottom': '8px',
              'font-size': '14px',
              color: '#cccccc',
            }}
          >
            WebSocket URL
          </label>
          <input
            type="text"
            value={url()}
            onInput={(e) => setUrl(e.currentTarget.value)}
            placeholder="ws://localhost:8080/ws"
            style={{
              width: '100%',
              padding: '10px',
              'border-radius': '4px',
              border: '1px solid #444',
              'background-color': '#1a1a1a',
              color: '#ffffff',
              'font-size': '14px',
            }}
            required
          />
        </div>

        <div style={{ 'margin-bottom': '16px' }}>
          <label
            style={{
              display: 'block',
              'margin-bottom': '8px',
              'font-size': '14px',
              color: '#cccccc',
            }}
          >
            Password
          </label>
          <input
            type="password"
            value={password()}
            onInput={(e) => setPassword(e.currentTarget.value)}
            placeholder="neko"
            style={{
              width: '100%',
              padding: '10px',
              'border-radius': '4px',
              border: '1px solid #444',
              'background-color': '#1a1a1a',
              color: '#ffffff',
              'font-size': '14px',
            }}
            required
          />
        </div>

        <div style={{ 'margin-bottom': '24px' }}>
          <label
            style={{
              display: 'block',
              'margin-bottom': '8px',
              'font-size': '14px',
              color: '#cccccc',
            }}
          >
            Display Name
          </label>
          <input
            type="text"
            value={displayname()}
            onInput={(e) => setDisplayname(e.currentTarget.value)}
            placeholder="User"
            style={{
              width: '100%',
              padding: '10px',
              'border-radius': '4px',
              border: '1px solid #444',
              'background-color': '#1a1a1a',
              color: '#ffffff',
              'font-size': '14px',
            }}
            required
          />
        </div>

        <button
          type="submit"
          style={{
            width: '100%',
            padding: '12px',
            'background-color': '#1976d2',
            border: 'none',
            'border-radius': '4px',
            color: '#ffffff',
            'font-size': '16px',
            'font-weight': '500',
            cursor: 'pointer',
            transition: 'background-color 0.2s',
          }}
        >
          Connect
        </button>
      </form>
    </div>
  )
}

/**
 * Inner app component with access to Neko client
 */
const AppInner: Component = () => {
  const client = useNekoClient()
  const connection = useConnectionStore()

  const handleConnect = (url: string, password: string, displayname: string) => {
    client.connect(url, password, displayname)
  }

  const handleDisconnect = () => {
    client.disconnect()
  }

  return (
    <>
      <Show when={!connection.state.connected} fallback={<NekoPlayer />}>
        <ConnectionForm onConnect={handleConnect} />
      </Show>

      {/* Disconnect button (shown when connected) */}
      <Show when={connection.state.connected}>
        <div
          style={{
            position: 'fixed',
            top: '16px',
            right: '16px',
            'z-index': 1000,
          }}
        >
          <button
            onClick={handleDisconnect}
            style={{
              padding: '8px 16px',
              'background-color': '#f44336',
              border: 'none',
              'border-radius': '4px',
              color: '#ffffff',
              'font-size': '14px',
              cursor: 'pointer',
              transition: 'background-color 0.2s',
            }}
          >
            Disconnect
          </button>
        </div>
      </Show>
    </>
  )
}

/**
 * Main App component
 */
const App: Component = () => {
  return (
    <NekoProvider>
      <AppInner />
    </NekoProvider>
  )
}

export default App
