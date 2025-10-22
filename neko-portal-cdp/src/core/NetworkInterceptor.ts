/**
 * Module 3: NetworkInterceptor
 * Request/response capture with flexible filtering
 */

import type { Page, Request, Response } from 'playwright'
import { EventEmitter } from './EventEmitter.js'
import type { InterceptFilter, NetworkRequest, NetworkResponse } from './types.js'

export class NetworkInterceptor extends EventEmitter {
  private page: Page
  private filters: InterceptFilter[]
  private active = false
  private requests: NetworkRequest[] = []
  private responses: NetworkResponse[] = []
  private interceptedData: any[] = []

  constructor(page: Page, filters: InterceptFilter[] = []) {
    super()
    this.page = page
    this.filters = filters
  }

  /**
   * Start intercepting network requests
   */
  async start(): Promise<void> {
    if (this.active) return

    this.active = true

    this.page.on('request', this.handleRequest.bind(this))
    this.page.on('response', this.handleResponse.bind(this))

    this.emit('interception:started', { filters: this.filters })
  }

  /**
   * Stop intercepting network requests
   */
  stop(): void {
    if (!this.active) return

    this.active = false

    this.page.removeListener('request', this.handleRequest.bind(this))
    this.page.removeListener('response', this.handleResponse.bind(this))

    this.emit('interception:stopped')
  }

  /**
   * Handle request
   */
  private handleRequest(request: Request): void {
    if (!this.matchesFilter(request)) return

    const networkRequest: NetworkRequest = {
      id: request.url() + '-' + Date.now(),
      url: request.url(),
      method: request.method(),
      resourceType: request.resourceType(),
      headers: request.headers(),
      postData: request.postData() || undefined,
      timestamp: Date.now(),
    }

    this.requests.push(networkRequest)
    this.emit('network:request', { request: networkRequest })
  }

  /**
   * Handle response
   */
  private async handleResponse(response: Response): Promise<void> {
    if (!this.matchesFilter(response.request())) return

    const request: NetworkRequest = {
      id: response.url() + '-' + Date.now(),
      url: response.url(),
      method: response.request().method(),
      resourceType: response.request().resourceType(),
      headers: response.request().headers(),
      timestamp: Date.now(),
    }

    let body: any = undefined

    // Parse response body based on filter
    const filter = this.getMatchingFilter(response.request())
    if (filter) {
      body = await this.parseResponseBody(response, filter.bodyParser || 'json')
    }

    const networkResponse: NetworkResponse = {
      request,
      status: response.status(),
      statusText: response.statusText(),
      headers: response.headers(),
      body,
      contentType: response.headers()['content-type'],
      timestamp: Date.now(),
    }

    this.responses.push(networkResponse)
    this.emit('network:response', { response: networkResponse })

    if (body !== undefined) {
      this.interceptedData.push(body)
      this.emit('data:intercepted', { response: networkResponse, data: body })
    }
  }

  /**
   * Parse response body based on parser type
   */
  private async parseResponseBody(
    response: Response,
    parser: 'json' | 'text' | 'blob' | 'none'
  ): Promise<any> {
    try {
      switch (parser) {
        case 'json':
          return await response.json()
        case 'text':
          return await response.text()
        case 'blob':
          return await response.body()
        case 'none':
        default:
          return undefined
      }
    } catch (error) {
      this.emit('parse:error', { error, url: response.url() })
      return undefined
    }
  }

  /**
   * Check if request matches any filter
   */
  private matchesFilter(request: Request): boolean {
    if (this.filters.length === 0) return true

    return this.filters.some((filter) => {
      // URL pattern matching
      if (filter.urlPattern) {
        const pattern =
          typeof filter.urlPattern === 'string'
            ? new RegExp(filter.urlPattern)
            : filter.urlPattern

        if (!pattern.test(request.url())) {
          return false
        }
      }

      // Resource type matching
      if (filter.resourceTypes && !filter.resourceTypes.includes(request.resourceType())) {
        return false
      }

      // Method matching
      if (filter.methods && !filter.methods.includes(request.method())) {
        return false
      }

      return true
    })
  }

  /**
   * Get the filter that matches this request
   */
  private getMatchingFilter(request: Request): InterceptFilter | undefined {
    return this.filters.find((filter) => {
      if (filter.urlPattern) {
        const pattern =
          typeof filter.urlPattern === 'string'
            ? new RegExp(filter.urlPattern)
            : filter.urlPattern

        return pattern.test(request.url())
      }
      return false
    })
  }

  /**
   * Add a new filter
   */
  addFilter(filter: InterceptFilter): void {
    this.filters.push(filter)
    this.emit('filter:added', { filter })
  }

  /**
   * Clear all filters
   */
  clearFilters(): void {
    this.filters = []
    this.emit('filters:cleared')
  }

  /**
   * Get all captured requests
   */
  getRequests(): NetworkRequest[] {
    return [...this.requests]
  }

  /**
   * Get all captured responses
   */
  getResponses(): NetworkResponse[] {
    return [...this.responses]
  }

  /**
   * Get all intercepted data
   */
  getData(): any[] {
    return [...this.interceptedData]
  }

  /**
   * Clear captured data
   */
  clearRequests(): void {
    this.requests = []
    this.emit('requests:cleared')
  }

  clearResponses(): void {
    this.responses = []
    this.emit('responses:cleared')
  }

  clearData(): void {
    this.interceptedData = []
    this.emit('data:cleared')
  }

  clearAll(): void {
    this.clearRequests()
    this.clearResponses()
    this.clearData()
    this.emit('all:cleared')
  }

  /**
   * Get statistics
   */
  getStats() {
    return {
      requests: this.requests.length,
      responses: this.responses.length,
      interceptedData: this.interceptedData.length,
      filters: this.filters.length,
      active: this.active,
    }
  }
}
