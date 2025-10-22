/**
 * Standalone Full-Featured App Example
 *
 * Demonstrates a complete Neko client application with:
 * - Connection management
 * - Video player with all controls
 * - Tabbed sidebar (Chat, Members, Files, Settings - Coming Soon)
 * - Responsive layout
 */
import { Component, createSignal, Show } from 'solid-js'
import {
  NekoProvider,
  NekoPlayer,
  useNekoClient,
  useConnectionStore,
  useChatStore,
  useUserStore,
} from '@teleport/neko-portal'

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
        <h1 style={{ 'margin-bottom': '24px', 'font-size': '24px', 'text-align': 'center' }}>
          Neko Portal
        </h1>

        <div style={{ 'margin-bottom': '16px' }}>
          <label style={{ display: 'block', 'margin-bottom': '8px', 'font-size': '14px' }}>
            WebSocket URL
          </label>
          <input
            type="text"
            value={url()}
            onInput={(e) => setUrl(e.currentTarget.value)}
            style={{
              width: '100%',
              padding: '10px',
              'border-radius': '4px',
              border: '1px solid #444',
              'background-color': '#1a1a1a',
              color: '#ffffff',
            }}
            required
          />
        </div>

        <div style={{ 'margin-bottom': '16px' }}>
          <label style={{ display: 'block', 'margin-bottom': '8px', 'font-size': '14px' }}>
            Password
          </label>
          <input
            type="password"
            value={password()}
            onInput={(e) => setPassword(e.currentTarget.value)}
            style={{
              width: '100%',
              padding: '10px',
              'border-radius': '4px',
              border: '1px solid #444',
              'background-color': '#1a1a1a',
              color: '#ffffff',
            }}
            required
          />
        </div>

        <div style={{ 'margin-bottom': '24px' }}>
          <label style={{ display: 'block', 'margin-bottom': '8px', 'font-size': '14px' }}>
            Display Name
          </label>
          <input
            type="text"
            value={displayname()}
            onInput={(e) => setDisplayname(e.currentTarget.value)}
            style={{
              width: '100%',
              padding: '10px',
              'border-radius': '4px',
              border: '1px solid #444',
              'background-color': '#1a1a1a',
              color: '#ffffff',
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
            cursor: 'pointer',
          }}
        >
          Connect
        </button>
      </form>
    </div>
  )
}

/**
 * Sidebar with tabs for Chat, Members, Files, Settings
 */
const Sidebar: Component = () => {
  const chat = useChatStore()
  const user = useUserStore()
  const [activeTab, setActiveTab] = createSignal<'chat' | 'members' | 'files' | 'settings'>(
    'chat'
  )

  return (
    <div
      style={{
        width: '320px',
        height: '100%',
        'background-color': '#2a2a2a',
        display: 'flex',
        'flex-direction': 'column',
        'border-left': '1px solid #444',
      }}
    >
      {/* Tab buttons */}
      <div
        style={{
          display: 'flex',
          'border-bottom': '1px solid #444',
          'background-color': '#1a1a1a',
        }}
      >
        {(['chat', 'members', 'files', 'settings'] as const).map((tab) => (
          <button
            onClick={() => setActiveTab(tab)}
            style={{
              flex: 1,
              padding: '12px',
              border: 'none',
              'background-color': activeTab() === tab ? '#2a2a2a' : 'transparent',
              color: activeTab() === tab ? '#ffffff' : '#888',
              cursor: 'pointer',
              'text-transform': 'capitalize',
              transition: 'all 0.2s',
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div style={{ flex: 1, overflow: 'auto', padding: '16px' }}>
        <Show when={activeTab() === 'chat'}>
          <div>
            <h3 style={{ 'margin-bottom': '12px' }}>Chat ({chat.state.texts})</h3>
            <div style={{ 'font-size': '14px', color: '#888' }}>
              <Show
                when={chat.state.history.length > 0}
                fallback={<p>No messages yet...</p>}
              >
                {chat.state.history.map((msg) => (
                  <div style={{ 'margin-bottom': '8px', 'padding-bottom': '8px', 'border-bottom': '1px solid #333' }}>
                    <strong>{msg.id}</strong>: {msg.content}
                  </div>
                ))}
              </Show>
            </div>
          </div>
        </Show>

        <Show when={activeTab() === 'members'}>
          <div>
            <h3 style={{ 'margin-bottom': '12px' }}>
              Members ({Object.keys(user.state.members).length})
            </h3>
            <div style={{ 'font-size': '14px' }}>
              <Show
                when={Object.keys(user.state.members).length > 0}
                fallback={<p style={{ color: '#888' }}>No members...</p>}
              >
                {Object.entries(user.state.members).map(([id, member]) => (
                  <div style={{ 'margin-bottom': '8px', display: 'flex', 'align-items': 'center', gap: '8px' }}>
                    <div
                      style={{
                        width: '8px',
                        height: '8px',
                        'border-radius': '50%',
                        'background-color': '#4caf50',
                      }}
                    />
                    <span>{member.displayname}</span>
                    <Show when={member.admin}>
                      <span style={{ 'font-size': '12px', color: '#f44336' }}>(Admin)</span>
                    </Show>
                  </div>
                ))}
              </Show>
            </div>
          </div>
        </Show>

        <Show when={activeTab() === 'files'}>
          <div>
            <h3 style={{ 'margin-bottom': '12px' }}>File Transfer</h3>
            <p style={{ 'font-size': '14px', color: '#888' }}>
              File transfer UI coming soon...
            </p>
          </div>
        </Show>

        <Show when={activeTab() === 'settings'}>
          <div>
            <h3 style={{ 'margin-bottom': '12px' }}>Settings</h3>
            <p style={{ 'font-size': '14px', color: '#888' }}>
              Settings panel coming soon...
            </p>
          </div>
        </Show>
      </div>
    </div>
  )
}

/**
 * Main app layout
 */
const AppInner: Component = () => {
  const client = useNekoClient()
  const connection = useConnectionStore()
  const [showSidebar, setShowSidebar] = createSignal(true)

  const handleConnect = (url: string, password: string, displayname: string) => {
    client.connect(url, password, displayname)
  }

  return (
    <>
      <Show when={!connection.state.connected} fallback={
        <div style={{ display: 'flex', width: '100%', height: '100%' }}>
          {/* Main player area */}
          <div style={{ flex: 1, position: 'relative' }}>
            <NekoPlayer />

            {/* Sidebar toggle button */}
            <button
              onClick={() => setShowSidebar(!showSidebar())}
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                'z-index': 1000,
                padding: '8px 16px',
                'background-color': 'rgba(0, 0, 0, 0.7)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                'border-radius': '4px',
                color: '#ffffff',
                cursor: 'pointer',
              }}
            >
              {showSidebar() ? 'Hide Sidebar' : 'Show Sidebar'}
            </button>
          </div>

          {/* Sidebar */}
          <Show when={showSidebar()}>
            <Sidebar />
          </Show>
        </div>
      }>
        <ConnectionForm onConnect={handleConnect} />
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
