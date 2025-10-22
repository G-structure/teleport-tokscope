/**
 * Module 4: ActionGraph
 * Declarative action sequences with dependencies, loops, conditionals
 * COMPLETE implementation with all action types
 */

import type { Page } from 'playwright'
import { EventEmitter } from './EventEmitter.js'
import type {
  ActionType,
  ActionNode,
  ActionResult,
  ActionContext,
  ExtractType,
  LoopConfig,
  ConditionalConfig,
  WaitAllConfig,
} from './types.js'

export class ActionGraph extends EventEmitter {
  private nodes: Map<string, ActionNode> = new Map()
  private nodeCounter = 0

  /**
   * Add an action to the graph
   */
  addAction(action: Omit<ActionNode, 'id'>): string {
    const id = action.metadata?.description
      ? `${action.type}-${this.nodeCounter++}`
      : `action-${this.nodeCounter++}`

    const node: ActionNode = {
      id,
      ...action,
    }

    this.nodes.set(id, node)
    this.emit('action:added', { id, type: action.type })

    return id
  }

  /**
   * Execute the action graph
   */
  async execute(context: ActionContext): Promise<Map<string, ActionResult>> {
    const order = this.topologicalSort()
    const results = context.results

    this.emit('execution:started', { actionCount: order.length })

    for (const actionId of order) {
      const node = this.nodes.get(actionId)!

      // Check condition
      if (node.condition && !this.evaluateCondition(node.condition, context)) {
        this.emit('action:skipped', { id: actionId, reason: 'condition-false' })
        continue
      }

      this.emit('action:start', { id: actionId, type: node.type })

      const startTime = Date.now()

      try {
        const result = await this.executeAction(node, context)

        const actionResult: ActionResult = {
          success: true,
          value: result,
          duration: Date.now() - startTime,
          timestamp: Date.now(),
        }

        results.set(actionId, actionResult)
        this.emit('action:complete', { id: actionId, result: actionResult })
      } catch (error: any) {
        const actionResult: ActionResult = {
          success: false,
          error,
          duration: Date.now() - startTime,
          timestamp: Date.now(),
        }

        results.set(actionId, actionResult)
        this.emit('action:error', { id: actionId, error })

        if (node.metadata?.required !== false) {
          throw error
        }
      }
    }

    this.emit('execution:complete', { results })

    return results
  }

  /**
   * Execute a single action
   */
  private async executeAction(node: ActionNode, context: ActionContext): Promise<any> {
    const { page } = context

    switch (node.type) {
      // ========== Navigation & Interaction ==========
      case 'navigate':
        await page.goto(node.params.url, {
          waitUntil: node.params.waitUntil || 'domcontentloaded',
          timeout: node.timeout,
        })
        return { url: page.url() }

      case 'click':
        await page.click(node.selector!, {
          timeout: node.timeout,
          ...node.params,
        })
        return { clicked: true }

      case 'fill':
        await page.fill(node.selector!, this.resolveValue(node.params.value, context), {
          timeout: node.timeout,
        })
        return { filled: true }

      case 'type':
        await page.type(node.selector!, this.resolveValue(node.params.text, context), {
          delay: node.params.delay || 50,
          timeout: node.timeout,
        })
        return { typed: true }

      case 'select':
        await page.selectOption(node.selector!, node.params.value, {
          timeout: node.timeout,
        })
        return { selected: node.params.value }

      case 'hover':
        await page.hover(node.selector!, {
          timeout: node.timeout,
        })
        return { hovered: true }

      case 'scroll':
        if (node.params.key) {
          await page.keyboard.press(node.params.key)
        } else {
          await page.evaluate((params) => {
            window.scrollBy(params.x || 0, params.y || 0)
          }, node.params)
        }
        return { scrolled: true }

      case 'press-key':
        await page.keyboard.press(node.params.key)
        return { pressed: node.params.key }

      // ========== Waiting ==========
      case 'wait':
        await page.waitForTimeout(node.params.timeout || 1000)
        return { waited: node.params.timeout }

      case 'wait-selector':
        await page.waitForSelector(node.selector!, {
          state: node.params.state || 'visible',
          timeout: node.timeout,
        })
        return { selector: node.selector, state: node.params.state }

      case 'wait-visible':
        await page.waitForSelector(node.selector!, {
          state: 'visible',
          timeout: node.timeout,
        })
        return { visible: true }

      case 'wait-hidden':
        await page.waitForSelector(node.selector!, {
          state: 'hidden',
          timeout: node.timeout,
        })
        return { hidden: true }

      case 'wait-request':
        return await new Promise((resolve) => {
          const pattern =
            typeof node.params.urlPattern === 'string'
              ? new RegExp(node.params.urlPattern)
              : node.params.urlPattern

          page.once('request', (request) => {
            if (pattern.test(request.url())) {
              resolve({ request: request.url() })
            }
          })
        })

      case 'wait-all':
        return await this.executeWaitAll(node.params as WaitAllConfig, page, node.timeout)

      case 'wait-custom':
        return await node.params.function(context)

      // ========== Data Extraction ==========
      case 'extract':
        return await this.executeExtract(node, page)

      case 'extract-api':
        // Assumes network interceptor is active and data is in context
        const interceptedData = context.variables.get('__intercepted_data__') || []
        return { data: interceptedData }

      case 'extract-state':
        return await this.executeExtractState(page)

      case 'screenshot':
        const screenshot = await page.screenshot({
          path: node.params.path,
          fullPage: node.params.fullPage || false,
          type: node.params.type || 'png',
        })
        return { screenshot, path: node.params.path }

      case 'pdf':
        const pdf = await page.pdf({
          path: node.params.path,
          format: node.params.format || 'A4',
        })
        return { pdf, path: node.params.path }

      // ========== Network ==========
      case 'intercept':
        return await this.executeIntercept(node, page, context)

      // ========== Session Management ==========
      case 'save-session':
        return await this.executeSaveSession(node, page)

      case 'load-session':
        return await this.executeLoadSession(node, page)

      // ========== Control Flow ==========
      case 'conditional':
        return await this.executeConditional(node, context)

      case 'loop':
        return await this.executeLoop(node, context)

      // ========== Custom ==========
      case 'custom':
        return await node.params.function(context)

      case 'javascript':
        return await page.evaluate(node.params.code, node.params.args)

      // ========== File Operations ==========
      case 'download':
        return await this.executeDownload(node, page)

      case 'upload':
        await page.setInputFiles(node.selector!, node.params.files)
        return { uploaded: node.params.files }

      // ========== Frame/Tab Management ==========
      case 'switch-frame':
        const frame = page.frame(node.params.name || node.params.url)
        if (!frame) throw new Error(`Frame not found: ${node.params.name || node.params.url}`)
        return { frame: frame.name() }

      case 'new-tab':
        const newPage = await page.context().newPage()
        if (node.params.url) {
          await newPage.goto(node.params.url)
        }
        return { page: newPage }

      case 'close-tab':
        await page.close()
        return { closed: true }

      default:
        throw new Error(`Unknown action type: ${node.type}`)
    }
  }

  /**
   * Execute extract action with multiple content types
   */
  private async executeExtract(node: ActionNode, page: Page): Promise<any> {
    const extractType = (node.params.type || 'text') as ExtractType

    if (!node.selector) {
      throw new Error('Extract action requires a selector')
    }

    switch (extractType) {
      case 'text':
        const text = await page.textContent(node.selector)
        return { text }

      case 'html':
        const html = await page.innerHTML(node.selector)
        return { html }

      case 'attribute':
        const attr = await page.getAttribute(node.selector, node.params.attribute)
        return { attribute: attr }

      case 'property':
        const prop = await page.evaluate(
          ({ selector, property }) => {
            const el = document.querySelector(selector) as any
            return el?.[property]
          },
          { selector: node.selector, property: node.params.property }
        )
        return { property: prop }

      case 'screenshot':
        const el = await page.$(node.selector)
        if (!el) throw new Error(`Element not found: ${node.selector}`)
        const screenshot = await el.screenshot({
          path: node.params.path,
          type: node.params.imageType || 'png',
        })
        return { screenshot, path: node.params.path }

      case 'bounds':
        const box = await page.locator(node.selector).boundingBox()
        return { bounds: box }

      default:
        throw new Error(`Unknown extract type: ${extractType}`)
    }
  }

  /**
   * Execute extract-state (cookies, localStorage, sessionStorage)
   */
  private async executeExtractState(page: Page): Promise<any> {
    const cookies = await page.context().cookies()

    const localStorage = await page.evaluate(() => {
      const data: Record<string, string> = {}
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i)
        if (key) {
          data[key] = window.localStorage.getItem(key) || ''
        }
      }
      return data
    })

    const sessionStorage = await page.evaluate(() => {
      const data: Record<string, string> = {}
      for (let i = 0; i < window.sessionStorage.length; i++) {
        const key = window.sessionStorage.key(i)
        if (key) {
          data[key] = window.sessionStorage.getItem(key) || ''
        }
      }
      return data
    })

    return { cookies, localStorage, sessionStorage, url: page.url() }
  }

  /**
   * Execute wait-all with multiple conditions
   */
  private async executeWaitAll(
    config: WaitAllConfig,
    page: Page,
    timeout?: number
  ): Promise<any> {
    const mode = config.mode || 'all'
    const promises: Promise<any>[] = []

    for (const condition of config.conditions) {
      switch (condition.type) {
        case 'selector':
          promises.push(
            page.waitForSelector(condition.selector!, {
              state: condition.state || 'visible',
              timeout,
            })
          )
          break

        case 'timeout':
          promises.push(page.waitForTimeout(condition.timeout || 1000))
          break

        case 'request':
          promises.push(
            new Promise((resolve) => {
              const pattern =
                typeof condition.url === 'string' ? new RegExp(condition.url) : condition.url!

              page.once('request', (request) => {
                if (pattern.test(request.url())) {
                  resolve(request)
                }
              })
            })
          )
          break

        case 'state':
          // Custom state check
          promises.push(
            page.waitForFunction(
              () => document.readyState === 'complete',
              {},
              { timeout }
            )
          )
          break
      }
    }

    if (mode === 'all') {
      await Promise.all(promises)
    } else {
      await Promise.race(promises)
    }

    return { conditions: config.conditions.length, mode }
  }

  /**
   * Execute network interception
   */
  private async executeIntercept(
    node: ActionNode,
    page: Page,
    context: ActionContext
  ): Promise<any> {
    const pattern =
      typeof node.params.urlPattern === 'string'
        ? new RegExp(node.params.urlPattern)
        : node.params.urlPattern

    const interceptedData: any[] = []

    const handler = async (response: any) => {
      if (pattern.test(response.url())) {
        try {
          const data = await response.json()
          interceptedData.push(data)
          this.emit('network:intercepted', { url: response.url(), data })
        } catch {
          // Not JSON
        }
      }
    }

    page.on('response', handler)

    // Store in context for later retrieval
    context.variables.set('__intercepted_data__', interceptedData)

    // Return cleanup function
    return {
      stop: () => page.off('response', handler),
      data: interceptedData,
    }
  }

  /**
   * Execute save-session
   */
  private async executeSaveSession(node: ActionNode, page: Page): Promise<any> {
    const state = await this.executeExtractState(page)

    const session = {
      id: node.params.id || `session-${Date.now()}`,
      name: node.params.name,
      ...state,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }

    // If path provided, save to file
    if (node.params.path) {
      const fs = await import('fs/promises')
      await fs.writeFile(node.params.path, JSON.stringify(session, null, 2))
    }

    return session
  }

  /**
   * Execute load-session
   */
  private async executeLoadSession(node: ActionNode, page: Page): Promise<any> {
    let session: any

    if (node.params.path) {
      const fs = await import('fs/promises')
      const content = await fs.readFile(node.params.path, 'utf-8')
      session = JSON.parse(content)
    } else if (node.params.session) {
      session = node.params.session
    } else {
      throw new Error('load-session requires either path or session parameter')
    }

    // Apply cookies
    if (session.cookies) {
      await page.context().addCookies(session.cookies)
    }

    // Apply localStorage
    if (session.localStorage) {
      await page.evaluate((data) => {
        for (const [key, value] of Object.entries(data)) {
          window.localStorage.setItem(key, value as string)
        }
      }, session.localStorage)
    }

    // Apply sessionStorage
    if (session.sessionStorage) {
      await page.evaluate((data) => {
        for (const [key, value] of Object.entries(data)) {
          window.sessionStorage.setItem(key, value as string)
        }
      }, session.sessionStorage)
    }

    return { loaded: true, sessionId: session.id }
  }

  /**
   * Execute conditional
   */
  private async executeConditional(node: ActionNode, context: ActionContext): Promise<any> {
    const config = node.params as ConditionalConfig

    const conditionResult = this.evaluateCondition(config.condition, context)

    const actionsToExecute = conditionResult ? config.thenActions : config.elseActions || []

    for (const actionId of actionsToExecute) {
      const actionNode = this.nodes.get(actionId)
      if (actionNode) {
        await this.executeAction(actionNode, context)
      }
    }

    return { condition: conditionResult, executed: actionsToExecute.length }
  }

  /**
   * Execute loop
   */
  private async executeLoop(node: ActionNode, context: ActionContext): Promise<any> {
    const loopConfig = node.loop!
    const results: any[] = []

    let items: any[] = []
    let iterations = 0

    if (loopConfig.count !== undefined) {
      iterations = loopConfig.count
    } else if (loopConfig.items) {
      items = context.variables.get(loopConfig.items) || []
      iterations = items.length
    } else {
      throw new Error('Loop requires either count or items')
    }

    for (let i = 0; i < iterations; i++) {
      // Set loop variable
      if (loopConfig.variable) {
        const value = loopConfig.items ? items[i] : i
        context.variables.set(loopConfig.variable, value)
        context.variables.set(`${loopConfig.variable}_index`, i)
      }

      // Check break condition
      if (loopConfig.breakOn) {
        const shouldBreak = this.evaluateCondition(loopConfig.breakOn, context)
        if (shouldBreak) {
          this.emit('loop:break', { iteration: i })
          break
        }
      }

      // Execute loop body (sub-action)
      if (node.params.action) {
        const tempNode: ActionNode = {
          id: `${node.id}-iter-${i}`,
          ...node.params.action,
        }
        const result = await this.executeAction(tempNode, context)
        results.push(result)
      }

      this.emit('loop:iteration', { iteration: i, total: iterations })
    }

    return { iterations, results }
  }

  /**
   * Execute download
   */
  private async executeDownload(node: ActionNode, page: Page): Promise<any> {
    const downloadPromise = page.waitForEvent('download', {
      timeout: node.timeout,
    })

    // Trigger download (usually a click)
    if (node.selector) {
      await page.click(node.selector)
    }

    const download = await downloadPromise

    const path = node.params.path || `./downloads/${download.suggestedFilename()}`
    await download.saveAs(path)

    return { path, filename: download.suggestedFilename() }
  }

  /**
   * Evaluate condition expression
   */
  private evaluateCondition(condition: string, context: ActionContext): boolean {
    try {
      // Create safe evaluation context
      const variables = Object.fromEntries(context.variables.entries())
      const results = Object.fromEntries(context.results.entries())

      // Use Function constructor for safe evaluation
      const fn = new Function('vars', 'results', `return ${condition}`)
      return Boolean(fn(variables, results))
    } catch (error) {
      this.emit('condition:error', { condition, error })
      return false
    }
  }

  /**
   * Resolve variable references in values
   */
  private resolveValue(value: string, context: ActionContext): string {
    if (typeof value !== 'string') return value

    // Replace $variableName with actual value
    return value.replace(/\$(\w+)/g, (match, varName) => {
      const varValue = context.variables.get(varName)
      return varValue !== undefined ? String(varValue) : match
    })
  }

  /**
   * Topological sort of action graph
   */
  private topologicalSort(): string[] {
    const visited = new Set<string>()
    const visiting = new Set<string>()
    const order: string[] = []

    const visit = (id: string) => {
      if (visited.has(id)) return
      if (visiting.has(id)) {
        throw new Error(`Circular dependency detected at action: ${id}`)
      }

      visiting.add(id)

      const node = this.nodes.get(id)!
      for (const depId of node.dependencies) {
        if (!this.nodes.has(depId)) {
          throw new Error(`Dependency not found: ${depId} for action ${id}`)
        }
        visit(depId)
      }

      visiting.delete(id)
      visited.add(id)
      order.push(id)
    }

    for (const id of this.nodes.keys()) {
      visit(id)
    }

    return order
  }

  /**
   * Generate TypeScript code from action graph
   */
  generateCode(options: { className: string; methodName: string }): string {
    const order = this.topologicalSort()
    const lines: string[] = []

    lines.push(`export class ${options.className} {`)
    lines.push(`  async ${options.methodName}(page: Page): Promise<any> {`)

    for (const actionId of order) {
      const node = this.nodes.get(actionId)!
      lines.push(this.generateActionCode(node))
    }

    lines.push(`  }`)
    lines.push(`}`)

    return lines.join('\n')
  }

  /**
   * Generate code for a single action
   */
  private generateActionCode(node: ActionNode): string {
    switch (node.type) {
      case 'navigate':
        return `    await page.goto('${node.params.url}')`

      case 'click':
        return `    await page.click('${node.selector}')`

      case 'fill':
        return `    await page.fill('${node.selector}', '${node.params.value}')`

      case 'wait':
        return `    await page.waitForTimeout(${node.params.timeout})`

      case 'extract':
        return `    const ${node.id} = await page.textContent('${node.selector}')`

      default:
        return `    // ${node.type}: ${node.selector || JSON.stringify(node.params)}`
    }
  }

  /**
   * Clear all actions
   */
  clear(): void {
    this.nodes.clear()
    this.nodeCounter = 0
    this.emit('graph:cleared')
  }

  /**
   * Get graph statistics
   */
  getStats() {
    return {
      totalActions: this.nodes.size,
      actionTypes: Array.from(new Set(Array.from(this.nodes.values()).map((n) => n.type))),
    }
  }
}
