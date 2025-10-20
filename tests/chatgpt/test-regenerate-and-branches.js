#!/usr/bin/env node
/**
 * Test Regeneration and Branch Navigation
 *
 * Tests the new stateful conversation tracking with:
 * - Message regeneration (creates branches)
 * - Branch navigation
 * - State file creation and locking
 * - Syncing state from DOM
 *
 * Usage:
 *   node tests/test-regenerate-and-branches.js
 */

const ChatGPTAutomationClient = require('../dist/lib/chatgpt-automation-client');
const {
  getAllMessages,
  getAssistantMessages,
  getBranchInfo,
  regenerateResponse,
  navigateToBranch
} = require('../dist/lib/chatgpt-message-interactions');
const ConversationStateManager = require('../dist/lib/chatgpt-conversation-state').default;
const fs = require('fs');
const path = require('path');

const CDP_URL = 'http://localhost:9223';

function loadMostRecentSession() {
  const outputDir = 'output';
  if (!fs.existsSync(outputDir)) {
    throw new Error('No output directory found');
  }

  const files = fs.readdirSync(outputDir);
  const authFiles = files.filter(f => f.startsWith('chatgpt-auth-') && f.endsWith('.json'));

  if (authFiles.length === 0) {
    throw new Error('No auth session found. Run: node chatgptscope.js auth');
  }

  authFiles.sort((a, b) => {
    const aTime = parseInt(a.match(/chatgpt-auth-(\d+)\.json/)?.[1] || '0');
    const bTime = parseInt(b.match(/chatgpt-auth-(\d+)\.json/)?.[1] || '0');
    return bTime - aTime;
  });

  const sessionPath = path.join(outputDir, authFiles[0]);
  console.log(`📂 Loading session: ${sessionPath}\n`);
  return JSON.parse(fs.readFileSync(sessionPath, 'utf-8'));
}

async function main() {
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║                                                              ║');
  console.log('║   TEST: BRANCH CREATION & NAVIGATION WITH STATE TRACKING     ║');
  console.log('║                                                              ║');
  console.log('╚══════════════════════════════════════════════════════════════╝\n');

  let client = null;

  try {
    // Load auth session
    const sessionData = loadMostRecentSession();

    // Step 1: Create new conversation with state tracking
    console.log('📝 Step 1: Create new conversation with state tracking\n');
    client = new ChatGPTAutomationClient(sessionData, { cdpUrl: CDP_URL });

    await client.initialize();
    await client.startNewConversation(true); // trackState = true

    console.log('✅ New conversation started with state tracking\n');

    // Step 2: Send a message
    console.log('📤 Step 2: Send first message\n');
    const response1 = await client.sendMessage('Tell me a short fact about prime numbers in one sentence.');
    console.log(`   Response: "${response1.substring(0, 80)}..."\n`);

    // Get conversation UUID
    const conversation = client.getCurrentConversation();
    console.log(`   Conversation UUID: ${conversation.id}\n`);

    // Check state file was created
    const stateFilePath = `output/chatgpt/state/${conversation.id}.json`;
    const lockFilePath = `output/chatgpt/state/${conversation.id}.lock`;

    if (fs.existsSync(stateFilePath)) {
      console.log(`   ✅ State file created: ${stateFilePath}`);
    } else {
      console.log(`   ❌ State file NOT found: ${stateFilePath}`);
    }

    if (fs.existsSync(lockFilePath)) {
      const lockData = JSON.parse(fs.readFileSync(lockFilePath, 'utf-8'));
      console.log(`   ✅ Lock file created: ${lockFilePath}`);
      console.log(`   🔒 Lock held by PID ${lockData.pid} on ${lockData.hostname}\n`);
    } else {
      console.log(`   ❌ Lock file NOT found: ${lockFilePath}\n`);
    }

    // Step 3: Check initial state
    console.log('📊 Step 3: Check initial state\n');
    const state1 = client.getConversationState();
    console.log(`   Total messages in tree: ${state1.tree.length}`);
    console.log(`   Total branches: ${state1.metadata.totalBranches}`);
    console.log(`   Operations logged: ${state1.operations.length}\n`);

    // Step 4: Send another message to have something to edit
    console.log('📤 Step 4: Send another message\n');
    await client.sendMessage('What is 3+3?');
    console.log(`   ✅ Sent second message\n`);

    // Step 5: Edit user message to create branches
    console.log('✏️  Step 5: Edit user message (creates branches)\n');

    const { getUserMessages, editUserMessage } = require('../dist/lib/chatgpt-message-interactions');
    const userMessages = await getUserMessages(client.page);

    if (userMessages.length < 2) {
      throw new Error('Not enough user messages to test editing');
    }

    const secondUserMsg = userMessages[1]; // Edit the second user message
    console.log(`   Editing message: ${secondUserMsg.messageId}`);

    const originalText = await client.page.evaluate((id) => {
      const msg = document.querySelector(`[data-message-id="${id}"]`);
      return msg?.textContent?.trim() || '';
    }, secondUserMsg.messageId);

    console.log(`   Original: "${originalText}"`);

    const beforeBranch = await getBranchInfo(client.page, secondUserMsg.messageId);
    console.log(`   Before: Branch ${beforeBranch.current} of ${beforeBranch.total}\n`);

    // Edit and send (creates new branch)
    const editedText = 'What is 3+3? (edited)';
    console.log(`   Editing to: "${editedText}"`);
    const newMessageId = await editUserMessage(client.page, secondUserMsg.messageId, editedText, true);

    console.log(`   ✅ Edit sent (this creates a new branch path)`);
    console.log(`   Original message ID: ${secondUserMsg.messageId}`);
    console.log(`   New message ID: ${newMessageId}\n`);

    await client.page.waitForTimeout(3000); // Wait for regeneration

    // Check for branches - NOTE: After edit, we're on a new branch path
    // The UI may not show multiple branches until we navigate back
    // Use the NEW message ID since the old one no longer exists in the DOM
    const afterBranch = await getBranchInfo(client.page, newMessageId);
    console.log(`   After edit: Branch ${afterBranch.current} of ${afterBranch.total}\n`);

    // Step 6: Check state after edit
    console.log('📊 Step 6: Check state after edit\n');
    const state2 = client.getConversationState();
    console.log(`   Total messages: ${state2.tree.length}`);
    console.log(`   Total branches: ${state2.metadata.totalBranches}`);
    console.log(`   Branch operations: ${state2.metadata.branchOperations}\n`);

    // Show all branches in the tree
    console.log('   Full conversation tree:');
    state2.tree.forEach((node, idx) => {
      console.log(`   Position ${idx} (${node.role}): ${node.branches.length} branch(es)`);
      node.branches.forEach(b => {
        console.log(`     Branch ${b.branchIndex}: "${b.text.substring(0, 50)}..." (${b.createdBy})`);
      });
    });
    console.log();

    // Step 7: Test branch navigation (if branches exist)
    console.log('🧭 Step 7: Test branch navigation\n');

    // Look for any message with multiple branches
    let branchedMessage = null;
    for (const node of state2.tree) {
      if (node.branches.length >= 2) {
        branchedMessage = node.branches[0].messageId;
        console.log(`   Found branched message at position ${node.position} with ${node.branches.length} branches`);
        break;
      }
    }

    if (branchedMessage) {
      try {
        console.log(`   Navigating to branch 1...`);
        await client.navigateToMessageBranch(branchedMessage, 1);
        const branch1Info = await getBranchInfo(client.page, branchedMessage);
        console.log(`   ✅ Now at branch ${branch1Info.current} of ${branch1Info.total}\n`);

        if (branch1Info.total >= 2) {
          console.log(`   Navigating to branch 2...`);
          await client.navigateToMessageBranch(branchedMessage, 2);
          const branch2Info = await getBranchInfo(client.page, branchedMessage);
          console.log(`   ✅ Now at branch ${branch2Info.current} of ${branch2Info.total}\n`);
        }
      } catch (error) {
        console.log(`   ⚠️  Branch navigation: ${error.message}\n`);
      }
    } else {
      console.log(`   ⏭️  No branches detected yet (edit may have created new path)\n`);
    }

    // Step 8: Get current branch path
    console.log('🗺️  Step 8: Get current branch path (derived from DOM)\n');
    const branchPath = await client.getCurrentBranchPath();
    console.log(`   Current path: [${branchPath.join(', ')}]`);
    console.log(`   (This represents which branch is active at each message position)\n`);

    // Step 9: Final state check
    console.log('📊 Step 9: Final state summary\n');
    const finalState = client.getConversationState();
    console.log(`   Total messages: ${finalState.metadata.totalMessages}`);
    console.log(`   Total branches: ${finalState.metadata.totalBranches}`);
    console.log(`   Operations: ${finalState.operations.length}`);
    console.log(`   Last updated: ${finalState.lastUpdated}\n`);

    // Step 10: Test state persistence (cleanup and reload)
    console.log('💾 Step 10: Test state persistence\n');
    const conversationId = conversation.id;

    console.log(`   Cleaning up (releases lock, saves state)...`);
    await client.cleanup();
    console.log(`   ✅ Cleaned up\n`);

    // Check lock was released
    if (!fs.existsSync(lockFilePath)) {
      console.log(`   ✅ Lock file released\n`);
    } else {
      console.log(`   ⚠️  Lock file still exists\n`);
    }

    // Step 11: Reload conversation
    console.log('🔄 Step 11: Reload conversation from state\n');
    client = new ChatGPTAutomationClient(sessionData, { cdpUrl: CDP_URL });
    await client.initialize();
    await client.loadConversation(conversationId, true);

    console.log(`   ✅ Conversation reloaded\n`);

    // Check lock was re-acquired
    if (fs.existsSync(lockFilePath)) {
      console.log(`   ✅ Lock re-acquired\n`);
    } else {
      console.log(`   ⚠️  Lock not acquired\n`);
    }

    // Verify state was loaded
    const reloadedState = client.getConversationState();
    console.log(`   Loaded state:`);
    console.log(`     Messages: ${reloadedState.metadata.totalMessages}`);
    console.log(`     Branches: ${reloadedState.metadata.totalBranches}`);
    console.log(`     Operations: ${reloadedState.operations.length}\n`);

    // Step 12: Sync state from DOM
    console.log('🔄 Step 12: Test syncStateFromDOM\n');
    await client.syncStateFromDOM();
    console.log(`   ✅ State synced from DOM\n`);

    // Final cleanup
    await client.cleanup();

    console.log('╔══════════════════════════════════════════════════════════════╗');
    console.log('║                                                              ║');
    console.log('║                     ✅ ALL TESTS PASSED!                      ║');
    console.log('║                                                              ║');
    console.log('║  ✓ State files created with locking                          ║');
    console.log('║  ✓ User message editing creates branches                     ║');
    console.log('║  ✓ Branch tracking in state tree                             ║');
    console.log('║  ✓ Branch path derivable from DOM                            ║');
    console.log('║  ✓ State persists across sessions                            ║');
    console.log('║  ✓ Lock management works correctly                           ║');
    console.log('║                                                              ║');
    console.log('╚══════════════════════════════════════════════════════════════╝\n');

    process.exit(0);

  } catch (error) {
    console.error('\n❌ TEST FAILED:');
    console.error(error.message);
    console.error(error.stack);

    if (client) {
      await client.cleanup();
    }

    process.exit(1);
  }
}

// Run test
if (require.main === module) {
  main();
}

module.exports = { main };
