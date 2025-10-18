#!/usr/bin/env node
/**
 * Debug the branch extraction logic to see what's happening
 */

const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.connectOverCDP('http://localhost:9223', { timeout: 10000 });
  const page = browser.contexts()[0].pages()[0];

  console.log('📍 Current URL:', page.url());

  // Test the getBranchInfo logic exactly as it appears in the library
  const getBranchInfo = async (msgIndex) => {
    return await page.evaluate((idx) => {
      const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));
      const msg = messages[idx];
      if (!msg) return null;

      let container = msg.parentElement;
      let depth = 0;

      while (container && depth < 10) {
        const counterText = container.textContent;
        const match = counterText?.match(/(\d+)\s*\/\s*(\d+)/);

        console.log(`Depth ${depth}: Found match:`, match);

        if (match) {
          const buttons = Array.from(container.querySelectorAll('button'));
          const nextBtn = buttons.find((b) =>
            b.getAttribute('aria-label')?.includes('Next response')
          );

          return {
            currentBranch: parseInt(match[1]),
            totalBranches: parseInt(match[2]),
            canGoNext: nextBtn && !nextBtn.disabled,
            messageId: msg.getAttribute('data-message-id'),
            turnId: msg.getAttribute('data-turn-id'),
            role: msg.getAttribute('data-message-author-role'),
            text: msg.textContent?.trim()
          };
        }

        container = container.parentElement;
        depth++;
      }

      return null;
    }, msgIndex);
  };

  console.log('\n🔍 Testing getBranchInfo for message 0...\n');

  const info = await getBranchInfo(0);

  if (!info) {
    console.log('❌ No branch info found!');
  } else {
    console.log('✅ Branch info found:');
    console.log(`   Current branch: ${info.currentBranch}`);
    console.log(`   Total branches: ${info.totalBranches}`);
    console.log(`   Can go next: ${info.canGoNext}`);
    console.log(`   Message ID: ${info.messageId}`);
    console.log(`   Role: ${info.role}`);
    console.log(`   Text: ${info.text.substring(0, 60)}...`);
  }

  // Now test the condition logic
  if (info) {
    console.log('\n🧪 Testing condition logic:');
    console.log(`   info.totalBranches === 1? ${info.totalBranches === 1}`);
    console.log(`   info.totalBranches > 1? ${info.totalBranches > 1}`);

    if (info.totalBranches === 1) {
      console.log('   → Would take "No branches" path');
    } else {
      console.log('   → Would take "Multiple branches" path');
      console.log(`   → Would collect ${info.totalBranches} branches`);
    }
  }

  await browser.close();
})().catch(console.error);
