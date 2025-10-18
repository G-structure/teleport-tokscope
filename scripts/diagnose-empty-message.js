const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.connectOverCDP('http://localhost:9223', { timeout: 10000 });
  const page = browser.contexts()[0].pages()[0];

  console.log('Current URL:', page.url());
  console.log('\n📊 Analyzing assistant messages...\n');

  const messageAnalysis = await page.evaluate(() => {
    const messages = Array.from(document.querySelectorAll('[data-message-author-role="assistant"]'));

    return messages.map((msg, idx) => {
      const text = msg.textContent?.trim() || '';
      const html = msg.innerHTML.substring(0, 200);
      const hasChildren = msg.children.length;
      const classes = msg.className;
      const parent = msg.parentElement?.className || 'unknown';

      return {
        index: idx,
        textLength: text.length,
        textPreview: text.substring(0, 100),
        hasChildren,
        classes,
        parent,
        htmlPreview: html.replace(/\n/g, ' ').substring(0, 150)
      };
    });
  });

  messageAnalysis.forEach(msg => {
    console.log(`Message ${msg.index}:`);
    console.log(`  Text length: ${msg.textLength}`);
    console.log(`  Preview: "${msg.textPreview}"`);
    console.log(`  Has children: ${msg.hasChildren}`);
    console.log(`  HTML preview: ${msg.htmlPreview}...`);
    console.log('');
  });

  // Check for any generating indicators
  const generatingState = await page.evaluate(() => {
    const stopBtn = document.querySelector('button[aria-label*="Stop"]');
    const regenerateBtn = document.querySelector('button[aria-label*="Regenerate"]');
    const textareaDisabled = document.querySelector('div#prompt-textarea[contenteditable="false"]');

    return {
      hasStopButton: stopBtn !== null,
      hasRegenerateButton: regenerateBtn !== null,
      textareaDisabled: textareaDisabled !== null,
      stopBtnText: stopBtn ? stopBtn.getAttribute('aria-label') : null
    };
  });

  console.log('Generation state:', generatingState);

  await browser.close();
})().catch(console.error);
