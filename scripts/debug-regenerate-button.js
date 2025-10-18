#!/usr/bin/env node
/**
 * Debug script to inspect regenerate button availability
 * Helps understand which buttons are available on assistant messages
 */

const { chromium } = require('playwright');
const CDP_URL = 'http://localhost:9223';

async function main() {
  console.log('🔍 Inspecting ChatGPT UI for regenerate button...\n');

  const browser = await chromium.connectOverCDP(CDP_URL);
  const page = browser.contexts()[0].pages()[0];

  await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  // Get all assistant messages
  const assistantMessages = await page.evaluate(() => {
    const messages = Array.from(document.querySelectorAll('[data-message-author-role="assistant"]'));
    return messages.map((msg, idx) => {
      const messageId = msg.getAttribute('data-message-id');

      // Scroll into view and get computed style
      msg.scrollIntoView({ behavior: 'instant', block: 'center' });

      // Walk up parent tree looking for buttons
      let container = msg.parentElement;
      let depth = 0;
      const foundButtons = [];

      while (container && depth < 10) {
        const buttons = Array.from(container.querySelectorAll('button'));
        buttons.forEach(btn => {
          const label = btn.getAttribute('aria-label');
          const text = btn.textContent?.trim();
          const isVisible = btn.offsetParent !== null;

          if (label || text) {
            foundButtons.push({
              label,
              text,
              isVisible,
              depth
            });
          }
        });

        container = container.parentElement;
        depth++;
      }

      return {
        index: idx,
        messageId,
        text: msg.textContent?.substring(0, 50) + '...',
        buttons: foundButtons
      };
    });
  });

  console.log(`Found ${assistantMessages.length} assistant messages:\n`);

  assistantMessages.forEach(msg => {
    console.log(`Message ${msg.index}: ${msg.messageId}`);
    console.log(`  Text: "${msg.text}"`);
    console.log(`  Buttons found:`);

    if (msg.buttons.length === 0) {
      console.log(`    (none)`);
    } else {
      const uniqueButtons = new Map();
      msg.buttons.forEach(btn => {
        const key = btn.label || btn.text;
        if (!uniqueButtons.has(key)) {
          uniqueButtons.set(key, btn);
        }
      });

      uniqueButtons.forEach((btn, key) => {
        console.log(`    - "${key}" (${btn.isVisible ? 'visible' : 'hidden'})`);
      });
    }
    console.log();
  });

  // Try to hover over last message and see if more buttons appear
  if (assistantMessages.length > 0) {
    const lastMsg = assistantMessages[assistantMessages.length - 1];
    console.log(`\n🖱️  Hovering over last message: ${lastMsg.messageId}...\n`);

    await page.hover(`[data-message-id="${lastMsg.messageId}"]`);
    await page.waitForTimeout(1000);

    const buttonsAfterHover = await page.evaluate((id) => {
      const msg = document.querySelector(`[data-message-id="${id}"]`);
      if (!msg) return [];

      let container = msg.parentElement;
      let depth = 0;
      const foundButtons = [];

      while (container && depth < 10) {
        const buttons = Array.from(container.querySelectorAll('button'));
        buttons.forEach(btn => {
          const label = btn.getAttribute('aria-label');
          const text = btn.textContent?.trim();
          const isVisible = btn.offsetParent !== null;

          if ((label || text) && isVisible) {
            foundButtons.push({
              label,
              text,
              classList: btn.className
            });
          }
        });

        container = container.parentElement;
        depth++;
      }

      return foundButtons;
    }, lastMsg.messageId);

    console.log(`Buttons visible after hover:`);
    if (buttonsAfterHover.length === 0) {
      console.log(`  (none)`);
    } else {
      const unique = new Map();
      buttonsAfterHover.forEach(btn => {
        const key = btn.label || btn.text;
        if (!unique.has(key)) {
          unique.set(key, btn);
        }
      });

      unique.forEach((btn, key) => {
        console.log(`  - "${key}"`);
      });
    }
  }

  await browser.close();
}

main().catch(console.error);
