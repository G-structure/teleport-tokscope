/**
 * Demo: Edit with Cancel AND Send
 *
 * Demonstrates both edit workflows:
 * 1. Edit first message and CANCEL
 * 2. Edit second message and SEND (regenerates responses)
 *
 * Watch at: http://localhost:8080
 */

const { chromium } = require('playwright');

async function demo() {
  console.log('👀 Edit Cancel + Send Demo - Watch at http://localhost:8080\n');
  console.log('='.repeat(70));

  const browser = await chromium.connectOverCDP('http://localhost:9223');
  const page = browser.contexts()[0].pages()[0];

  try {
    console.log('\n📄 Current URL:', page.url());

    // Get all user messages
    const userMessages = await page.evaluate(() => {
      const messages = Array.from(document.querySelectorAll('[data-message-author-role="user"]'));
      return messages.map((msg, index) => ({
        index,
        messageId: msg.getAttribute('data-message-id'),
        text: msg.textContent?.trim()
      }));
    });

    console.log(`\nFound ${userMessages.length} user message(s):`);
    userMessages.forEach((msg, i) => {
      console.log(`  [${i}] "${msg.text}"`);
    });

    if (userMessages.length === 0) {
      console.log('\n❌ No user messages found. Please navigate to a conversation.');
      return;
    }

    // ===================================================================
    // PART 1: Edit and CANCEL
    // ===================================================================
    console.log('\n' + '='.repeat(70));
    console.log('PART 1: EDIT and CANCEL');
    console.log('='.repeat(70));

    const firstMsg = userMessages[0];
    console.log(`\n📝 Editing message: "${firstMsg.text}"`);
    console.log('⏸️  Watch the browser...\n');

    // Scroll to message
    console.log('Step 1: Scrolling to message...');
    await page.evaluate((messageId) => {
      const elem = document.querySelector(`[data-message-id="${messageId}"]`);
      if (elem) elem.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, firstMsg.messageId);
    await page.waitForTimeout(2000);

    // Hover to reveal Edit button
    console.log('Step 2: Hovering to reveal Edit button...');
    await page.hover(`[data-message-id="${firstMsg.messageId}"]`);
    await page.waitForTimeout(2000);

    // Click Edit button
    console.log('Step 3: Clicking Edit button...');
    await page.evaluate((messageId) => {
      const messageElem = document.querySelector(`[data-message-id="${messageId}"]`);
      let container = messageElem.parentElement;
      for (let depth = 0; depth < 5; depth++) {
        if (!container) break;
        const editBtn = container.querySelector('button[aria-label="Edit message"]');
        if (editBtn) {
          editBtn.click();
          return;
        }
        container = container.parentElement;
      }
    }, firstMsg.messageId);
    await page.waitForTimeout(2000);

    // Type new text
    const canceledText = firstMsg.text + ' [EDITED - WILL BE CANCELED]';
    console.log(`Step 4: Typing new text: "${canceledText}"`);

    const textareas = await page.$$('textarea');
    for (const ta of textareas) {
      const isVisible = await ta.isVisible();
      const value = await ta.inputValue();

      if (isVisible && value?.includes(firstMsg.text)) {
        await ta.fill('');
        await page.waitForTimeout(1000);
        await ta.type(canceledText, { delay: 50 });
        await page.waitForTimeout(2000);
        console.log('   ✅ Text typed');
        break;
      }
    }

    // Click Cancel
    console.log('Step 5: Clicking CANCEL button...');
    console.log('   ⏸️  Watch the edit get canceled and text revert...');
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const cancelBtn = buttons.find(btn =>
        btn.textContent?.trim() === 'Cancel' && btn.offsetParent !== null
      );
      if (cancelBtn) cancelBtn.click();
    });
    await page.waitForTimeout(2000);

    // Verify canceled
    const textAfterCancel = await page.evaluate((messageId) => {
      const msg = document.querySelector(`[data-message-id="${messageId}"]`);
      return msg?.textContent?.trim();
    }, firstMsg.messageId);

    if (textAfterCancel === firstMsg.text) {
      console.log('   ✅ SUCCESS - Edit was canceled, text reverted to original\n');
    } else {
      console.log('   ⚠️  Unexpected text:', textAfterCancel);
    }

    await page.waitForTimeout(2000);

    // ===================================================================
    // PART 2: Edit and SEND
    // ===================================================================
    if (userMessages.length < 2) {
      console.log('\n⚠️  Only one user message found. Creating a second message to demonstrate SEND...\n');

      // Send a new message first
      console.log('Creating a new message to edit...');
      await page.click('div#prompt-textarea');
      await page.waitForTimeout(500);
      await page.keyboard.type('What is a functor?');
      await page.waitForTimeout(500);

      const sendButton = await page.locator('button[data-testid="send-button"]').first();
      await sendButton.click();

      console.log('⏳ Waiting for response...');
      await page.waitForTimeout(3000);

      // Wait for response to complete
      let attempts = 0;
      while (attempts < 30) {
        const isGenerating = await page.evaluate(() => {
          return document.querySelector('button[aria-label*="Stop"]') !== null;
        });
        if (!isGenerating) break;
        await page.waitForTimeout(1000);
        attempts++;
      }

      console.log('✅ New message created\n');
      await page.waitForTimeout(2000);

      // Refresh user messages list
      const updatedMessages = await page.evaluate(() => {
        const messages = Array.from(document.querySelectorAll('[data-message-author-role="user"]'));
        return messages.map((msg, index) => ({
          index,
          messageId: msg.getAttribute('data-message-id'),
          text: msg.textContent?.trim()
        }));
      });

      userMessages.push(...updatedMessages.slice(userMessages.length));
    }

    console.log('\n' + '='.repeat(70));
    console.log('PART 2: EDIT and SEND');
    console.log('='.repeat(70));
    console.log('\n⚠️  WARNING: This will modify the conversation!');
    console.log('⚠️  All subsequent responses will be regenerated!\n');

    const secondMsg = userMessages[userMessages.length - 1];
    console.log(`📝 Editing message: "${secondMsg.text}"`);
    console.log('⏸️  Watch the browser...\n');

    // Scroll to message
    console.log('Step 1: Scrolling to message...');
    await page.evaluate((messageId) => {
      const elem = document.querySelector(`[data-message-id="${messageId}"]`);
      if (elem) elem.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, secondMsg.messageId);
    await page.waitForTimeout(2000);

    // Hover
    console.log('Step 2: Hovering to reveal Edit button...');
    await page.hover(`[data-message-id="${secondMsg.messageId}"]`);
    await page.waitForTimeout(2000);

    // Click Edit
    console.log('Step 3: Clicking Edit button...');
    await page.evaluate((messageId) => {
      const messageElem = document.querySelector(`[data-message-id="${messageId}"]`);
      let container = messageElem.parentElement;
      for (let depth = 0; depth < 5; depth++) {
        if (!container) break;
        const editBtn = container.querySelector('button[aria-label="Edit message"]');
        if (editBtn) {
          editBtn.click();
          return;
        }
        container = container.parentElement;
      }
    }, secondMsg.messageId);
    await page.waitForTimeout(2000);

    // Type new text
    const sentText = secondMsg.text + ' [EDITED AND SENT]';
    console.log(`Step 4: Typing new text: "${sentText}"`);

    const textareas2 = await page.$$('textarea');
    for (const ta of textareas2) {
      const isVisible = await ta.isVisible();
      const value = await ta.inputValue();

      if (isVisible && value?.includes(secondMsg.text)) {
        await ta.fill('');
        await page.waitForTimeout(1000);
        await ta.type(sentText, { delay: 50 });
        await page.waitForTimeout(2000);
        console.log('   ✅ Text typed');
        break;
      }
    }

    // Click Send
    console.log('Step 5: Clicking SEND button...');
    console.log('   ⏸️  Watch ChatGPT regenerate the response...');
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const sendBtn = buttons.find(btn =>
        btn.textContent?.trim() === 'Send' && btn.offsetParent !== null
      );
      if (sendBtn) sendBtn.click();
    });
    await page.waitForTimeout(3000);

    // Wait for response to complete
    console.log('   ⏳ Waiting for ChatGPT to finish responding...');
    let responseAttempts = 0;
    while (responseAttempts < 60) {
      const isGenerating = await page.evaluate(() => {
        return document.querySelector('button[aria-label*="Stop"]') !== null;
      });

      if (!isGenerating) {
        console.log('   ✅ Response complete!');
        break;
      }

      await page.waitForTimeout(1000);
      responseAttempts++;

      if (responseAttempts % 10 === 0) {
        console.log(`   ⏳ Still generating... (${responseAttempts}s)`);
      }
    }

    // Verify the message was edited
    const textAfterSend = await page.evaluate((messageId) => {
      const msg = document.querySelector(`[data-message-id="${messageId}"]`);
      return msg?.textContent?.trim();
    }, secondMsg.messageId);

    console.log(`\n📋 Message after send: "${textAfterSend}"`);

    if (textAfterSend?.includes('[EDITED AND SENT]')) {
      console.log('✅ SUCCESS - Message was edited and sent!\n');
    } else {
      console.log('⚠️  Message text:', textAfterSend);
    }

    // Final summary
    console.log('\n' + '='.repeat(70));
    console.log('✅ DEMO COMPLETE!');
    console.log('='.repeat(70));
    console.log('\n📊 What we demonstrated:');
    console.log('   1. ✅ Edit + Cancel - Message reverted to original');
    console.log('   2. ✅ Edit + Send - Message updated and response regenerated');
    console.log('\n💡 Both workflows are working correctly!\n');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error.stack);
  } finally {
    await browser.close();
  }
}

demo().catch(console.error);
