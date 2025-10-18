#!/usr/bin/env node
/**
 * Extract ALL conversation branch paths
 *
 * Strategy: Navigate to each branch at the first branch point,
 * then extract the complete conversation for each path.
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

  // Helper: Extract complete conversation path (all messages)
  async function extractFullPath() {
    return await page.evaluate(() => {
      const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));

      return messages.map((msg, idx) => {
        // Get branch info for this message
        let branchInfo = null;
        let container = msg.parentElement;
        let depth = 0;

        while (container && depth < 10) {
          const counterText = container.textContent;
          const match = counterText?.match(/(\d+)\s*\/\s*(\d+)/);

          if (match) {
            branchInfo = {
              currentBranch: parseInt(match[1]),
              totalBranches: parseInt(match[2])
            };
            break;
          }

          container = container.parentElement;
          depth++;
        }

        return {
          position: idx,
          role: msg.getAttribute('data-message-author-role'),
          messageId: msg.getAttribute('data-message-id'),
          turnId: msg.getAttribute('data-turn-id'),
          text: msg.textContent?.trim(),
          branchInfo
        };
      });
    });
  }

  // Helper: Find first message with branches
  async function findFirstBranchPoint(messages) {
    for (let i = 0; i < messages.length; i++) {
      if (messages[i].branchInfo && messages[i].branchInfo.totalBranches > 1) {
        return i;
      }
    }
    return -1;
  }

  // Helper: Navigate to specific branch
  async function navigateToBranch(msgIndex, targetBranch) {
    const messages = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('[data-message-author-role]')).map((msg, idx) => {
        let container = msg.parentElement;
        let depth = 0;

        while (container && depth < 10) {
          const counterText = container.textContent;
          const match = counterText?.match(/(\d+)\s*\/\s*(\d+)/);

          if (match) {
            return {
              index: idx,
              currentBranch: parseInt(match[1]),
              totalBranches: parseInt(match[2])
            };
          }

          container = container.parentElement;
          depth++;
        }

        return null;
      }).filter(m => m !== null);
    });

    const msgBranchInfo = messages.find(m => m.index === msgIndex);
    if (!msgBranchInfo) {
      console.log(`⚠️  No branch info for message ${msgIndex}`);
      return false;
    }

    const currentBranch = msgBranchInfo.currentBranch;

    console.log(`   Navigating message ${msgIndex} from branch ${currentBranch} to ${targetBranch}...`);

    // Navigate to target branch
    while (true) {
      const current = await page.evaluate((idx) => {
        const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));
        const msg = messages[idx];
        if (!msg) return null;

        let container = msg.parentElement;
        let depth = 0;

        while (container && depth < 10) {
          const counterText = container.textContent;
          const match = counterText?.match(/(\d+)\s*\/\s*(\d+)/);

          if (match) {
            return parseInt(match[1]);
          }

          container = container.parentElement;
          depth++;
        }

        return null;
      }, msgIndex);

      if (current === null) break;
      if (current === targetBranch) break;

      // Click next or previous
      if (current < targetBranch) {
        // Click next
        const clicked = await page.evaluate((idx) => {
          const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));
          const msg = messages[idx];
          if (!msg) return false;

          let container = msg.parentElement;
          let depth = 0;

          while (container && depth < 10) {
            const buttons = Array.from(container.querySelectorAll('button'));
            const nextBtn = buttons.find(b =>
              b.getAttribute('aria-label')?.includes('Next response')
            );

            if (nextBtn && !nextBtn.disabled) {
              nextBtn.click();
              return true;
            }

            container = container.parentElement;
            depth++;
          }

          return false;
        }, msgIndex);

        if (!clicked) break;
        await sleep(800);
      } else {
        // Click previous
        const clicked = await page.evaluate((idx) => {
          const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));
          const msg = messages[idx];
          if (!msg) return false;

          let container = msg.parentElement;
          let depth = 0;

          while (container && depth < 10) {
            const buttons = Array.from(container.querySelectorAll('button'));
            const prevBtn = buttons.find(b =>
              b.getAttribute('aria-label')?.includes('Previous response')
            );

            if (prevBtn && !prevBtn.disabled) {
              prevBtn.click();
              return true;
            }

            container = container.parentElement;
            depth++;
          }

          return false;
        }, msgIndex);

        if (!clicked) break;
        await sleep(800);
      }
    }

    return true;
  }

  console.log('\n🔍 Step 1: Extract initial path...\n');

  const initialPath = await extractFullPath();
  console.log(`   Found ${initialPath.length} messages`);

  const firstBranchPoint = await findFirstBranchPoint(initialPath);

  if (firstBranchPoint === -1) {
    console.log('\n✅ No branches found - linear conversation');

    const tree = initialPath.map(msg => ({
      position: msg.position,
      role: msg.role,
      branches: [{
        branchIndex: 1,
        messageId: msg.messageId,
        turnId: msg.turnId,
        text: msg.text
      }]
    }));

    // Save and exit
    const outputPath = `output/chatgpt/conversation-${conversationId}-complete.json`;
    fs.mkdirSync('output/chatgpt', { recursive: true});
    fs.writeFileSync(outputPath, JSON.stringify({ conversationId, tree }, null, 2));
    console.log(`\n💾 Saved to: ${outputPath}`);

    await browser.close();
    return;
  }

  const branchInfo = initialPath[firstBranchPoint].branchInfo;
  console.log(`\n🌿 Found branch point at message ${firstBranchPoint}:`);
  console.log(`   Role: ${initialPath[firstBranchPoint].role}`);
  console.log(`   Branches: ${branchInfo.totalBranches}`);

  console.log('\n🔍 Step 2: Extract each branch path...\n');

  const allPaths = [];

  for (let branchIdx = 1; branchIdx <= branchInfo.totalBranches; branchIdx++) {
    console.log(`\n📍 Extracting branch ${branchIdx}/${branchInfo.totalBranches}...`);

    await navigateToBranch(firstBranchPoint, branchIdx);
    await sleep(1000);

    const path = await extractFullPath();
    allPaths.push({
      branchNumber: branchIdx,
      messages: path
    });

    console.log(`   ✅ Extracted ${path.length} messages`);
  }

  console.log('\n🔍 Step 3: Merge paths into tree structure...\n');

  // Build tree: for each position, collect all variants from all paths
  const maxPosition = Math.max(...allPaths.flatMap(p => p.messages.map(m => m.position)));
  const tree = [];

  for (let pos = 0; pos <= maxPosition; pos++) {
    const variants = [];

    allPaths.forEach(path => {
      const msg = path.messages.find(m => m.position === pos);
      if (msg) {
        variants.push({
          branchIndex: path.branchNumber,
          messageId: msg.messageId,
          turnId: msg.turnId,
          text: msg.text,
          branchInfo: msg.branchInfo
        });
      }
    });

    if (variants.length > 0) {
      // Deduplicate by messageId
      const unique = [];
      const seen = new Set();

      variants.forEach(v => {
        const key = `${v.messageId}-${v.text?.substring(0, 50)}`;
        if (!seen.has(key)) {
          seen.add(key);
          unique.push(v);
        }
      });

      tree.push({
        position: pos,
        role: variants[0].branchInfo ? allPaths[0].messages[pos]?.role : 'unknown',
        branches: unique
      });
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('COMPLETE TREE SUMMARY');
  console.log('='.repeat(60));
  console.log(`Total positions: ${tree.length}`);

  tree.forEach(node => {
    if (node.branches.length > 1) {
      console.log(`Position ${node.position} (${node.role}): ${node.branches.length} variants`);
    }
  });

  // Save
  const outputPath = `output/chatgpt/conversation-${conversationId}-complete.json`;
  fs.mkdirSync('output/chatgpt', { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify({
    conversationId,
    extractedAt: new Date().toISOString(),
    branchPoint: firstBranchPoint,
    totalBranches: branchInfo.totalBranches,
    tree
  }, null, 2));

  console.log(`\n💾 Saved to: ${outputPath}`);

  await browser.close();
})().catch(console.error);
