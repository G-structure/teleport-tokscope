/**
 * Built-in analyzer plugins
 * Export all default plugins for easy registration
 */

export { FormAnalyzerPlugin } from './FormAnalyzerPlugin.js'
export { SemanticAnalyzerPlugin } from './SemanticAnalyzerPlugin.js'

// Export helper to register all default plugins
import { PageAnalyzer } from '../PageAnalyzer.js'
import { FormAnalyzerPlugin } from './FormAnalyzerPlugin.js'
import { SemanticAnalyzerPlugin } from './SemanticAnalyzerPlugin.js'

/**
 * Register all built-in plugins to a PageAnalyzer instance
 */
export function registerDefaultPlugins(analyzer: PageAnalyzer): void {
  analyzer.registerPlugin(new FormAnalyzerPlugin())
  analyzer.registerPlugin(new SemanticAnalyzerPlugin())
}
