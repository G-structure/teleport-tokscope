#!/usr/bin/env node
/**
 * Demo: ChatGPT Message Interactions
 *
 * Shows how to interact with individual messages using their persistent IDs
 */

const { chromium } = require('playwright');
const {
  getAllMessages,
  getMessageByIndex,
  markAsGood,
  markAsBad,
  copyMessage,
  shareMessage,
  openMoreActions,
  getAvailableActions,
  getConversationId
} = require('../dist/lib/chatgpt-message-interactions');

async function demo() {
  console.log('🔌 Connecting to browser...');
  const browser = await chromium.connectOverCDP('http://localhost:9223', { timeout: 10000 });

  const contexts = browser.contexts();
  const context = contexts[0];
  const pages = context.pages();
  const page = pages[0];

  console.log('📍 Current URL:', page.url());

  // Get conversation ID
  const conversationId = await getConversationId(page);
  console.log('\n🆔 Conversation ID:', conversationId);

  // Get all messages
  const messages = await getAllMessages(page);
  console.log('\n📨 Messages in conversation:', messages.length);

  messages.forEach((msg, i) => {
    console.log(`\n  [${i}] ${msg.role.toUpperCase()}`);
    console.log(`      Message ID: ${msg.messageId}`);
    console.log(`      Turn ID: ${msg.turnId}`);
    console.log(`      Test ID: ${msg.testId}`);
  });

  // Check available actions for each assistant message
  console.log('\n\n🎯 Available Actions:');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  for (const msg of messages) {
    if (msg.role === 'assistant') {
      const actions = await getAvailableActions(page, msg.messageId);
      console.log(`\n📨 Assistant message #${msg.index + 1} (${msg.messageId.substring(0, 8)}...):`);
      console.log(`   Copy:  ${actions.copy ? '✅' : '❌'}`);
      console.log(`   Good:  ${actions.good ? '✅' : '❌'}`);
      console.log(`   Bad:   ${actions.bad ? '✅' : '❌'}`);
      console.log(`   Share: ${actions.share ? '✅' : '❌'}`);
      console.log(`   More:  ${actions.more ? '✅' : '❌'}`);
    }
  }

  // Interactive demo
  console.log('\n\n🧪 Interactive Demo:');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  if (messages.length > 0) {
    // Find first assistant message
    const firstAssistant = messages.find(m => m.role === 'assistant');

    if (firstAssistant) {
      console.log(`\nTarget: Assistant message #${firstAssistant.index + 1}`);
      console.log(`ID: ${firstAssistant.messageId}`);

      // Uncomment to test specific actions:

      // // Mark as good
      // console.log('\n✅ Marking as good...');
      // await markAsGood(page, firstAssistant.messageId);
      // await page.waitForTimeout(1000);

      // // Copy message
      // console.log('\n📋 Copying message...');
      // await copyMessage(page, firstAssistant.messageId);
      // await page.waitForTimeout(1000);

      // // Open more actions menu
      // console.log('\n⋮ Opening more actions...');
      // await openMoreActions(page, firstAssistant.messageId);
      // await page.waitForTimeout(2000);

      console.log('\n💡 Tip: Uncomment action calls in the script to test them');
    }
  }

  // Get specific message by index
  console.log('\n\n📍 Get Message by Index:');
  const secondMsg = await getMessageByIndex(page, 1);
  if (secondMsg) {
    console.log(`Message #1: ${secondMsg.role} (${secondMsg.messageId})`);
  }

  console.log('\n✅ Demo complete!');
  await browser.close();
}

if (require.main === module) {
  demo().catch(err => {
    console.error('❌ Error:', err);
    process.exit(1);
  });
}

module.exports = { demo };
