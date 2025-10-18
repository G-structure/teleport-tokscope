#!/usr/bin/env node
/**
 * Extract conversation branches by navigating through the UI
 */

const { chromium } = require('playwright');
const fs = require('fs');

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
  console.log('\n🔍 Extracting conversation with branches...\n');

  // Function to extract current visible messages
  async function extractCurrentState() {
    return await page.evaluate(() => {
      const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));

      const extracted = messages.map((msg, idx) => {
        const role = msg.getAttribute('data-message-author-role');
        const messageId = msg.getAttribute('data-message-id');
        const turnId = msg.getAttribute('data-turn-id');
        const text = msg.textContent?.trim() || '';

        // Look for branch navigation in this message's container
        let container = msg.parentElement;
        let branchInfo = null;
        let depth = 0;

        while (container && depth < 10) {
          // Look for "X / Y" pattern indicating branches
          const counterText = container.textContent;
          const match = counterText?.match(/(\d+)\s*\/\s*(\d+)/);

          if (match) {
            const buttons = container.querySelectorAll('button');
            const prevButton = Array.from(buttons).find(b =>
              b.getAttribute('aria-label')?.includes('Previous')
            );
            const nextButton = Array.from(buttons).find(b =>
              b.getAttribute('aria-label')?.includes('Next')
            );

            branchInfo = {
              currentBranch: parseInt(match[1]),
              totalBranches: parseInt(match[2]),
              hasPrevButton: !!prevButton,
              hasNextButton: !!nextButton
            };
            break;
          }

          container = container.parentElement;
          depth++;
        }

        return {
          index: idx,
          role,
          messageId,
          turnId,
          text,
          branchInfo
        };
      });

      return extracted;
    });
  }

  // Function to find and click branch navigation buttons
  async function navigateToNextBranch(messageIndex) {
    return await page.evaluate((idx) => {
      const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));
      const msg = messages[idx];
      if (!msg) return { success: false, reason: 'Message not found' };

      let container = msg.parentElement;
      let depth = 0;

      while (container && depth < 10) {
        const buttons = container.querySelectorAll('button');
        const nextButton = Array.from(buttons).find(b =>
          b.getAttribute('aria-label')?.includes('Next')
        );

        if (nextButton) {
          nextButton.click();
          return { success: true };
        }

        container = container.parentElement;
        depth++;
      }

      return { success: false, reason: 'Next button not found' };
    }, messageIndex);
  }

  async function navigateToPreviousBranch(messageIndex) {
    return await page.evaluate((idx) => {
      const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));
      const msg = messages[idx];
      if (!msg) return { success: false, reason: 'Message not found' };

      let container = msg.parentElement;
      let depth = 0;

      while (container && depth < 10) {
        const buttons = container.querySelectorAll('button');
        const prevButton = Array.from(buttons).find(b =>
          b.getAttribute('aria-label')?.includes('Previous')
        );

        if (prevButton) {
          prevButton.click();
          return { success: true };
        }

        container = container.parentElement;
        depth++;
      }

      return { success: false, reason: 'Previous button not found' };
    }, messageIndex);
  }

  // Extract initial state
  console.log('📊 Extracting initial message state...\n');
  const initialMessages = await extractCurrentState();

  initialMessages.forEach(msg => {
    const branchStr = msg.branchInfo
      ? ` [Branch ${msg.branchInfo.currentBranch}/${msg.branchInfo.totalBranches}]`
      : '';
    console.log(`[${msg.index}] ${msg.role}${branchStr}: ${msg.text.substring(0, 60)}...`);
  });

  // Find messages with branches
  const messagesWithBranches = initialMessages.filter(m => m.branchInfo && m.branchInfo.totalBranches > 1);

  if (messagesWithBranches.length === 0) {
    console.log('\nℹ️  No branches found in this conversation');
    await browser.close();
    return;
  }

  console.log(`\n🌿 Found ${messagesWithBranches.length} message(s) with branches`);

  // Build a complete branch map
  const branchMap = {};

  for (const msg of messagesWithBranches) {
    console.log(`\n📍 Exploring branches for message ${msg.index} (${msg.role})...`);

    const branches = [];
    const totalBranches = msg.branchInfo.totalBranches;

    // Navigate to first branch
    if (msg.branchInfo.currentBranch !== 1) {
      console.log(`   Going to branch 1...`);
      while (msg.branchInfo.currentBranch > 1) {
        await navigateToPreviousBranch(msg.index);
        await page.waitForTimeout(500);
      }
    }

    // Collect all branches
    for (let branchIdx = 1; branchIdx <= totalBranches; branchIdx++) {
      console.log(`   Extracting branch ${branchIdx}/${totalBranches}...`);

      const currentState = await extractCurrentState();
      const branchMessage = currentState[msg.index];

      branches.push({
        branchIndex: branchIdx,
        messageId: branchMessage.messageId,
        turnId: branchMessage.turnId,
        role: branchMessage.role,
        text: branchMessage.text
      });

      // Move to next branch if not last
      if (branchIdx < totalBranches) {
        const navResult = await navigateToNextBranch(msg.index);
        if (!navResult.success) {
          console.warn(`   ⚠️  Failed to navigate to next branch: ${navResult.reason}`);
          break;
        }
        await page.waitForTimeout(500);
      }
    }

    branchMap[msg.index] = {
      position: msg.index,
      role: msg.role,
      branches: branches
    };

    console.log(`   ✅ Collected ${branches.length} branches`);
  }

  // Display branch map
  console.log('\n' + '='.repeat(80));
  console.log('COMPLETE BRANCH MAP');
  console.log('='.repeat(80) + '\n');

  for (const [msgIdx, branchData] of Object.entries(branchMap)) {
    console.log(`Message ${msgIdx} (${branchData.role}) - ${branchData.branches.length} branches:`);
    branchData.branches.forEach((branch, idx) => {
      console.log(`  Branch ${idx + 1}:`);
      console.log(`    Message ID: ${branch.messageId}`);
      console.log(`    Turn ID: ${branch.turnId}`);
      console.log(`    Text: ${branch.text.substring(0, 80)}...`);
      console.log('');
    });
  }

  // Save to file
  const outputDir = 'output/chatgpt';
  fs.mkdirSync(outputDir, { recursive: true });

  const outputPath = `${outputDir}/conversation-${conversationId}-branches.json`;

  const exportData = {
    conversationId,
    url: page.url(),
    extractedAt: new Date().toISOString(),
    totalMessages: initialMessages.length,
    messagesWithBranches: messagesWithBranches.length,
    messages: initialMessages,
    branchMap
  };

  fs.writeFileSync(outputPath, JSON.stringify(exportData, null, 2));
  console.log(`\n💾 Branch data saved to: ${outputPath}`);

  await browser.close();
})().catch(console.error);
