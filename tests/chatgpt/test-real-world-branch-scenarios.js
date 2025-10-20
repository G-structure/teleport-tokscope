#!/usr/bin/env node
/**
 * Real-World Branch Scenarios Test
 *
 * Tests realistic usage patterns that might cause branching issues:
 * - Multiple clients accessing same conversation
 * - Retrying failed requests
 * - Editing and regenerating responses
 * - Switching between branches
 * - Complex conversation flows
 *
 * Usage:
 *   1. Start server: node chatgpt-openai-server.js
 *   2. Run test: node tests/test-real-world-branch-scenarios.js
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const API_URL = 'http://localhost:3000';
const STATE_DIR = 'output/chatgpt/state';

// ============================================================================
// Helper Functions
// ============================================================================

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
      res.on('data', (chunk) => { data += chunk; });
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

function loadState(conversationId) {
  const statePath = path.join(STATE_DIR, `${conversationId}.json`);
  return JSON.parse(fs.readFileSync(statePath, 'utf-8'));
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function unlockConversation(conversationId) {
  const lockPath = path.join(STATE_DIR, `${conversationId}.lock`);
  if (fs.existsSync(lockPath)) {
    fs.unlinkSync(lockPath);
    console.log(`   🔓 Unlocked conversation: ${conversationId}`);
  }
}

// ============================================================================
// Scenario Tests
// ============================================================================

/**
 * Scenario 1: Building a conversation linearly, then going back and branching
 */
async function scenario1_LinearThenBranch() {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📋 Scenario 1: Linear Conversation, Then Branch Back');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  console.log('Step 1: Create linear conversation (3 exchanges)...\n');

  // Exchange 1
  const resp1 = await chatCompletion([
    { role: 'user', content: 'What is the capital of France?' }
  ]);
  console.log(`   User: What is the capital of France?`);
  console.log(`   AI: ${resp1.choices[0].message.content.substring(0, 60)}...`);
  console.log(`   Conv: ${resp1.chatgpt_metadata.conversation_id}`);
  console.log(`   Path: [${resp1.chatgpt_metadata.branch_path}]`);

  const conversationId = resp1.chatgpt_metadata.conversation_id;
  const answer1 = resp1.choices[0].message.content;

  await sleep(500);

  // Exchange 2
  const resp2 = await chatCompletion([
    { role: 'user', content: 'What is the capital of France?' },
    { role: 'assistant', content: answer1 },
    { role: 'user', content: 'What about Germany?' }
  ]);
  console.log(`\n   User: What about Germany?`);
  console.log(`   AI: ${resp2.choices[0].message.content.substring(0, 60)}...`);
  console.log(`   Match: ${resp2.chatgpt_metadata.match_type}`);
  console.log(`   Path: [${resp2.chatgpt_metadata.branch_path}]`);

  const answer2 = resp2.choices[0].message.content;

  await sleep(500);

  // Exchange 3
  const resp3 = await chatCompletion([
    { role: 'user', content: 'What is the capital of France?' },
    { role: 'assistant', content: answer1 },
    { role: 'user', content: 'What about Germany?' },
    { role: 'assistant', content: answer2 },
    { role: 'user', content: 'And Italy?' }
  ]);
  console.log(`\n   User: And Italy?`);
  console.log(`   AI: ${resp3.choices[0].message.content.substring(0, 60)}...`);
  console.log(`   Match: ${resp3.chatgpt_metadata.match_type}`);
  console.log(`   Path: [${resp3.chatgpt_metadata.branch_path}]`);

  await sleep(1000);

  console.log('\n\nStep 2: Go back to first message and branch...\n');

  // Branch at the first message
  const resp4 = await chatCompletion([
    { role: 'user', content: 'What is the capital of France?' },
    { role: 'assistant', content: answer1 },
    { role: 'user', content: 'What about Spain?' }  // Different!
  ]);
  console.log(`   User: What about Spain?`);
  console.log(`   AI: ${resp4.choices[0].message.content.substring(0, 60)}...`);
  console.log(`   Match: ${resp4.chatgpt_metadata.match_type}`);
  console.log(`   Path: [${resp4.chatgpt_metadata.branch_path}]`);

  if (resp4.chatgpt_metadata.conversation_id !== conversationId) {
    throw new Error('Created new conversation instead of branching!');
  }

  if (resp4.chatgpt_metadata.match_type !== 'diverged') {
    console.log('   ⚠️  Expected diverged, got', resp4.chatgpt_metadata.match_type);
  }

  await sleep(1000);

  console.log('\n\nStep 3: Continue the original branch...\n');

  // Continue original branch
  const resp5 = await chatCompletion([
    { role: 'user', content: 'What is the capital of France?' },
    { role: 'assistant', content: answer1 },
    { role: 'user', content: 'What about Germany?' },
    { role: 'assistant', content: answer2 }
  ]);
  console.log(`   Accessing original branch (up to Germany)`);
  console.log(`   AI: ${resp5.choices[0].message.content.substring(0, 60)}...`);
  console.log(`   Match: ${resp5.chatgpt_metadata.match_type}`);
  console.log(`   Path: [${resp5.chatgpt_metadata.branch_path}]`);

  if (resp5.chatgpt_metadata.match_type !== 'exact') {
    console.log('   ⚠️  Expected exact match for original branch');
  }

  console.log('\n   ✅ Scenario 1 complete');
  console.log(`   🔗 View: https://chatgpt.com/c/${conversationId}`);

  return conversationId;
}

/**
 * Scenario 2: Simulating multiple API clients accessing same conversation
 */
async function scenario2_MultipleClients(conversationId) {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📋 Scenario 2: Multiple Clients Accessing Same Conversation');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  const state = loadState(conversationId);

  if (state.tree.length < 2) {
    console.log('   ⏭️  Skipping - conversation too short');
    return;
  }

  // Get first two messages
  const firstMsg = state.tree[0].branches[0];
  const secondMsg = state.tree[1].branches[0];

  console.log('Simulating 3 clients accessing the same conversation sequentially...\n');
  console.log('(Note: Parallel access requires read/write lock differentiation)\n');

  // Client 1: Access beginning of conversation
  console.log('Client 1: Accessing beginning...');
  const resp1 = await chatCompletion([
    { role: state.tree[0].role, content: firstMsg.text }
  ]);

  await sleep(500);

  // Client 2: Access middle of conversation
  console.log('Client 2: Accessing middle...');
  const resp2 = await chatCompletion([
    { role: state.tree[0].role, content: firstMsg.text },
    { role: state.tree[1].role, content: secondMsg.text }
  ]);

  await sleep(500);

  // Client 3: Try to continue conversation
  console.log('Client 3: Continuing conversation...');
  const resp3 = await chatCompletion([
    { role: state.tree[0].role, content: firstMsg.text },
    { role: state.tree[1].role, content: secondMsg.text },
    { role: 'user', content: 'Tell me more about this topic.' }
  ]);

  console.log('Client 1 (beginning):');
  console.log(`   Match: ${resp1.chatgpt_metadata.match_type}`);
  console.log(`   Conv: ${resp1.chatgpt_metadata.conversation_id === conversationId ? 'correct ✅' : 'wrong ❌'}`);

  console.log('\nClient 2 (middle):');
  console.log(`   Match: ${resp2.chatgpt_metadata.match_type}`);
  console.log(`   Conv: ${resp2.chatgpt_metadata.conversation_id === conversationId ? 'correct ✅' : 'wrong ❌'}`);

  console.log('\nClient 3 (continue):');
  console.log(`   Match: ${resp3.chatgpt_metadata.match_type}`);
  console.log(`   Conv: ${resp3.chatgpt_metadata.conversation_id === conversationId ? 'correct ✅' : 'wrong ❌'}`);

  console.log('\n   ✅ Scenario 2 complete');
}

/**
 * Scenario 3: Rapid branching at different positions
 */
async function scenario3_RapidBranching() {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📋 Scenario 3: Rapid Branching at Different Positions');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  console.log('Creating conversation with multiple branches...\n');

  // Create base conversation
  const resp1 = await chatCompletion([
    { role: 'user', content: 'Count from 1 to 3.' }
  ]);
  const conversationId = resp1.chatgpt_metadata.conversation_id;
  const answer1 = resp1.choices[0].message.content;

  console.log(`Created base: ${conversationId}`);

  await sleep(500);

  // Add second exchange
  const resp2 = await chatCompletion([
    { role: 'user', content: 'Count from 1 to 3.' },
    { role: 'assistant', content: answer1 },
    { role: 'user', content: 'Now count from 4 to 6.' }
  ]);
  const answer2 = resp2.choices[0].message.content;

  console.log(`Added exchange 2`);

  await sleep(500);

  // Branch 1: At position 0
  console.log('\nCreating branch at position 0...');
  const branch1 = await chatCompletion([
    { role: 'user', content: 'Count from 10 to 12.' }  // Different!
  ]);
  console.log(`   Match: ${branch1.chatgpt_metadata.match_type}`);
  console.log(`   Path: [${branch1.chatgpt_metadata.branch_path}]`);

  await sleep(500);

  // Branch 2: At position 2
  console.log('\nCreating branch at position 2...');
  const branch2 = await chatCompletion([
    { role: 'user', content: 'Count from 1 to 3.' },
    { role: 'assistant', content: answer1 },
    { role: 'user', content: 'Now count from 7 to 9.' }  // Different!
  ]);
  console.log(`   Match: ${branch2.chatgpt_metadata.match_type}`);
  console.log(`   Path: [${branch2.chatgpt_metadata.branch_path}]`);

  await sleep(1000);

  // Verify state
  const state = loadState(conversationId);
  console.log('\nFinal state:');
  console.log(`   Total positions: ${state.tree.length}`);
  console.log(`   Branches per position:`);

  for (let i = 0; i < state.tree.length; i++) {
    console.log(`      Position ${i}: ${state.tree[i].branches.length} branch(es)`);
  }

  console.log('\n   ✅ Scenario 3 complete');
  console.log(`   🔗 View: https://chatgpt.com/c/${conversationId}`);

  return conversationId;
}

/**
 * Scenario 4: Retry logic - same request multiple times
 */
async function scenario4_RetryLogic() {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📋 Scenario 4: Retry Logic (Same Request Multiple Times)');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  const messages = [
    { role: 'user', content: 'What is the square root of 144?' }
  ];

  console.log('Sending same request 3 times...\n');

  const resp1 = await chatCompletion(messages);
  console.log(`Request 1:`);
  console.log(`   Match: ${resp1.chatgpt_metadata.match_type}`);
  console.log(`   Conv: ${resp1.chatgpt_metadata.conversation_id}`);

  await sleep(500);

  const resp2 = await chatCompletion(messages);
  console.log(`\nRequest 2:`);
  console.log(`   Match: ${resp2.chatgpt_metadata.match_type}`);
  console.log(`   Conv: ${resp2.chatgpt_metadata.conversation_id}`);

  await sleep(500);

  const resp3 = await chatCompletion(messages);
  console.log(`\nRequest 3:`);
  console.log(`   Match: ${resp3.chatgpt_metadata.match_type}`);
  console.log(`   Conv: ${resp3.chatgpt_metadata.conversation_id}`);

  // All should return same conversation
  const allSame = resp1.chatgpt_metadata.conversation_id === resp2.chatgpt_metadata.conversation_id &&
                  resp2.chatgpt_metadata.conversation_id === resp3.chatgpt_metadata.conversation_id;

  if (allSame) {
    console.log('\n   ✅ All requests matched same conversation (idempotent)');
  } else {
    console.log('\n   ⚠️  Requests created different conversations (not idempotent!)');
  }

  console.log('\n   ✅ Scenario 4 complete');
}

/**
 * Scenario 5: Deep conversation tree with many branches
 */
async function scenario5_DeepConversationTree() {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📋 Scenario 5: Deep Conversation Tree with Many Branches');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  console.log('Building a conversation with 2 branches at each of 3 levels...\n');

  // Level 1
  const resp1 = await chatCompletion([
    { role: 'user', content: 'Say A' }
  ]);
  const conversationId = resp1.chatgpt_metadata.conversation_id;
  const answer1 = resp1.choices[0].message.content;
  console.log(`Level 1 created: ${conversationId}`);

  await sleep(500);

  // Level 2 - Path 1
  const resp2a = await chatCompletion([
    { role: 'user', content: 'Say A' },
    { role: 'assistant', content: answer1 },
    { role: 'user', content: 'Say B' }
  ]);
  const answer2a = resp2a.choices[0].message.content;
  console.log(`Level 2 Path 1 (Say B)`);

  await sleep(500);

  // Level 2 - Path 2
  const resp2b = await chatCompletion([
    { role: 'user', content: 'Say A' },
    { role: 'assistant', content: answer1 },
    { role: 'user', content: 'Say C' }
  ]);
  const answer2b = resp2b.choices[0].message.content;
  console.log(`Level 2 Path 2 (Say C)`);

  await sleep(500);

  // Level 3 - Path 1.1
  const resp3aa = await chatCompletion([
    { role: 'user', content: 'Say A' },
    { role: 'assistant', content: answer1 },
    { role: 'user', content: 'Say B' },
    { role: 'assistant', content: answer2a },
    { role: 'user', content: 'Say D' }
  ]);
  console.log(`Level 3 Path 1.1 (Say D)`);

  await sleep(500);

  // Level 3 - Path 1.2
  const resp3ab = await chatCompletion([
    { role: 'user', content: 'Say A' },
    { role: 'assistant', content: answer1 },
    { role: 'user', content: 'Say B' },
    { role: 'assistant', content: answer2a },
    { role: 'user', content: 'Say E' }
  ]);
  console.log(`Level 3 Path 1.2 (Say E)`);

  await sleep(500);

  // Level 3 - Path 2.1
  const resp3ba = await chatCompletion([
    { role: 'user', content: 'Say A' },
    { role: 'assistant', content: answer1 },
    { role: 'user', content: 'Say C' },
    { role: 'assistant', content: answer2b },
    { role: 'user', content: 'Say F' }
  ]);
  console.log(`Level 3 Path 2.1 (Say F)`);

  await sleep(500);

  // Level 3 - Path 2.2
  const resp3bb = await chatCompletion([
    { role: 'user', content: 'Say A' },
    { role: 'assistant', content: answer1 },
    { role: 'user', content: 'Say C' },
    { role: 'assistant', content: answer2b },
    { role: 'user', content: 'Say G' }
  ]);
  console.log(`Level 3 Path 2.2 (Say G)`);

  await sleep(1000);

  // Verify state
  const state = loadState(conversationId);

  console.log('\nTree structure:');
  for (let i = 0; i < state.tree.length; i++) {
    const node = state.tree[i];
    console.log(`   Position ${i} (${node.role}): ${node.branches.length} branch(es)`);
  }

  // Calculate total paths
  let totalPaths = 1;
  for (const node of state.tree) {
    totalPaths *= node.branches.length;
  }

  console.log(`\n   Total possible paths: ${totalPaths}`);
  console.log('\n   ✅ Scenario 5 complete');
  console.log(`   🔗 View: https://chatgpt.com/c/${conversationId}`);

  return conversationId;
}

// ============================================================================
// Main
// ============================================================================

async function main() {
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║                                                                ║');
  console.log('║           Real-World Branch Scenarios Test                     ║');
  console.log('║                                                                ║');
  console.log('╚════════════════════════════════════════════════════════════════╝');

  try {
    const conv1 = await scenario1_LinearThenBranch();
    unlockConversation(conv1); // Release lock before next scenario

    await scenario2_MultipleClients(conv1);

    const conv2 = await scenario3_RapidBranching();
    unlockConversation(conv2); // Release lock before next scenario

    await scenario4_RetryLogic();

    const conv3 = await scenario5_DeepConversationTree();
    unlockConversation(conv3); // Release final lock

    console.log('\n╔════════════════════════════════════════════════════════════════╗');
    console.log('║                                                                ║');
    console.log('║                  ✅ ALL SCENARIOS COMPLETED!                    ║');
    console.log('║                                                                ║');
    console.log('║  ✓ Linear conversation with branching                          ║');
    console.log('║  ✓ Multiple clients accessing same conversation                ║');
    console.log('║  ✓ Rapid branching at different positions                      ║');
    console.log('║  ✓ Retry logic (idempotency)                                   ║');
    console.log('║  ✓ Deep conversation tree                                      ║');
    console.log('║                                                                ║');
    console.log('╚════════════════════════════════════════════════════════════════╝\n');

    console.log('🔗 Conversations created:');
    console.log(`   1. https://chatgpt.com/c/${conv1}`);
    console.log(`   2. https://chatgpt.com/c/${conv2}`);
    console.log(`   3. https://chatgpt.com/c/${conv3}\n`);

  } catch (error) {
    console.error('\n❌ SCENARIO FAILED:');
    console.error(error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { scenario1_LinearThenBranch, scenario2_MultipleClients, scenario3_RapidBranching };
