#!/usr/bin/env node
/**
 * Deep inspection of message action buttons (copy, retry, share, etc.)
 */

const { chromium } = require('playwright');

async function inspectMessageActions() {
  console.log('🔌 Connecting to browser via CDP...');
  const browser = await chromium.connectOverCDP('http://localhost:9223', { timeout: 10000 });

  const contexts = browser.contexts();
  const context = contexts[0];
  const pages = context.pages();
  const page = pages[0];

  // Analyze action button structure
  const actionData = await page.evaluate(() => {
    const results = {
      messages: []
    };

    // Find all assistant messages (they have action buttons)
    const assistantMessages = document.querySelectorAll('[data-message-author-role="assistant"]');

    assistantMessages.forEach((msgElem, msgIndex) => {
      const messageId = msgElem.getAttribute('data-message-id');
      const turnId = msgElem.getAttribute('data-turn-id');

      const messageInfo = {
        index: msgIndex,
        messageId,
        turnId,
        actions: {
          copyButton: null,
          goodButton: null,
          badButton: null,
          shareButton: null,
          retryButton: null,
          moreButton: null
        },
        actionBar: null
      };

      // Look for action button container (usually at bottom of message)
      // Common patterns: div with buttons, role="toolbar", etc.
      const actionContainers = msgElem.querySelectorAll('[class*="action"], [class*="button"], [role="group"]');

      // Find all buttons in message
      const allButtons = msgElem.querySelectorAll('button');

      allButtons.forEach(btn => {
        const ariaLabel = btn.getAttribute('aria-label') || '';
        const title = btn.getAttribute('title') || '';
        const text = btn.textContent?.trim() || '';
        const classes = Array.from(btn.classList).join(' ');

        const buttonInfo = {
          ariaLabel,
          title,
          text,
          classes,
          selector: null,
          dataAttributes: {},
          svgPath: null,
          parentClasses: btn.parentElement ? Array.from(btn.parentElement.classList).join(' ') : ''
        };

        // Get data attributes
        for (const attr of btn.attributes) {
          if (attr.name.startsWith('data-')) {
            buttonInfo.dataAttributes[attr.name] = attr.value;
          }
        }

        // Try to get SVG icon info (buttons often use icons)
        const svg = btn.querySelector('svg');
        if (svg) {
          const path = svg.querySelector('path');
          if (path) {
            buttonInfo.svgPath = path.getAttribute('d')?.substring(0, 50); // First 50 chars
          }
        }

        // Classify button by aria-label or common patterns
        const labelLower = ariaLabel.toLowerCase();
        const textLower = text.toLowerCase();

        if (labelLower.includes('copy') && !labelLower.includes('code')) {
          messageInfo.actions.copyButton = buttonInfo;
        } else if (labelLower.includes('good') || labelLower.includes('like') || ariaLabel.includes('👍')) {
          messageInfo.actions.goodButton = buttonInfo;
        } else if (labelLower.includes('bad') || labelLower.includes('dislike') || ariaLabel.includes('👎')) {
          messageInfo.actions.badButton = buttonInfo;
        } else if (labelLower.includes('share')) {
          messageInfo.actions.shareButton = buttonInfo;
        } else if (labelLower.includes('retry') || labelLower.includes('regenerate')) {
          messageInfo.actions.retryButton = buttonInfo;
        } else if (labelLower.includes('more') || ariaLabel.includes('...')) {
          messageInfo.actions.moreButton = buttonInfo;
        }
      });

      // Look for action bar container
      const actionBar = msgElem.querySelector('[class*="action"]');
      if (actionBar) {
        messageInfo.actionBar = {
          classes: Array.from(actionBar.classList).join(' '),
          html: actionBar.outerHTML.substring(0, 200)
        };
      }

      results.messages.push(messageInfo);
    });

    return results;
  });

  console.log('\n🎯 Action Button Analysis:');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  actionData.messages.forEach((msg, i) => {
    console.log(`\n📨 Assistant Message ${i + 1}`);
    console.log(`   Message ID: ${msg.messageId}`);
    console.log(`   Turn ID: ${msg.turnId}`);
    console.log('\n   Action Buttons:');

    Object.entries(msg.actions).forEach(([action, btn]) => {
      if (btn) {
        console.log(`   ✅ ${action}:`);
        console.log(`      aria-label: "${btn.ariaLabel}"`);
        console.log(`      classes: ${btn.classes}`);
        if (btn.svgPath) {
          console.log(`      svg: ${btn.svgPath}...`);
        }
      } else {
        console.log(`   ❌ ${action}: Not found`);
      }
    });

    if (msg.actionBar) {
      console.log(`\n   Action Bar: ${msg.actionBar.classes}`);
    }
  });

  // Save detailed output
  const fs = require('fs');
  const outputPath = './output/chatgpt-action-buttons.json';
  fs.writeFileSync(outputPath, JSON.stringify(actionData, null, 2));
  console.log(`\n💾 Detailed results saved to: ${outputPath}`);

  // Now test selectors for the first assistant message
  if (actionData.messages.length > 0) {
    const firstMsg = actionData.messages[0];
    console.log('\n🧪 Testing Selectors for First Assistant Message:');
    console.log(`   Message ID: ${firstMsg.messageId}`);

    const testResults = await page.evaluate((messageId) => {
      const results = {};

      // Test various selector patterns
      const selectors = [
        `[data-message-id="${messageId}"]`,
        `[data-message-id="${messageId}"] button[aria-label*="Copy"]`,
        `[data-message-id="${messageId}"] button[aria-label*="Good"]`,
        `[data-message-id="${messageId}"] button[aria-label*="Bad"]`,
        `[data-message-id="${messageId}"] button[aria-label*="Share"]`,
        `[data-message-id="${messageId}"] button[aria-label*="retry" i]`,
        `[data-message-id="${messageId}"] button[aria-label*="more" i]`
      ];

      selectors.forEach(sel => {
        const elem = document.querySelector(sel);
        results[sel] = elem ? 'FOUND ✅' : 'NOT FOUND ❌';
      });

      return results;
    }, firstMsg.messageId);

    console.log('\n   Selector Test Results:');
    Object.entries(testResults).forEach(([sel, result]) => {
      console.log(`   ${result} ${sel}`);
    });
  }

  await browser.close();
}

if (require.main === module) {
  inspectMessageActions().catch(err => {
    console.error('❌ Error:', err);
    process.exit(1);
  });
}

module.exports = { inspectMessageActions };
