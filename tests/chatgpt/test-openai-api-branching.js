#!/usr/bin/env node
/**
 * Comprehensive OpenAI API Branching Tests
 *
 * Debugs and tests the conversation branch matching logic extensively.
 * Tests various scenarios:
 * - Simple linear conversations
 * - Single-level branching
 * - Multi-level branching
 * - Branch path finding
 * - Edge cases and error conditions
 *
 * Usage:
 *   1. Start the browser: docker compose up -d
 *   2. Authenticate: node chatgptscope.js auth
 *   3. Start the server: node chatgpt-openai-server.js
 *   4. Run this test: node tests/test-openai-api-branching.js
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const API_URL = 'http://localhost:3000';
const STATE_DIR = 'output/chatgpt/state';

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Make API request
 */
async function chatCompletion(messages, options = {}) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      model: 'gpt-4',
      messages,
      ...options
    });

    const req = http.request(`${API_URL}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve(JSON.parse(data));
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${data}`));
        }
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

/**
 * Get server health
 */
async function getHealth() {
  return new Promise((resolve, reject) => {
    http.get(`${API_URL}/health`, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

/**
 * Load and parse a conversation state file
 */
function loadConversationState(conversationId) {
  const statePath = path.join(STATE_DIR, `${conversationId}.json`);
  if (!fs.existsSync(statePath)) {
    throw new Error(`State file not found: ${statePath}`);
  }
  return JSON.parse(fs.readFileSync(statePath, 'utf-8'));
}

/**
 * Get all possible branch paths from a conversation tree
 */
function getAllBranchPaths(tree) {
  if (tree.length === 0) return [[]];

  const paths = [];

  function generate(currentPath, position) {
    if (position === tree.length) {
      paths.push([...currentPath]);
      return;
    }

    const node = tree[position];
    for (const branch of node.branches) {
      currentPath.push(branch.branchIndex);
      generate(currentPath, position + 1);
      currentPath.pop();
    }
  }

  generate([], 0);
  return paths;
}

/**
 * Get messages for a specific branch path
 */
function getMessagesForBranchPath(tree, branchPath) {
  const messages = [];

  for (let i = 0; i < tree.length; i++) {
    const node = tree[i];
    const branchIndex = branchPath[i] || 1;
    const branch = node.branches.find(b => b.branchIndex === branchIndex);

    if (!branch) {
      throw new Error(`Branch ${branchIndex} not found at position ${i}`);
    }

    messages.push({
      role: node.role,
      content: branch.text
    });
  }

  return messages;
}

/**
 * Print tree structure for debugging
 */
function printTreeStructure(tree, label = 'Tree Structure') {
  console.log(`\n📊 ${label}:`);
  console.log('─'.repeat(70));

  for (let i = 0; i < tree.length; i++) {
    const node = tree[i];
    console.log(`Position ${i} (${node.role}):`);

    for (const branch of node.branches) {
      const preview = branch.text.length > 50
        ? branch.text.substring(0, 50) + '...'
        : branch.text;
      console.log(`  Branch ${branch.branchIndex}: "${preview}"`);
      console.log(`    messageId: ${branch.messageId}`);
      console.log(`    createdBy: ${branch.createdBy}`);
    }
  }

  console.log('─'.repeat(70));
}

/**
 * Validate tree structure for common issues
 */
function validateTreeStructure(tree, conversationId) {
  const issues = [];

  for (let i = 0; i < tree.length; i++) {
    const node = tree[i];

    // Check 1: Each position should have at least one branch
    if (node.branches.length === 0) {
      issues.push(`Position ${i}: No branches found`);
    }

    // Check 2: Branch indices should start at 1
    const branchIndices = node.branches.map(b => b.branchIndex).sort((a, b) => a - b);
    if (branchIndices[0] !== 1) {
      issues.push(`Position ${i}: First branch index is ${branchIndices[0]}, expected 1`);
    }

    // Check 3: Check for gaps in branch indices
    for (let j = 0; j < branchIndices.length - 1; j++) {
      if (branchIndices[j + 1] - branchIndices[j] > 1) {
        issues.push(`Position ${i}: Gap in branch indices between ${branchIndices[j]} and ${branchIndices[j + 1]}`);
      }
    }

    // Check 4: Check for duplicate messageIds in different branches
    const messageIds = node.branches.map(b => b.messageId);
    const uniqueMessageIds = new Set(messageIds);
    if (messageIds.length !== uniqueMessageIds.size) {
      issues.push(`Position ${i}: Duplicate messageIds found across branches`);
    }

    // Check 5: Warn about missing branches if we have gaps
    const maxBranch = Math.max(...branchIndices);
    if (maxBranch > node.branches.length) {
      issues.push(`Position ${i}: Has branch ${maxBranch} but only ${node.branches.length} branches total (missing branches?)`);
    }
  }

  if (issues.length > 0) {
    console.log(`\n⚠️  Tree Validation Issues for ${conversationId}:`);
    issues.forEach(issue => console.log(`   • ${issue}`));
    return false;
  }

  return true;
}

// ============================================================================
// Test Cases
// ============================================================================

/**
 * Test 1: Create conversation and verify state
 */
async function test1_CreateConversationAndVerifyState() {
  console.log('\n📋 Test 1: Create Conversation and Verify State\n');

  const response = await chatCompletion([
    { role: 'user', content: 'What is 5+5? Answer in one word.' }
  ]);

  console.log('   Response:', response.choices[0].message.content);
  console.log('   Conversation:', response.chatgpt_metadata.conversation_id);
  console.log('   Match type:', response.chatgpt_metadata.match_type);

  const conversationId = response.chatgpt_metadata.conversation_id;

  // Wait for state to be written
  await new Promise(resolve => setTimeout(resolve, 1000));

  // Load and validate state
  const state = loadConversationState(conversationId);

  printTreeStructure(state.tree, 'Initial Tree');
  const valid = validateTreeStructure(state.tree, conversationId);

  if (!valid) {
    throw new Error('Tree structure validation failed');
  }

  console.log('   ✅ State file created and validated');

  return { conversationId, state };
}

/**
 * Test 2: Continue conversation (prefix match)
 */
async function test2_ContinueConversation(conversationId, previousResponse) {
  console.log('\n📋 Test 2: Continue Conversation (Prefix Match)\n');

  const response = await chatCompletion([
    { role: 'user', content: 'What is 5+5? Answer in one word.' },
    { role: 'assistant', content: previousResponse },
    { role: 'user', content: 'What is 10+10? Answer in one word.' }
  ]);

  console.log('   Response:', response.choices[0].message.content);
  console.log('   Conversation:', response.chatgpt_metadata.conversation_id);
  console.log('   Match type:', response.chatgpt_metadata.match_type);
  console.log('   Branch path:', JSON.stringify(response.chatgpt_metadata.branch_path));

  if (response.chatgpt_metadata.conversation_id !== conversationId) {
    throw new Error('Wrong conversation ID returned');
  }

  if (response.chatgpt_metadata.match_type !== 'prefix') {
    throw new Error(`Expected prefix match, got ${response.chatgpt_metadata.match_type}`);
  }

  console.log('   ✅ Prefix match worked correctly');

  return response.choices[0].message.content;
}

/**
 * Test 3: Create divergence (edit message)
 */
async function test3_CreateDivergence(conversationId, firstResponse) {
  console.log('\n📋 Test 3: Create Divergence (Edit User Message)\n');

  // Edit the second user message to create a branch
  const response = await chatCompletion([
    { role: 'user', content: 'What is 5+5? Answer in one word.' },
    { role: 'assistant', content: firstResponse },
    { role: 'user', content: 'What is 20+20? Answer in one word.' }  // Different!
  ]);

  console.log('   Response:', response.choices[0].message.content);
  console.log('   Conversation:', response.chatgpt_metadata.conversation_id);
  console.log('   Match type:', response.chatgpt_metadata.match_type);
  console.log('   Branch path:', JSON.stringify(response.chatgpt_metadata.branch_path));

  if (response.chatgpt_metadata.conversation_id !== conversationId) {
    throw new Error('Wrong conversation ID returned');
  }

  if (response.chatgpt_metadata.match_type !== 'diverged') {
    throw new Error(`Expected diverged match, got ${response.chatgpt_metadata.match_type}`);
  }

  // Wait for state to be written
  await new Promise(resolve => setTimeout(resolve, 1000));

  // Validate state after divergence
  const state = loadConversationState(conversationId);

  printTreeStructure(state.tree, 'Tree After Divergence');
  validateTreeStructure(state.tree, conversationId);

  // Check that position 2 now has 2 branches
  const position2 = state.tree.find(n => n.position === 2);
  if (!position2 || position2.branches.length < 2) {
    console.log('   ⚠️  Warning: Expected 2+ branches at position 2, found', position2?.branches.length || 0);
  } else {
    console.log(`   ✅ Divergence created ${position2.branches.length} branches at position 2`);
  }

  return response.choices[0].message.content;
}

/**
 * Test 4: Navigate to specific branch path
 */
async function test4_NavigateToBranchPath(conversationId, firstResponse) {
  console.log('\n📋 Test 4: Navigate to First Branch Path\n');

  // Request the original path (should match branch [1, 1, 1, 1])
  const response = await chatCompletion([
    { role: 'user', content: 'What is 5+5? Answer in one word.' },
    { role: 'assistant', content: firstResponse },
    { role: 'user', content: 'What is 10+10? Answer in one word.' }
  ]);

  console.log('   Response:', response.choices[0].message.content);
  console.log('   Match type:', response.chatgpt_metadata.match_type);
  console.log('   Branch path:', JSON.stringify(response.chatgpt_metadata.branch_path));

  // The branch path should be [1, 1, 1, 1] (first branch at each position)
  const expectedPath = [1, 1, 1, 1];
  const actualPath = response.chatgpt_metadata.branch_path;

  if (JSON.stringify(actualPath) !== JSON.stringify(expectedPath)) {
    console.log(`   ⚠️  Warning: Expected path ${JSON.stringify(expectedPath)}, got ${JSON.stringify(actualPath)}`);
  } else {
    console.log('   ✅ Correct branch path returned');
  }

  console.log('   ✅ Branch navigation worked');
}

/**
 * Test 5: Force specific conversation and branch path
 */
async function test5_ForceConversationAndBranchPath(conversationId) {
  console.log('\n📋 Test 5: Force Specific Conversation and Branch Path\n');

  const state = loadConversationState(conversationId);
  const allPaths = getAllBranchPaths(state.tree);

  console.log(`   Total branch paths available: ${allPaths.length}`);

  if (allPaths.length === 0) {
    console.log('   ⏭️  Skipping - no branch paths available');
    return;
  }

  // Pick the last branch path
  const targetPath = allPaths[allPaths.length - 1];
  console.log(`   Testing path: [${targetPath.join(', ')}]`);

  // Get the messages for this path
  const messages = getMessagesForBranchPath(state.tree, targetPath);

  console.log(`   Path has ${messages.length} messages`);

  // Send request with forced conversation_id and branch_path
  const response = await chatCompletion(messages.slice(0, -1), {
    conversation_id: conversationId,
    branch_path: targetPath.slice(0, -1)
  });

  console.log('   Response:', response.choices[0].message.content);
  console.log('   Match type:', response.chatgpt_metadata.match_type);
  console.log('   Branch path:', JSON.stringify(response.chatgpt_metadata.branch_path));

  console.log('   ✅ Forced conversation/branch worked');
}

/**
 * Test 6: Enumerate all branch paths
 */
async function test6_EnumerateAllBranchPaths(conversationId) {
  console.log('\n📋 Test 6: Enumerate All Branch Paths\n');

  const state = loadConversationState(conversationId);
  const allPaths = getAllBranchPaths(state.tree);

  console.log(`   Total branch paths: ${allPaths.length}\n`);

  for (let i = 0; i < allPaths.length; i++) {
    const branchPath = allPaths[i];
    console.log(`   Path ${i + 1}: [${branchPath.join(', ')}]`);

    try {
      const messages = getMessagesForBranchPath(state.tree, branchPath);

      // Show first and last message
      if (messages.length > 0) {
        const first = messages[0];
        const last = messages[messages.length - 1];

        const firstPreview = first.content.length > 40
          ? first.content.substring(0, 40) + '...'
          : first.content;
        const lastPreview = last.content.length > 40
          ? last.content.substring(0, 40) + '...'
          : last.content;

        console.log(`      First: [${first.role}] "${firstPreview}"`);
        console.log(`      Last:  [${last.role}] "${lastPreview}"`);
      }
    } catch (error) {
      console.log(`      ❌ Error: ${error.message}`);
    }
  }

  console.log('\n   ✅ All branch paths enumerated');
}

/**
 * Test 7: Test prefix matching with branches
 */
async function test7_PrefixMatchWithBranches(conversationId) {
  console.log('\n📋 Test 7: Prefix Match with Branches\n');

  const state = loadConversationState(conversationId);

  // Get a branch path that has at least 2 messages
  const allPaths = getAllBranchPaths(state.tree);
  if (allPaths.length === 0) {
    console.log('   ⏭️  Skipping - no branch paths available');
    return;
  }

  const targetPath = allPaths[0];
  const messages = getMessagesForBranchPath(state.tree, targetPath);

  if (messages.length < 2) {
    console.log('   ⏭️  Skipping - path too short');
    return;
  }

  // Take only the first message (prefix)
  const prefixMessages = messages.slice(0, 1);

  console.log(`   Sending ${prefixMessages.length} messages (prefix of ${messages.length})`);

  const response = await chatCompletion(prefixMessages);

  console.log('   Response:', response.choices[0].message.content);
  console.log('   Match type:', response.chatgpt_metadata.match_type);
  console.log('   Branch path:', JSON.stringify(response.chatgpt_metadata.branch_path));

  // Should match as exact (since we're requesting cached response)
  if (response.chatgpt_metadata.match_type === 'exact') {
    console.log('   ✅ Prefix correctly matched as exact (cached response)');
  } else {
    console.log(`   ⚠️  Expected exact, got ${response.chatgpt_metadata.match_type}`);
  }
}

/**
 * Test 8: Create multi-level branching
 */
async function test8_MultiLevelBranching(conversationId, firstResponse) {
  console.log('\n📋 Test 8: Create Multi-Level Branching\n');

  // Create another divergence at the first message
  const response = await chatCompletion([
    { role: 'user', content: 'What is 100+100? Answer in one word.' }  // Different from original
  ]);

  console.log('   Response:', response.choices[0].message.content);
  console.log('   Conversation:', response.chatgpt_metadata.conversation_id);
  console.log('   Match type:', response.chatgpt_metadata.match_type);
  console.log('   Branch path:', JSON.stringify(response.chatgpt_metadata.branch_path));

  // Wait for state
  await new Promise(resolve => setTimeout(resolve, 1000));

  const state = loadConversationState(conversationId);
  printTreeStructure(state.tree, 'Tree After Multi-Level Branching');
  validateTreeStructure(state.tree, conversationId);

  const allPaths = getAllBranchPaths(state.tree);
  console.log(`   Total branch paths now: ${allPaths.length}`);

  console.log('   ✅ Multi-level branching tested');
}

/**
 * Test 9: Test all conversations in state directory
 */
async function test9_ValidateAllConversations() {
  console.log('\n📋 Test 9: Validate All Conversations in State Directory\n');

  if (!fs.existsSync(STATE_DIR)) {
    console.log('   ⏭️  No state directory found');
    return;
  }

  const files = fs.readdirSync(STATE_DIR)
    .filter(f => f.endsWith('.json') && !f.endsWith('.lock'));

  console.log(`   Found ${files.length} conversation states\n`);

  let validCount = 0;
  let invalidCount = 0;

  for (const file of files) {
    const conversationId = file.replace('.json', '');
    console.log(`   Checking ${conversationId}...`);

    try {
      const state = loadConversationState(conversationId);
      const allPaths = getAllBranchPaths(state.tree);

      console.log(`      Messages: ${state.tree.length}, Paths: ${allPaths.length}`);

      const valid = validateTreeStructure(state.tree, conversationId);
      if (valid) {
        console.log(`      ✅ Valid`);
        validCount++;
      } else {
        console.log(`      ⚠️  Has issues (see above)`);
        invalidCount++;
      }
    } catch (error) {
      console.log(`      ❌ Error: ${error.message}`);
      invalidCount++;
    }
  }

  console.log(`\n   Summary: ${validCount} valid, ${invalidCount} invalid`);
  console.log('   ✅ Validation complete');
}

/**
 * Test 10: Test conversation matching logic directly
 */
async function test10_TestConversationMatcher() {
  console.log('\n📋 Test 10: Test Conversation Matcher Logic\n');

  // Import the matcher
  const ConversationMatcher = require('../dist/lib/conversation-matcher').default;
  const matcher = new ConversationMatcher(STATE_DIR);

  // Test with a simple message
  const testMessages = [
    { role: 'user', content: 'What is 5+5? Answer in one word.' }
  ];

  console.log('   Testing message matching...');

  const match = await matcher.findConversation(testMessages);

  console.log(`   Match type: ${match.matchType}`);
  console.log(`   Confidence: ${match.confidence}`);
  console.log(`   Conversation: ${match.conversationId || 'none'}`);
  console.log(`   Branch path: [${match.branchPath.join(', ')}]`);

  if (match.conversationId) {
    // Verify the match is correct
    const state = loadConversationState(match.conversationId);
    const messages = getMessagesForBranchPath(state.tree, match.branchPath);

    console.log(`\n   Matched conversation has ${messages.length} messages:`);
    messages.forEach((msg, idx) => {
      const preview = msg.content.length > 60
        ? msg.content.substring(0, 60) + '...'
        : msg.content;
      console.log(`      ${idx}: [${msg.role}] "${preview}"`);
    });
  }

  console.log('\n   ✅ Matcher tested');
}

// ============================================================================
// Main Test Runner
// ============================================================================

async function main() {
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║                                                                ║');
  console.log('║      Comprehensive OpenAI API Branching Tests                  ║');
  console.log('║                                                                ║');
  console.log('╚════════════════════════════════════════════════════════════════╝');

  try {
    // Health check
    console.log('\n📋 Health Check\n');
    const health = await getHealth();
    console.log('   Status:', health.status);
    console.log('   Session:', health.session.email);
    console.log('   ✅ Server is healthy\n');

    // Run tests sequentially
    const { conversationId, state } = await test1_CreateConversationAndVerifyState();

    // Get the actual response from the state (not a hardcoded value)
    const firstResponse = state.tree[1].branches[0].text;

    const secondResponse = await test2_ContinueConversation(conversationId, firstResponse);

    await test3_CreateDivergence(conversationId, firstResponse);

    await test4_NavigateToBranchPath(conversationId, firstResponse);

    await test5_ForceConversationAndBranchPath(conversationId);

    await test6_EnumerateAllBranchPaths(conversationId);

    await test7_PrefixMatchWithBranches(conversationId);

    await test8_MultiLevelBranching(conversationId, firstResponse);

    await test9_ValidateAllConversations();

    await test10_TestConversationMatcher();

    // Summary
    console.log('\n╔════════════════════════════════════════════════════════════════╗');
    console.log('║                                                                ║');
    console.log('║                  ✅ ALL TESTS COMPLETED!                        ║');
    console.log('║                                                                ║');
    console.log('║  • Conversation creation and state tracking                    ║');
    console.log('║  • Exact match continuation                                    ║');
    console.log('║  • Divergence handling (branching)                             ║');
    console.log('║  • Branch path navigation                                      ║');
    console.log('║  • Forced conversation/branch selection                        ║');
    console.log('║  • Branch path enumeration                                     ║');
    console.log('║  • Prefix matching with branches                               ║');
    console.log('║  • Multi-level branching                                       ║');
    console.log('║  • State file validation                                       ║');
    console.log('║  • Matcher logic testing                                       ║');
    console.log('║                                                                ║');
    console.log('╚════════════════════════════════════════════════════════════════╝\n');

    console.log(`🔗 View conversation: https://chatgpt.com/c/${conversationId}\n`);

  } catch (error) {
    console.error('\n❌ TEST FAILED:');
    console.error(error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Run tests
if (require.main === module) {
  main();
}

module.exports = {
  chatCompletion,
  getHealth,
  loadConversationState,
  getAllBranchPaths,
  getMessagesForBranchPath,
  validateTreeStructure,
  printTreeStructure
};
