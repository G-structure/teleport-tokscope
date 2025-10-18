#!/usr/bin/env node
/**
 * Find all action buttons in ChatGPT messages - they're always visible
 */

const { chromium } = require('playwright');

async function findAllActionButtons() {
  console.log('🔌 Connecting to browser via CDP...');
  const browser = await chromium.connectOverCDP('http://localhost:9223', { timeout: 10000 });

  const contexts = browser.contexts();
  const context = contexts[0];
  const pages = context.pages();
  const page = pages[0];

  console.log('🔍 Scanning all buttons in conversation...');

  const buttonData = await page.evaluate(() => {
    const results = {
      messages: []
    };

    // Get all assistant messages
    const assistantMessages = document.querySelectorAll('[data-message-author-role="assistant"]');

    assistantMessages.forEach((msgElem, msgIndex) => {
      const messageId = msgElem.getAttribute('data-message-id');
      const turnId = msgElem.getAttribute('data-turn-id');

      const messageInfo = {
        index: msgIndex,
        messageId,
        turnId,
        allButtons: []
      };

      // Get ALL buttons, including nested ones
      const allButtons = msgElem.querySelectorAll('button');

      allButtons.forEach((btn, btnIdx) => {
        const ariaLabel = btn.getAttribute('aria-label') || '';
        const title = btn.getAttribute('title') || '';
        const text = btn.textContent?.trim() || '';

        // Get computed visibility
        const style = window.getComputedStyle(btn);
        const isVisible = style.display !== 'none' &&
                         style.visibility !== 'hidden' &&
                         btn.offsetParent !== null;

        // Get parent chain classes to understand structure
        const parentChain = [];
        let current = btn.parentElement;
        for (let i = 0; i < 3 && current; i++) {
          parentChain.push({
            tag: current.tagName,
            classes: Array.from(current.classList).join(' ')
          });
          current = current.parentElement;
        }

        const buttonInfo = {
          index: btnIdx,
          ariaLabel,
          title,
          text,
          isVisible,
          classes: Array.from(btn.classList).join(' '),
          parentChain,
          hasIcon: btn.querySelector('svg') !== null,
          dataAttributes: {}
        };

        // Get data attributes
        for (const attr of btn.attributes) {
          if (attr.name.startsWith('data-')) {
            buttonInfo.dataAttributes[attr.name] = attr.value;
          }
        }

        messageInfo.allButtons.push(buttonInfo);
      });

      results.messages.push(messageInfo);
    });

    return results;
  });

  console.log('\n📊 Button Analysis:');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  buttonData.messages.forEach((msg, i) => {
    console.log(`\n📨 Assistant Message ${i + 1}`);
    console.log(`   Message ID: ${msg.messageId}`);
    console.log(`   Total buttons: ${msg.allButtons.length}`);

    // Group buttons by type
    const codeButtons = msg.allButtons.filter(b =>
      b.ariaLabel.toLowerCase().includes('code') || b.text.toLowerCase().includes('copy code')
    );
    const otherButtons = msg.allButtons.filter(b =>
      !b.ariaLabel.toLowerCase().includes('code') && !b.text.toLowerCase().includes('copy code')
    );

    console.log(`   Code copy buttons: ${codeButtons.length}`);
    console.log(`   Other buttons: ${otherButtons.length}`);

    if (otherButtons.length > 0) {
      console.log('\n   🎯 Non-code buttons:');
      otherButtons.forEach((btn, j) => {
        console.log(`\n   [${j}] ${btn.ariaLabel || btn.text || 'NO LABEL'}`);
        console.log(`       Visible: ${btn.isVisible}`);
        console.log(`       Has icon: ${btn.hasIcon}`);
        console.log(`       Classes: ${btn.classes}`);
        if (btn.parentChain.length > 0) {
          console.log(`       Parent: ${btn.parentChain[0].tag} (${btn.parentChain[0].classes})`);
        }
      });
    }
  });

  // Look at the last message in detail
  if (buttonData.messages.length > 0) {
    const lastMsg = buttonData.messages[buttonData.messages.length - 1];
    console.log('\n\n🔬 Detailed Analysis of Last Message:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`Message ID: ${lastMsg.messageId}\n`);

    // Look for the button container pattern
    const containerAnalysis = await page.evaluate((messageId) => {
      const message = document.querySelector(`[data-message-id="${messageId}"]`);
      if (!message) return null;

      // Find the container that holds the action buttons (usually at bottom)
      // Look for common patterns like flex containers with multiple buttons
      const potentialContainers = [];

      // Strategy: find elements that have multiple button children
      const walkTree = (elem, depth = 0) => {
        if (depth > 10) return; // Limit depth

        const buttons = Array.from(elem.children).filter(child => child.tagName === 'BUTTON');

        if (buttons.length >= 2 && buttons.length <= 10) {
          // This might be our action bar
          potentialContainers.push({
            tag: elem.tagName,
            classes: Array.from(elem.classList).join(' '),
            buttonCount: buttons.length,
            buttons: buttons.map(btn => ({
              ariaLabel: btn.getAttribute('aria-label'),
              text: btn.textContent?.trim().substring(0, 20)
            })),
            depth,
            selector: elem.className ? `.${elem.className.split(' ')[0]}` : elem.tagName
          });
        }

        // Recurse
        Array.from(elem.children).forEach(child => walkTree(child, depth + 1));
      };

      walkTree(message);

      return potentialContainers;
    }, lastMsg.messageId);

    if (containerAnalysis && containerAnalysis.length > 0) {
      console.log('Potential action button containers:');
      containerAnalysis.forEach((container, i) => {
        console.log(`\n  Container ${i + 1}:`);
        console.log(`    Tag: ${container.tag}`);
        console.log(`    Classes: ${container.classes}`);
        console.log(`    Buttons (${container.buttonCount}):`);
        container.buttons.forEach((btn, j) => {
          console.log(`      [${j}] ${btn.ariaLabel || btn.text}`);
        });
      });
    }
  }

  // Save results
  const fs = require('fs');
  const outputPath = './output/chatgpt-all-buttons.json';
  fs.writeFileSync(outputPath, JSON.stringify(buttonData, null, 2));
  console.log(`\n💾 Results saved to: ${outputPath}`);

  await browser.close();
}

if (require.main === module) {
  findAllActionButtons().catch(err => {
    console.error('❌ Error:', err);
    process.exit(1);
  });
}

module.exports = { findAllActionButtons };
