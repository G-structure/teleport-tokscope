/**
 * TypeScript types for CDP (Chrome DevTools Protocol) integration
 */
import type { Browser, Page, BrowserContext, CDPSession } from 'playwright'

/**
 * CDP connection options
 */
export interface CDPOptions {
  /** CDP endpoint URL (default: http://localhost:9223) */
  cdpUrl?: string
  /** Connection timeout in milliseconds (default: 10000) */
  timeout?: number
  /** Auto-connect on mount (default: false) */
  autoConnect?: boolean
}

/**
 * Browser state
 */
export interface BrowserState {
  /** Playwright Browser instance */
  browser: Browser | null
  /** Playwright BrowserContext instance */
  context: BrowserContext | null
  /** Playwright Page instance */
  page: Page | null
  /** Connection status */
  connected: boolean
  /** Current page URL */
  currentUrl: string
  /** Loading state */
  loading: boolean
  /** Error message if connection failed */
  error: string | null
}

/**
 * Network request captured by interception
 */
export interface NetworkRequest {
  /** Unique request ID */
  id: string
  /** Request URL */
  url: string
  /** HTTP method (GET, POST, etc.) */
  method: string
  /** Request timestamp */
  timestamp: number
  /** Response data (if intercepted) */
  response?: any
  /** HTTP status code */
  status?: number
  /** Response headers */
  headers?: Record<string, string>
}

/**
 * Network interception filter
 */
export interface NetworkFilter {
  /** URL pattern to match (regex or string) */
  urlPattern?: string | RegExp
  /** Resource types to capture (document, xhr, fetch, etc.) */
  resourceTypes?: string[]
  /** HTTP methods to capture */
  methods?: string[]
}

/**
 * CDP session options
 */
export interface CDPSessionOptions {
  /** Enable Network domain */
  enableNetwork?: boolean
  /** Enable Performance domain */
  enablePerformance?: boolean
  /** Enable Profiler domain */
  enableProfiler?: boolean
}

/**
 * Performance metrics
 */
export interface PerformanceMetrics {
  /** Metric name */
  name: string
  /** Metric value */
  value: number
}

/**
 * Performance profile
 */
export interface PerformanceProfile {
  /** Profile data */
  profile: any
  /** Start time */
  startTime: number
  /** End time */
  endTime: number
  /** Duration in ms */
  duration: number
}

/**
 * CDP health status
 */
export interface CDPHealthStatus {
  /** Is CDP available */
  available: boolean
  /** Last check timestamp */
  lastCheck: Date | null
  /** CDP version info */
  version?: {
    Browser: string
    'Protocol-Version': string
    'User-Agent': string
    'V8-Version': string
    'WebKit-Version': string
    webSocketDebuggerUrl: string
  }
  /** Error if health check failed */
  error?: string
}

/**
 * Access log entry
 */
export interface AccessLog {
  /** Timestamp */
  timestamp: number
  /** Action performed */
  action: string
  /** Source IP (if applicable) */
  ip?: string
  /** Additional details */
  details?: any
}
