const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.connectOverCDP('http://localhost:9223', { timeout: 10000 });
  const page = browser.contexts()[0].pages()[0];

  console.log('Current URL:', page.url());
  console.log('\n📊 User messages:\n');

  const userMessages = await page.evaluate(() => {
    const messages = Array.from(document.querySelectorAll('[data-message-author-role="user"]'));

    return messages.map((msg, idx) => {
      const text = msg.textContent?.trim() || '';
      const messageId = msg.getAttribute('data-message-id');

      return {
        index: idx,
        messageId,
        text: text.substring(0, 200),
        fullLength: text.length
      };
    });
  });

  userMessages.forEach(msg => {
    console.log(`User message ${msg.index}:`);
    console.log(`  ID: ${msg.messageId}`);
    console.log(`  Text: "${msg.text}"`);
    console.log(`  Full length: ${msg.fullLength}`);
    console.log('');
  });

  await browser.close();
})().catch(console.error);
