/**
 * Module 2: ElementInspector
 * Hover-based element detection, selector generation, metadata extraction
 */

import type { Page, CDPSession } from 'playwright'
import { EventEmitter } from './EventEmitter.js'
import type { ElementPosition, ElementMetadata, ElementSelectors, Bounds } from './types.js'

export class ElementInspector extends EventEmitter {
  private page: Page
  private cdpSession?: CDPSession
  private hoverTrackingEnabled = false
  private lastHoveredElement?: ElementMetadata
  public cache: Map<string, any> = new Map()

  constructor(page: Page) {
    super()
    this.page = page
  }

  /**
   * Get element at specific coordinates
   */
  async getElementAtPoint(pos: ElementPosition): Promise<ElementMetadata | null> {
    if (!this.cdpSession) {
      this.cdpSession = await this.page.context().newCDPSession(this.page)
    }

    try {
      // Get node at position using CDP
      const { nodeId } = await this.cdpSession.send('DOM.getNodeForLocation', {
        x: Math.round(pos.x),
        y: Math.round(pos.y),
        includeUserAgentShadowDOM: true,
      })

      if (!nodeId) {
        return null
      }

      // Get node details
      const { node } = await this.cdpSession.send('DOM.describeNode', {
        nodeId,
      })

      // Get bounding box
      const { model } = await this.cdpSession.send('DOM.getBoxModel', {
        nodeId,
      })

      const bounds: Bounds = {
        x: model.border[0],
        y: model.border[1],
        width: model.border[4] - model.border[0],
        height: model.border[5] - model.border[1],
      }

      // Generate selectors
      const selectors = await this.generateSelectors(nodeId, node)

      // Get computed styles
      const computedStyles = await this.getComputedStyles(nodeId)

      // Build metadata
      const metadata: ElementMetadata = {
        tag: node.localName || node.nodeName.toLowerCase(),
        id: node.attributes?.find((_, i, arr) => arr[i] === 'id')?.[1],
        classes: this.extractClasses(node.attributes),
        attributes: this.extractAttributes(node.attributes),
        text: await this.getElementText(nodeId),
        value: await this.getElementValue(nodeId),
        bounds,
        selectors,
        isVisible: bounds.width > 0 && bounds.height > 0,
        isInteractive: this.isInteractiveElement(node.localName),
        role: node.attributes?.find((_, i, arr) => arr[i] === 'role')?.[1],
        ariaLabel: node.attributes?.find((_, i, arr) => arr[i] === 'aria-label')?.[1],
        computedStyles,
      }

      this.emit('element:inspected', { element: metadata, position: pos })

      return metadata
    } catch (error: any) {
      this.emit('error', { error, position: pos })
      return null
    }
  }

  /**
   * Generate multiple selector strategies
   */
  private async generateSelectors(nodeId: number, node: any): Promise<ElementSelectors> {
    const selectors: ElementSelectors = {
      css: '',
    }

    // ID selector (highest priority)
    const id = node.attributes?.find((_, i: number, arr: any[]) => arr[i] === 'id')?.[1]
    if (id) {
      selectors.id = `#${id}`
      selectors.css = `#${id}`
      return selectors
    }

    // data-testid selector
    const testId = node.attributes?.find((_, i: number, arr: any[]) => arr[i] === 'data-testid')?.[1]
    if (testId) {
      selectors.testId = `[data-testid="${testId}"]`
      selectors.css = `[data-testid="${testId}"]`
      return selectors
    }

    // Generate CSS selector
    selectors.css = await this.generateCSSSelector(nodeId, node)

    // Generate text-based selector
    const text = await this.getElementText(nodeId)
    if (text && text.length < 50) {
      selectors.text = text
    }

    // Generate smart selector (combination)
    selectors.smart = await this.generateSmartSelector(node, text)

    return selectors
  }

  /**
   * Generate CSS selector for element
   */
  private async generateCSSSelector(nodeId: number, node: any): Promise<string> {
    const tag = node.localName || node.nodeName.toLowerCase()
    const classes = this.extractClasses(node.attributes)

    // Try class-based selector
    if (classes.length > 0) {
      const classSelector = `.${classes.join('.')}`
      return `${tag}${classSelector}`
    }

    // Try attribute-based selector
    const attributes = this.extractAttributes(node.attributes)
    const meaningfulAttrs = ['name', 'type', 'placeholder', 'aria-label']

    for (const attr of meaningfulAttrs) {
      if (attributes[attr]) {
        return `${tag}[${attr}="${attributes[attr]}"]`
      }
    }

    // Fallback: nth-of-type
    return `${tag}:nth-of-type(1)`
  }

  /**
   * Generate smart selector (most reliable)
   */
  private async generateSmartSelector(node: any, text?: string): Promise<string> {
    const tag = node.localName || node.nodeName.toLowerCase()
    const attributes = this.extractAttributes(node.attributes)

    // Button with text
    if ((tag === 'button' || attributes.type === 'submit') && text) {
      return `button:has-text("${text}")`
    }

    // Link with text
    if (tag === 'a' && text) {
      return `a:has-text("${text}")`
    }

    // Input with placeholder
    if (tag === 'input' && attributes.placeholder) {
      return `input[placeholder="${attributes.placeholder}"]`
    }

    // Input with name
    if (tag === 'input' && attributes.name) {
      return `input[name="${attributes.name}"]`
    }

    // Aria-label
    if (attributes['aria-label']) {
      return `[aria-label="${attributes['aria-label']}"]`
    }

    // Role
    if (attributes.role) {
      return `[role="${attributes.role}"]`
    }

    // Fallback to CSS
    return this.generateCSSSelector(0, node)
  }

  /**
   * Get computed styles for element
   */
  private async getComputedStyles(nodeId: number): Promise<Record<string, string>> {
    if (!this.cdpSession) return {}

    try {
      const { computedStyle } = await this.cdpSession.send('CSS.getComputedStyleForNode', {
        nodeId,
      })

      const styles: Record<string, string> = {}
      const importantProps = [
        'display',
        'visibility',
        'opacity',
        'position',
        'z-index',
        'cursor',
        'pointer-events',
      ]

      for (const prop of computedStyle) {
        if (importantProps.includes(prop.name)) {
          styles[prop.name] = prop.value
        }
      }

      return styles
    } catch {
      return {}
    }
  }

  /**
   * Get element text content
   */
  private async getElementText(nodeId: number): Promise<string | undefined> {
    try {
      const result = await this.page.evaluate((id) => {
        const element = document.querySelector(`[data-node-id="${id}"]`)
        return element?.textContent?.trim()
      }, nodeId)

      return result || undefined
    } catch {
      return undefined
    }
  }

  /**
   * Get element value (for inputs)
   */
  private async getElementValue(nodeId: number): Promise<string | undefined> {
    try {
      const result = await this.page.evaluate((id) => {
        const element = document.querySelector(`[data-node-id="${id}"]`) as HTMLInputElement
        return element?.value
      }, nodeId)

      return result || undefined
    } catch {
      return undefined
    }
  }

  /**
   * Extract classes from attributes array
   */
  private extractClasses(attributes?: any[]): string[] {
    if (!attributes) return []

    const classIndex = attributes.findIndex((attr) => attr === 'class')
    if (classIndex === -1 || classIndex === attributes.length - 1) return []

    const classList = attributes[classIndex + 1]
    return classList.split(/\s+/).filter(Boolean)
  }

  /**
   * Extract attributes from attributes array
   */
  private extractAttributes(attributes?: any[]): Record<string, string> {
    if (!attributes) return {}

    const attrs: Record<string, string> = {}
    for (let i = 0; i < attributes.length; i += 2) {
      attrs[attributes[i]] = attributes[i + 1]
    }

    return attrs
  }

  /**
   * Check if element is interactive
   */
  private isInteractiveElement(tag: string): boolean {
    const interactiveTags = ['a', 'button', 'input', 'select', 'textarea', 'label']
    return interactiveTags.includes(tag)
  }

  /**
   * Enable hover tracking (emits events on mouse move)
   */
  async enableHoverTracking(): Promise<void> {
    if (this.hoverTrackingEnabled) return

    this.hoverTrackingEnabled = true

    await this.page.exposeFunction('__elementInspectorHover', async (x: number, y: number) => {
      const element = await this.getElementAtPoint({ x, y })

      if (element && element !== this.lastHoveredElement) {
        this.lastHoveredElement = element
        this.emit('element:hover', { element, position: { x, y } })
      }
    })

    await this.page.evaluate(() => {
      document.addEventListener('mousemove', (e: MouseEvent) => {
        // @ts-ignore
        window.__elementInspectorHover(e.clientX, e.clientY)
      })
    })

    this.emit('hover-tracking:enabled')
  }

  /**
   * Disable hover tracking
   */
  async disableHoverTracking(): Promise<void> {
    this.hoverTrackingEnabled = false
    this.lastHoveredElement = undefined

    await this.page.evaluate(() => {
      document.removeEventListener('mousemove', () => {})
    })

    this.emit('hover-tracking:disabled')
  }

  /**
   * Cleanup
   */
  async destroy(): Promise<void> {
    if (this.hoverTrackingEnabled) {
      await this.disableHoverTracking()
    }

    if (this.cdpSession) {
      await this.cdpSession.detach().catch(() => {})
      this.cdpSession = undefined
    }

    this.cache.clear()
    this.removeAllListeners()
  }
}
