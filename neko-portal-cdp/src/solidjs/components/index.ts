/**
 * SolidJS components for CDP automation
 * All components use the refactored hooks that wrap core modules
 */

export { BrowserController, type BrowserControllerProps } from './BrowserController.js'
export { NetworkMonitor, type NetworkMonitorProps } from './NetworkMonitor.js'
export { PageAnalyzerPanel, type PageAnalyzerPanelProps } from './PageAnalyzerPanel.js'

// Re-export CDPHealthMonitor from old location if it exists
// This component doesn't need core refactoring as it's utility-focused
