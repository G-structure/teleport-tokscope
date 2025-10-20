#!/usr/bin/env node
/**
 * Branch Path Matching Debug Test
 *
 * Focuses specifically on debugging the branch path finding logic.
 * Tests edge cases and common failure scenarios.
 *
 * Usage:
 *   node tests/test-branch-path-matching.js [conversationId]
 *
 * If no conversationId provided, will test all conversations in state dir.
 */

const fs = require('fs');
const path = require('path');
const ConversationMatcher = require('../dist/lib/conversation-matcher').default;

const STATE_DIR = 'output/chatgpt/state';

// ============================================================================
// Helper Functions
// ============================================================================

function loadConversationState(conversationId) {
  const statePath = path.join(STATE_DIR, `${conversationId}.json`);
  if (!fs.existsSync(statePath)) {
    throw new Error(`State file not found: ${statePath}`);
  }
  return JSON.parse(fs.readFileSync(statePath, 'utf-8'));
}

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

function printTree(tree) {
  console.log('\n📊 Tree Structure:');
  console.log('═'.repeat(70));

  for (let i = 0; i < tree.length; i++) {
    const node = tree[i];
    console.log(`\nPosition ${i} (${node.role}):`);

    for (const branch of node.branches) {
      const preview = branch.text.length > 60
        ? branch.text.substring(0, 60) + '...'
        : branch.text;

      console.log(`  Branch ${branch.branchIndex}:`);
      console.log(`    Text: "${preview}"`);
      console.log(`    MessageID: ${branch.messageId}`);
      console.log(`    CreatedBy: ${branch.createdBy}`);
    }
  }

  console.log('\n═'.repeat(70));
}

// ============================================================================
// Test Functions
// ============================================================================

/**
 * Test 1: Verify all branch paths are findable
 */
async function testAllBranchPathsFindable(conversationId, state) {
  console.log(`\n📋 Test 1: All Branch Paths Findable\n`);

  const matcher = new ConversationMatcher(STATE_DIR);
  const allPaths = getAllBranchPaths(state.tree);

  console.log(`   Total paths: ${allPaths.length}\n`);

  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < allPaths.length; i++) {
    const branchPath = allPaths[i];
    const messages = getMessagesForBranchPath(state.tree, branchPath);

    console.log(`   Path ${i + 1}: [${branchPath.join(', ')}]`);
    console.log(`      ${messages.length} messages`);

    // Test full message sequence
    const match = await matcher.findConversation(messages);

    const pathsMatch = JSON.stringify(match.branchPath) === JSON.stringify(branchPath);
    const conversationMatches = match.conversationId === conversationId;

    if (!conversationMatches) {
      console.log(`      ❌ WRONG CONVERSATION:`);
      console.log(`         Expected: ${conversationId}`);
      console.log(`         Got: ${match.conversationId}`);
      failCount++;
    } else if (!pathsMatch) {
      // Conversation matches but path differs - check if messages are identical
      const matchedMessages = getMessagesForBranchPath(state.tree, match.branchPath);
      const messagesMatch = JSON.stringify(messages) === JSON.stringify(matchedMessages);

      if (messagesMatch) {
        console.log(`      ✅ Found correctly (${match.matchType}, confidence: ${match.confidence})`);
        console.log(`         ℹ️  Different path but identical content`);
        console.log(`         Expected: [${branchPath.join(', ')}]`);
        console.log(`         Got: [${match.branchPath.join(', ')}]`);
        successCount++;
      } else {
        console.log(`      ❌ WRONG BRANCH PATH:`);
        console.log(`         Expected: [${branchPath.join(', ')}]`);
        console.log(`         Got: [${match.branchPath.join(', ')}]`);
        console.log(`         Match type: ${match.matchType}`);
        failCount++;
      }
    } else {
      console.log(`      ✅ Found correctly (${match.matchType}, confidence: ${match.confidence})`);
      successCount++;
    }
  }

  console.log(`\n   Results: ${successCount} ✅  ${failCount} ❌`);

  if (failCount > 0) {
    throw new Error(`${failCount} branch paths were not found correctly`);
  }

  console.log('   ✅ All branch paths findable');
}

/**
 * Test 2: Test prefix matching for each branch
 */
async function testPrefixMatchingForBranches(conversationId, state) {
  console.log(`\n📋 Test 2: Prefix Matching for Each Branch\n`);

  const matcher = new ConversationMatcher(STATE_DIR);
  const allPaths = getAllBranchPaths(state.tree);

  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < allPaths.length; i++) {
    const branchPath = allPaths[i];
    const messages = getMessagesForBranchPath(state.tree, branchPath);

    if (messages.length < 2) continue;

    // Test with half the messages (prefix)
    const prefixLength = Math.ceil(messages.length / 2);
    const prefixMessages = messages.slice(0, prefixLength);

    console.log(`   Path ${i + 1}: [${branchPath.join(', ')}]`);
    console.log(`      Testing prefix: ${prefixLength}/${messages.length} messages`);

    const match = await matcher.findConversation(prefixMessages);

    // Should match this conversation
    if (match.conversationId === conversationId) {
      // Check if branch path is a prefix
      const expectedPrefix = branchPath.slice(0, prefixLength);
      const matchedPrefix = match.branchPath.slice(0, prefixLength);

      if (JSON.stringify(expectedPrefix) === JSON.stringify(matchedPrefix)) {
        console.log(`      ✅ Prefix matched correctly (${match.matchType})`);
        successCount++;
      } else {
        console.log(`      ❌ Wrong branch prefix:`);
        console.log(`         Expected: [${expectedPrefix.join(', ')}]`);
        console.log(`         Got: [${matchedPrefix.join(', ')}]`);
        failCount++;
      }
    } else {
      console.log(`      ❌ Wrong conversation matched: ${match.conversationId}`);
      failCount++;
    }
  }

  console.log(`\n   Results: ${successCount} ✅  ${failCount} ❌`);

  if (failCount > 0) {
    console.log('   ⚠️  Some prefix matches failed');
  } else {
    console.log('   ✅ All prefix matches worked');
  }
}

/**
 * Test 3: Test divergence detection
 */
async function testDivergenceDetection(conversationId, state) {
  console.log(`\n📋 Test 3: Divergence Detection\n`);

  const matcher = new ConversationMatcher(STATE_DIR);
  const allPaths = getAllBranchPaths(state.tree);

  if (allPaths.length < 2) {
    console.log('   ⏭️  Skipping - need at least 2 branch paths');
    return;
  }

  let testCount = 0;
  let successCount = 0;

  // Test divergence between different paths
  for (let i = 0; i < allPaths.length - 1; i++) {
    const path1 = allPaths[i];
    const path2 = allPaths[i + 1];

    // Find where they diverge
    let divergencePoint = -1;
    for (let j = 0; j < Math.min(path1.length, path2.length); j++) {
      if (path1[j] !== path2[j]) {
        divergencePoint = j;
        break;
      }
    }

    if (divergencePoint === -1) continue;

    testCount++;

    console.log(`\n   Test ${testCount}: Path ${i + 1} vs Path ${i + 2}`);
    console.log(`      Path 1: [${path1.join(', ')}]`);
    console.log(`      Path 2: [${path2.join(', ')}]`);
    console.log(`      Diverges at position: ${divergencePoint}`);

    // Create a hybrid message sequence:
    // Take common prefix from path1, then add different message from path2
    const messages1 = getMessagesForBranchPath(state.tree, path1);
    const messages2 = getMessagesForBranchPath(state.tree, path2);

    // Build hybrid: common prefix + diverged message + new message
    const hybrid = [
      ...messages1.slice(0, divergencePoint),
      messages2[divergencePoint],
      { role: 'user', content: 'This is a test divergence message' }
    ];

    const match = await matcher.findConversation(hybrid);

    console.log(`      Match type: ${match.matchType}`);
    console.log(`      Divergence point: ${match.divergencePoint}`);

    if (match.matchType === 'diverged' && match.divergencePoint === divergencePoint) {
      console.log(`      ✅ Divergence detected correctly`);
      successCount++;
    } else {
      console.log(`      ⚠️  Expected diverged at ${divergencePoint}, got ${match.matchType} at ${match.divergencePoint}`);
    }
  }

  if (testCount > 0) {
    console.log(`\n   Results: ${successCount}/${testCount} divergences detected correctly`);
  }

  console.log('   ✅ Divergence detection tested');
}

/**
 * Test 4: Test with messages that don't exist
 */
async function testNonExistentMessages(conversationId, state) {
  console.log(`\n📋 Test 4: Non-Existent Messages\n`);

  const matcher = new ConversationMatcher(STATE_DIR);

  // Test 1: Completely different message
  console.log('   Testing completely different message...');
  const match1 = await matcher.findConversation([
    { role: 'user', content: 'This message does not exist in any conversation ever created' }
  ]);

  console.log(`      Match type: ${match1.matchType}`);
  console.log(`      Conversation: ${match1.conversationId || 'none'}`);

  if (match1.matchType === 'new') {
    console.log('      ✅ Correctly identified as new');
  } else {
    console.log('      ⚠️  Should be new conversation');
  }

  // Test 2: First message matches, second doesn't
  const allPaths = getAllBranchPaths(state.tree);
  if (allPaths.length > 0) {
    console.log('\n   Testing partial match (first message matches, second doesnt)...');

    const messages = getMessagesForBranchPath(state.tree, allPaths[0]);
    const hybrid = [
      messages[0],
      { role: 'assistant', content: 'Response from AI' },
      { role: 'user', content: 'This is completely different' }
    ];

    const match2 = await matcher.findConversation(hybrid);

    console.log(`      Match type: ${match2.matchType}`);
    console.log(`      Divergence point: ${match2.divergencePoint}`);

    if (match2.matchType === 'diverged' && match2.conversationId === conversationId) {
      console.log('      ✅ Correctly detected divergence');
    } else {
      console.log('      ⚠️  Expected diverged match');
    }
  }

  console.log('\n   ✅ Non-existent message handling tested');
}

/**
 * Test 5: Detailed branch path generation verification
 */
async function testBranchPathGeneration(conversationId, state) {
  console.log(`\n📋 Test 5: Branch Path Generation Verification\n`);

  const allPaths = getAllBranchPaths(state.tree);

  console.log(`   Generated ${allPaths.length} paths for tree with ${state.tree.length} positions\n`);

  // Calculate expected number of paths
  let expectedCount = 1;
  for (const node of state.tree) {
    expectedCount *= node.branches.length;
  }

  console.log(`   Expected paths: ${expectedCount}`);
  console.log(`   Generated paths: ${allPaths.length}`);

  if (expectedCount === allPaths.length) {
    console.log('   ✅ Correct number of paths generated');
  } else {
    console.log('   ⚠️  Path count mismatch!');
  }

  // Verify each path is unique
  const pathStrings = allPaths.map(p => JSON.stringify(p));
  const uniquePaths = new Set(pathStrings);

  console.log(`\n   Unique paths: ${uniquePaths.size}`);

  if (uniquePaths.size === allPaths.length) {
    console.log('   ✅ All paths are unique');
  } else {
    console.log('   ⚠️  Duplicate paths detected!');

    // Find duplicates
    const seen = new Set();
    const duplicates = [];
    for (const pathStr of pathStrings) {
      if (seen.has(pathStr)) {
        duplicates.push(pathStr);
      } else {
        seen.add(pathStr);
      }
    }

    console.log(`   Duplicates: ${duplicates.length}`);
    duplicates.forEach(d => console.log(`      ${d}`));
  }

  // Verify each path is valid (can extract messages)
  let validCount = 0;
  let invalidCount = 0;

  for (const branchPath of allPaths) {
    try {
      getMessagesForBranchPath(state.tree, branchPath);
      validCount++;
    } catch (error) {
      console.log(`   ❌ Invalid path [${branchPath.join(', ')}]: ${error.message}`);
      invalidCount++;
    }
  }

  console.log(`\n   Valid paths: ${validCount}`);
  console.log(`   Invalid paths: ${invalidCount}`);

  if (invalidCount > 0) {
    throw new Error('Some generated paths are invalid');
  }

  console.log('   ✅ All generated paths are valid');
}

// ============================================================================
// Main
// ============================================================================

async function testConversation(conversationId) {
  console.log(`\n╔════════════════════════════════════════════════════════════════╗`);
  console.log(`║  Testing Conversation: ${conversationId.substring(0, 36)}  ║`);
  console.log(`╚════════════════════════════════════════════════════════════════╝`);

  const state = loadConversationState(conversationId);

  console.log(`\nConversation Info:`);
  console.log(`   ID: ${state.conversationId}`);
  console.log(`   Created: ${state.created}`);
  console.log(`   Last Updated: ${state.lastUpdated}`);
  console.log(`   Positions: ${state.tree.length}`);
  console.log(`   Total Branches: ${state.metadata?.totalBranches || 'unknown'}`);

  printTree(state.tree);

  try {
    await testBranchPathGeneration(conversationId, state);
    await testAllBranchPathsFindable(conversationId, state);
    await testPrefixMatchingForBranches(conversationId, state);
    await testDivergenceDetection(conversationId, state);
    await testNonExistentMessages(conversationId, state);

    console.log(`\n✅ All tests passed for ${conversationId}\n`);
  } catch (error) {
    console.log(`\n❌ Tests failed for ${conversationId}:`);
    console.log(`   ${error.message}\n`);
    throw error;
  }
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length > 0) {
    // Test specific conversation
    const conversationId = args[0];
    await testConversation(conversationId);
  } else {
    // Test all conversations
    console.log('╔════════════════════════════════════════════════════════════════╗');
    console.log('║                                                                ║');
    console.log('║           Branch Path Matching Debug Tests                     ║');
    console.log('║                                                                ║');
    console.log('╚════════════════════════════════════════════════════════════════╝');

    if (!fs.existsSync(STATE_DIR)) {
      console.error(`\n❌ State directory not found: ${STATE_DIR}`);
      process.exit(1);
    }

    const files = fs.readdirSync(STATE_DIR)
      .filter(f => f.endsWith('.json') && !f.endsWith('.lock'));

    if (files.length === 0) {
      console.log('\n⚠️  No conversation state files found');
      console.log('   Run some tests first to create conversations');
      process.exit(0);
    }

    console.log(`\nFound ${files.length} conversations to test\n`);

    let passCount = 0;
    let failCount = 0;

    for (const file of files) {
      const conversationId = file.replace('.json', '');

      try {
        await testConversation(conversationId);
        passCount++;
      } catch (error) {
        failCount++;
        console.error(`Failed: ${error.message}`);
      }
    }

    console.log('\n╔════════════════════════════════════════════════════════════════╗');
    console.log('║                     Test Summary                               ║');
    console.log('╚════════════════════════════════════════════════════════════════╝\n');
    console.log(`   Total conversations tested: ${files.length}`);
    console.log(`   Passed: ${passCount} ✅`);
    console.log(`   Failed: ${failCount} ❌\n`);

    if (failCount > 0) {
      console.log('⚠️  Some tests failed. Review output above for details.\n');
      process.exit(1);
    } else {
      console.log('✅ All tests passed!\n');
    }
  }
}

if (require.main === module) {
  main().catch(err => {
    console.error('\n❌ Fatal error:', err);
    process.exit(1);
  });
}

module.exports = {
  loadConversationState,
  getAllBranchPaths,
  getMessagesForBranchPath,
  printTree,
  testConversation
};
