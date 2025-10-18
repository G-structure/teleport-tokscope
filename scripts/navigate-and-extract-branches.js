#!/usr/bin/env node
/**
 * Navigate through conversation branches and extract all variants
 */

const { chromium } = require('playwright');
const fs = require('fs');

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

(async () => {
  const browser = await chromium.connectOverCDP('http://localhost:9223', { timeout: 10000 });
  const page = browser.contexts()[0].pages()[0];

  console.log('📍 Current URL:', page.url());

  const conversationId = page.url().match(/\/c\/([a-f0-9-]+)/)?.[1];
  if (!conversationId) {
    console.error('❌ Not on a conversation page');
    await browser.close();
    return;
  }

  console.log('📝 Conversation ID:', conversationId);
  console.log('\n🔍 Extracting all conversation branches...\n');

  // Helper: Get branch info for a specific message index
  async function getBranchInfo(msgIndex) {
    return await page.evaluate((idx) => {
      const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));
      const msg = messages[idx];
      if (!msg) return null;

      let container = msg.parentElement;
      let depth = 0;

      while (container && depth < 10) {
        const counterText = container.textContent;
        const match = counterText?.match(/(\d+)\s*\/\s*(\d+)/);

        if (match) {
          const buttons = Array.from(container.querySelectorAll('button'));
          const prevBtn = buttons.find(b => b.getAttribute('aria-label')?.includes('Previous response'));
          const nextBtn = buttons.find(b => b.getAttribute('aria-label')?.includes('Next response'));

          return {
            currentBranch: parseInt(match[1]),
            totalBranches: parseInt(match[2]),
            canGoPrev: prevBtn && !prevBtn.disabled,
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
  }

  // Helper: Click next branch button for a message
  async function clickNextBranch(msgIndex) {
    const result = await page.evaluate((idx) => {
      const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));
      const msg = messages[idx];
      if (!msg) return { success: false, error: 'Message not found' };

      let container = msg.parentElement;
      let depth = 0;

      while (container && depth < 10) {
        const buttons = Array.from(container.querySelectorAll('button'));
        const nextBtn = buttons.find(b => b.getAttribute('aria-label')?.includes('Next response'));

        if (nextBtn && !nextBtn.disabled) {
          nextBtn.click();
          return { success: true };
        }

        container = container.parentElement;
        depth++;
      }

      return { success: false, error: 'Next button not found or disabled' };
    }, msgIndex);

    if (result.success) {
      await sleep(800); // Wait for UI to update
    }

    return result;
  }

  // Get all messages
  const totalMessages = await page.evaluate(() => {
    return document.querySelectorAll('[data-message-author-role]').length;
  });

  console.log(`📊 Found ${totalMessages} messages\n`);

  // Extract branches for each message
  const conversationTree = [];

  for (let msgIdx = 0; msgIdx < totalMessages; msgIdx++) {
    const info = await getBranchInfo(msgIdx);

    if (!info) {
      console.log(`[${msgIdx}] No branch info available`);
      continue;
    }

    console.log(`[${msgIdx}] ${info.role} - Branch ${info.currentBranch}/${info.totalBranches}`);

    if (info.totalBranches === 1) {
      // No branches, just record this single message
      conversationTree.push({
        position: msgIdx,
        role: info.role,
        branches: [{
          branchIndex: 1,
          messageId: info.messageId,
          turnId: info.turnId,
          text: info.text
        }]
      });
      console.log(`   → Single message: "${info.text.substring(0, 50)}..."`);
    } else {
      // Multiple branches - collect them all
      const branches = [];

      // Record current branch
      branches.push({
        branchIndex: info.currentBranch,
        messageId: info.messageId,
        turnId: info.turnId,
        text: info.text
      });

      console.log(`   Branch ${info.currentBranch}: "${info.text.substring(0, 40)}..."`);

      // Navigate through remaining branches
      let currentBranch = info.currentBranch;

      while (currentBranch < info.totalBranches) {
        const navResult = await clickNextBranch(msgIdx);

        if (!navResult.success) {
          console.log(`   ⚠️  Can't navigate further: ${navResult.error}`);
          break;
        }

        // Get new branch info
        const newInfo = await getBranchInfo(msgIdx);
        if (!newInfo) break;

        branches.push({
          branchIndex: newInfo.currentBranch,
          messageId: newInfo.messageId,
          turnId: newInfo.turnId,
          text: newInfo.text
        });

        console.log(`   Branch ${newInfo.currentBranch}: "${newInfo.text.substring(0, 40)}..."`);

        currentBranch = newInfo.currentBranch;
      }

      conversationTree.push({
        position: msgIdx,
        role: info.role,
        branches: branches.sort((a, b) => a.branchIndex - b.branchIndex)
      });

      console.log(`   ✅ Collected ${branches.length} branches\n`);
    }
  }

  // Summary
  console.log('\n' + '='.repeat(80));
  console.log('EXTRACTION COMPLETE');
  console.log('='.repeat(80));
  console.log(`\nTotal messages: ${conversationTree.length}`);

  const branchedMessages = conversationTree.filter(m => m.branches.length > 1);
  console.log(`Messages with branches: ${branchedMessages.length}`);

  branchedMessages.forEach(msg => {
    console.log(`  - Position ${msg.position} (${msg.role}): ${msg.branches.length} branches`);
  });

  // Create export structure
  const exportData = {
    conversationId,
    url: page.url(),
    extractedAt: new Date().toISOString(),
    totalMessages: conversationTree.length,
    messagesWithBranches: branchedMessages.length,
    tree: conversationTree
  };

  // Save to file
  const outputDir = 'output/chatgpt';
  fs.mkdirSync(outputDir, { recursive: true });

  const outputPath = `${outputDir}/conversation-${conversationId}-branches.json`;
  fs.writeFileSync(outputPath, JSON.stringify(exportData, null, 2));

  console.log(`\n💾 Saved to: ${outputPath}`);

  await browser.close();
})().catch(console.error);
