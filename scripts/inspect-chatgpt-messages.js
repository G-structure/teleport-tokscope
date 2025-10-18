#!/usr/bin/env node
/**
 * Inspect ChatGPT message structure via CDP
 * Identifies message IDs, action buttons, and interaction patterns
 */

const { chromium } = require('playwright');

async function inspectMessages() {
  console.log('🔌 Connecting to browser via CDP...');
  const browser = await chromium.connectOverCDP('http://localhost:9223', { timeout: 10000 });

  const contexts = browser.contexts();
  const context = contexts[0];
  const pages = context.pages();
  const page = pages[0];

  console.log('📍 Current URL:', page.url());

  // Extract message structure
  const messageData = await page.evaluate(() => {
    const results = {
      messages: [],
      conversationUrl: window.location.href,
      timestamp: new Date().toISOString()
    };

    // Find all message containers
    const messageElements = document.querySelectorAll('[data-message-author-role]');

    console.log('Found message elements:', messageElements.length);

    messageElements.forEach((elem, index) => {
      const message = {
        index,
        role: elem.getAttribute('data-message-author-role'),
        dataAttributes: {},
        classList: Array.from(elem.classList),
        html: elem.outerHTML.substring(0, 500), // First 500 chars
        buttons: []
      };

      // Collect all data-* attributes
      for (const attr of elem.attributes) {
        if (attr.name.startsWith('data-')) {
          message.dataAttributes[attr.name] = attr.value;
        }
      }

      // Find action buttons within this message
      const buttonArea = elem.querySelector('[class*="button"]') || elem;
      const buttons = buttonArea.querySelectorAll('button');

      buttons.forEach(btn => {
        const buttonInfo = {
          text: btn.textContent?.trim() || '',
          ariaLabel: btn.getAttribute('aria-label') || '',
          classList: Array.from(btn.classList),
          dataAttributes: {}
        };

        // Collect button data attributes
        for (const attr of btn.attributes) {
          if (attr.name.startsWith('data-')) {
            buttonInfo.dataAttributes[attr.name] = attr.value;
          }
        }

        message.buttons.push(buttonInfo);
      });

      // Look for message ID in parent chain
      let current = elem;
      while (current && current !== document.body) {
        for (const attr of current.attributes || []) {
          if (attr.name.includes('id') || attr.name.includes('message')) {
            if (!message.dataAttributes[attr.name]) {
              message.dataAttributes[attr.name] = attr.value;
            }
          }
        }
        current = current.parentElement;
      }

      results.messages.push(message);
    });

    // Also check for React Fiber data (internal React IDs)
    const firstMessage = messageElements[0];
    if (firstMessage) {
      const reactFiberKey = Object.keys(firstMessage).find(key => key.startsWith('__react'));
      if (reactFiberKey) {
        results.reactFiberKeyPattern = reactFiberKey;
        results.hasReactInternals = true;
      }
    }

    return results;
  });

  console.log('\n📊 Analysis Results:');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`\n🔗 Conversation URL: ${messageData.conversationUrl}`);
  console.log(`📨 Total messages found: ${messageData.messages.length}`);
  console.log(`⚛️  React internals: ${messageData.hasReactInternals ? 'Yes' : 'No'}`);
  if (messageData.reactFiberKeyPattern) {
    console.log(`   Pattern: ${messageData.reactFiberKeyPattern}`);
  }

  console.log('\n📝 Message Analysis:');
  messageData.messages.forEach((msg, i) => {
    console.log(`\n--- Message ${i + 1} (${msg.role}) ---`);
    console.log('Data attributes:', msg.dataAttributes);
    console.log('Classes:', msg.classList.join(', '));
    console.log(`Buttons found: ${msg.buttons.length}`);

    if (msg.buttons.length > 0) {
      console.log('Button details:');
      msg.buttons.forEach((btn, btnIdx) => {
        console.log(`  [${btnIdx}] "${btn.text}" | aria-label: "${btn.ariaLabel}"`);
        if (Object.keys(btn.dataAttributes).length > 0) {
          console.log(`      data: ${JSON.stringify(btn.dataAttributes)}`);
        }
      });
    }
  });

  // Try to extract message IDs from URL or data
  console.log('\n🔑 Persistent ID Detection:');
  const urlMatch = messageData.conversationUrl.match(/\/c\/([a-f0-9-]+)/);
  if (urlMatch) {
    console.log(`✅ Conversation ID from URL: ${urlMatch[1]}`);
  }

  // Check for message-specific IDs
  const hasMessageIds = messageData.messages.some(m =>
    Object.keys(m.dataAttributes).some(k => k.includes('message-id'))
  );
  console.log(`${hasMessageIds ? '✅' : '❌'} Message-specific IDs: ${hasMessageIds ? 'Found' : 'Not found'}`);

  // Save detailed output
  const fs = require('fs');
  const outputPath = './output/chatgpt-message-inspection.json';
  fs.writeFileSync(outputPath, JSON.stringify(messageData, null, 2));
  console.log(`\n💾 Detailed results saved to: ${outputPath}`);

  await browser.close();
}

if (require.main === module) {
  inspectMessages().catch(err => {
    console.error('❌ Error:', err);
    process.exit(1);
  });
}

module.exports = { inspectMessages };
