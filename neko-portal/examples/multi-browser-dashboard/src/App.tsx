/**
 * Multi-Browser Dashboard Example
 *
 * Demonstrates using MultiViewerDashboard to monitor multiple Neko instances.
 */
import { Component, createSignal } from 'solid-js'
import { MultiViewerDashboard, type ConnectionConfig } from '@teleport/neko-portal'

/**
 * Main App component
 */
const App: Component = () => {
  // Configure your Neko server connections here
  const [connections] = createSignal<ConnectionConfig[]>([
    {
      id: 'browser-1',
      url: 'ws://localhost:8080/ws',
      password: 'neko',
      displayname: 'Observer-1',
      name: 'Browser 1',
    },
    {
      id: 'browser-2',
      url: 'ws://localhost:8081/ws',
      password: 'neko',
      displayname: 'Observer-2',
      name: 'Browser 2',
    },
    {
      id: 'browser-3',
      url: 'ws://localhost:8082/ws',
      password: 'neko',
      displayname: 'Observer-3',
      name: 'Browser 3',
    },
    {
      id: 'browser-4',
      url: 'ws://localhost:8083/ws',
      password: 'neko',
      displayname: 'Observer-4',
      name: 'Browser 4',
    },
  ])

  return (
    <div style={{ width: '100%', height: '100%' }}>
      <MultiViewerDashboard connections={connections()} gridCols={2} />
    </div>
  )
}

export default App
