/**
 * Test Edit Message Flow V2
 *
 * More robust exploration of edit functionality
 */

const { chromium } = require('playwright');

async function testEditFlow() {
  console.log('🔌 Connecting to CDP server...');
  const browser = await chromium.connectOverCDP('http://localhost:9223');
  const context = browser.contexts()[0];
  const page = context.pages()[0];

  console.log('📄 Current URL:', page.url());

  // Find first user message
  console.log('\n📋 Finding first user message...');
  const firstUserMessage = await page.evaluate(() => {
    const messages = Array.from(document.querySelectorAll('[data-message-author-role="user"]'));
    if (messages.length === 0) return null;

    const msg = messages[0];
    return {
      messageId: msg.getAttribute('data-message-id'),
      text: msg.textContent?.trim()
    };
  });

  if (!firstUserMessage) {
    console.log('❌ No user messages found');
    await browser.close();
    return;
  }

  console.log(`Found message: ${firstUserMessage.messageId}`);
  console.log(`Original text: "${firstUserMessage.text}"`);

  // Hover to reveal buttons
  console.log('\n📋 Hovering to reveal Edit button...');
  await page.hover(`[data-message-id="${firstUserMessage.messageId}"]`);
  await page.waitForTimeout(1000);

  // Click Edit button using Playwright's click
  console.log('\n📋 Clicking Edit button with Playwright...');

  try {
    // Try to find the button with Playwright selectors
    const editButton = page.locator(`[data-message-id="${firstUserMessage.messageId}"]`).locator('..').locator('button[aria-label="Edit message"]').first();
    await editButton.click();
    console.log('✅ Edit button clicked');
  } catch (error) {
    console.log('⚠️  Playwright click failed, trying JS click...');
    await page.evaluate((messageId) => {
      const messageElem = document.querySelector(`[data-message-id="${messageId}"]`);
      if (!messageElem) throw new Error('Message not found');

      let container = messageElem.parentElement;
      let depth = 0;

      while (container && depth < 5) {
        const editBtn = container.querySelector('button[aria-label="Edit message"]');
        if (editBtn) {
          editBtn.click();
          return;
        }
        container = container.parentElement;
        depth++;
      }

      throw new Error('Edit button not found');
    }, firstUserMessage.messageId);
    console.log('✅ Edit button clicked via JS');
  }

  // Wait a bit for UI to update
  await page.waitForTimeout(2000);

  // Take screenshot
  console.log('\n📸 Taking screenshot...');
  await page.screenshot({ path: 'output/edit-mode-screenshot.png' });
  console.log('✅ Screenshot saved to output/edit-mode-screenshot.png');

  // Search for ANY textarea or input on the page
  console.log('\n📋 Searching for input elements...');
  const inputs = await page.evaluate(() => {
    const textareas = Array.from(document.querySelectorAll('textarea'));
    const inputs = Array.from(document.querySelectorAll('input[type="text"]'));
    const contentEditables = Array.from(document.querySelectorAll('[contenteditable="true"]'));

    return {
      textareas: textareas.map((ta, i) => ({
        index: i,
        id: ta.id,
        name: ta.name,
        placeholder: ta.placeholder,
        value: ta.value?.substring(0, 100),
        visible: ta.offsetParent !== null,
        className: ta.className
      })),
      inputs: inputs.map((inp, i) => ({
        index: i,
        id: inp.id,
        name: inp.name,
        placeholder: inp.placeholder,
        value: inp.value?.substring(0, 100),
        visible: inp.offsetParent !== null
      })),
      contentEditables: contentEditables.map((ce, i) => ({
        index: i,
        id: ce.id,
        text: ce.textContent?.substring(0, 100),
        visible: ce.offsetParent !== null
      }))
    };
  });

  console.log('\nTextareas found:');
  inputs.textareas.forEach(ta => {
    if (ta.visible) {
      console.log(`  [${ta.index}] ID: ${ta.id}, Placeholder: "${ta.placeholder}", Value: "${ta.value}"`);
    }
  });

  console.log('\nInputs found:');
  inputs.inputs.forEach(inp => {
    if (inp.visible) {
      console.log(`  [${inp.index}] ID: ${inp.id}, Placeholder: "${inp.placeholder}"`);
    }
  });

  console.log('\nContentEditable found:');
  inputs.contentEditables.forEach(ce => {
    if (ce.visible) {
      console.log(`  [${ce.index}] ID: ${ce.id}, Text: "${ce.text}"`);
    }
  });

  // Look for the main prompt textarea
  console.log('\n📋 Checking main prompt textarea...');
  const promptState = await page.evaluate(() => {
    const promptTextarea = document.querySelector('#prompt-textarea');
    if (!promptTextarea) return { found: false };

    return {
      found: true,
      text: promptTextarea.textContent?.trim().substring(0, 100),
      visible: promptTextarea.offsetParent !== null,
      focused: document.activeElement === promptTextarea
    };
  });

  console.log('Prompt textarea:', JSON.stringify(promptState, null, 2));

  // Look for Cancel/Send buttons
  console.log('\n📋 Looking for action buttons...');
  const buttons = await page.evaluate(() => {
    const allButtons = Array.from(document.querySelectorAll('button'));
    return allButtons
      .filter(b => b.offsetParent !== null)
      .map(b => ({
        ariaLabel: b.getAttribute('aria-label'),
        text: b.textContent?.trim().substring(0, 30),
        testId: b.getAttribute('data-testid'),
        className: b.className.substring(0, 50)
      }))
      .filter(b => b.ariaLabel?.includes('Cancel') || b.ariaLabel?.includes('Send') || b.text?.includes('Cancel') || b.text?.includes('Send'))
      .slice(0, 5);
  });

  console.log('Action buttons:');
  buttons.forEach(btn => {
    console.log(`  • ${btn.ariaLabel || btn.text} (testId: ${btn.testId})`);
  });

  // Press Escape to cancel
  console.log('\n📋 Pressing Escape to cancel...');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  console.log('✅ Canceled');

  await browser.close();
  console.log('\n✅ Edit flow exploration complete!');
}

testEditFlow().catch(console.error);
