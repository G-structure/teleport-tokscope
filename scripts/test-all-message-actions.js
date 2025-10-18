#!/usr/bin/env node
/**
 * Test all message action automations
 * This script will systematically test each button action
 */

const { chromium } = require('playwright');
const {
  getAllMessages,
  getRatingState,
  markAsGood,
  markAsBad,
  copyMessage,
  shareMessage,
  openMoreActions,
  closeMoreActions,
  getAvailableActions
} = require('../dist/lib/chatgpt-message-interactions');

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function testShareDialog(page, messageId) {
  console.log('\n🔗 Testing Share Dialog...');

  // Click share button
  await shareMessage(page, messageId);
  await sleep(500);

  // Analyze the share dialog
  const dialogInfo = await page.evaluate(() => {
    // Look for dialog/modal elements
    const dialogs = document.querySelectorAll('[role="dialog"], [class*="modal"], [class*="dialog"]');

    if (dialogs.length === 0) return null;

    const dialog = dialogs[dialogs.length - 1]; // Get the latest dialog

    const buttons = Array.from(dialog.querySelectorAll('button')).map(btn => ({
      text: btn.textContent?.trim(),
      ariaLabel: btn.getAttribute('aria-label'),
      classes: Array.from(btn.classList).join(' ')
    }));

    return {
      found: true,
      buttonCount: buttons.length,
      buttons,
      html: dialog.outerHTML.substring(0, 500)
    };
  });

  if (dialogInfo) {
    console.log('✅ Share dialog opened');
    console.log(`   Buttons found: ${dialogInfo.buttonCount}`);
    dialogInfo.buttons.forEach((btn, i) => {
      console.log(`   [${i}] ${btn.text || btn.ariaLabel}`);
    });

    // Try to find and click "Copy link"
    const copied = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const copyLinkBtn = buttons.find(btn =>
        btn.textContent?.includes('Copy link') ||
        btn.getAttribute('aria-label')?.includes('Copy link')
      );

      if (copyLinkBtn) {
        copyLinkBtn.click();
        return true;
      }
      return false;
    });

    if (copied) {
      console.log('✅ Clicked "Copy link"');
      await sleep(500);
    }

    // Close the dialog
    await page.keyboard.press('Escape');
    await sleep(300);
    console.log('✅ Closed share dialog');

  } else {
    console.log('❌ Share dialog not found');
  }

  return dialogInfo;
}

async function testMoreActionsMenu(page, messageId) {
  console.log('\n⋮ Testing More Actions Menu...');

  // Click more actions button (this already waits for menu to appear)
  await openMoreActions(page, messageId);

  // Small additional wait for menu animation
  await sleep(200);

  // Verify menu is actually open
  const isOpen = await page.evaluate(() => {
    return document.querySelector('[role="menu"][data-state="open"]') !== null;
  });

  if (!isOpen) {
    console.log('❌ Menu did not open');
    await page.screenshot({ path: './output/more-actions-failed.png' });
    console.log('📸 Debug screenshot saved to output/more-actions-failed.png');
    return null;
  }

  // Analyze the dropdown menu (Radix UI pattern)
  const menuInfo = await page.evaluate(() => {
    // Look for Radix UI menu with data-state="open"
    const openMenus = document.querySelectorAll('[role="menu"][data-state="open"]');

    if (openMenus.length === 0) {
      return null;
    }

    const menu = openMenus[openMenus.length - 1]; // Get last opened menu
    const items = Array.from(menu.querySelectorAll('[role="menuitem"]')).map(item => ({
      text: item.textContent?.trim(),
      ariaLabel: item.getAttribute('aria-label'),
      role: item.getAttribute('role')
    }));

    return {
      found: true,
      type: 'radix-menu',
      itemCount: items.length,
      items
    };
  });

  if (menuInfo) {
    console.log('✅ More actions menu opened');
    console.log(`   Items found: ${menuInfo.itemCount}`);
    menuInfo.items.forEach((item, i) => {
      console.log(`   [${i}] "${item.text || item.ariaLabel}"`);
    });

    // Check for specific menu items
    const hasBranch = menuInfo.items.some(item =>
      item.text?.includes('Branch') || item.ariaLabel?.includes('Branch')
    );
    const hasReadAloud = menuInfo.items.some(item =>
      item.text?.includes('Read aloud') || item.ariaLabel?.includes('Read aloud')
    );

    console.log(`   ${hasBranch ? '✅' : '❌'} Branch in new chat`);
    console.log(`   ${hasReadAloud ? '✅' : '❌'} Read aloud`);

  } else {
    console.log('❌ More actions menu not found');
  }

  // Always close the menu after testing
  await closeMoreActions(page);
  await sleep(300);
  console.log('✅ Closed more actions menu');

  return menuInfo;
}

async function testCopyButton(page, messageId) {
  console.log('\n📋 Testing Copy Button...');

  // Get clipboard content before
  const beforeClipboard = await page.evaluate(() => {
    return navigator.clipboard.readText().catch(() => null);
  });

  // Click copy
  await copyMessage(page, messageId);
  await sleep(500);

  // Get clipboard content after
  const afterClipboard = await page.evaluate(() => {
    return navigator.clipboard.readText().catch(() => null);
  });

  if (afterClipboard && afterClipboard !== beforeClipboard) {
    console.log('✅ Copy successful');
    console.log(`   Copied ${afterClipboard.length} characters`);
    console.log(`   Preview: ${afterClipboard.substring(0, 100)}...`);
    return true;
  } else {
    console.log('⚠️  Could not verify clipboard (may still have worked)');
    return false;
  }
}

async function testRatingButtons(page, messageId) {
  console.log('\n👍👎 Testing Rating Buttons...');

  // Get initial state
  let state = await getRatingState(page, messageId);
  console.log(`   Initial: Good=${state.isGoodSelected ? '✅' : '❌'}, Bad=${state.isBadSelected ? '✅' : '❌'}`);

  // Test Good button
  console.log('   Clicking "Good response"...');
  await markAsGood(page, messageId);
  await sleep(500);

  state = await getRatingState(page, messageId);
  console.log(`   After Good: Good=${state.isGoodSelected ? '✅' : '❌'}, Bad=${state.isBadSelected ? '❌' : '❌'}`);

  if (!state.isGoodSelected) {
    console.log('   ⚠️  Good button not selected after click');
  }

  // Test Bad button (should deselect Good first)
  console.log('   Clicking "Bad response" (should deselect Good)...');
  await markAsBad(page, messageId);
  await sleep(500);

  state = await getRatingState(page, messageId);
  console.log(`   After Bad: Good=${state.isGoodSelected ? '✅' : '❌'}, Bad=${state.isBadSelected ? '✅' : '❌'}`);

  if (!state.isBadSelected || state.isGoodSelected) {
    console.log('   ⚠️  Rating state unexpected');
  }

  // Clear rating
  console.log('   Clearing rating...');
  await markAsBad(page, messageId); // Click again to deselect
  await sleep(500);

  state = await getRatingState(page, messageId);
  console.log(`   After clear: Good=${state.isGoodSelected ? '✅' : '❌'}, Bad=${state.isBadSelected ? '✅' : '❌'}`);

  console.log('✅ Rating buttons tested');
}

async function testRetryButton(page, messageId) {
  console.log('\n🔄 Testing Retry/Regenerate...');

  // Open more actions
  await openMoreActions(page, messageId);
  await sleep(500);

  // Look for retry/try again option in Radix menu
  const retryFound = await page.evaluate(() => {
    const openMenu = document.querySelector('[role="menu"][data-state="open"]');
    if (!openMenu) return { found: false };

    const menuItems = Array.from(openMenu.querySelectorAll('[role="menuitem"]'));
    const retryItem = menuItems.find(item =>
      item.textContent?.includes('Try again') ||
      item.textContent?.includes('Retry') ||
      item.getAttribute('aria-label')?.includes('Retry')
    );

    if (retryItem) {
      return {
        found: true,
        text: retryItem.textContent?.trim(),
        ariaLabel: retryItem.getAttribute('aria-label')
      };
    }
    return { found: false };
  });

  if (retryFound.found) {
    console.log(`✅ Retry option found: "${retryFound.text}"`);
    console.log('⚠️  Not clicking (would regenerate response)');

    // Close menu
    await page.keyboard.press('Escape');
    await sleep(300);
  } else {
    console.log('❌ Retry option not found');
  }

  return retryFound;
}

async function testBranchChat(page, messageId) {
  console.log('\n🌿 Testing Branch Chat...');

  // Open more actions
  await openMoreActions(page, messageId);
  await sleep(500);

  // Look for branch option in Radix menu
  const branchFound = await page.evaluate(() => {
    const openMenu = document.querySelector('[role="menu"][data-state="open"]');
    if (!openMenu) return { found: false };

    const menuItems = Array.from(openMenu.querySelectorAll('[role="menuitem"]'));
    const branchItem = menuItems.find(item =>
      item.textContent?.includes('Branch') ||
      item.textContent?.includes('branch') ||
      item.getAttribute('aria-label')?.includes('Branch')
    );

    if (branchItem) {
      return {
        found: true,
        text: branchItem.textContent?.trim(),
        ariaLabel: branchItem.getAttribute('aria-label')
      };
    }
    return { found: false };
  });

  if (branchFound.found) {
    console.log(`✅ Branch option found: "${branchFound.text || branchFound.ariaLabel}"`);
    console.log('⚠️  Not clicking (would create new conversation)');

    // Close menu
    await page.keyboard.press('Escape');
    await sleep(300);
  } else {
    console.log('❌ Branch option not found');
  }

  return branchFound;
}

async function testMessageActions(page, message, messageIndex, totalMessages) {
  console.log(`\n${'═'.repeat(60)}`);
  console.log(`📨 Testing Message ${messageIndex + 1}/${totalMessages}`);
  console.log(`   Message ID: ${message.messageId}`);
  console.log(`   Role: ${message.role}`);
  console.log(`${'═'.repeat(60)}`);

  // Check available actions
  const actions = await getAvailableActions(page, message.messageId);
  console.log('\nAvailable actions:', actions);

  // CRITICAL: Test More actions FIRST before any other UI interactions
  // Other actions can leave notifications/overlays that interfere with menu opening
  if (actions.more) {
    await testMoreActionsMenu(page, message.messageId);
    // Wait longer after menu test to ensure clean state
    await sleep(1000);
  }

  if (actions.copy) {
    await testCopyButton(page, message.messageId);
    await sleep(500);
  }

  if (actions.good && actions.bad) {
    await testRatingButtons(page, message.messageId);
    await sleep(500);
  }

  // Test Share LAST as it leaves a "Link copied!" notification
  if (actions.share) {
    await testShareDialog(page, message.messageId);
    await sleep(1000); // Wait for notification to disappear
  }
}

async function main() {
  console.log('🔌 Connecting to browser...');
  const browser = await chromium.connectOverCDP('http://localhost:9223', { timeout: 10000 });

  const contexts = browser.contexts();
  const context = contexts[0];
  const pages = context.pages();
  const page = pages[0];

  console.log('📍 Current URL:', page.url());

  // Get all messages
  const messages = await getAllMessages(page);
  console.log(`\n📨 Found ${messages.length} total messages`);

  // Find all assistant messages
  const assistantMessages = messages.filter(m => m.role === 'assistant');

  if (assistantMessages.length === 0) {
    console.log('❌ No assistant messages found');
    await browser.close();
    return;
  }

  console.log(`🤖 Found ${assistantMessages.length} assistant messages`);
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🧪 Starting Action Tests for ALL Assistant Messages');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  // Test each assistant message
  for (let i = 0; i < assistantMessages.length; i++) {
    await testMessageActions(page, assistantMessages[i], i, assistantMessages.length);
    await sleep(1000);
  }

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('✅ All tests complete for all assistant messages!');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  await browser.close();
}

if (require.main === module) {
  main().catch(err => {
    console.error('❌ Error:', err);
    process.exit(1);
  });
}

module.exports = { main };
