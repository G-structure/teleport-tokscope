/**
 * Module 6: CoordinateMapper
 * Multi-layer coordinate transformation (canvas → display → browser)
 */

import { EventEmitter } from './EventEmitter.js'
import type { LayerDimensions, CoordinateTransform, Point, Bounds } from './types.js'

export class CoordinateMapper extends EventEmitter {
  private canvasDimensions: LayerDimensions
  private displayDimensions: LayerDimensions
  private browserDimensions: LayerDimensions
  private canvasToDisplayTransform: CoordinateTransform
  private displayToBrowserTransform: CoordinateTransform

  constructor(
    canvasDimensions: LayerDimensions,
    displayDimensions: LayerDimensions,
    browserDimensions: LayerDimensions
  ) {
    super()

    this.canvasDimensions = canvasDimensions
    this.displayDimensions = displayDimensions
    this.browserDimensions = browserDimensions

    this.canvasToDisplayTransform = this.calculateTransform(
      canvasDimensions,
      displayDimensions
    )
    this.displayToBrowserTransform = this.calculateTransform(
      displayDimensions,
      browserDimensions
    )

    this.emit('mapper:initialized', {
      canvas: canvasDimensions,
      display: displayDimensions,
      browser: browserDimensions,
    })
  }

  /**
   * Calculate coordinate transform between two layers
   */
  private calculateTransform(
    source: LayerDimensions,
    target: LayerDimensions
  ): CoordinateTransform {
    return {
      scaleX: target.width / source.width,
      scaleY: target.height / source.height,
      offsetX: (target.offsetX || 0) - (source.offsetX || 0),
      offsetY: (target.offsetY || 0) - (source.offsetY || 0),
    }
  }

  /**
   * Transform point from canvas to display coordinates
   */
  canvasToDisplay(point: Point): Point {
    return {
      x: point.x * this.canvasToDisplayTransform.scaleX + this.canvasToDisplayTransform.offsetX,
      y: point.y * this.canvasToDisplayTransform.scaleY + this.canvasToDisplayTransform.offsetY,
    }
  }

  /**
   * Transform point from display to browser coordinates
   */
  displayToBrowser(point: Point): Point {
    return {
      x:
        Math.round(
          point.x * this.displayToBrowserTransform.scaleX +
            this.displayToBrowserTransform.offsetX
        ),
      y:
        Math.round(
          point.y * this.displayToBrowserTransform.scaleY +
            this.displayToBrowserTransform.offsetY
        ),
    }
  }

  /**
   * Transform point from canvas directly to browser (one-step)
   */
  canvasToBrowser(point: Point): Point {
    const displayPoint = this.canvasToDisplay(point)
    return this.displayToBrowser(displayPoint)
  }

  /**
   * Transform point from browser to display coordinates (inverse)
   */
  browserToDisplay(point: Point): Point {
    return {
      x:
        (point.x - this.displayToBrowserTransform.offsetX) /
        this.displayToBrowserTransform.scaleX,
      y:
        (point.y - this.displayToBrowserTransform.offsetY) /
        this.displayToBrowserTransform.scaleY,
    }
  }

  /**
   * Transform point from display to canvas coordinates (inverse)
   */
  displayToCanvas(point: Point): Point {
    return {
      x:
        (point.x - this.canvasToDisplayTransform.offsetX) /
        this.canvasToDisplayTransform.scaleX,
      y:
        (point.y - this.canvasToDisplayTransform.offsetY) /
        this.canvasToDisplayTransform.scaleY,
    }
  }

  /**
   * Transform point from browser directly to canvas (one-step inverse)
   */
  browserToCanvas(point: Point): Point {
    const displayPoint = this.browserToDisplay(point)
    return this.displayToCanvas(displayPoint)
  }

  /**
   * Transform bounds from browser to canvas coordinates
   */
  browserBoundsToCanvas(bounds: Bounds): Bounds {
    const topLeft = this.browserToCanvas({ x: bounds.x, y: bounds.y })
    const bottomRight = this.browserToCanvas({
      x: bounds.x + bounds.width,
      y: bounds.y + bounds.height,
    })

    return {
      x: topLeft.x,
      y: topLeft.y,
      width: bottomRight.x - topLeft.x,
      height: bottomRight.y - topLeft.y,
    }
  }

  /**
   * Transform bounds from canvas to browser coordinates
   */
  canvasBoundsToBrowser(bounds: Bounds): Bounds {
    const topLeft = this.canvasToBrowser({ x: bounds.x, y: bounds.y })
    const bottomRight = this.canvasToBrowser({
      x: bounds.x + bounds.width,
      y: bounds.y + bounds.height,
    })

    return {
      x: topLeft.x,
      y: topLeft.y,
      width: bottomRight.x - topLeft.x,
      height: bottomRight.y - topLeft.y,
    }
  }

  /**
   * Check if a canvas point hits a browser bounds
   */
  hitTest(canvasPoint: Point, browserBounds: Bounds): boolean {
    const browserPoint = this.canvasToBrowser(canvasPoint)

    return (
      browserPoint.x >= browserBounds.x &&
      browserPoint.x <= browserBounds.x + browserBounds.width &&
      browserPoint.y >= browserBounds.y &&
      browserPoint.y <= browserBounds.y + browserBounds.height
    )
  }

  /**
   * Update dimensions (e.g., on window resize)
   */
  updateDimensions(options: {
    canvas?: LayerDimensions
    display?: LayerDimensions
    browser?: LayerDimensions
  }): void {
    if (options.canvas) {
      this.canvasDimensions = options.canvas
      this.canvasToDisplayTransform = this.calculateTransform(
        this.canvasDimensions,
        this.displayDimensions
      )
    }

    if (options.display) {
      this.displayDimensions = options.display
      this.canvasToDisplayTransform = this.calculateTransform(
        this.canvasDimensions,
        this.displayDimensions
      )
      this.displayToBrowserTransform = this.calculateTransform(
        this.displayDimensions,
        this.browserDimensions
      )
    }

    if (options.browser) {
      this.browserDimensions = options.browser
      this.displayToBrowserTransform = this.calculateTransform(
        this.displayDimensions,
        this.browserDimensions
      )
    }

    this.emit('dimensions:updated', {
      canvas: this.canvasDimensions,
      display: this.displayDimensions,
      browser: this.browserDimensions,
    })
  }

  /**
   * Get current dimensions
   */
  getDimensions() {
    return {
      canvas: { ...this.canvasDimensions },
      display: { ...this.displayDimensions },
      browser: { ...this.browserDimensions },
    }
  }

  /**
   * Get current transforms
   */
  getTransforms() {
    return {
      canvasToDisplay: { ...this.canvasToDisplayTransform },
      displayToBrowser: { ...this.displayToBrowserTransform },
    }
  }

  /**
   * Calculate scaling factor for a specific layer pair
   */
  getScaleFactor(from: 'canvas' | 'display', to: 'display' | 'browser'): { x: number; y: number } {
    if (from === 'canvas' && to === 'display') {
      return {
        x: this.canvasToDisplayTransform.scaleX,
        y: this.canvasToDisplayTransform.scaleY,
      }
    }

    if (from === 'display' && to === 'browser') {
      return {
        x: this.displayToBrowserTransform.scaleX,
        y: this.displayToBrowserTransform.scaleY,
      }
    }

    // canvas to browser (combined)
    return {
      x: this.canvasToDisplayTransform.scaleX * this.displayToBrowserTransform.scaleX,
      y: this.canvasToDisplayTransform.scaleY * this.displayToBrowserTransform.scaleY,
    }
  }
}
