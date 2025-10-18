#!/usr/bin/env node
/**
 * Intercept ChatGPT API calls to understand conversation branch structure
 */

const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.connectOverCDP('http://localhost:9223', { timeout: 10000 });
  const context = browser.contexts()[0];
  const page = context.pages()[0];

  console.log('📍 Current URL:', page.url());

  // Extract conversation ID from URL
  const conversationId = page.url().match(/\/c\/([a-f0-9-]+)/)?.[1];

  if (!conversationId) {
    console.error('❌ No conversation ID found in URL');
    await browser.close();
    return;
  }

  console.log('📝 Conversation ID:', conversationId);
  console.log('\n🔍 Fetching conversation data from API...\n');

  // Directly fetch the conversation API endpoint
  const apiUrl = `https://chatgpt.com/backend-api/conversation/${conversationId}`;

  try {
    // Get cookies from the page context to authenticate the request
    const cookies = await context.cookies();
    const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');

    const response = await page.evaluate(async ({ url, cookieHeader }) => {
      const res = await fetch(url, {
        headers: {
          'Cookie': cookieHeader,
          'Accept': 'application/json'
        }
      });

      return {
        ok: res.ok,
        status: res.status,
        data: await res.json()
      };
    }, { url: apiUrl, cookieHeader });

    if (!response.ok) {
      console.error(`❌ API request failed: ${response.status}`);
      await browser.close();
      return;
    }

    const conversation = response.data;

    console.log('✅ Conversation data retrieved!\n');
    console.log('='.repeat(80));
    console.log('CONVERSATION METADATA');
    console.log('='.repeat(80));
    console.log(`Title: ${conversation.title}`);
    console.log(`Create time: ${conversation.create_time}`);
    console.log(`Update time: ${conversation.update_time}`);
    console.log(`Model: ${conversation.model_slug || 'N/A'}`);
    console.log('');

    console.log('='.repeat(80));
    console.log('CONVERSATION TREE STRUCTURE');
    console.log('='.repeat(80));
    console.log('');

    // The key field is "mapping" which contains the entire conversation tree
    const mapping = conversation.mapping;

    if (!mapping) {
      console.error('❌ No mapping found in conversation data');
      await browser.close();
      return;
    }

    console.log(`Total nodes in tree: ${Object.keys(mapping).length}\n`);

    // Find the root node
    let rootNode = null;
    for (const [nodeId, node] of Object.entries(mapping)) {
      if (node.parent === null || node.parent === undefined || node.parent === '') {
        rootNode = { id: nodeId, ...node };
        break;
      }
    }

    if (!rootNode) {
      console.error('❌ No root node found');
      await browser.close();
      return;
    }

    console.log('🌳 Tree structure (showing branches):\n');

    // Recursive function to print the tree
    function printTree(nodeId, mapping, depth = 0, prefix = '') {
      const node = mapping[nodeId];
      if (!node) return;

      const indent = '  '.repeat(depth);
      const message = node.message;

      let messageInfo = '';
      if (message) {
        const role = message.author?.role || 'unknown';
        const contentParts = message.content?.parts || [];
        const text = contentParts.join(' ').substring(0, 60);
        messageInfo = `[${role}] ${text}${text.length >= 60 ? '...' : ''}`;
      } else {
        messageInfo = '[no message]';
      }

      // Count children to detect branches
      const children = node.children || [];
      const branchIndicator = children.length > 1 ? ` 🌿 (${children.length} branches)` : '';

      console.log(`${indent}${prefix}├─ ${nodeId.substring(0, 8)}... ${messageInfo}${branchIndicator}`);

      // Print all children (branches)
      children.forEach((childId, idx) => {
        const isLast = idx === children.length - 1;
        const childPrefix = isLast ? '└─' : '├─';
        printTree(childId, mapping, depth + 1, childPrefix);
      });
    }

    printTree(rootNode.id, mapping);

    // Analyze branching structure
    console.log('\n' + '='.repeat(80));
    console.log('BRANCH ANALYSIS');
    console.log('='.repeat(80) + '\n');

    const branchPoints = [];

    for (const [nodeId, node] of Object.entries(mapping)) {
      const children = node.children || [];
      if (children.length > 1) {
        const message = node.message;
        const role = message?.author?.role || 'unknown';
        const text = message?.content?.parts?.join(' ').substring(0, 50) || '[no content]';

        branchPoints.push({
          nodeId: nodeId.substring(0, 8),
          role,
          text,
          branchCount: children.length,
          branches: children.map(childId => childId.substring(0, 8))
        });
      }
    }

    if (branchPoints.length === 0) {
      console.log('ℹ️  No branch points found (linear conversation)');
    } else {
      console.log(`Found ${branchPoints.length} branch point(s):\n`);
      branchPoints.forEach((bp, idx) => {
        console.log(`${idx + 1}. Node ${bp.nodeId} [${bp.role}]: "${bp.text}"`);
        console.log(`   → ${bp.branchCount} branches: ${bp.branches.join(', ')}`);
        console.log('');
      });
    }

    // Save full conversation data to file
    const fs = require('fs');
    const outputPath = `output/conversation-${conversationId}.json`;

    // Ensure output directory exists
    try {
      fs.mkdirSync('output', { recursive: true });
    } catch (e) {
      // Directory might already exist
    }

    fs.writeFileSync(outputPath, JSON.stringify(conversation, null, 2));
    console.log(`\n💾 Full conversation data saved to: ${outputPath}`);

    // Create a simplified branch map
    const branchMap = {
      conversationId,
      title: conversation.title,
      createTime: conversation.create_time,
      updateTime: conversation.update_time,
      totalNodes: Object.keys(mapping).length,
      branchPoints,
      mapping: mapping
    };

    const branchMapPath = `output/conversation-${conversationId}-branches.json`;
    fs.writeFileSync(branchMapPath, JSON.stringify(branchMap, null, 2));
    console.log(`💾 Branch map saved to: ${branchMapPath}`);

  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error.stack);
  }

  await browser.close();
})().catch(console.error);
