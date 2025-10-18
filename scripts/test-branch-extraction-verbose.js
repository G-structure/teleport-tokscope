#!/usr/bin/env node
/**
 * Test branch extraction with verbose logging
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
  console.log('\n🔍 Extracting with verbose logging...\n');

  // Helper: Get branch info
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

  // Helper: Click next branch
  const clickNextBranch = async (msgIndex) => {
    const result = await page.evaluate((idx) => {
      const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));
      const msg = messages[idx];
      if (!msg) return { success: false };

      let container = msg.parentElement;
      let depth = 0;

      while (container && depth < 10) {
        const buttons = Array.from(container.querySelectorAll('button'));
        const nextBtn = buttons.find((b) =>
          b.getAttribute('aria-label')?.includes('Next response')
        );

        if (nextBtn && !nextBtn.disabled) {
          nextBtn.click();
          return { success: true };
        }

        container = container.parentElement;
        depth++;
      }

      return { success: false };
    }, msgIndex);

    if (result.success) {
      await sleep(800);
    }

    return result;
  };

  // Get total messages
  const totalMessages = await page.evaluate(() => {
    return document.querySelectorAll('[data-message-author-role]').length;
  });

  console.log(`📊 Total messages: ${totalMessages}\n`);

  // Extract
  const conversationTree = [];

  for (let msgIdx = 0; msgIdx < totalMessages; msgIdx++) {
    const info = await getBranchInfo(msgIdx);

    console.log(`[${msgIdx}] Checking message...`);

    if (!info) {
      console.log(`   ⚠️  No branch info found`);
      continue;
    }

    console.log(`   Role: ${info.role}`);
    console.log(`   Branch: ${info.currentBranch}/${info.totalBranches}`);
    console.log(`   Can go next: ${info.canGoNext}`);

    if (info.totalBranches === 1) {
      console.log(`   → Single branch path`);
      conversationTree.push({
        position: msgIdx,
        role: info.role,
        branches: [{
          branchIndex: 1,
          messageId: info.messageId || '',
          turnId: info.turnId,
          text: info.text || ''
        }]
      });
    } else {
      console.log(`   → Multiple branches detected! Collecting...`);

      const branches = [];

      // Record current branch
      branches.push({
        branchIndex: info.currentBranch,
        messageId: info.messageId || '',
        turnId: info.turnId,
        text: info.text || ''
      });
      console.log(`      Collected branch ${info.currentBranch}: "${info.text.substring(0, 40)}..."`);

      // Navigate through remaining
      let currentBranch = info.currentBranch;

      while (currentBranch < info.totalBranches) {
        console.log(`      Clicking next... (current: ${currentBranch}/${info.totalBranches})`);

        const navResult = await clickNextBranch(msgIdx);
        if (!navResult.success) {
          console.log(`      ⚠️  Navigation failed`);
          break;
        }

        const newInfo = await getBranchInfo(msgIdx);
        if (!newInfo) {
          console.log(`      ⚠️  Failed to get new branch info`);
          break;
        }

        branches.push({
          branchIndex: newInfo.currentBranch,
          messageId: newInfo.messageId || '',
          turnId: newInfo.turnId,
          text: newInfo.text || ''
        });

        console.log(`      Collected branch ${newInfo.currentBranch}: "${newInfo.text.substring(0, 40)}..."`);

        currentBranch = newInfo.currentBranch;
      }

      conversationTree.push({
        position: msgIdx,
        role: info.role,
        branches: branches.sort((a, b) => a.branchIndex - b.branchIndex)
      });

      console.log(`   ✅ Collected ${branches.length} branches total\n`);
    }
  }

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('SUMMARY');
  console.log('='.repeat(60));
  console.log(`Total nodes: ${conversationTree.length}`);

  const branchedNodes = conversationTree.filter(n => n.branches.length > 1);
  console.log(`Branched nodes: ${branchedNodes.length}`);

  branchedNodes.forEach(node => {
    console.log(`  Position ${node.position} (${node.role}): ${node.branches.length} branches`);
  });

  // Save
  const outputPath = `output/chatgpt/verbose-test-${conversationId}.json`;
  fs.mkdirSync('output/chatgpt', { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify({
    conversationId,
    tree: conversationTree
  }, null, 2));

  console.log(`\n💾 Saved to: ${outputPath}`);

  await browser.close();
})().catch(console.error);
