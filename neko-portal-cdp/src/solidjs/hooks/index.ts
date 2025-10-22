/**
 * SolidJS hooks for CDP automation
 * All hooks wrap the framework-agnostic core modules
 */

export { useBrowserSession, type UseBrowserSessionReturn } from './useBrowserSession.js'
export { useCDP, type CDPOptions, type UseCDPReturn } from './useCDP.js'
export {
  useNetworkInterception,
  type UseNetworkInterceptionReturn,
} from './useNetworkInterception.js'
export { usePageAnalyzer, type UsePageAnalyzerReturn } from './usePageAnalyzer.js'
