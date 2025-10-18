/**
 * Request Queue
 *
 * Sequential request processing with single browser instance
 * Ensures only one request is processed at a time
 */

import { QueuedRequest, ChatCompletionRequest, ChatCompletionResponse } from './openai-types';
import { v4 as uuidv4 } from 'uuid';

export class RequestQueue {
  private queue: QueuedRequest[] = [];
  private processing: boolean = false;
  private processingRequest: QueuedRequest | null = null;

  /**
   * Add request to queue and return a promise that resolves when complete
   */
  async enqueue(request: ChatCompletionRequest, match: any): Promise<ChatCompletionResponse> {
    return new Promise((resolve, reject) => {
      const queuedRequest: QueuedRequest = {
        id: uuidv4(),
        request,
        match,
        timestamp: Date.now(),
        resolve,
        reject
      };

      this.queue.push(queuedRequest);

      // Start processing if not already running
      if (!this.processing) {
        this.processQueue();
      }
    });
  }

  /**
   * Process queue sequentially
   * This is called automatically when requests are enqueued
   */
  private async processQueue(): Promise<void> {
    if (this.processing) {
      return; // Already processing
    }

    this.processing = true;

    while (this.queue.length > 0) {
      const request = this.queue.shift()!;
      this.processingRequest = request;

      try {
        // The actual execution happens in the API handler
        // This just manages the queue
        console.log(`📋 Processing request ${request.id} (${this.queue.length} remaining)`);
      } catch (error) {
        console.error(`❌ Request ${request.id} failed:`, error);
        request.reject(error as Error);
      }
    }

    this.processingRequest = null;
    this.processing = false;
  }

  /**
   * Get current queue status
   */
  getStatus() {
    return {
      queueLength: this.queue.length,
      processing: this.processing,
      currentRequest: this.processingRequest ? {
        id: this.processingRequest.id,
        timestamp: this.processingRequest.timestamp,
        matchType: this.processingRequest.match.matchType
      } : null
    };
  }

  /**
   * Get next request from queue (for external processing)
   */
  async getNext(): Promise<QueuedRequest | null> {
    if (this.queue.length === 0) {
      return null;
    }

    const request = this.queue.shift()!;
    this.processingRequest = request;
    return request;
  }

  /**
   * Check if queue is currently processing
   */
  isProcessing(): boolean {
    return this.processing;
  }

  /**
   * Get current queue length
   */
  length(): number {
    return this.queue.length;
  }
}

export default RequestQueue;
