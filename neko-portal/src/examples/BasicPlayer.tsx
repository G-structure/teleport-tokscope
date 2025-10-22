/**
 * BasicPlayer - Simple example of using NekoPlayer
 *
 * This example shows how to:
 * 1. Wrap your app with NekoProvider
 * 2. Connect to a Neko server
 * 3. Render the NekoPlayer component
 */
import { Component, onMount } from 'solid-js'
import { NekoProvider, NekoPlayer, useNekoClient } from '../index'

/**
 * Inner component that has access to Neko context
 */
const PlayerContent: Component = () => {
  const client = useNekoClient()

  onMount(async () => {
    // Connect to Neko server
    // Replace with your actual Neko server URL and credentials
    const wsUrl = 'ws://localhost:8080/ws'
    const password = 'neko'
    const displayName = 'User'

    try {
      await client.connect(wsUrl, password, displayName)
      console.log('Connected to Neko server')
    } catch (err) {
      console.error('Failed to connect:', err)
    }
  })

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        'flex-direction': 'column',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '16px',
          'background-color': '#1976d2',
          color: 'white',
          'font-size': '20px',
          'font-weight': 'bold',
        }}
      >
        Neko Remote Desktop
      </div>

      {/* Player */}
      <div style={{ flex: 1, position: 'relative' }}>
        <NekoPlayer />
      </div>
    </div>
  )
}

/**
 * Main app component with NekoProvider
 */
export const BasicPlayer: Component = () => {
  return (
    <NekoProvider>
      <PlayerContent />
    </NekoProvider>
  )
}

export default BasicPlayer
