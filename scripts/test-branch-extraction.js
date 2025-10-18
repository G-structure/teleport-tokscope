#!/usr/bin/env node
/**
 * Test the branch extraction functionality
 */

const ChatGPTAutomationClient = require('../dist/lib/chatgpt-automation-client');
const fs = require('fs');

(async () => {
  console.log('🧪 Testing branch extraction...\n');

  const client = new ChatGPTAutomationClient(
    { cookies: [] },
    { cdpUrl: 'http://localhost:9223' }
  );

  try {
    await client.initialize();
    console.log('✅ Client initialized\n');

    // Use the current conversation with branches
    const conversationUrl = 'https://chatgpt.com/c/68f39858-fd64-8325-b9cb-a80f3d3c9c22';

    const conversation = await client.extractConversationWithBranches(conversationUrl);

    console.log('\n📊 Extraction Results:');
    console.log(`   Title: ${conversation.title}`);
    console.log(`   ID: ${conversation.id}`);
    console.log(`   Total messages: ${conversation.messages.length}`);
    console.log(`   Tree nodes: ${conversation.tree?.length || 0}`);

    // Count branches
    const branchedNodes = conversation.tree?.filter(n => n.branches.length > 1) || [];
    console.log(`   Branched nodes: ${branchedNodes.length}`);

    if (branchedNodes.length > 0) {
      console.log('\n🌿 Branch details:');
      branchedNodes.forEach(node => {
        console.log(`   Position ${node.position} (${node.role}): ${node.branches.length} branches`);
        node.branches.forEach((branch, idx) => {
          console.log(`     Branch ${idx + 1}: "${branch.text.substring(0, 50)}..."`);
        });
      });
    }

    // Save to file
    const outputPath = `output/chatgpt/conversation-${conversation.id}-full.json`;
    fs.writeFileSync(outputPath, JSON.stringify(conversation, null, 2));

    console.log(`\n💾 Saved full conversation to: ${outputPath}`);
    console.log('\n✅ Test completed successfully!');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error.stack);
  } finally {
    await client.cleanup();
  }
})().catch(console.error);
