#!/usr/bin/env node
/**
 * Explore ChatGPT's conversation branching structure
 *
 * This script examines how ChatGPT stores and displays conversation branches
 * when you edit messages and create alternate conversation paths.
 */

const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.connectOverCDP('http://localhost:9223', { timeout: 10000 });
  const page = browser.contexts()[0].pages()[0];

  console.log('📍 Current URL:', page.url());
  console.log('\n' + '='.repeat(80));
  console.log('INVESTIGATING CHATGPT BRANCH STRUCTURE');
  console.log('='.repeat(80));

  // 1. Look for branch navigation buttons/indicators
  console.log('\n🔍 Looking for branch navigation UI elements...\n');

  const branchUIElements = await page.evaluate(() => {
    const results = {
      prevButtons: [],
      nextButtons: [],
      branchIndicators: [],
      turnCounters: [],
      allAriaLabels: new Set()
    };

    // Find all buttons and check their aria-labels
    const buttons = Array.from(document.querySelectorAll('button'));
    buttons.forEach(btn => {
      const ariaLabel = btn.getAttribute('aria-label');
      if (ariaLabel) {
        results.allAriaLabels.add(ariaLabel);

        // Look for navigation-related buttons
        if (ariaLabel.includes('Previous') || ariaLabel.includes('prev') ||
            ariaLabel.includes('Back') || ariaLabel.includes('earlier')) {
          results.prevButtons.push({
            ariaLabel,
            text: btn.textContent?.trim(),
            className: btn.className,
            parent: btn.parentElement?.className
          });
        }

        if (ariaLabel.includes('Next') || ariaLabel.includes('next') ||
            ariaLabel.includes('Forward') || ariaLabel.includes('later')) {
          results.nextButtons.push({
            ariaLabel,
            text: btn.textContent?.trim(),
            className: btn.className,
            parent: btn.parentElement?.className
          });
        }
      }
    });

    // Look for elements that might indicate branches (like "1/3" counters)
    const allText = Array.from(document.querySelectorAll('*'))
      .map(el => el.textContent?.trim())
      .filter(text => text && /^\d+\s*\/\s*\d+$/.test(text));

    results.turnCounters = allText;

    // Look for specific data attributes related to branches
    const elementsWithTurnId = Array.from(document.querySelectorAll('[data-turn-id]'));
    results.branchIndicators = elementsWithTurnId.map(el => ({
      tagName: el.tagName,
      turnId: el.getAttribute('data-turn-id'),
      messageId: el.getAttribute('data-message-id'),
      role: el.getAttribute('data-message-author-role'),
      classes: el.className
    }));

    return {
      prevButtons: results.prevButtons,
      nextButtons: results.nextButtons,
      turnCounters: results.turnCounters,
      branchIndicators: results.branchIndicators,
      uniqueAriaLabels: Array.from(results.allAriaLabels).sort()
    };
  });

  console.log('Previous/Back buttons found:', branchUIElements.prevButtons.length);
  branchUIElements.prevButtons.forEach((btn, i) => {
    console.log(`  ${i + 1}. ${btn.ariaLabel}`);
  });

  console.log('\nNext/Forward buttons found:', branchUIElements.nextButtons.length);
  branchUIElements.nextButtons.forEach((btn, i) => {
    console.log(`  ${i + 1}. ${btn.ariaLabel}`);
  });

  console.log('\nTurn counters (X/Y format):', branchUIElements.turnCounters.length);
  branchUIElements.turnCounters.forEach(counter => {
    console.log(`  - ${counter}`);
  });

  console.log('\nElements with data-turn-id:', branchUIElements.branchIndicators.length);
  branchUIElements.branchIndicators.slice(0, 5).forEach(el => {
    console.log(`  - ${el.role} message: turnId=${el.turnId}, messageId=${el.messageId}`);
  });

  // 2. Analyze message structure and relationships
  console.log('\n' + '='.repeat(80));
  console.log('MESSAGE RELATIONSHIP ANALYSIS');
  console.log('='.repeat(80) + '\n');

  const messageStructure = await page.evaluate(() => {
    const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));

    return messages.map((msg, idx) => {
      const turnId = msg.getAttribute('data-turn-id');
      const messageId = msg.getAttribute('data-message-id');
      const role = msg.getAttribute('data-message-author-role');

      // Look for branch navigation within this message's container
      let container = msg.parentElement;
      let depth = 0;
      let hasBranchNav = false;

      while (container && depth < 5) {
        const navButtons = container.querySelectorAll('button[aria-label*="Next"], button[aria-label*="Previous"]');
        if (navButtons.length > 0) {
          hasBranchNav = true;
          break;
        }
        container = container.parentElement;
        depth++;
      }

      return {
        index: idx,
        messageId,
        turnId,
        role,
        hasBranchNav,
        text: msg.textContent?.trim().substring(0, 50) + '...'
      };
    });
  });

  console.log('Message structure:');
  messageStructure.forEach(msg => {
    const branchIcon = msg.hasBranchNav ? '🌿' : '  ';
    console.log(`${branchIcon} [${msg.index}] ${msg.role}: turnId=${msg.turnId} | ${msg.text}`);
  });

  // 3. Check for React internal state (ChatGPT is built with React)
  console.log('\n' + '='.repeat(80));
  console.log('REACT STATE EXPLORATION');
  console.log('='.repeat(80) + '\n');

  const reactState = await page.evaluate(() => {
    // Try to find React fiber nodes that might contain conversation state
    const results = {
      foundReactFiber: false,
      conversationKeys: []
    };

    // Look for __NEXT_DATA__ which Next.js apps use
    const nextDataScript = document.querySelector('#__NEXT_DATA__');
    if (nextDataScript) {
      try {
        const data = JSON.parse(nextDataScript.textContent || '{}');
        results.foundReactFiber = true;
        results.conversationKeys = Object.keys(data);
      } catch (e) {
        results.error = e.message;
      }
    }

    return results;
  });

  console.log('React state found:', reactState.foundReactFiber);
  if (reactState.conversationKeys.length > 0) {
    console.log('Next.js data keys:', reactState.conversationKeys);
  }

  // 4. Look for API calls or websocket connections
  console.log('\n' + '='.repeat(80));
  console.log('NETWORK ACTIVITY');
  console.log('='.repeat(80) + '\n');

  console.log('Note: To capture branch data, we should intercept API calls to:');
  console.log('  - /backend-api/conversation/<id>');
  console.log('  - WebSocket messages for real-time updates');
  console.log('  - Any GraphQL queries for conversation structure');

  // 5. Check localStorage for conversation data
  console.log('\n' + '='.repeat(80));
  console.log('LOCAL STORAGE INSPECTION');
  console.log('='.repeat(80) + '\n');

  const storageData = await page.evaluate(() => {
    const storage = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) {
        const value = localStorage.getItem(key);
        // Only include keys that might be conversation-related
        if (key.includes('conversation') || key.includes('message') || key.includes('branch')) {
          storage[key] = value?.substring(0, 200);
        }
      }
    }
    return storage;
  });

  console.log('Conversation-related localStorage keys:');
  Object.entries(storageData).forEach(([key, value]) => {
    console.log(`  ${key}: ${value}`);
  });

  // 6. Create a test scenario
  console.log('\n' + '='.repeat(80));
  console.log('BRANCH NAVIGATION TEST');
  console.log('='.repeat(80) + '\n');

  const navTest = await page.evaluate(() => {
    const results = {
      branchNavFound: false,
      canNavigate: false,
      currentBranch: null,
      totalBranches: null
    };

    // Look for branch counter elements (e.g., "1 / 3")
    const allElements = Array.from(document.querySelectorAll('*'));

    for (const el of allElements) {
      const text = el.textContent?.trim();
      const match = text?.match(/^(\d+)\s*\/\s*(\d+)$/);

      if (match) {
        results.branchNavFound = true;
        results.currentBranch = parseInt(match[1]);
        results.totalBranches = parseInt(match[2]);
        results.elementInfo = {
          tagName: el.tagName,
          className: el.className,
          parentClassName: el.parentElement?.className
        };
        break;
      }
    }

    return results;
  });

  if (navTest.branchNavFound) {
    console.log('✅ Branch navigation UI found!');
    console.log(`   Current branch: ${navTest.currentBranch} of ${navTest.totalBranches}`);
    console.log(`   Element: ${navTest.elementInfo.tagName}.${navTest.elementInfo.className}`);
  } else {
    console.log('ℹ️  No branch navigation UI visible (conversation may not have branches yet)');
  }

  console.log('\n' + '='.repeat(80));
  console.log('RECOMMENDATIONS');
  console.log('='.repeat(80) + '\n');

  console.log('To properly extract conversation branches, we should:');
  console.log('  1. Intercept /backend-api/conversation/<id> API responses');
  console.log('  2. Parse the conversation tree structure from the API data');
  console.log('  3. Detect branch navigation buttons (Previous/Next variant buttons)');
  console.log('  4. Systematically navigate through all branches');
  console.log('  5. Store branches as a tree with node references');
  console.log('  6. Export in a format like:');
  console.log('     - JSON tree with parent/child relationships');
  console.log('     - Each node contains: messageId, turnId, branchIndex, content');
  console.log('     - Track which branch is currently "active"');

  await browser.close();
})().catch(console.error);
