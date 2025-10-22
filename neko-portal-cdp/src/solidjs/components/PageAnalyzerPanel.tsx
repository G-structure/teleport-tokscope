/**
 * PageAnalyzerPanel - Page structure analysis and visualization
 *
 * Uses usePageAnalyzer hook with core PageAnalyzer.
 *
 * Features:
 * - Analyze page structure
 * - Display semantic analysis
 * - Show detected forms, buttons, data patterns
 * - Plugin management
 */

import { Component, Show, For, createSignal, Accessor } from 'solid-js'
import type { Page } from 'playwright'
import { usePageAnalyzer } from '../hooks/usePageAnalyzer.js'

export interface PageAnalyzerPanelProps {
  /** Playwright page (reactive) */
  page: Accessor<Page | null>
  /** Enable default plugins */
  enableDefaultPlugins?: boolean
  /** Custom class name */
  class?: string
}

export const PageAnalyzerPanel: Component<PageAnalyzerPanelProps> = (props) => {
  const {
    structure,
    analyzing,
    error,
    analyze,
    getPlugins,
  } = usePageAnalyzer(props.page, {
    enableDefaultPlugins: props.enableDefaultPlugins !== false,
  })

  const [showDetails, setShowDetails] = createSignal(false)

  const handleAnalyze = async () => {
    try {
      await analyze({ fresh: true })
    } catch (err) {
      console.error('[PageAnalyzerPanel] Analysis failed:', err)
    }
  }

  return (
    <div class={`cdp-page-analyzer-panel ${props.class || ''}`} style={{ padding: '16px' }}>
      <div style={{ 'margin-bottom': '16px' }}>
        <h3 style={{ margin: '0 0 8px 0' }}>Page Analyzer</h3>

        <div style={{ display: 'flex', gap: '8px', 'margin-bottom': '8px', 'flex-wrap': 'wrap' }}>
          <button
            onClick={handleAnalyze}
            disabled={analyzing() || !props.page()}
            style={analyzeButtonStyle}
          >
            {analyzing() ? 'Analyzing...' : 'Analyze Page'}
          </button>

          <button
            onClick={() => setShowDetails(!showDetails())}
            disabled={!structure()}
            style={toggleButtonStyle}
          >
            {showDetails() ? 'Hide Details' : 'Show Details'}
          </button>
        </div>

        <Show when={error()}>
          <div style={errorStyle}>Error: {error()}</div>
        </Show>

        <div style={statsStyle}>
          <div>
            <strong>Plugins:</strong> {getPlugins().length}
          </div>
          <Show when={structure()}>
            <div>
              <strong>Forms:</strong> {structure()!.forms.length}
            </div>
            <div>
              <strong>Buttons:</strong> {structure()!.buttons.length}
            </div>
            <div>
              <strong>Links:</strong> {structure()!.links.length}
            </div>
          </Show>
        </div>
      </div>

      <Show when={structure()}>
        <div style={{ 'margin-bottom': '16px' }}>
          <h4 style={{ margin: '0 0 8px 0' }}>Semantic Analysis</h4>

          <div style={semanticCardStyle}>
            <div style={semanticRowStyle}>
              <strong>Page Type:</strong>
              <span style={badgeStyle}>{structure()!.semantic.pageType}</span>
            </div>

            <div style={semanticRowStyle}>
              <strong>Has Login:</strong> {structure()!.semantic.hasLogin ? '✅ Yes' : '❌ No'}
            </div>

            <div style={semanticRowStyle}>
              <strong>Has Search:</strong> {structure()!.semantic.hasSearch ? '✅ Yes' : '❌ No'}
            </div>

            <div style={semanticRowStyle}>
              <strong>Has Checkout:</strong>{' '}
              {structure()!.semantic.hasCheckout ? '✅ Yes' : '❌ No'}
            </div>

            <Show when={structure()!.semantic.primaryAction}>
              <div style={semanticRowStyle}>
                <strong>Primary Action:</strong> "{structure()!.semantic.primaryAction}"
              </div>
            </Show>
          </div>

          <Show when={structure()!.semantic.aiInsights}>
            <div style={{ 'margin-top': '12px' }}>
              <h5 style={{ margin: '0 0 8px 0' }}>AI Insights</h5>

              <div style={insightsCardStyle}>
                <div style={{ 'margin-bottom': '8px' }}>
                  <strong>Intent:</strong> {structure()!.semantic.aiInsights!.intent}
                </div>

                <div style={{ 'margin-bottom': '8px' }}>
                  <strong>Confidence:</strong>{' '}
                  {(structure()!.semantic.aiInsights!.confidence * 100).toFixed(0)}%
                </div>

                <Show when={structure()!.semantic.aiInsights!.suggestions.length > 0}>
                  <div>
                    <strong>Suggestions:</strong>
                    <ul style={{ 'margin-top': '4px', 'padding-left': '20px' }}>
                      <For each={structure()!.semantic.aiInsights!.suggestions}>
                        {(suggestion) => (
                          <li style={{ 'margin-bottom': '4px', 'font-size': '14px' }}>
                            {suggestion}
                          </li>
                        )}
                      </For>
                    </ul>
                  </div>
                </Show>
              </div>
            </div>
          </Show>
        </div>
      </Show>

      <Show when={showDetails() && structure()}>
        <div>
          <h4 style={{ margin: '0 0 8px 0' }}>Detected Forms</h4>

          <Show
            when={structure()!.forms.length > 0}
            fallback={<div style={emptyStyle}>No forms detected</div>}
          >
            <div style={listStyle}>
              <For each={structure()!.forms}>
                {(form, index) => (
                  <div style={itemStyle}>
                    <div style={{ 'font-weight': 'bold', 'margin-bottom': '4px' }}>
                      Form #{index() + 1} - Intent: <span style={badgeStyle}>{form.intent}</span>
                    </div>
                    <div style={{ 'font-size': '13px' }}>
                      Inputs: {form.inputs.length} | Submit: {form.submitButton?.text || 'N/A'}
                    </div>
                  </div>
                )}
              </For>
            </div>
          </Show>

          <Show when={structure()!.semantic.dataPatterns && structure()!.semantic.dataPatterns!.length > 0}>
            <div style={{ 'margin-top': '16px' }}>
              <h4 style={{ margin: '0 0 8px 0' }}>Data Patterns</h4>

              <div style={listStyle}>
                <For each={structure()!.semantic.dataPatterns}>
                  {(pattern, index) => (
                    <div style={itemStyle}>
                      <div style={{ 'font-weight': 'bold', 'margin-bottom': '4px' }}>
                        Pattern #{index() + 1} - Type: <span style={badgeStyle}>{pattern.type}</span>
                      </div>
                      <div style={{ 'font-size': '13px' }}>
                        Items: {pattern.itemCount}
                      </div>
                    </div>
                  )}
                </For>
              </div>
            </div>
          </Show>
        </div>
      </Show>
    </div>
  )
}

// Styles
const analyzeButtonStyle = {
  padding: '8px 16px',
  'background-color': '#2196f3',
  color: 'white',
  border: 'none',
  'border-radius': '4px',
  cursor: 'pointer',
  'font-size': '14px',
}

const toggleButtonStyle = {
  padding: '8px 16px',
  'background-color': '#757575',
  color: 'white',
  border: 'none',
  'border-radius': '4px',
  cursor: 'pointer',
  'font-size': '14px',
}

const errorStyle = {
  'margin-top': '8px',
  padding: '8px',
  'background-color': '#ffebee',
  color: '#c62828',
  'border-radius': '4px',
  'font-size': '14px',
}

const statsStyle = {
  display: 'flex',
  gap: '16px',
  padding: '12px',
  'background-color': '#f5f5f5',
  'border-radius': '4px',
  'font-size': '14px',
  'flex-wrap': 'wrap',
}

const semanticCardStyle = {
  padding: '12px',
  'background-color': 'white',
  border: '1px solid #e0e0e0',
  'border-radius': '4px',
}

const semanticRowStyle = {
  display: 'flex',
  'justify-content': 'space-between',
  padding: '8px 0',
  'border-bottom': '1px solid #f5f5f5',
  'font-size': '14px',
}

const badgeStyle = {
  display: 'inline-block',
  padding: '2px 8px',
  'background-color': '#e3f2fd',
  color: '#1976d2',
  'border-radius': '12px',
  'font-size': '12px',
  'font-weight': 'bold',
}

const insightsCardStyle = {
  padding: '12px',
  'background-color': '#f1f8e9',
  border: '1px solid #c5e1a5',
  'border-radius': '4px',
  'font-size': '14px',
}

const listStyle = {
  'max-height': '300px',
  'overflow-y': 'auto',
  border: '1px solid #e0e0e0',
  'border-radius': '4px',
}

const itemStyle = {
  padding: '12px',
  'border-bottom': '1px solid #e0e0e0',
  'background-color': 'white',
}

const emptyStyle = {
  padding: '24px',
  'text-align': 'center',
  color: '#9e9e9e',
  'font-style': 'italic',
  border: '1px dashed #e0e0e0',
  'border-radius': '4px',
}
