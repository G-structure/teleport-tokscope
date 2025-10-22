/**
 * DashboardInstance - Individual instance in multi-viewer dashboard
 *
 * Wraps NekoPlayer with automatic connection handling
 */
import { Component, onMount } from 'solid-js'
import { NekoProvider, useNekoClient } from '../../stores'
import { NekoPlayer } from '../player/NekoPlayer'
import type { ConnectionConfig } from './MultiViewerDashboard'

interface DashboardInstanceInnerProps {
  config: ConnectionConfig
}

/**
 * Inner component that has access to NekoClient
 */
const DashboardInstanceInner: Component<DashboardInstanceInnerProps> = (props) => {
  const client = useNekoClient()

  /**
   * Auto-connect on mount
   */
  onMount(() => {
    client.connect(props.config.url, props.config.password, props.config.displayname)
  })

  return <NekoPlayer style={{ width: '100%', height: '100%' }} />
}

export interface DashboardInstanceProps {
  config: ConnectionConfig
  style?: Record<string, string | number>
}

/**
 * Dashboard instance with auto-connect
 */
export const DashboardInstance: Component<DashboardInstanceProps> = (props) => {
  return (
    <div style={props.style || {}}>
      <NekoProvider>
        <DashboardInstanceInner config={props.config} />
      </NekoProvider>
    </div>
  )
}
