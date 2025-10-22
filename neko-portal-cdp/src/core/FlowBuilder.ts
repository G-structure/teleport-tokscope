/**
 * FlowBuilder - Fluent API for declarative browser automation workflows
 */

import { ActionGraph } from './ActionGraph.js'
import type { BrowserSession } from './BrowserSession.js'
import type { ActionType, ActionContext, ActionResult } from './types.js'

export class FlowBuilder {
  private graph: ActionGraph
  private currentId?: string
  private variables: Map<string, any> = new Map()

  constructor() {
    this.graph = new ActionGraph()
  }

  /**
   * Navigate to URL
   */
  navigate(url: string, options?: { waitUntil?: string }): this {
    this.currentId = this.graph.addAction({
      type: 'navigate',
      params: { url, ...options },
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Click an element
   */
  click(selector: string, options?: { timeout?: number }): this {
    this.currentId = this.graph.addAction({
      type: 'click',
      selector,
      params: options || {},
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Fill an input
   */
  fill(selector: string, value: string): this {
    this.currentId = this.graph.addAction({
      type: 'fill',
      selector,
      params: { value },
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Type text with delay
   */
  type(selector: string, text: string, delay?: number): this {
    this.currentId = this.graph.addAction({
      type: 'type',
      selector,
      params: { text, delay },
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Select option
   */
  select(selector: string, value: string): this {
    this.currentId = this.graph.addAction({
      type: 'select',
      selector,
      params: { value },
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Hover over element
   */
  hover(selector: string): this {
    this.currentId = this.graph.addAction({
      type: 'hover',
      selector,
      params: {},
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Scroll page
   */
  scroll(options: { x?: number; y?: number; key?: string }): this {
    this.currentId = this.graph.addAction({
      type: 'scroll',
      params: options,
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Press a key
   */
  pressKey(key: string): this {
    this.currentId = this.graph.addAction({
      type: 'press-key',
      params: { key },
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Wait for timeout
   */
  wait(timeout: number): this {
    this.currentId = this.graph.addAction({
      type: 'wait',
      params: { timeout },
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Wait for selector
   */
  waitFor(selector: string, options?: { state?: 'visible' | 'hidden'; timeout?: number }): this {
    this.currentId = this.graph.addAction({
      type: 'wait-selector',
      selector,
      params: options || {},
      dependencies: this.currentId ? [this.currentId] : [],
      timeout: options?.timeout,
    })
    return this
  }

  /**
   * Wait for multiple conditions
   */
  waitAll(conditions: Array<{ type: string; selector?: string; timeout?: number }>): this {
    this.currentId = this.graph.addAction({
      type: 'wait-all',
      params: { conditions },
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Extract data from element
   */
  extract(selector: string, options?: { type?: string; attribute?: string }): this {
    this.currentId = this.graph.addAction({
      type: 'extract',
      selector,
      params: options || {},
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Take screenshot
   */
  screenshot(path: string, options?: { fullPage?: boolean }): this {
    this.currentId = this.graph.addAction({
      type: 'screenshot',
      params: { path, ...options },
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Save session
   */
  saveSession(path: string, options?: { id?: string; name?: string }): this {
    this.currentId = this.graph.addAction({
      type: 'save-session',
      params: { path, ...options },
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Load session
   */
  loadSession(path: string): this {
    this.currentId = this.graph.addAction({
      type: 'load-session',
      params: { path },
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Start network interception
   */
  intercept(urlPattern: string | RegExp): this {
    this.currentId = this.graph.addAction({
      type: 'intercept',
      params: { urlPattern },
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Loop with count
   */
  loop(count: number, callback: (flow: FlowBuilder) => void): this {
    const loopFlow = new FlowBuilder()
    callback(loopFlow)

    const loopGraph = loopFlow.build()

    this.currentId = this.graph.addAction({
      type: 'loop',
      loop: { count },
      params: { subgraph: loopGraph },
      dependencies: this.currentId ? [this.currentId] : [],
    })

    return this
  }

  /**
   * Loop over array
   */
  forEach(itemsVariable: string, variableName: string, callback: (flow: FlowBuilder) => void): this {
    const loopFlow = new FlowBuilder()
    callback(loopFlow)

    const loopGraph = loopFlow.build()

    this.currentId = this.graph.addAction({
      type: 'loop',
      loop: {
        items: itemsVariable,
        variable: variableName,
      },
      params: { subgraph: loopGraph },
      dependencies: this.currentId ? [this.currentId] : [],
    })

    return this
  }

  /**
   * Conditional execution
   */
  if(condition: string, thenCallback: (flow: FlowBuilder) => void, elseCallback?: (flow: FlowBuilder) => void): this {
    const thenFlow = new FlowBuilder()
    thenCallback(thenFlow)

    const thenGraph = thenFlow.build()
    const thenActionIds = Array.from(thenGraph['nodes'].keys())

    let elseActionIds: string[] = []

    if (elseCallback) {
      const elseFlow = new FlowBuilder()
      elseCallback(elseFlow)

      const elseGraph = elseFlow.build()
      elseActionIds = Array.from(elseGraph['nodes'].keys())
    }

    this.currentId = this.graph.addAction({
      type: 'conditional',
      params: {
        condition,
        thenActions: thenActionIds,
        elseActions: elseActionIds,
      },
      dependencies: this.currentId ? [this.currentId] : [],
    })

    return this
  }

  /**
   * Execute custom function
   */
  custom(fn: (context: ActionContext) => Promise<any>, description?: string): this {
    this.currentId = this.graph.addAction({
      type: 'custom',
      params: { function: fn },
      metadata: { description },
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Execute JavaScript in page context
   */
  evaluate(code: string, args?: any): this {
    this.currentId = this.graph.addAction({
      type: 'javascript',
      params: { code, args },
      dependencies: this.currentId ? [this.currentId] : [],
    })
    return this
  }

  /**
   * Set a variable
   */
  setVariable(name: string, value: any): this {
    this.variables.set(name, value)
    return this
  }

  /**
   * Build the action graph
   */
  build(): ActionGraph {
    return this.graph
  }

  /**
   * Execute the flow with a BrowserSession
   */
  async execute(session: BrowserSession): Promise<Map<string, ActionResult>> {
    if (!session.page) {
      throw new Error('BrowserSession not connected')
    }

    const context: ActionContext = {
      page: session.page,
      variables: this.variables,
      results: new Map(),
    }

    return await this.graph.execute(context)
  }

  /**
   * Generate TypeScript code
   */
  generateCode(className: string, methodName: string): string {
    return this.graph.generateCode({ className, methodName })
  }

  /**
   * Clear the flow
   */
  clear(): this {
    this.graph.clear()
    this.currentId = undefined
    this.variables.clear()
    return this
  }

  /**
   * Get flow statistics
   */
  getStats() {
    return {
      ...this.graph.getStats(),
      variables: this.variables.size,
    }
  }
}
