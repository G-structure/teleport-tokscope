import { chromium, Browser, Page, BrowserContext } from 'playwright';
import ConversationStateManager from './chatgpt-conversation-state';

interface Cookie {
  name: string;
  value: string;
  domain?: string;
  path?: string;
  expires?: number;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: 'Strict' | 'Lax' | 'None';
}

interface User {
  email?: string;
  name?: string;
  userId?: string;
}

interface SessionData {
  user?: User;
  cookies?: Cookie[];
  tokens?: any;
  metadata?: any;
}

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
}

interface MessageBranch {
  branchIndex: number;
  messageId: string;
  turnId: string | null;
  text: string;
}

interface ConversationTreeNode {
  position: number;
  role: 'user' | 'assistant' | 'system';
  branches: MessageBranch[];
}

interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  created_at: string;
  updated_at: string;
  tree?: ConversationTreeNode[];  // Optional: full branch tree
}

interface Options {
  cdpUrl?: string;
}

class ChatGPTAutomationClient {
  private sessionData: SessionData;
  private browser: Browser | null = null;
  private page: Page | null = null;
  private cdpUrl: string;
  private currentConversation: Conversation | null = null;
  private stateManager: ConversationStateManager | null = null;

  constructor(sessionData: SessionData, options: Options = {}) {
    this.sessionData = sessionData;
    this.cdpUrl = options.cdpUrl || 'http://127.0.0.1:9222';
  }

  async initialize(): Promise<void> {
    console.log(`🚀 Initializing ChatGPT Browser Automation for ${this.sessionData?.user?.email || 'anonymous'}`);

    await this.connectToBrowser();
    await this.loadSessionCookies();

    console.log('✅ Browser automation initialized');
  }

  private async connectToBrowser(): Promise<void> {
    console.log(`🔌 Connecting to browser via CDP: ${this.cdpUrl}...`);
    this.browser = await chromium.connectOverCDP(this.cdpUrl, { timeout: 10000 });

    const contexts = this.browser.contexts();
    const context = contexts[0] || await this.browser.newContext();

    const pages = context.pages();
    this.page = pages[0] || await context.newPage();

    this.page.setDefaultTimeout(30000);
    this.page.setDefaultNavigationTimeout(30000);

    console.log('✅ Connected to browser automation');
  }

  private async loadSessionCookies(): Promise<void> {
    if (!this.page) return;

    console.log('🍪 Loading session cookies...');

    if (this.sessionData?.cookies?.length) {
      await this.page.context().addCookies(this.sessionData.cookies);
      console.log(`✅ Loaded ${this.sessionData.cookies.length} session cookies`);
    } else {
      console.log('⚠️ No session cookies provided - authentication may be required');
    }
  }

  async navigateToChatGPT(): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');

    console.log('🌐 Navigating to ChatGPT...');
    await this.page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded' });
    await this.page.waitForTimeout(2000);
    console.log('✅ Navigated to ChatGPT');
  }

  async isAuthenticated(): Promise<boolean> {
    if (!this.page) throw new Error('Browser not initialized');

    await this.navigateToChatGPT();

    // Check if we're on the login page or see the chat interface
    const isLoginPage = await this.page.evaluate(() => {
      return window.location.href.includes('/auth/login') ||
             document.querySelector('button[data-testid="login-button"]') !== null;
    });

    return !isLoginPage;
  }

  async startNewConversation(trackState: boolean = true): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');

    console.log('💬 Starting new conversation...');

    const isAuth = await this.isAuthenticated();
    if (!isAuth) {
      throw new Error('Not authenticated. Please authenticate first.');
    }

    // Navigate to main page to start fresh
    await this.navigateToChatGPT();

    // Look for "New chat" button and click it
    try {
      const newChatButton = await this.page.locator('a[href="/"], button:has-text("New chat")').first();
      if (await newChatButton.isVisible()) {
        await newChatButton.click();
        await this.page.waitForTimeout(1000);
      }
    } catch (error) {
      // Already on new chat page
    }

    this.currentConversation = {
      id: this.generateConversationId(), // Temporary ID, will be updated after first message
      title: 'New Conversation',
      messages: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    console.log('✅ New conversation started');

    // Initialize state tracking if enabled
    if (trackState) {
      // Will initialize state manager once we get the real conversation UUID
      // (after first message is sent)
      console.log('📊 State tracking enabled - will initialize after first message');
    }
  }

  async sendMessage(message: string, maxRetries: number = 2): Promise<string> {
    if (!this.page) throw new Error('Browser not initialized');
    if (!this.currentConversation) {
      await this.startNewConversation();
    }

    let lastError: Error | null = null;

    for (let retry = 0; retry <= maxRetries; retry++) {
      try {
        if (retry > 0) {
          console.log(`🔄 Retry attempt ${retry}/${maxRetries}...`);
          console.log('⏳ Refreshing page to check for response...');

          // Refresh the page
          await this.page.reload({ waitUntil: 'domcontentloaded' });
          await this.page.waitForTimeout(3000);

          // Check if response appeared after refresh
          const responseAfterRefresh = await this.page.evaluate(() => {
            const messages = Array.from(document.querySelectorAll('[data-message-author-role="assistant"]'));
            const lastMessage = messages[messages.length - 1];
            const text = lastMessage?.textContent?.trim() || '';
            const isGenerating = document.querySelector('button[aria-label*="Stop"]') !== null;

            return {
              text: text.length > 0 ? text : null,
              isGenerating
            };
          });

          if (responseAfterRefresh.text && !responseAfterRefresh.isGenerating) {
            console.log(`✅ Found response after refresh: "${responseAfterRefresh.text.substring(0, 50)}..."`);

            // Store in conversation history
            if (this.currentConversation) {
              this.currentConversation.messages.push({
                role: 'user',
                content: message,
                timestamp: new Date().toISOString()
              });

              this.currentConversation.messages.push({
                role: 'assistant',
                content: responseAfterRefresh.text,
                timestamp: new Date().toISOString()
              });

              this.currentConversation.updated_at = new Date().toISOString();
            }

            console.log(`✅ Received response (${responseAfterRefresh.text.length} characters)`);
            return responseAfterRefresh.text;
          }

          // No response found, will send message again
          console.log('⚠️  No response found after refresh, sending message again...');
        }

        console.log(`📤 Sending message: "${message.substring(0, 50)}${message.length > 50 ? '...' : ''}"`);

        // Click on the ProseMirror editor and type the message
        await this.page.click('div#prompt-textarea');
        await this.page.waitForTimeout(500);
        await this.page.keyboard.type(message);
        await this.page.waitForTimeout(500);

        // Count current messages before sending
        const messageCountBefore = await this.page.evaluate(() => {
          return document.querySelectorAll('[data-message-author-role="assistant"]').length;
        });

        // Click send button
        const sendButton = await this.page.locator('button[data-testid="send-button"]').first();
        await sendButton.click();

        // Wait for response with timeout - refresh after 30s to check
        console.log('⏳ Waiting for response...');
        const maxWaitSeconds = 30; // Wait 30 seconds before refresh
        let attempts = 0;
        let newMessageAppeared = false;

        while (attempts < maxWaitSeconds && !newMessageAppeared) {
          // Check for errors or rate limiting
          const errorState = await this.page.evaluate(() => {
            const errorElem = document.querySelector('[role=alert]');
            const rateLimitElem = Array.from(document.querySelectorAll('div')).find(el =>
              el.textContent && (el.textContent.includes('Too many requests') ||
              el.textContent.includes('rate limit'))
            );
            return {
              hasError: errorElem !== null,
              hasRateLimit: rateLimitElem !== undefined,
              errorText: errorElem ? errorElem.textContent?.trim() : ''
            };
          });

          if (errorState.hasError || errorState.hasRateLimit) {
            throw new Error(`ChatGPT error: ${errorState.errorText || 'Rate limited'}`);
          }

          const messageCountNow = await this.page.evaluate(() => {
            return document.querySelectorAll('[data-message-author-role="assistant"]').length;
          });

          if (messageCountNow > messageCountBefore) {
            // New message appeared, now wait for it to finish streaming
            await this.page.waitForTimeout(2000);

            // Check if the message is still being generated
            const isGenerating = await this.page.evaluate(() => {
              const stopBtn = document.querySelector('button[aria-label*="Stop"]');
              return stopBtn !== null;
            });

            if (!isGenerating) {
              // Wait a bit more for content to render in the DOM
              await this.page.waitForTimeout(1000);

              // Verify the message actually has content
              const hasContent = await this.page.evaluate(() => {
                const messages = Array.from(document.querySelectorAll('[data-message-author-role="assistant"]'));
                const lastMessage = messages[messages.length - 1];
                const text = lastMessage?.textContent?.trim() || '';
                return text.length > 0;
              });

              if (hasContent) {
                newMessageAppeared = true;
                break;
              }
              // If no content yet, continue waiting
            }
          }

          await this.page.waitForTimeout(1000);
          attempts++;

          if (attempts % 10 === 0) {
            console.log('⏳ Still waiting...');
          }
        }

        if (!newMessageAppeared) {
          throw new Error('Response not detected after 30 seconds');
        }

        // Extract the latest response
        const response = await this.extractLatestResponse();

        // Extract conversation UUID from URL if we don't have it yet
        if (this.currentConversation && this.currentConversation.id.startsWith('chatgpt-')) {
          const conversationUuid = await this.extractConversationUuid();
          if (conversationUuid) {
            this.currentConversation.id = conversationUuid;
            console.log(`📝 Conversation UUID: ${conversationUuid}`);

            // Initialize state manager now that we have the real UUID
            if (!this.stateManager) {
              this.stateManager = new ConversationStateManager(conversationUuid);
              await this.stateManager.initialize();
            }
          }
        }

        // Store in conversation history
        if (this.currentConversation) {
          this.currentConversation.messages.push({
            role: 'user',
            content: message,
            timestamp: new Date().toISOString()
          });

          this.currentConversation.messages.push({
            role: 'assistant',
            content: response,
            timestamp: new Date().toISOString()
          });

          this.currentConversation.updated_at = new Date().toISOString();

          // Record to state manager
          if (this.stateManager) {
            const { getAllMessages } = await import('./chatgpt-message-interactions');
            const messages = await getAllMessages(this.page);

            // Record user message
            const userMsg = messages[messages.length - 2]; // Second to last
            if (userMsg && userMsg.role === 'user') {
              await this.stateManager.recordMessage(
                userMsg.index,
                'user',
                userMsg.messageId,
                message,
                1, // Branch index 1 for new messages
                'user',
                userMsg.turnId
              );
            }

            // Record assistant response
            const assistantMsg = messages[messages.length - 1]; // Last message
            if (assistantMsg && assistantMsg.role === 'assistant') {
              await this.stateManager.recordMessage(
                assistantMsg.index,
                'assistant',
                assistantMsg.messageId,
                response,
                1, // Branch index 1 for new messages
                'response',
                assistantMsg.turnId
              );
            }
          }
        }

        console.log(`✅ Received response (${response.length} characters)`);
        return response;

      } catch (error: any) {
        lastError = error;
        console.log(`⚠️  Attempt ${retry + 1}/${maxRetries + 1} failed: ${error.message}`);

        if (retry < maxRetries) {
          console.log('   Will retry...');
        }
      }
    }

    // If we get here, all retries failed
    console.log('⚠️  All retry attempts exhausted, refreshing page...');
    await this.page.reload({ waitUntil: 'domcontentloaded' });
    await this.page.waitForTimeout(3000);
    throw new Error(`Send message failed after ${maxRetries + 1} attempts: ${lastError?.message || 'Unknown error'}`);
  }

  private async extractLatestResponse(): Promise<string> {
    if (!this.page) throw new Error('Browser not initialized');

    // Try multiple selectors to find the response
    const response = await this.page.evaluate(() => {
      // Look for the last assistant message in the conversation
      const messages = Array.from(document.querySelectorAll('[data-message-author-role="assistant"], .agent-turn'));
      const lastMessage = messages[messages.length - 1];

      if (lastMessage) {
        return lastMessage.textContent?.trim() || '';
      }

      return '';
    });

    if (!response) {
      throw new Error('Failed to extract response from ChatGPT');
    }

    return response;
  }

  async batchConversation(messages: string[]): Promise<Conversation> {
    console.log(`🔄 Starting batch conversation with ${messages.length} messages...`);

    await this.startNewConversation();

    for (let i = 0; i < messages.length; i++) {
      console.log(`\n📨 Message ${i + 1}/${messages.length}`);
      await this.sendMessage(messages[i]);

      // Small delay between messages
      if (i < messages.length - 1) {
        await this.page?.waitForTimeout(1000);
      }
    }

    console.log('\n✅ Batch conversation complete');
    return this.getCurrentConversation();
  }

  getCurrentConversation(): Conversation {
    if (!this.currentConversation) {
      throw new Error('No active conversation');
    }
    return this.currentConversation;
  }

  /**
   * Get the current page instance (for advanced usage)
   */
  getPage(): Page {
    if (!this.page) {
      throw new Error('Page not initialized');
    }
    return this.page;
  }

  async exportConversation(): Promise<Conversation> {
    return this.getCurrentConversation();
  }

  async getAllConversations(): Promise<Array<{id: string, title: string, url: string}>> {
    if (!this.page) throw new Error('Browser not initialized');

    console.log('📚 Fetching all conversations from sidebar...');

    await this.navigateToChatGPT();

    const conversations = await this.page.evaluate(() => {
      const chatLinks = Array.from(document.querySelectorAll('a'))
        .filter(el => {
          const href = el.getAttribute('href');
          return href && href.startsWith('/c/');
        })
        .map(el => {
          const href = el.getAttribute('href') || '';
          const id = href.replace('/c/', '');
          return {
            id,
            title: el.textContent?.trim() || 'Untitled',
            url: `https://chatgpt.com${href}`
          };
        });

      // Deduplicate by id
      const seen = new Set();
      return chatLinks.filter(conv => {
        if (seen.has(conv.id)) return false;
        seen.add(conv.id);
        return true;
      });
    });

    console.log(`✅ Found ${conversations.length} conversations`);
    return conversations;
  }

  async extractConversationData(conversationUrl: string): Promise<Conversation> {
    if (!this.page) throw new Error('Browser not initialized');

    console.log(`🔍 Extracting conversation from ${conversationUrl}...`);

    await this.page.goto(conversationUrl, { waitUntil: 'domcontentloaded' });
    await this.page.waitForTimeout(2000);

    const conversationData = await this.page.evaluate(() => {
      const messages: Message[] = [];

      // Find all message groups
      const messageElements = Array.from(document.querySelectorAll('[data-message-author-role]'));

      messageElements.forEach(el => {
        const role = el.getAttribute('data-message-author-role');
        const content = el.textContent?.trim() || '';

        if (role && content) {
          messages.push({
            role: role as 'user' | 'assistant' | 'system',
            content,
            timestamp: new Date().toISOString()
          });
        }
      });

      // Get conversation title
      const titleEl = document.querySelector('title');
      const title = titleEl?.textContent?.replace(' | ChatGPT', '').trim() || 'Untitled';

      // Get conversation ID from URL
      const id = window.location.pathname.replace('/c/', '');

      return { id, title, messages };
    });

    console.log(`  ✅ Extracted ${conversationData.messages.length} messages`);

    return {
      id: conversationData.id,
      title: conversationData.title,
      messages: conversationData.messages,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
  }

  async exportAllConversations(): Promise<Conversation[]> {
    console.log('📦 Exporting all conversations...');

    const conversationList = await this.getAllConversations();
    const allConversations: Conversation[] = [];

    for (let i = 0; i < conversationList.length; i++) {
      const conv = conversationList[i];
      console.log(`\n[${i + 1}/${conversationList.length}] ${conv.title}`);

      try {
        const data = await this.extractConversationData(conv.url);
        allConversations.push(data);
      } catch (error: any) {
        console.error(`  ❌ Failed: ${error.message}`);
      }

      // Small delay between conversations
      await this.page?.waitForTimeout(1000);
    }

    console.log(`\n✅ Successfully exported ${allConversations.length}/${conversationList.length} conversations`);
    return allConversations;
  }

  private generateConversationId(): string {
    return `chatgpt-${Date.now()}-${Math.random().toString(36).substring(7)}`;
  }

  private async extractConversationUuid(): Promise<string | null> {
    if (!this.page) return null;

    try {
      const uuid = await this.page.evaluate(() => {
        const match = window.location.pathname.match(/^\/c\/(.+)$/);
        return match ? match[1] : null;
      });
      return uuid;
    } catch (error) {
      return null;
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      if (!this.browser) {
        await this.connectToBrowser();
      }

      if (!this.page) throw new Error('Page not available');

      await this.page.goto('https://chatgpt.com', { timeout: 10000 });
      console.log('✅ Browser automation connection test successful');
      return true;
    } catch (error: any) {
      console.error(`❌ Browser automation test failed: ${error.message}`);
      return false;
    }
  }

  /**
   * Load an existing conversation by UUID
   * @param conversationId - The conversation UUID
   * @param trackState - Whether to track state (default: true)
   */
  async loadConversation(conversationId: string, trackState: boolean = true): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');

    console.log(`📂 Loading conversation ${conversationId}...`);

    // Initialize state manager if tracking enabled
    if (trackState) {
      this.stateManager = new ConversationStateManager(conversationId);
      await this.stateManager.initialize();
    }

    // Navigate to conversation
    const url = `https://chatgpt.com/c/${conversationId}`;
    await this.page.goto(url, { waitUntil: 'domcontentloaded' });
    await this.page.waitForTimeout(2000);

    // Set current conversation
    this.currentConversation = {
      id: conversationId,
      title: await this.page.evaluate(() => {
        const titleEl = document.querySelector('title');
        return titleEl?.textContent?.replace(' | ChatGPT', '').trim() || 'Untitled';
      }),
      messages: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    console.log(`✅ Loaded conversation: ${this.currentConversation.title}`);

    // Sync state from DOM if tracking
    if (trackState && this.stateManager) {
      await this.syncStateFromDOM();
    }
  }

  /**
   * Sync state from DOM
   * Queries current messages in browser and updates state file
   */
  async syncStateFromDOM(): Promise<void> {
    if (!this.page || !this.stateManager) {
      throw new Error('Browser or state manager not initialized');
    }

    console.log('🔄 Syncing state from DOM...');

    const { getAllMessages, getBranchInfo, getMessageText } = await import('./chatgpt-message-interactions');
    const { v4: uuidv4 } = await import('uuid');
    const messages = await getAllMessages(this.page);

    for (const msg of messages) {
      const branchInfo = await getBranchInfo(this.page, msg.messageId);
      const text = await getMessageText(this.page, msg.messageId);

      // Check if this message/branch already exists in state
      // NOTE: We check by position + branchIndex ONLY, not messageId
      // ChatGPT's DOM uses the same messageId for all branches at a position
      const existingBranches = this.stateManager.getBranchesAtPosition(msg.index);
      const existingBranch = existingBranches.find(
        b => b.branchIndex === branchInfo.current
      );

      if (!existingBranch) {
        // New branch discovered - generate unique synthetic messageId
        // Format: {base-messageId}-b{branchIndex} or just use UUID
        const syntheticMessageId = branchInfo.current === 1
          ? msg.messageId  // Keep original messageId for first branch
          : `${msg.messageId}-b${branchInfo.current}`;  // Synthetic ID for other branches

        await this.stateManager.recordMessage(
          msg.index,
          msg.role,
          syntheticMessageId,
          text,
          branchInfo.current,
          'response', // Unknown how it was created
          msg.turnId
        );
      } else {
        // Branch exists - check if text changed (someone edited manually in browser)
        if (existingBranch.text !== text) {
          console.log(`⚠️  Text changed for position ${msg.index}, branch ${branchInfo.current}`);
          console.log(`     This may indicate manual editing in browser - state NOT auto-updated`);
        }
      }
    }

    console.log('✅ State synced from DOM');
  }

  /**
   * Get current branch path (derived from DOM)
   * Returns array like [1, 2, 1, 3] representing branch indices at each position
   */
  async getCurrentBranchPath(): Promise<number[]> {
    if (!this.page) throw new Error('Browser not initialized');

    const { getAllMessages, getBranchInfo } = await import('./chatgpt-message-interactions');
    const messages = await getAllMessages(this.page);

    const path: number[] = [];
    for (const msg of messages) {
      const branchInfo = await getBranchInfo(this.page, msg.messageId);
      path.push(branchInfo.current);
    }

    return path;
  }

  /**
   * Get branches at a specific position from state
   */
  getBranchesAtPosition(position: number) {
    if (!this.stateManager) {
      throw new Error('State manager not initialized');
    }
    return this.stateManager.getBranchesAtPosition(position);
  }

  /**
   * Get conversation state
   */
  getConversationState() {
    if (!this.stateManager) {
      throw new Error('State manager not initialized');
    }
    return this.stateManager.getState();
  }

  async cleanup(): Promise<void> {
    console.log('🧹 Cleaning up browser automation...');

    // Release state manager lock and save
    if (this.stateManager) {
      await this.stateManager.cleanup();
      this.stateManager = null;
    }

    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.page = null;
    }
  }

  // Static auth extraction methods
  static async extractUserData(page: Page): Promise<User> {
    const userData = await page.evaluate(() => {
      try {
        // Try to extract from various possible locations
        const methods = [
          () => {
            // Check for user data in __NEXT_DATA__
            const nextData = document.querySelector('#__NEXT_DATA__');
            if (nextData) {
              const data = JSON.parse(nextData.textContent || '{}');
              const user = data.props?.pageProps?.user;
              if (user) {
                return {
                  email: user.email,
                  name: user.name,
                  userId: user.id
                };
              }
            }
            return null;
          },
          () => {
            // Check localStorage
            const userStr = localStorage.getItem('user');
            if (userStr) {
              const user = JSON.parse(userStr);
              return {
                email: user.email,
                name: user.name,
                userId: user.id
              };
            }
            return null;
          }
        ];

        for (const method of methods) {
          try {
            const result = method();
            if (result && (result.email || result.name)) {
              return result;
            }
          } catch (e) {
            // Continue to next method
          }
        }

        return null;
      } catch (error) {
        return null;
      }
    });

    if (userData && (userData.email || userData.name)) {
      return userData;
    }

    return {
      email: undefined,
      name: undefined,
      userId: undefined
    };
  }

  static async extractAuthData(page: Page): Promise<SessionData> {
    await page.goto('https://chatgpt.com/', {
      waitUntil: 'domcontentloaded',
      timeout: 30000
    });

    await page.waitForTimeout(3000);

    const userData = await ChatGPTAutomationClient.extractUserData(page);
    const cookies = await page.context().cookies();

    return {
      user: userData,
      cookies: cookies,
      tokens: {},
      metadata: {
        extracted_at: new Date().toISOString(),
        user_agent: await page.evaluate(() => navigator.userAgent),
        extraction_method: 'chatgpt-automation-client'
      }
    };
  }

  /**
   * Regenerate an assistant message (creates a new branch)
   * @param messageId - The message ID of the assistant message to regenerate
   * @returns The new branch number that was created
   */
  async regenerateAssistantMessage(messageId: string): Promise<number> {
    if (!this.page) throw new Error('Browser not initialized');

    const { regenerateResponse, getAllMessages, getMessageText } = await import('./chatgpt-message-interactions');

    // Find message position before regenerating
    const messagesBefore = await getAllMessages(this.page);
    const msgBefore = messagesBefore.find(m => m.messageId === messageId);
    const position = msgBefore?.index || 0;

    // Trigger regeneration
    const newBranchIndex = await regenerateResponse(this.page, messageId);

    // Record to state manager
    if (this.stateManager) {
      const messagesAfter = await getAllMessages(this.page);
      const newMsg = messagesAfter[position];

      if (newMsg && newMsg.role === 'assistant') {
        const text = await getMessageText(this.page, newMsg.messageId);

        await this.stateManager.recordRegenerate(
          position,
          newMsg.messageId,
          newBranchIndex,
          text,
          newMsg.turnId
        );
      }
    }

    return newBranchIndex;
  }

  /**
   * Navigate to a specific branch for a message
   * @param messageId - The message ID
   * @param branchIndex - The branch number to navigate to (1-indexed)
   */
  async navigateToMessageBranch(messageId: string, branchIndex: number): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');

    const { navigateToBranch } = await import('./chatgpt-message-interactions');
    await navigateToBranch(this.page, messageId, branchIndex);
  }

  /**
   * Get branch information for a message
   * @param messageId - The message ID
   * @returns Branch info with current/total branches and navigation availability
   */
  async getMessageBranchInfo(messageId: string): Promise<{current: number, total: number, hasPrevious: boolean, hasNext: boolean}> {
    if (!this.page) throw new Error('Browser not initialized');

    const { getBranchInfo } = await import('./chatgpt-message-interactions');
    return await getBranchInfo(this.page, messageId);
  }

  /**
   * Extract conversation with all branches
   * Navigates through all conversation branches and collects complete conversation tree
   *
   * IMPORTANT: ChatGPT's branching model means that navigating a branch at ANY position
   * affects all subsequent messages. So we extract the full path for each branch variant.
   */
  async extractConversationWithBranches(conversationUrl: string): Promise<Conversation> {
    if (!this.page) throw new Error('Browser not initialized');

    console.log(`🔍 Extracting conversation with branches from ${conversationUrl}...`);

    await this.page.goto(conversationUrl, { waitUntil: 'domcontentloaded' });
    await this.page.waitForTimeout(2000);

    // STRATEGY: Find the FIRST message with branches, navigate to each variant,
    // and for each variant extract the COMPLETE conversation path.
    // This ensures we capture all branch variants of all subsequent messages.

    // Helper: Extract full conversation path (all messages)
    const extractFullPath = async () => {
      return await this.page!.evaluate(() => {
        const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));

        return messages.map((msg, idx) => {
          // Get branch info for this message
          let branchInfo: { currentBranch: number; totalBranches: number } | null = null;
          let container = msg.parentElement;
          let depth = 0;

          while (container && depth < 10) {
            const counterText = container.textContent;
            const match = counterText?.match(/(\d+)\s*\/\s*(\d+)/);

            if (match) {
              branchInfo = {
                currentBranch: parseInt(match[1]),
                totalBranches: parseInt(match[2])
              };
              break;
            }

            container = container.parentElement;
            depth++;
          }

          return {
            position: idx,
            role: msg.getAttribute('data-message-author-role') as string,
            messageId: msg.getAttribute('data-message-id') as string,
            turnId: msg.getAttribute('data-turn-id') as string | null,
            text: msg.textContent?.trim() || '',
            branchInfo
          };
        });
      });
    };

    // Helper: Navigate to specific branch number for a message
    const navigateToBranch = async (msgIndex: number, targetBranch: number) => {
      while (true) {
        const current = await this.page!.evaluate((idx: number) => {
          const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));
          const msg = messages[idx];
          if (!msg) return null;

          let container = msg.parentElement;
          let depth = 0;

          while (container && depth < 10) {
            const counterText = container.textContent;
            const match = counterText?.match(/(\d+)\s*\/\s*(\d+)/);

            if (match) {
              return parseInt(match[1]);
            }

            container = container.parentElement;
            depth++;
          }

          return null;
        }, msgIndex);

        if (current === null) break;
        if (current === targetBranch) break;

        // Navigate next or previous
        if (current < targetBranch) {
          const clicked = await this.page!.evaluate((idx: number) => {
            const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));
            const msg = messages[idx];
            if (!msg) return false;

            let container = msg.parentElement;
            let depth = 0;

            while (container && depth < 10) {
              const buttons = Array.from(container.querySelectorAll('button'));
              const nextBtn = buttons.find((b: Element) =>
                b.getAttribute('aria-label')?.includes('Next response')
              ) as HTMLButtonElement | undefined;

              if (nextBtn && !nextBtn.disabled) {
                nextBtn.click();
                return true;
              }

              container = container.parentElement;
              depth++;
            }

            return false;
          }, msgIndex);

          if (!clicked) break;
          await this.page!.waitForTimeout(800);
        } else {
          const clicked = await this.page!.evaluate((idx: number) => {
            const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));
            const msg = messages[idx];
            if (!msg) return false;

            let container = msg.parentElement;
            let depth = 0;

            while (container && depth < 10) {
              const buttons = Array.from(container.querySelectorAll('button'));
              const prevBtn = buttons.find((b: Element) =>
                b.getAttribute('aria-label')?.includes('Previous response')
              ) as HTMLButtonElement | undefined;

              if (prevBtn && !prevBtn.disabled) {
                prevBtn.click();
                return true;
              }

              container = container.parentElement;
              depth++;
            }

            return false;
          }, msgIndex);

          if (!clicked) break;
          await this.page!.waitForTimeout(800);
        }
      }
    };

    // Step 1: Extract initial path
    const initialPath = await extractFullPath();
    console.log(`  Found ${initialPath.length} messages`);

    // Find first branch point
    let firstBranchPoint = -1;
    let branchInfo: { currentBranch: number; totalBranches: number } | null = null;

    for (let i = 0; i < initialPath.length; i++) {
      if (initialPath[i].branchInfo && initialPath[i].branchInfo!.totalBranches > 1) {
        firstBranchPoint = i;
        branchInfo = initialPath[i].branchInfo!;
        break;
      }
    }

    // If no branches, return simple linear conversation
    if (firstBranchPoint === -1) {
      const tree: ConversationTreeNode[] = initialPath.map(msg => ({
        position: msg.position,
        role: msg.role as 'user' | 'assistant' | 'system',
        branches: [{
          branchIndex: 1,
          messageId: msg.messageId || '',
          turnId: msg.turnId,
          text: msg.text
        }]
      }));

      const conversationData = await this.page.evaluate(() => {
        const titleEl = document.querySelector('title');
        const title = titleEl?.textContent?.replace(' | ChatGPT', '').trim() || 'Untitled';
        const id = window.location.pathname.replace('/c/', '');
        return { id, title };
      });

      return {
        id: conversationData.id,
        title: conversationData.title,
        messages: initialPath.map(m => ({
          role: m.role as 'user' | 'assistant' | 'system',
          content: m.text,
          timestamp: new Date().toISOString()
        })),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        tree
      };
    }

    console.log(`  Branch point at message ${firstBranchPoint}, ${branchInfo!.totalBranches} branches`);

    // Step 2: Extract each branch path
    const allPaths: Array<{ branchNumber: number; messages: any[] }> = [];

    for (let branchIdx = 1; branchIdx <= branchInfo!.totalBranches; branchIdx++) {
      await navigateToBranch(firstBranchPoint, branchIdx);
      await this.page.waitForTimeout(1000);

      const path = await extractFullPath();
      allPaths.push({
        branchNumber: branchIdx,
        messages: path
      });

      console.log(`  ✅ Extracted branch ${branchIdx}: ${path.length} messages`);
    }

    // Step 3: Merge paths into tree structure
    const maxPosition = Math.max(...allPaths.flatMap(p => p.messages.map((m: any) => m.position)));
    const tree: ConversationTreeNode[] = [];

    for (let pos = 0; pos <= maxPosition; pos++) {
      const variants: MessageBranch[] = [];

      allPaths.forEach(path => {
        const msg = path.messages.find((m: any) => m.position === pos);
        if (msg) {
          variants.push({
            branchIndex: path.branchNumber,
            messageId: msg.messageId || '',
            turnId: msg.turnId,
            text: msg.text
          });
        }
      });

      if (variants.length > 0) {
        // Deduplicate by messageId + text
        const unique: MessageBranch[] = [];
        const seen = new Set<string>();

        variants.forEach(v => {
          const key = `${v.messageId}-${v.text.substring(0, 50)}`;
          if (!seen.has(key)) {
            seen.add(key);
            unique.push(v);
          }
        });

        tree.push({
          position: pos,
          role: allPaths[0].messages[pos]?.role as 'user' | 'assistant' | 'system',
          branches: unique
        });
      }
    }

    // Get conversation metadata
    const conversationData = await this.page.evaluate(() => {
      const titleEl = document.querySelector('title');
      const title = titleEl?.textContent?.replace(' | ChatGPT', '').trim() || 'Untitled';
      const id = window.location.pathname.replace('/c/', '');
      return { id, title };
    });

    console.log(`  ✅ Extracted conversation with branches`);

    return {
      id: conversationData.id,
      title: conversationData.title,
      messages: allPaths[0].messages.map((m: any) => ({
        role: m.role as 'user' | 'assistant' | 'system',
        content: m.text,
        timestamp: new Date().toISOString()
      })),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      tree
    };
  }

}

export = ChatGPTAutomationClient;
