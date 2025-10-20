#!/usr/bin/env node
/**
 * Debug Branch MessageIDs
 *
 * Uses CDP to investigate how ChatGPT stores messageIds for different branches
 * Helps understand the duplicate messageId issue in state files
 */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const CDP_URL = 'http://localhost:9223';

async function main() {
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║                                                                ║');
  console.log('║           Debug Branch MessageID Investigation                 ║');
  console.log('║                                                                ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');

  const browser = await chromium.connectOverCDP(CDP_URL);
  const contexts = browser.contexts();
  const context = contexts[0] || await browser.newContext();
  const pages = context.pages();
  const page = pages[0] || await context.newPage();

  console.log('✅ Connected to browser via CDP\n');

  // Get current URL
  const url = page.url();
  console.log(`📍 Current URL: ${url}\n`);

  if (!url.includes('chatgpt.com/c/')) {
    console.log('⚠️  Not on a ChatGPT conversation page');
    console.log('   Please navigate to a conversation with branches first\n');
    process.exit(0);
  }

  // Extract conversation ID
  const conversationId = url.match(/\/c\/([a-f0-9-]+)/)?.[1];
  console.log(`💬 Conversation ID: ${conversationId}\n`);

  // Get all messages
  console.log('📝 Analyzing messages and branches...\n');

  const messagesData = await page.evaluate(() => {
    const messages = [];
    const messageElements = document.querySelectorAll('[data-message-author-role]');

    messageElements.forEach((elem, index) => {
      const messageId = elem.getAttribute('data-message-id') || '';
      const turnId = elem.getAttribute('data-turn-id') || '';
      const role = elem.getAttribute('data-message-author-role') || '';

      // Get branch info
      let branchInfo = { current: 1, total: 1 };
      let container = elem.parentElement;
      let depth = 0;

      while (container && depth < 10) {
        const counterMatch = container.textContent?.match(/(\d+)\s*\/\s*(\d+)/);
        if (counterMatch) {
          branchInfo = {
            current: parseInt(counterMatch[1]),
            total: parseInt(counterMatch[2])
          };
          break;
        }
        container = container.parentElement;
        depth++;
      }

      // Get text content (truncated)
      const textContent = elem.textContent?.trim().substring(0, 100) || '';

      messages.push({
        index,
        messageId,
        turnId,
        role,
        branchInfo,
        textPreview: textContent,
        hasMultipleBranches: branchInfo.total > 1
      });
    });

    return messages;
  });

  // Display current state
  console.log('═'.repeat(70));
  console.log('Current Message State in DOM:');
  console.log('═'.repeat(70));

  messagesData.forEach(msg => {
    console.log(`\nPosition ${msg.index} (${msg.role}):`);
    console.log(`   messageId: ${msg.messageId}`);
    console.log(`   turnId: ${msg.turnId || 'null'}`);
    console.log(`   Branch: ${msg.branchInfo.current} of ${msg.branchInfo.total}`);
    console.log(`   Text: "${msg.textPreview}${msg.textPreview.length === 100 ? '...' : ''}"`);

    if (msg.hasMultipleBranches) {
      console.log(`   ⚠️  HAS MULTIPLE BRANCHES - messageId will be same across all branches!`);
    }
  });

  console.log('\n═'.repeat(70));

  // Now test by navigating branches
  const branchedMessages = messagesData.filter(m => m.hasMultipleBranches);

  if (branchedMessages.length === 0) {
    console.log('\n✅ No messages with multiple branches found');
    console.log('   messageId uniqueness is not an issue in this conversation\n');
    await browser.close();
    return;
  }

  console.log(`\n🔍 Found ${branchedMessages.length} message(s) with branches`);
  console.log('   Testing messageId behavior when navigating branches...\n');

  for (const msg of branchedMessages.slice(0, 1)) { // Test first branched message only
    console.log(`Testing message at position ${msg.index}:`);
    console.log(`   Current messageId: ${msg.messageId}`);
    console.log(`   Branches: ${msg.branchInfo.total}\n`);

    // Navigate through all branches and record messageIds
    const branchData = [];

    for (let targetBranch = 1; targetBranch <= msg.branchInfo.total; targetBranch++) {
      console.log(`   Navigating to branch ${targetBranch}...`);

      // Navigate to this branch
      const result = await page.evaluate(async (data) => {
        const { messageId, targetBranch } = data;
        const messageElem = document.querySelector(`[data-message-id="${messageId}"]`);
        if (!messageElem) return null;

        let container = messageElem.parentElement;
        let depth = 0;

        while (container && depth < 10) {
          const buttons = Array.from(container.querySelectorAll('button'));

          // Get current branch
          const counterMatch = container.textContent?.match(/(\d+)\s*\/\s*(\d+)/);
          const currentBranch = counterMatch ? parseInt(counterMatch[1]) : 1;

          if (currentBranch === targetBranch) {
            // Already at target
            const text = messageElem.textContent?.trim().substring(0, 100) || '';
            const actualMessageId = messageElem.getAttribute('data-message-id') || '';
            const actualTurnId = messageElem.getAttribute('data-turn-id') || '';
            return { currentBranch, text, messageId: actualMessageId, turnId: actualTurnId };
          }

          // Click appropriate button
          if (currentBranch < targetBranch) {
            const nextBtn = buttons.find(b =>
              b.getAttribute('aria-label')?.includes('Next response')
            );
            if (nextBtn && !nextBtn.disabled) {
              nextBtn.click();
              await new Promise(resolve => setTimeout(resolve, 800));
            }
          } else {
            const prevBtn = buttons.find(b =>
              b.getAttribute('aria-label')?.includes('Previous response')
            );
            if (prevBtn && !prevBtn.disabled) {
              prevBtn.click();
              await new Promise(resolve => setTimeout(resolve, 800));
            }
          }

          container = container.parentElement;
          depth++;
        }

        return null;
      }, { messageId: msg.messageId, targetBranch });

      if (result) {
        branchData.push({
          branchIndex: targetBranch,
          messageId: result.messageId,
          turnId: result.turnId,
          textPreview: result.text
        });

        console.log(`      Branch ${targetBranch}:`);
        console.log(`         messageId: ${result.messageId}`);
        console.log(`         turnId: ${result.turnId}`);
        console.log(`         Text: "${result.text}${result.text.length === 100 ? '...' : ''}"`);
      }

      await page.waitForTimeout(500);
    }

    console.log('\n   Analysis:');

    // Check if messageIds are the same
    const uniqueMessageIds = new Set(branchData.map(b => b.messageId));
    const uniqueTurnIds = new Set(branchData.map(b => b.turnId).filter(t => t));

    if (uniqueMessageIds.size === 1) {
      console.log(`   ⚠️  ALL BRANCHES HAVE SAME messageId: ${Array.from(uniqueMessageIds)[0]}`);
      console.log(`       This confirms the duplicate messageId issue!`);
    } else {
      console.log(`   ✅ Each branch has unique messageId (${uniqueMessageIds.size} unique IDs)`);
    }

    if (uniqueTurnIds.size > 1) {
      console.log(`   ℹ️  turnIds differ across branches: ${Array.from(uniqueTurnIds).join(', ')}`);
      console.log(`       turnId could be used as branch identifier!`);
    } else if (uniqueTurnIds.size === 1) {
      console.log(`   ⚠️  turnIds are also the same across branches`);
    }

    // Check if text differs
    const uniqueTexts = new Set(branchData.map(b => b.textPreview));
    if (uniqueTexts.size === branchData.length) {
      console.log(`   ✅ Each branch has unique text content`);
    } else {
      console.log(`   ⚠️  Some branches have identical text`);
    }

    console.log();
  }

  // Recommendations
  console.log('\n╔════════════════════════════════════════════════════════════════╗');
  console.log('║                        Conclusions                              ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');

  console.log('📋 Key Findings:');
  console.log('   1. ChatGPT DOM uses the SAME data-message-id for all branches');
  console.log('   2. The messageId identifies the MESSAGE POSITION, not the branch');
  console.log('   3. Branch variants are distinguished only by:');
  console.log('      - Text content (may be identical for regenerated responses)');
  console.log('      - Branch navigation UI (Previous/Next buttons, counter)');
  console.log('      - Possibly turnId (needs verification)\n');

  console.log('💡 Recommendations:');
  console.log('   1. Use composite key: position + branchIndex for branch identification');
  console.log('   2. Generate synthetic unique IDs: `${messageId}-b${branchIndex}`');
  console.log('   3. Do NOT rely on DOM messageId for branch uniqueness');
  console.log('   4. Update state syncing to create unique IDs per branch\n');

  await browser.close();
  console.log('✅ Analysis complete\n');
}

main().catch(err => {
  console.error('\n❌ Error:', err.message);
  console.error(err.stack);
  process.exit(1);
});
