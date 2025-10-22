/**
 * Development app entry point
 * Renders the SimpleDashboard example for testing
 */

import { render } from 'solid-js/web'
import { SimpleDashboard } from './SimpleDashboard.js'

const root = document.getElementById('root')

if (!root) {
  throw new Error('Root element not found')
}

render(() => <SimpleDashboard />, root)

console.log('Neko Portal CDP Dashboard loaded')
console.log('')
console.log('IMPORTANT: This dashboard requires TWO servers to be running:')
console.log('  1. Dev Server (Node.js/Playwright): node src/examples/dev-server.js')
console.log('  2. CDP Browser: cd ../.. && docker compose up -d')
console.log('')
console.log('Make sure both are running before using the dashboard!')
