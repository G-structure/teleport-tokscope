/**
 * Visual Edit Test
 *
 * Watch the edit happen in real-time in the browser
 * Open http://localhost:8080 to watch
 */

const { chromium } = require('playwright');

async function visualEditTest() {
  console.log('👀 Visual Edit Test - Watch in browser at http://localhost:8080\n');

  const browser = await chromium.connectOverCDP('http://localhost:9223');
  const page = browser.contexts()[0].pages()[0];

  console.log('📄 Current URL:', page.url());

  // Find first user message
  const userMessage = await page.evaluate(() => {
    const msg = document.querySelector('[data-message-author-role="user"]');
    return msg ? {
      messageId: msg.getAttribute('data-message-id'),
      text: msg.textContent?.trim()
    } : null;
  });

  if (!userMessage) {
    console.log('❌ No user message found');
    await browser.close();
    return;
  }

  console.log(`\nFound message: "${userMessage.text}"`);
  console.log(`Message ID: ${userMessage.messageId}`);

  console.log('\n⏸️  PAUSE - Look at the browser now');
  console.log('You should see the original message\n');
  await page.waitForTimeout(3000);

  // Scroll to message
  console.log('📜 Step 1: Scrolling to message...');
  await page.evaluate((messageId) => {
    const elem = document.querySelector(`[data-message-id="${messageId}"]`);
    if (elem) {
      elem.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, userMessage.messageId);
  await page.waitForTimeout(2000);

  // Hover over message
  console.log('👆 Step 2: Hovering to reveal Edit button...');
  await page.hover(`[data-message-id="${userMessage.messageId}"]`);
  console.log('   ⏸️  Look for the Edit button to appear');
  await page.waitForTimeout(3000);

  // Click Edit
  console.log('\n✏️  Step 3: Clicking Edit button...');
  await page.click(`[data-message-id="${userMessage.messageId}"]`);
  await page.waitForTimeout(500);

  // Find and click the edit button more carefully
  const editClicked = await page.evaluate((messageId) => {
    const messageElem = document.querySelector(`[data-message-id="${messageId}"]`);
    if (!messageElem) return false;

    let container = messageElem.parentElement;
    for (let depth = 0; depth < 5; depth++) {
      if (!container) break;

      const editBtn = container.querySelector('button[aria-label="Edit message"]');
      if (editBtn) {
        editBtn.click();
        return true;
      }

      container = container.parentElement;
    }

    return false;
  }, userMessage.messageId);

  if (!editClicked) {
    console.log('❌ Could not find Edit button');
    await browser.close();
    return;
  }

  console.log('   ✅ Edit button clicked');
  console.log('   ⏸️  Watch for textarea to appear with the message text');
  await page.waitForTimeout(3000);

  // Check if textarea appeared
  const textareaInfo = await page.evaluate(() => {
    const textareas = Array.from(document.querySelectorAll('textarea'));
    const visible = textareas.filter(ta => ta.offsetParent !== null);

    return visible.map(ta => ({
      value: ta.value,
      placeholder: ta.placeholder,
      id: ta.id,
      name: ta.name
    }));
  });

  console.log('\n📝 Textareas visible:');
  console.log(JSON.stringify(textareaInfo, null, 2));

  if (textareaInfo.length === 0) {
    console.log('❌ No textarea appeared!');
    await browser.close();
    return;
  }

  // Type new text SLOWLY so you can see it
  const newText = userMessage.text + ' [EDITED BY AUTOMATION]';
  console.log(`\n⌨️  Step 4: Typing new text: "${newText}"`);

  // Clear and type new text using Playwright (which will be visible)
  const textareaHandle = await page.$$('textarea');
  if (textareaHandle.length > 0) {
    // Find the right textarea
    for (const ta of textareaHandle) {
      const isVisible = await ta.isVisible();
      const value = await ta.inputValue();

      if (isVisible && value?.includes(userMessage.text)) {
        console.log('   📝 Found the right textarea, clearing...');
        await ta.fill('');
        await page.waitForTimeout(1000);

        console.log('   ⌨️  Typing new text slowly...');
        await ta.type(newText, { delay: 50 }); // Type with 50ms delay per character
        await page.waitForTimeout(2000);
        console.log('   ✅ New text typed');
        break;
      }
    }
  }

  console.log('\n   ⏸️  Look at the browser - you should see the edited text');
  await page.waitForTimeout(3000);

  // Look for Cancel and Send buttons
  console.log('\n🔍 Step 5: Looking for Cancel/Send buttons...');
  const buttons = await page.evaluate(() => {
    const allButtons = Array.from(document.querySelectorAll('button'));
    return allButtons
      .filter(b => b.offsetParent !== null)
      .map(b => ({
        text: b.textContent?.trim(),
        ariaLabel: b.getAttribute('aria-label')
      }))
      .filter(b => b.text === 'Cancel' || b.text === 'Send' || b.ariaLabel?.includes('Cancel') || b.ariaLabel?.includes('Send'));
  });

  console.log('Buttons found:', JSON.stringify(buttons, null, 2));

  console.log('\n❌ Step 6: Canceling edit (not sending)...');
  console.log('   ⏸️  Watch the edit get canceled');

  // Click Cancel button
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const cancelBtn = buttons.find(btn =>
      btn.textContent?.trim() === 'Cancel' &&
      btn.offsetParent !== null
    );

    if (cancelBtn) {
      cancelBtn.click();
    } else {
      throw new Error('Cancel button not found');
    }
  });

  await page.waitForTimeout(2000);
  console.log('   ✅ Edit canceled');

  // Verify original text is back
  const finalText = await page.evaluate((messageId) => {
    const msg = document.querySelector(`[data-message-id="${messageId}"]`);
    return msg?.textContent?.trim();
  }, userMessage.messageId);

  console.log(`\n📋 Final message text: "${finalText}"`);

  if (finalText === userMessage.text) {
    console.log('✅ SUCCESS - Message reverted to original after cancel');
  } else {
    console.log('⚠️  Message text changed unexpectedly');
  }

  console.log('\n🎉 Visual test complete!');
  console.log('\nTo test sending (which will modify the conversation):');
  console.log('1. Comment out the Cancel code');
  console.log('2. Click Send button instead');
  console.log('3. Watch ChatGPT regenerate the response');

  await browser.close();
}

visualEditTest().catch(console.error);
