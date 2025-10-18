#!/usr/bin/env node
/**
 * Debug branch navigation buttons
 */

const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.connectOverCDP('http://localhost:9223', { timeout: 10000 });
  const page = browser.contexts()[0].pages()[0];

  console.log('📍 Current URL:', page.url());

  // Find the first message with branches
  const branchInfo = await page.evaluate(() => {
    const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));

    for (let idx = 0; idx < messages.length; idx++) {
      const msg = messages[idx];
      let container = msg.parentElement;
      let depth = 0;

      while (container && depth < 10) {
        const counterText = container.textContent;
        const match = counterText?.match(/(\d+)\s*\/\s*(\d+)/);

        if (match) {
          const currentBranch = parseInt(match[1]);
          const totalBranches = parseInt(match[2]);

          if (totalBranches > 1) {
            // Found a branched message - get button details
            const buttons = Array.from(container.querySelectorAll('button'));

            const buttonInfo = buttons.map(btn => ({
              ariaLabel: btn.getAttribute('aria-label'),
              text: btn.textContent?.trim(),
              className: btn.className,
              disabled: btn.disabled
            })).filter(b => b.ariaLabel && (
              b.ariaLabel.includes('Next') ||
              b.ariaLabel.includes('Previous') ||
              b.ariaLabel.includes('response')
            ));

            return {
              messageIndex: idx,
              currentBranch,
              totalBranches,
              buttons: buttonInfo,
              messageText: msg.textContent?.trim().substring(0, 60)
            };
          }
        }

        container = container.parentElement;
        depth++;
      }
    }

    return null;
  });

  if (!branchInfo) {
    console.log('ℹ️  No branches found');
    await browser.close();
    return;
  }

  console.log(`\n✅ Found branched message at index ${branchInfo.messageIndex}`);
  console.log(`   Text: "${branchInfo.messageText}..."`);
  console.log(`   Branch: ${branchInfo.currentBranch} / ${branchInfo.totalBranches}`);
  console.log('\n   Available buttons:');
  branchInfo.buttons.forEach(btn => {
    console.log(`   - ${btn.ariaLabel} (disabled: ${btn.disabled})`);
  });

  // Try to click the "Previous response" button
  console.log('\n🔄 Attempting to click "Previous response" button...');

  const clickResult = await page.evaluate((msgIdx) => {
    const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));
    const msg = messages[msgIdx];
    if (!msg) return { success: false, error: 'Message not found' };

    let container = msg.parentElement;
    let depth = 0;

    while (container && depth < 10) {
      const buttons = Array.from(container.querySelectorAll('button'));
      const prevButton = buttons.find(b =>
        b.getAttribute('aria-label')?.toLowerCase().includes('previous')
      );

      if (prevButton) {
        if (prevButton.disabled) {
          return { success: false, error: 'Button is disabled' };
        }

        prevButton.click();
        return { success: true };
      }

      container = container.parentElement;
      depth++;
    }

    return { success: false, error: 'Button not found in tree' };
  }, branchInfo.messageIndex);

  console.log(`   Result: ${clickResult.success ? '✅ Clicked!' : '❌ ' + clickResult.error}`);

  if (clickResult.success) {
    await page.waitForTimeout(1000);

    // Check new state
    const newState = await page.evaluate((msgIdx) => {
      const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));
      const msg = messages[msgIdx];
      if (!msg) return null;

      let container = msg.parentElement;
      let depth = 0;

      while (container && depth < 10) {
        const counterText = container.textContent;
        const match = counterText?.match(/(\d+)\s*\/\s*(\d+)/);

        if (match) {
          return {
            currentBranch: parseInt(match[1]),
            totalBranches: parseInt(match[2]),
            messageText: msg.textContent?.trim().substring(0, 60),
            messageId: msg.getAttribute('data-message-id')
          };
        }

        container = container.parentElement;
        depth++;
      }

      return null;
    }, branchInfo.messageIndex);

    if (newState) {
      console.log(`\n📊 After navigation:`);
      console.log(`   Branch: ${newState.currentBranch} / ${newState.totalBranches}`);
      console.log(`   Message ID: ${newState.messageId}`);
      console.log(`   Text: "${newState.messageText}..."`);
    }
  }

  await browser.close();
})().catch(console.error);
