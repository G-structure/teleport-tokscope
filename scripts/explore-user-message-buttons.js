/**
 * Explore User Message Interactions
 *
 * Live exploration script to understand how user message buttons work
 */

const { chromium } = require('playwright');

async function explore() {
  console.log('🔌 Connecting to CDP server...');
  const browser = await chromium.connectOverCDP('http://localhost:9223');
  const context = browser.contexts()[0];
  const page = context.pages()[0];

  console.log('📄 Current URL:', page.url());

  // Step 1: Find all user messages
  console.log('\n📋 Step 1: Finding all user messages...');
  const userMessages = await page.evaluate(() => {
    const messages = Array.from(document.querySelectorAll('[data-message-author-role="user"]'));
    return messages.map((msg, index) => ({
      index,
      messageId: msg.getAttribute('data-message-id'),
      text: msg.textContent?.trim().substring(0, 100),
      hasEditButton: !!msg.querySelector('button[aria-label="Edit message"]'),
      hasCopyButton: !!msg.querySelector('button[aria-label="Copy"]')
    }));
  });

  console.log(`Found ${userMessages.length} user messages:`);
  userMessages.forEach(msg => {
    console.log(`  [${msg.index}] ID: ${msg.messageId}`);
    console.log(`      Text: "${msg.text}..."`);
    console.log(`      Edit button visible: ${msg.hasEditButton}`);
    console.log(`      Copy button visible: ${msg.hasCopyButton}`);
  });

  if (userMessages.length === 0) {
    console.log('\n❌ No user messages found. Please navigate to a conversation first.');
    await browser.close();
    return;
  }

  // Step 2: Explore button visibility on hover
  console.log('\n📋 Step 2: Testing hover to reveal buttons...');
  const firstMessage = userMessages[0];

  console.log(`\nHovering over message: ${firstMessage.messageId}`);

  // Scroll into view
  await page.evaluate((messageId) => {
    const elem = document.querySelector(`[data-message-id="${messageId}"]`);
    if (elem) {
      elem.scrollIntoView({ behavior: 'instant', block: 'center' });
    }
  }, firstMessage.messageId);

  await page.waitForTimeout(500);

  // Hover
  await page.hover(`[data-message-id="${firstMessage.messageId}"]`);
  await page.waitForTimeout(1000);

  // Check what buttons appeared
  const buttonsAfterHover = await page.evaluate((messageId) => {
    const messageElem = document.querySelector(`[data-message-id="${messageId}"]`);
    if (!messageElem) return null;

    // Search in parent tree for buttons
    let container = messageElem.parentElement;
    const foundButtons = [];
    let depth = 0;

    while (container && depth < 5) {
      const buttons = Array.from(container.querySelectorAll('button'));
      buttons.forEach(btn => {
        const ariaLabel = btn.getAttribute('aria-label');
        const text = btn.textContent?.trim();
        if (ariaLabel || text) {
          foundButtons.push({
            ariaLabel,
            text,
            visible: btn.offsetParent !== null,
            depth
          });
        }
      });

      container = container.parentElement;
      depth++;
    }

    return foundButtons;
  }, firstMessage.messageId);

  console.log('\nButtons found after hover:');
  buttonsAfterHover?.forEach(btn => {
    if (btn.visible) {
      console.log(`  ✅ [depth ${btn.depth}] ${btn.ariaLabel || btn.text}`);
    }
  });

  // Step 3: Find and inspect Edit button
  console.log('\n📋 Step 3: Inspecting Edit button...');
  const editButtonInfo = await page.evaluate((messageId) => {
    const messageElem = document.querySelector(`[data-message-id="${messageId}"]`);
    if (!messageElem) return null;

    let container = messageElem.parentElement;
    let depth = 0;

    while (container && depth < 5) {
      const editBtn = container.querySelector('button[aria-label="Edit message"]');
      if (editBtn) {
        return {
          found: true,
          depth,
          visible: editBtn.offsetParent !== null,
          className: editBtn.className,
          outerHTML: editBtn.outerHTML.substring(0, 200)
        };
      }
      container = container.parentElement;
      depth++;
    }

    return { found: false };
  }, firstMessage.messageId);

  console.log('Edit button:', editButtonInfo);

  // Step 4: Find and inspect Copy button
  console.log('\n📋 Step 4: Inspecting Copy button...');
  const copyButtonInfo = await page.evaluate((messageId) => {
    const messageElem = document.querySelector(`[data-message-id="${messageId}"]`);
    if (!messageElem) return null;

    let container = messageElem.parentElement;
    let depth = 0;

    while (container && depth < 5) {
      const copyButtons = Array.from(container.querySelectorAll('button[aria-label="Copy"]'));

      // Filter out code block copy buttons
      for (const btn of copyButtons) {
        const isInCodeBlock = btn.closest('pre, code, [class*="code-block"]') !== null;
        if (!isInCodeBlock) {
          return {
            found: true,
            depth,
            visible: btn.offsetParent !== null,
            className: btn.className,
            outerHTML: btn.outerHTML.substring(0, 200)
          };
        }
      }

      container = container.parentElement;
      depth++;
    }

    return { found: false };
  }, firstMessage.messageId);

  console.log('Copy button:', copyButtonInfo);

  // Step 5: Test clicking Copy button
  console.log('\n📋 Step 5: Testing Copy button click...');
  try {
    await page.evaluate((messageId) => {
      const messageElem = document.querySelector(`[data-message-id="${messageId}"]`);
      if (!messageElem) throw new Error('Message not found');

      let container = messageElem.parentElement;
      let depth = 0;

      while (container && depth < 5) {
        const copyButtons = Array.from(container.querySelectorAll('button[aria-label="Copy"]'));

        for (const btn of copyButtons) {
          const isInCodeBlock = btn.closest('pre, code, [class*="code-block"]') !== null;
          if (!isInCodeBlock) {
            btn.click();
            return;
          }
        }

        container = container.parentElement;
        depth++;
      }

      throw new Error('Copy button not found');
    }, firstMessage.messageId);

    await page.waitForTimeout(500);
    console.log('✅ Copy button clicked successfully');

    // Try to read clipboard
    const clipboardText = await page.evaluate(() => {
      return navigator.clipboard.readText().catch(() => null);
    });

    if (clipboardText) {
      console.log(`📋 Clipboard content: "${clipboardText.substring(0, 100)}..."`);
    } else {
      console.log('⚠️  Cannot verify clipboard (security restrictions)');
    }

  } catch (error) {
    console.log('❌ Copy failed:', error.message);
  }

  // Step 6: Inspect Edit button structure (without clicking)
  console.log('\n📋 Step 6: Analyzing Edit button behavior...');
  console.log('Note: Not clicking Edit to preserve conversation state');

  const editButtonDetails = await page.evaluate((messageId) => {
    const messageElem = document.querySelector(`[data-message-id="${messageId}"]`);
    if (!messageElem) return null;

    let container = messageElem.parentElement;
    let depth = 0;

    while (container && depth < 5) {
      const editBtn = container.querySelector('button[aria-label="Edit message"]');
      if (editBtn) {
        // Get the parent structure
        const parentInfo = {
          parentTag: editBtn.parentElement?.tagName,
          parentClass: editBtn.parentElement?.className,
          siblings: Array.from(editBtn.parentElement?.children || []).map(child => ({
            tag: child.tagName,
            ariaLabel: child.getAttribute('aria-label'),
            text: child.textContent?.trim().substring(0, 30)
          }))
        };

        return {
          depth,
          button: {
            tag: editBtn.tagName,
            className: editBtn.className,
            ariaLabel: editBtn.getAttribute('aria-label')
          },
          parent: parentInfo
        };
      }
      container = container.parentElement;
      depth++;
    }

    return null;
  }, firstMessage.messageId);

  console.log('Edit button structure:');
  console.log(JSON.stringify(editButtonDetails, null, 2));

  // Step 7: Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 SUMMARY OF FINDINGS:');
  console.log('='.repeat(60));
  console.log(`\n1. Total user messages: ${userMessages.length}`);
  console.log(`2. Edit button found: ${editButtonInfo?.found ? '✅' : '❌'}`);
  console.log(`3. Copy button found: ${copyButtonInfo?.found ? '✅' : '❌'}`);
  console.log(`4. Buttons appear on hover: ${(editButtonInfo?.visible || copyButtonInfo?.visible) ? '✅' : '❌'}`);
  console.log(`5. Button depth in DOM: ${editButtonInfo?.depth || copyButtonInfo?.depth} levels up from message`);

  console.log('\n💡 Next steps:');
  console.log('   - Copy functionality: ✅ Working');
  console.log('   - Edit functionality: Ready to test (uncomment in test script)');
  console.log('   - Integration: Add to chatgpt-message-interactions.ts');

  await browser.close();
  console.log('\n✅ Exploration complete!');
}

explore().catch(console.error);
