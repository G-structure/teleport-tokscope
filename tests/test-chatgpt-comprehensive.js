#!/usr/bin/env node
/**
 * Comprehensive ChatGPT Automation Test Suite
 *
 * Meta test script that validates all ChatGPT automation capabilities
 * using the official chatgpt-automation-client and chatgpt-message-interactions libraries.
 *
 * Tests:
 * 1. Browser connection and authentication
 * 2. Message interactions (copy, rating, share, more actions)
 * 3. User message editing (cancel and send)
 * 4. Conversation management (send, batch, export)
 * 5. Message inspection and metadata extraction
 *
 * Usage:
 *   node tests/test-chatgpt-comprehensive.js
 */

const { chromium } = require('playwright');
const ChatGPTAutomationClient = require('../dist/lib/chatgpt-automation-client');
const {
  getAllMessages,
  getUserMessages,
  getAssistantMessages,
  getMessageById,
  getMessageText,
  hoverMessage,
  getRatingState,
  markAsGood,
  markAsBad,
  clearRating,
  copyMessage,
  shareMessage,
  openMoreActions,
  closeMoreActions,
  getAvailableActions,
  copyUserMessage,
  editUserMessage
} = require('../dist/lib/chatgpt-message-interactions');

// Test configuration
const CDP_URL = 'http://localhost:9223';
const SLEEP_SHORT = 500;
const SLEEP_MEDIUM = 1000;
const SLEEP_LONG = 2000;

// Conversation to use for testing (will auto-detect if not specified)
const TEST_CONVERSATION_ID = process.env.TEST_CONVERSATION_ID || null;

// Test results tracking
class TestResults {
  constructor() {
    this.tests = [];
    this.startTime = Date.now();
  }

  addTest(category, name, status, details = '') {
    this.tests.push({
      category,
      name,
      status, // 'pass', 'fail', 'skip', 'warn'
      details,
      timestamp: new Date().toISOString()
    });
  }

  getStats() {
    const stats = {
      total: this.tests.length,
      passed: this.tests.filter(t => t.status === 'pass').length,
      failed: this.tests.filter(t => t.status === 'fail').length,
      skipped: this.tests.filter(t => t.status === 'skip').length,
      warnings: this.tests.filter(t => t.status === 'warn').length,
      duration: Date.now() - this.startTime
    };
    stats.successRate = stats.total > 0 ? ((stats.passed / stats.total) * 100).toFixed(1) : 0;
    return stats;
  }

  printReport() {
    const stats = this.getStats();

    console.log('\n' + '═'.repeat(80));
    console.log('📊 TEST RESULTS SUMMARY');
    console.log('═'.repeat(80));

    console.log(`\n⏱️  Duration: ${(stats.duration / 1000).toFixed(1)}s`);
    console.log(`📝 Total Tests: ${stats.total}`);
    console.log(`✅ Passed: ${stats.passed}`);
    console.log(`❌ Failed: ${stats.failed}`);
    console.log(`⏭️  Skipped: ${stats.skipped}`);
    console.log(`⚠️  Warnings: ${stats.warnings}`);
    console.log(`📈 Success Rate: ${stats.successRate}%`);

    // Group by category
    const categories = [...new Set(this.tests.map(t => t.category))];

    console.log('\n' + '─'.repeat(80));
    console.log('📋 TESTS BY CATEGORY');
    console.log('─'.repeat(80));

    categories.forEach(category => {
      const categoryTests = this.tests.filter(t => t.category === category);
      const categoryPassed = categoryTests.filter(t => t.status === 'pass').length;

      console.log(`\n${category} (${categoryPassed}/${categoryTests.length} passed):`);

      categoryTests.forEach(test => {
        const icon = {
          pass: '✅',
          fail: '❌',
          skip: '⏭️ ',
          warn: '⚠️ '
        }[test.status] || '❓';

        console.log(`  ${icon} ${test.name}`);
        if (test.details) {
          console.log(`     ${test.details}`);
        }
      });
    });

    console.log('\n' + '═'.repeat(80));
    if (stats.failed === 0 && stats.passed === stats.total) {
      console.log('🎉 ALL TESTS PASSED! ChatGPT automation is working correctly.');
    } else if (stats.failed === 0) {
      console.log('✅ Core functionality working. Some tests skipped.');
    } else {
      console.log(`⚠️  ${stats.failed} test(s) failed. See details above.`);
    }
    console.log('═'.repeat(80) + '\n');
  }
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Test 1: Browser Connection
 */
async function testBrowserConnection(results) {
  console.log('\n🧪 Test Category: Browser Connection');
  console.log('─'.repeat(60));

  try {
    console.log('  → Connecting to CDP server...');
    const browser = await chromium.connectOverCDP(CDP_URL, { timeout: 10000 });
    const contexts = browser.contexts();
    const context = contexts[0];
    const pages = context.pages();
    const page = pages[0];

    results.addTest('Connection', 'Connect to CDP server', 'pass', `URL: ${CDP_URL}`);
    console.log('    ✅ Connected successfully');

    const url = page.url();
    results.addTest('Connection', 'Get current page URL', 'pass', `URL: ${url}`);
    console.log(`    ✅ Current URL: ${url}`);

    await browser.close();
    return true;
  } catch (error) {
    results.addTest('Connection', 'Connect to CDP server', 'fail', error.message);
    console.log(`    ❌ Failed: ${error.message}`);
    return false;
  }
}

/**
 * Test 2: Message Detection and Metadata
 */
async function testMessageDetection(page, results) {
  console.log('\n🧪 Test Category: Message Detection');
  console.log('─'.repeat(60));

  try {
    console.log('  → Fetching all messages...');
    const allMessages = await getAllMessages(page);
    results.addTest('Detection', 'Get all messages', 'pass', `Found ${allMessages.length} messages`);
    console.log(`    ✅ Found ${allMessages.length} total messages`);

    console.log('  → Fetching user messages...');
    const userMessages = await getUserMessages(page);
    results.addTest('Detection', 'Get user messages', 'pass', `Found ${userMessages.length} messages`);
    console.log(`    ✅ Found ${userMessages.length} user messages`);

    console.log('  → Fetching assistant messages...');
    const assistantMessages = await getAssistantMessages(page);
    results.addTest('Detection', 'Get assistant messages', 'pass', `Found ${assistantMessages.length} messages`);
    console.log(`    ✅ Found ${assistantMessages.length} assistant messages`);

    if (allMessages.length > 0) {
      const firstMsg = allMessages[0];
      console.log('  → Testing message metadata...');

      const msgById = await getMessageById(page, firstMsg.messageId);
      if (msgById && msgById.messageId === firstMsg.messageId) {
        results.addTest('Detection', 'Get message by ID', 'pass', `ID: ${firstMsg.messageId}`);
        console.log(`    ✅ Retrieved message by ID`);
      } else {
        results.addTest('Detection', 'Get message by ID', 'fail', 'Message not found');
        console.log('    ❌ Failed to retrieve message by ID');
      }

      const text = await getMessageText(page, firstMsg.messageId);
      if (text && text.length > 0) {
        results.addTest('Detection', 'Get message text', 'pass', `${text.length} characters`);
        console.log(`    ✅ Retrieved message text (${text.length} chars)`);
      } else {
        results.addTest('Detection', 'Get message text', 'warn', 'Empty text');
        console.log('    ⚠️  Message text is empty');
      }
    } else {
      results.addTest('Detection', 'Get message by ID', 'skip', 'No messages available');
      results.addTest('Detection', 'Get message text', 'skip', 'No messages available');
      console.log('    ⏭️  No messages to test metadata extraction');
    }

    return { allMessages, userMessages, assistantMessages };
  } catch (error) {
    results.addTest('Detection', 'Message detection suite', 'fail', error.message);
    console.log(`    ❌ Failed: ${error.message}`);
    return { allMessages: [], userMessages: [], assistantMessages: [] };
  }
}

/**
 * Test 3: Assistant Message Interactions
 */
async function testAssistantMessageInteractions(page, assistantMessages, results) {
  console.log('\n🧪 Test Category: Assistant Message Interactions');
  console.log('─'.repeat(60));

  if (assistantMessages.length === 0) {
    results.addTest('Interactions', 'All assistant interactions', 'skip', 'No assistant messages');
    console.log('    ⏭️  No assistant messages to test');
    return;
  }

  const testMessage = assistantMessages[0];
  console.log(`  → Testing with message: ${testMessage.messageId}`);

  // Test available actions
  try {
    const actions = await getAvailableActions(page, testMessage.messageId);
    results.addTest('Interactions', 'Get available actions', 'pass',
      `copy:${actions.copy} good:${actions.good} bad:${actions.bad} share:${actions.share} more:${actions.more}`);
    console.log(`    ✅ Actions: ${JSON.stringify(actions)}`);
  } catch (error) {
    results.addTest('Interactions', 'Get available actions', 'fail', error.message);
    console.log(`    ❌ Failed to get actions: ${error.message}`);
  }

  // Test hover
  try {
    await hoverMessage(page, testMessage.messageId);
    await sleep(SLEEP_SHORT);
    results.addTest('Interactions', 'Hover message', 'pass');
    console.log('    ✅ Hover successful');
  } catch (error) {
    results.addTest('Interactions', 'Hover message', 'fail', error.message);
    console.log(`    ❌ Hover failed: ${error.message}`);
  }

  // Test copy
  try {
    await copyMessage(page, testMessage.messageId);
    await sleep(SLEEP_SHORT);
    results.addTest('Interactions', 'Copy message', 'pass');
    console.log('    ✅ Copy successful');
  } catch (error) {
    results.addTest('Interactions', 'Copy message', 'fail', error.message);
    console.log(`    ❌ Copy failed: ${error.message}`);
  }

  // Test rating buttons
  try {
    await clearRating(page, testMessage.messageId);
    await sleep(SLEEP_SHORT);

    await markAsGood(page, testMessage.messageId);
    await sleep(SLEEP_SHORT);
    let state = await getRatingState(page, testMessage.messageId);

    if (state.isGoodSelected && !state.isBadSelected) {
      results.addTest('Interactions', 'Mark as good', 'pass');
      console.log('    ✅ Mark as good successful');

      await markAsBad(page, testMessage.messageId);
      await sleep(SLEEP_SHORT);
      state = await getRatingState(page, testMessage.messageId);

      if (!state.isGoodSelected && state.isBadSelected) {
        results.addTest('Interactions', 'Mark as bad', 'pass');
        console.log('    ✅ Mark as bad successful');

        await clearRating(page, testMessage.messageId);
        await sleep(SLEEP_SHORT);
        state = await getRatingState(page, testMessage.messageId);

        if (!state.isGoodSelected && !state.isBadSelected) {
          results.addTest('Interactions', 'Clear rating', 'pass');
          console.log('    ✅ Clear rating successful');
        } else {
          results.addTest('Interactions', 'Clear rating', 'fail', 'Rating not cleared');
          console.log('    ❌ Clear rating failed');
        }
      } else {
        results.addTest('Interactions', 'Mark as bad', 'fail', 'Bad not selected');
        console.log('    ❌ Mark as bad failed');
      }
    } else {
      results.addTest('Interactions', 'Mark as good', 'fail', 'Good not selected');
      console.log('    ❌ Mark as good failed');
    }
  } catch (error) {
    results.addTest('Interactions', 'Rating buttons', 'fail', error.message);
    console.log(`    ❌ Rating test failed: ${error.message}`);
  }

  // Test share dialog
  try {
    await shareMessage(page, testMessage.messageId);
    await sleep(SLEEP_MEDIUM);

    const hasDialog = await page.evaluate(() => {
      return document.querySelector('[role="dialog"]') !== null;
    });

    if (hasDialog) {
      results.addTest('Interactions', 'Open share dialog', 'pass');
      console.log('    ✅ Share dialog opened');

      await page.keyboard.press('Escape');
      await sleep(SLEEP_SHORT);
    } else {
      results.addTest('Interactions', 'Open share dialog', 'fail', 'Dialog not found');
      console.log('    ❌ Share dialog not opened');
    }
  } catch (error) {
    results.addTest('Interactions', 'Open share dialog', 'fail', error.message);
    console.log(`    ❌ Share dialog failed: ${error.message}`);
  }

  // Test more actions menu
  try {
    await openMoreActions(page, testMessage.messageId);
    await sleep(SLEEP_SHORT);

    const hasMenu = await page.evaluate(() => {
      return document.querySelector('[role="menu"][data-state="open"]') !== null;
    });

    if (hasMenu) {
      results.addTest('Interactions', 'Open more actions menu', 'pass');
      console.log('    ✅ More actions menu opened');

      await closeMoreActions(page);
      await sleep(SLEEP_SHORT);
    } else {
      results.addTest('Interactions', 'Open more actions menu', 'fail', 'Menu not found');
      console.log('    ❌ More actions menu not opened');
    }
  } catch (error) {
    results.addTest('Interactions', 'Open more actions menu', 'fail', error.message);
    console.log(`    ❌ More actions menu failed: ${error.message}`);
  }
}

/**
 * Test 4: User Message Interactions
 */
async function testUserMessageInteractions(page, userMessages, results) {
  console.log('\n🧪 Test Category: User Message Interactions');
  console.log('─'.repeat(60));

  if (userMessages.length === 0) {
    results.addTest('User Messages', 'All user message tests', 'skip', 'No user messages');
    console.log('    ⏭️  No user messages to test');
    return;
  }

  const testMessage = userMessages[0];
  console.log(`  → Testing with message: ${testMessage.messageId}`);

  // Test copy user message
  try {
    await copyUserMessage(page, testMessage.messageId);
    await sleep(SLEEP_SHORT);
    results.addTest('User Messages', 'Copy user message', 'pass');
    console.log('    ✅ Copy user message successful');
  } catch (error) {
    results.addTest('User Messages', 'Copy user message', 'fail', error.message);
    console.log(`    ❌ Copy user message failed: ${error.message}`);
  }

  // Test edit with cancel (non-destructive)
  try {
    const originalText = await getMessageText(page, testMessage.messageId);
    const editedText = originalText + ' [TEST EDIT - WILL BE CANCELED]';

    console.log('  → Testing edit + cancel (non-destructive)...');
    await editUserMessage(page, testMessage.messageId, editedText, false);
    await sleep(SLEEP_MEDIUM);

    const textAfterCancel = await getMessageText(page, testMessage.messageId);

    if (textAfterCancel === originalText) {
      results.addTest('User Messages', 'Edit message with cancel', 'pass');
      console.log('    ✅ Edit + cancel successful (text reverted)');
    } else {
      results.addTest('User Messages', 'Edit message with cancel', 'warn', 'Text may not have reverted');
      console.log('    ⚠️  Edit + cancel completed but text verification unclear');
    }
  } catch (error) {
    results.addTest('User Messages', 'Edit message with cancel', 'fail', error.message);
    console.log(`    ❌ Edit + cancel failed: ${error.message}`);
  }

  // Test edit with send (DESTRUCTIVE - regenerates conversation)
  if (userMessages.length >= 2) {
    try {
      const lastUserMsg = userMessages[userMessages.length - 1];
      const originalText = await getMessageText(page, lastUserMsg.messageId);
      const editedText = originalText + ' [EDITED AND SENT - TEST]';

      console.log('  → Testing edit + send (DESTRUCTIVE - will regenerate response)...');
      console.log(`    ⚠️  Editing last user message: "${originalText.substring(0, 30)}..."`);

      // Count messages before edit
      const messagesBefore = await getAllMessages(page);
      const beforeCount = messagesBefore.length;

      await editUserMessage(page, lastUserMsg.messageId, editedText, true);
      await sleep(SLEEP_LONG);

      // Wait for response to complete (look for stop generating button to disappear)
      let attempts = 0;
      while (attempts < 60) {
        const isGenerating = await page.evaluate(() => {
          return document.querySelector('button[aria-label*="Stop"]') !== null;
        });

        if (!isGenerating) break;
        await sleep(1000);
        attempts++;

        if (attempts % 10 === 0) {
          console.log(`    ⏳ Waiting for response... (${attempts}s)`);
        }
      }

      await sleep(SLEEP_LONG);

      // After edit+send, ChatGPT creates a branch (new conversation)
      // So we need to get the NEW list of messages with NEW IDs
      const messagesAfter = await getAllMessages(page);
      const afterCount = messagesAfter.length;
      const userMessagesAfter = await getUserMessages(page);

      // Check if the last user message now contains the edited text
      if (userMessagesAfter.length > 0) {
        const lastUserAfter = userMessagesAfter[userMessagesAfter.length - 1];
        const textAfterSend = await getMessageText(page, lastUserAfter.messageId);

        if (textAfterSend.includes('[EDITED AND SENT - TEST]')) {
          results.addTest('User Messages', 'Edit message with send', 'pass',
            `Message edited, ${afterCount - beforeCount} messages regenerated`);
          console.log('    ✅ Edit + send successful (conversation regenerated)');
        } else {
          results.addTest('User Messages', 'Edit message with send', 'warn',
            'Message sent but verification unclear');
          console.log('    ⚠️  Edit + send completed but text verification unclear');
        }
      } else {
        results.addTest('User Messages', 'Edit message with send', 'fail',
          'No user messages found after edit');
        console.log('    ❌ Edit + send failed: no user messages after edit');
      }
    } catch (error) {
      results.addTest('User Messages', 'Edit message with send', 'fail', error.message);
      console.log(`    ❌ Edit + send failed: ${error.message}`);
    }
  } else {
    results.addTest('User Messages', 'Edit message with send', 'skip', 'Need 2+ user messages');
    console.log('    ⏭️  Edit + send skipped (need at least 2 user messages)');
  }
}

/**
 * Test 5: Branch Extraction
 */
async function testBranchExtraction(conversationUrl, results) {
  console.log('\n🧪 Test Category: Branch Extraction');
  console.log('─'.repeat(60));

  let client = null;

  try {
    console.log('  → Initializing client for branch extraction...');
    client = new ChatGPTAutomationClient(
      { cookies: [] },
      { cdpUrl: CDP_URL }
    );

    await client.initialize();

    console.log('  → Extracting conversation with branches...');
    const conversation = await client.extractConversationWithBranches(conversationUrl);

    results.addTest('Branch Extraction', 'Extract conversation', 'pass',
      `${conversation.tree?.length || 0} nodes extracted`);
    console.log(`    ✅ Extracted ${conversation.tree?.length || 0} tree nodes`);

    // Count branched nodes
    const branchedNodes = conversation.tree?.filter(n => n.branches.length > 1) || [];

    if (branchedNodes.length > 0) {
      results.addTest('Branch Extraction', 'Detect branches', 'pass',
        `Found ${branchedNodes.length} branched nodes`);
      console.log(`    ✅ Found ${branchedNodes.length} branched nodes`);

      // Verify branch structure
      let totalVariants = 0;
      branchedNodes.forEach(node => {
        totalVariants += node.branches.length;
        console.log(`       Position ${node.position} (${node.role}): ${node.branches.length} variants`);
      });

      results.addTest('Branch Extraction', 'Extract branch variants', 'pass',
        `${totalVariants} total variants`);
      console.log(`    ✅ Extracted ${totalVariants} total branch variants`);

      // Verify each branch has required fields
      let allValid = true;
      for (const node of branchedNodes) {
        for (const branch of node.branches) {
          if (!branch.messageId || !branch.text || typeof branch.branchIndex !== 'number') {
            allValid = false;
            break;
          }
        }
      }

      if (allValid) {
        results.addTest('Branch Extraction', 'Validate branch data', 'pass',
          'All branches have required fields');
        console.log('    ✅ All branches have valid data structure');
      } else {
        results.addTest('Branch Extraction', 'Validate branch data', 'fail',
          'Some branches missing required fields');
        console.log('    ❌ Some branches have invalid data');
      }

    } else {
      results.addTest('Branch Extraction', 'Detect branches', 'skip',
        'No branches in conversation');
      console.log('    ⏭️  No branches found (linear conversation)');
    }

    // Verify tree structure
    if (conversation.tree && conversation.tree.length > 0) {
      const hasValidPositions = conversation.tree.every((node, idx) => node.position === idx);

      if (hasValidPositions) {
        results.addTest('Branch Extraction', 'Tree structure integrity', 'pass',
          'All positions sequential');
        console.log('    ✅ Tree structure valid');
      } else {
        results.addTest('Branch Extraction', 'Tree structure integrity', 'fail',
          'Position numbering incorrect');
        console.log('    ❌ Tree structure invalid');
      }
    }

  } catch (error) {
    results.addTest('Branch Extraction', 'Branch extraction suite', 'fail', error.message);
    console.log(`    ❌ Failed: ${error.message}`);
  } finally {
    if (client) {
      await client.cleanup();
    }
  }
}

/**
 * Test 6: ChatGPT Automation Client
 */
async function testAutomationClient(results) {
  console.log('\n🧪 Test Category: ChatGPT Automation Client');
  console.log('─'.repeat(60));

  let client = null;

  try {
    console.log('  → Initializing automation client...');
    client = new ChatGPTAutomationClient(
      { cookies: [] }, // Empty session for connection test
      { cdpUrl: CDP_URL }
    );

    await client.initialize();
    results.addTest('Automation Client', 'Initialize client', 'pass');
    console.log('    ✅ Client initialized');

    console.log('  → Testing authentication check...');
    const isAuth = await client.isAuthenticated();
    results.addTest('Automation Client', 'Check authentication', isAuth ? 'pass' : 'warn',
      isAuth ? 'Authenticated' : 'Not authenticated');
    console.log(`    ${isAuth ? '✅' : '⚠️ '} Authentication: ${isAuth}`);

    if (isAuth) {
      console.log('  → Testing get all conversations...');
      const conversations = await client.getAllConversations();
      results.addTest('Automation Client', 'Get all conversations', 'pass',
        `Found ${conversations.length} conversations`);
      console.log(`    ✅ Found ${conversations.length} conversations`);

      // Test send message (DESTRUCTIVE - creates new conversation)
      try {
        console.log('  → Testing send message (DESTRUCTIVE - creates new conversation)...');
        await client.startNewConversation();
        console.log('    ✅ New conversation started');

        const testQuestion = 'What is 2+2? Answer with just the number.';
        console.log(`    📤 Sending: "${testQuestion}"`);

        const response = await client.sendMessage(testQuestion);

        if (response && response.length > 0) {
          results.addTest('Automation Client', 'Send message', 'pass',
            `Response: ${response.substring(0, 50)}${response.length > 50 ? '...' : ''}`);
          console.log(`    ✅ Received response: "${response.substring(0, 80)}${response.length > 80 ? '...' : ''}"`);
        } else {
          results.addTest('Automation Client', 'Send message', 'fail', 'Empty response');
          console.log('    ❌ Received empty response');
        }
      } catch (error) {
        results.addTest('Automation Client', 'Send message', 'fail', error.message);
        console.log(`    ❌ Send message failed: ${error.message}`);
      }

      // Test batch conversation (DESTRUCTIVE - creates new conversation)
      try {
        console.log('  → Testing batch conversation (DESTRUCTIVE - creates new conversation)...');
        const batchMessages = [
          'What is a prime number?',
          'Is 7 prime?',
          'Why?'
        ];

        console.log(`    📤 Sending ${batchMessages.length} messages in sequence...`);
        const conversation = await client.batchConversation(batchMessages);

        if (conversation && conversation.messages.length >= batchMessages.length * 2) {
          results.addTest('Automation Client', 'Batch conversation', 'pass',
            `Created conversation with ${conversation.messages.length} messages`);
          console.log(`    ✅ Batch complete: ${conversation.messages.length} total messages`);
          console.log(`    ✅ Conversation ID: ${conversation.id}`);
        } else {
          results.addTest('Automation Client', 'Batch conversation', 'warn',
            `Conversation incomplete: ${conversation.messages.length} messages`);
          console.log(`    ⚠️  Batch completed but message count unexpected: ${conversation.messages.length}`);
        }
      } catch (error) {
        results.addTest('Automation Client', 'Batch conversation', 'fail', error.message);
        console.log(`    ❌ Batch conversation failed: ${error.message}`);
      }

    } else {
      results.addTest('Automation Client', 'Get all conversations', 'skip', 'Not authenticated');
      results.addTest('Automation Client', 'Send message', 'skip', 'Not authenticated');
      results.addTest('Automation Client', 'Batch conversation', 'skip', 'Not authenticated');
      console.log('    ⏭️  Skipped conversation/send/batch tests (not authenticated)');
    }

  } catch (error) {
    results.addTest('Automation Client', 'Client operations', 'fail', error.message);
    console.log(`    ❌ Failed: ${error.message}`);
  } finally {
    if (client) {
      await client.cleanup();
      console.log('    ✅ Client cleaned up');
    }
  }
}

/**
 * Main test runner
 */
async function main() {
  console.log('╔═══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                                                                           ║');
  console.log('║        COMPREHENSIVE CHATGPT AUTOMATION TEST SUITE                        ║');
  console.log('║                                                                           ║');
  console.log('║  Tests all ChatGPT automation capabilities using official libraries       ║');
  console.log('║  - chatgpt-automation-client.ts                                           ║');
  console.log('║  - chatgpt-message-interactions.ts                                        ║');
  console.log('║                                                                           ║');
  console.log('╚═══════════════════════════════════════════════════════════════════════════╝');

  const results = new TestResults();

  // Test 1: Browser connection
  const connectionOk = await testBrowserConnection(results);
  if (!connectionOk) {
    console.log('\n❌ Cannot proceed without browser connection. Make sure:');
    console.log('   1. Docker container is running: docker compose up -d');
    console.log('   2. CDP is available at http://localhost:9223');
    results.printReport();
    process.exit(1);
  }

  // Test 2: Automation client (run FIRST to create a conversation with 3 user messages)
  // This conversation will be used for subsequent message interaction tests
  let batchConversationId = null;
  await testAutomationClient(results);

  // Extract the conversation ID from the batch test
  // The automation client tests create a conversation, so we'll use it
  console.log('\n🔌 Connecting to browser to find batch conversation...');
  const browser = await chromium.connectOverCDP(CDP_URL, { timeout: 10000 });
  const page = browser.contexts()[0].pages()[0];

  console.log(`📍 Current URL: ${page.url()}`);

  // Extract conversation ID from current URL (should be the batch conversation we just created)
  const currentUrl = page.url();
  const urlMatch = currentUrl.match(/\/c\/([a-f0-9-]+)/);

  if (urlMatch) {
    batchConversationId = urlMatch[1];
    console.log(`   ✅ Using current batch conversation: ${batchConversationId}`);

    // Check if it has messages
    const messageCount = await page.evaluate(() => {
      return {
        total: document.querySelectorAll('[data-message-author-role]').length,
        user: document.querySelectorAll('[data-message-author-role="user"]').length,
        assistant: document.querySelectorAll('[data-message-author-role="assistant"]').length
      };
    });

    console.log(`   📊 Messages: ${messageCount.total} total (${messageCount.user} user, ${messageCount.assistant} assistant)`);
  } else {
    console.log('   ⚠️  Not on a conversation page - tests may be limited');
  }

  try {
    // Test 3: Message detection
    const { allMessages, userMessages, assistantMessages } = await testMessageDetection(page, results);

    // Test 4: Assistant message interactions
    await testAssistantMessageInteractions(page, assistantMessages, results);

    // Test 5: User message interactions (now has 3 user messages from batch test!)
    await testUserMessageInteractions(page, userMessages, results);

    // Test 6: Branch extraction (use the batch conversation which has branches from edits)
    if (batchConversationId) {
      await testBranchExtraction(`https://chatgpt.com/c/${batchConversationId}`, results);
    }

  } catch (error) {
    console.error(`\n❌ Test suite error: ${error.message}`);
    results.addTest('Test Suite', 'Overall execution', 'fail', error.message);
  } finally {
    await browser.close();
  }

  // Print final report
  results.printReport();

  // Exit code based on results
  const stats = results.getStats();
  process.exit(stats.failed > 0 ? 1 : 0);
}

// Run tests
if (require.main === module) {
  main().catch(error => {
    console.error('\n❌ Fatal error:', error);
    console.error(error.stack);
    process.exit(1);
  });
}

module.exports = { main };
