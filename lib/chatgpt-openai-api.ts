/**
 * ChatGPT OpenAI-Compatible API
 *
 * Main handler for OpenAI chat completions using ChatGPT browser automation
 */

import ChatGPTAutomationClient from './chatgpt-automation-client';
import ConversationMatcher from './conversation-matcher';
import {
  ChatCompletionRequest,
  ChatCompletionResponse,
  ChatCompletionStreamChunk,
  OpenAIMessage,
  ConversationMatch,
  OpenAIError
} from './openai-types';
import { getAllMessages, getMessageByIndex, editUserMessage } from './chatgpt-message-interactions';
import { v4 as uuidv4 } from 'uuid';

interface SessionData {
  user?: { email?: string };
  cookies?: any[];
}

interface APIOptions {
  cdpUrl?: string;
  stateDir?: string;
  sessionData: SessionData;
}

export class ChatGPTOpenAIAPI {
  private matcher: ConversationMatcher;
  private sessionData: SessionData;
  private cdpUrl: string;

  constructor(options: APIOptions) {
    this.matcher = new ConversationMatcher(options.stateDir);
    this.sessionData = options.sessionData;
    this.cdpUrl = options.cdpUrl || 'http://localhost:9223';
  }

  /**
   * Handle chat completion request
   * Main entry point for /v1/chat/completions
   */
  async handleChatCompletion(request: ChatCompletionRequest): Promise<ChatCompletionResponse> {
    console.log(`\n🔍 Processing chat completion request`);
    console.log(`   Messages: ${request.messages.length}`);
    console.log(`   Stream: ${request.stream || false}`);

    // 1. Find matching conversation
    let match: ConversationMatch;

    if (request.conversation_id && request.branch_path) {
      // Use forced conversation/branch from request
      match = {
        conversationId: request.conversation_id,
        branchPath: request.branch_path,
        matchType: 'exact',
        confidence: 1.0
      };
      console.log(`   Forced conversation: ${request.conversation_id}`);
    } else {
      match = await this.matcher.findConversation(request.messages);
      console.log(`   Match type: ${match.matchType}`);
      console.log(`   Confidence: ${match.confidence}`);
      if (match.conversationId) {
        console.log(`   Conversation: ${match.conversationId}`);
        console.log(`   Branch path: [${match.branchPath.join(', ')}]`);
      }
    }

    // 2. Execute request based on match type
    const client = new ChatGPTAutomationClient(this.sessionData, {
      cdpUrl: this.cdpUrl
    });

    try {
      await client.initialize();

      let response: ChatCompletionResponse;

      switch (match.matchType) {
        case 'exact':
          response = await this.handleExactMatch(client, request, match);
          break;

        case 'prefix':
          response = await this.handlePrefixMatch(client, request, match);
          break;

        case 'diverged':
          response = await this.handleDivergence(client, request, match);
          break;

        case 'new':
          response = await this.handleNewConversation(client, request);
          break;

        default:
          throw new Error(`Unknown match type: ${(match as any).matchType}`);
      }

      return response;

    } finally {
      await client.cleanup();
    }
  }

  /**
   * Handle exact match: conversation exists with exact history
   * Action: Navigate to conversation, return cached response or send next message
   */
  private async handleExactMatch(
    client: ChatGPTAutomationClient,
    request: ChatCompletionRequest,
    match: ConversationMatch
  ): Promise<ChatCompletionResponse> {
    console.log(`\n✅ Exact match - continuing conversation`);

    const { conversationId, branchPath } = match;

    // Load conversation
    await client.loadConversation(conversationId!, true);

    // Navigate to correct branch path
    await this.navigateToBranchPath(client, branchPath);

    // Get messages from browser
    const messages = await getAllMessages(client.getPage());

    // Check if we already have a response for this exact sequence
    if (request.messages.length <= messages.length) {
      // Request matches existing messages - return cached response
      console.log(`   Request matches ${request.messages.length} messages, conversation has ${messages.length}`);

      const lastMessage = request.messages[request.messages.length - 1];

      // If request ends with assistant message, we're retrieving that exact message
      if (lastMessage.role === 'assistant') {
        const lastMessageIndex = request.messages.length - 1;

        if (messages.length > lastMessageIndex) {
          const cachedMessage = messages[lastMessageIndex];

          if (cachedMessage && cachedMessage.role === 'assistant') {
            console.log(`   ✅ Returning cached assistant message at position ${lastMessageIndex}`);

            const { getMessageText } = await import('./chatgpt-message-interactions');
            const cachedResponse = await getMessageText(client.getPage(), cachedMessage.messageId);

            const conversation = client.getCurrentConversation();
            const currentPath = await client.getCurrentBranchPath();

            return this.formatResponse(cachedResponse, conversation.id, currentPath, 'exact');
          }
        }
      }

      // If request ends with user message, find the assistant response that follows
      const lastUserIndex = request.messages.length - 1;

      // In the browser, messages alternate user/assistant
      // So if request has N messages, the response is at position N (if it exists)
      if (messages.length > lastUserIndex) {
        const responseMessage = messages[lastUserIndex + 1];

        if (responseMessage && responseMessage.role === 'assistant') {
          console.log(`   ✅ Returning cached response from position ${lastUserIndex + 1}`);

          const { getMessageText } = await import('./chatgpt-message-interactions');
          const cachedResponse = await getMessageText(client.getPage(), responseMessage.messageId);

          const conversation = client.getCurrentConversation();
          const currentPath = await client.getCurrentBranchPath();

          return this.formatResponse(cachedResponse, conversation.id, currentPath, 'exact');
        }
      }
    }

    // No cached response - need to send the last message
    const lastMessage = request.messages[request.messages.length - 1];

    if (lastMessage.role !== 'user') {
      throw this.createError(
        'Last message must be from user when requesting new response',
        'invalid_request_error'
      );
    }

    if (!lastMessage.content) {
      throw this.createError(
        'Message content cannot be null or empty',
        'invalid_request_error'
      );
    }

    console.log(`   Sending new message`);

    // Send message
    const response = await client.sendMessage(lastMessage.content);

    // Sync state to disk so next request sees updated conversation
    await client.syncStateFromDOM();

    // Get updated conversation info
    const conversation = client.getCurrentConversation();
    const currentPath = await client.getCurrentBranchPath();

    return this.formatResponse(response, conversation.id, currentPath, 'exact');
  }

  /**
   * Handle prefix match: conversation exists, request has additional messages
   * Action: Navigate to conversation, send remaining messages
   */
  private async handlePrefixMatch(
    client: ChatGPTAutomationClient,
    request: ChatCompletionRequest,
    match: ConversationMatch
  ): Promise<ChatCompletionResponse> {
    console.log(`\n➕ Prefix match - continuing with new messages`);

    const { conversationId, branchPath } = match;

    // Load conversation
    await client.loadConversation(conversationId!, true);

    // Navigate to correct branch path
    await this.navigateToBranchPath(client, branchPath);

    // Get messages that are not in the tree yet
    const existingCount = branchPath.length;
    const newMessages = request.messages.slice(existingCount);

    console.log(`   Existing messages: ${existingCount}`);
    console.log(`   New messages: ${newMessages.length}`);

    // Send new messages
    let lastResponse = '';
    for (const msg of newMessages) {
      if (msg.role === 'user') {
        if (!msg.content) {
          throw this.createError(
            'User message content cannot be null or empty',
            'invalid_request_error'
          );
        }
        lastResponse = await client.sendMessage(msg.content);
        // Sync after each message to keep state current
        await client.syncStateFromDOM();
      } else if (msg.role === 'assistant') {
        // Skip assistant messages in input (we can't control ChatGPT's responses)
        console.log(`   ⏭️  Skipping assistant message in input`);
      }
    }

    // Get updated conversation info
    const conversation = client.getCurrentConversation();
    const currentPath = await client.getCurrentBranchPath();

    return this.formatResponse(lastResponse, conversation.id, currentPath, 'prefix');
  }

  /**
   * Handle divergence: history matches up to a point, then diverges
   * Action: Navigate to divergence point, edit user message to create new branch
   */
  private async handleDivergence(
    client: ChatGPTAutomationClient,
    request: ChatCompletionRequest,
    match: ConversationMatch
  ): Promise<ChatCompletionResponse> {
    console.log(`\n🔀 Divergence at position ${match.divergencePoint}`);

    const { conversationId, branchPath, divergencePoint } = match;

    if (divergencePoint === undefined) {
      throw new Error('Divergence point not set');
    }

    // Load conversation
    await client.loadConversation(conversationId!, true);

    // Navigate to correct branch path
    await this.navigateToBranchPath(client, branchPath);

    // Get the diverged message
    const divergedMessage = request.messages[divergencePoint];

    if (divergedMessage.role !== 'user') {
      throw this.createError(
        `Cannot diverge at assistant message (position ${divergencePoint}). Can only edit user messages.`,
        'invalid_request_error'
      );
    }

    if (!divergedMessage.content) {
      throw this.createError(
        'Diverged message content cannot be null or empty',
        'invalid_request_error'
      );
    }

    console.log(`   Editing user message at position ${divergencePoint}`);

    // Get the message at divergence point in the browser
    const messageInBrowser = await getMessageByIndex(client.getPage(), divergencePoint);

    if (!messageInBrowser) {
      throw new Error(`Message not found at position ${divergencePoint}`);
    }

    // Edit the user message (this creates a new branch and regenerates all subsequent messages)
    await editUserMessage(
      client.getPage(),
      messageInBrowser.messageId,
      divergedMessage.content,
      true  // shouldSend = true
    );

    console.log(`   ✅ Created new branch via edit`);

    // Wait for response to complete
    await client.getPage().waitForTimeout(2000);

    // Sync state after creating branch
    await client.syncStateFromDOM();

    // Send any remaining messages after divergence point
    const remainingMessages = request.messages.slice(divergencePoint + 1);
    let lastResponse = '';

    for (const msg of remainingMessages) {
      if (msg.role === 'user') {
        if (!msg.content) {
          throw this.createError(
            'User message content cannot be null or empty',
            'invalid_request_error'
          );
        }
        lastResponse = await client.sendMessage(msg.content);
        // Sync after each message
        await client.syncStateFromDOM();
      }
    }

    // If no remaining messages, extract the response from the edit
    if (remainingMessages.length === 0) {
      const messages = await getAllMessages(client.getPage());
      const lastAssistant = messages.filter(m => m.role === 'assistant').pop();

      if (lastAssistant) {
        const { getMessageText } = await import('./chatgpt-message-interactions');
        lastResponse = await getMessageText(client.getPage(), lastAssistant.messageId);
      }
    }

    // Get updated conversation info
    const conversation = client.getCurrentConversation();
    const currentPath = await client.getCurrentBranchPath();

    return this.formatResponse(lastResponse, conversation.id, currentPath, 'diverged');
  }

  /**
   * Handle new conversation
   * Action: Create new conversation, send all messages
   */
  private async handleNewConversation(
    client: ChatGPTAutomationClient,
    request: ChatCompletionRequest
  ): Promise<ChatCompletionResponse> {
    console.log(`\n🆕 Creating new conversation`);

    // Start new conversation with state tracking
    await client.startNewConversation(true);

    // Send all user messages
    let lastResponse = '';
    for (const msg of request.messages) {
      if (msg.role === 'user') {
        if (!msg.content) {
          throw this.createError(
            'User message content cannot be null or empty',
            'invalid_request_error'
          );
        }
        lastResponse = await client.sendMessage(msg.content);
        // Sync after each message
        await client.syncStateFromDOM();
      } else if (msg.role === 'system') {
        // System messages not supported in UI - log warning
        console.log(`   ⚠️  System message ignored (not supported in ChatGPT UI)`);
      }
    }

    // Get conversation info
    const conversation = client.getCurrentConversation();
    const currentPath = await client.getCurrentBranchPath();

    return this.formatResponse(lastResponse, conversation.id, currentPath, 'new');
  }

  /**
   * Navigate to a specific branch path in the loaded conversation
   */
  private async navigateToBranchPath(
    client: ChatGPTAutomationClient,
    branchPath: number[]
  ): Promise<void> {
    if (branchPath.length === 0) {
      return;
    }

    console.log(`   Navigating to branch path: [${branchPath.join(', ')}]`);

    const messages = await getAllMessages(client.getPage());

    for (let i = 0; i < Math.min(branchPath.length, messages.length); i++) {
      const targetBranch = branchPath[i];
      const message = messages[i];

      if (targetBranch !== 1) {
        // Only navigate if not on default branch
        await client.navigateToMessageBranch(message.messageId, targetBranch);
        await client.getPage().waitForTimeout(500);
      }
    }

    console.log(`   ✅ Navigation complete`);
  }

  /**
   * Format ChatGPT response as OpenAI response
   */
  private formatResponse(
    content: string,
    conversationId: string,
    branchPath: number[],
    matchType: string
  ): ChatCompletionResponse {
    return {
      id: `chatcmpl-${uuidv4()}`,
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model: 'gpt-4',
      choices: [{
        index: 0,
        message: {
          role: 'assistant',
          content
        },
        finish_reason: 'stop'
      }],
      usage: {
        prompt_tokens: 0,
        completion_tokens: 0,
        total_tokens: 0
      },
      chatgpt_metadata: {
        conversation_id: conversationId,
        conversation_url: `https://chatgpt.com/c/${conversationId}`,
        branch_path: branchPath,
        match_type: matchType as any
      }
    };
  }

  /**
   * Create OpenAI-formatted error
   */
  private createError(message: string, type: string): Error {
    const error = new Error(message) as any;
    error.openai_error = {
      error: {
        message,
        type,
        param: null,
        code: null
      }
    };
    return error;
  }

  /**
   * Generate streaming chunks from complete response
   * Returns async generator that yields SSE-formatted chunks
   */
  async *streamResponse(
    content: string,
    conversationId: string,
    branchPath: number[],
    matchType: string
  ): AsyncGenerator<string, void, unknown> {
    const completionId = `chatcmpl-${uuidv4()}`;
    const created = Math.floor(Date.now() / 1000);

    // First chunk: role
    yield `data: ${JSON.stringify({
      id: completionId,
      object: 'chat.completion.chunk',
      created,
      model: 'gpt-4',
      choices: [{
        index: 0,
        delta: { role: 'assistant' },
        finish_reason: null
      }]
    })}\n\n`;

    // Split content into tokens (simple word-based splitting)
    // For better streaming, you could split by characters or use a proper tokenizer
    const words = content.split(' ');
    const chunkSize = 3; // Send 3 words at a time

    for (let i = 0; i < words.length; i += chunkSize) {
      const chunk = words.slice(i, i + chunkSize).join(' ');
      const contentChunk = i + chunkSize < words.length ? chunk + ' ' : chunk;

      yield `data: ${JSON.stringify({
        id: completionId,
        object: 'chat.completion.chunk',
        created,
        model: 'gpt-4',
        choices: [{
          index: 0,
          delta: { content: contentChunk },
          finish_reason: null
        }]
      })}\n\n`;

      // Small delay to simulate streaming
      await new Promise(resolve => setTimeout(resolve, 50));
    }

    // Final chunk with finish_reason
    yield `data: ${JSON.stringify({
      id: completionId,
      object: 'chat.completion.chunk',
      created,
      model: 'gpt-4',
      choices: [{
        index: 0,
        delta: {},
        finish_reason: 'stop'
      }],
      chatgpt_metadata: {
        conversation_id: conversationId,
        conversation_url: `https://chatgpt.com/c/${conversationId}`,
        branch_path: branchPath,
        match_type: matchType
      }
    })}\n\n`;

    // Done marker
    yield 'data: [DONE]\n\n';
  }
}

export default ChatGPTOpenAIAPI;
