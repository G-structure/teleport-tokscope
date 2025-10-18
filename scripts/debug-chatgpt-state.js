const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.connectOverCDP('http://localhost:9223', { timeout: 10000 });
  const page = browser.contexts()[0].pages()[0];

  console.log('Current URL:', page.url());

  // Check for error messages or rate limiting
  const status = await page.evaluate(() => {
    const errorElem = document.querySelector('[role=alert]');
    const rateLimitElem = Array.from(document.querySelectorAll('div')).find(el =>
      el.textContent && (el.textContent.includes('Too many requests') ||
      el.textContent.includes('rate limit'))
    );

    const retryBtn = Array.from(document.querySelectorAll('button')).find(btn =>
      btn.textContent && (btn.textContent.includes('Retry') || btn.textContent.includes('Try again'))
    );

    return {
      hasError: errorElem !== null,
      hasRateLimit: rateLimitElem !== undefined,
      hasRetryButton: retryBtn !== undefined,
      errorText: errorElem ? errorElem.textContent.trim() : '',
      rateLimitText: rateLimitElem ? rateLimitElem.textContent.trim().substring(0, 200) : ''
    };
  });

  console.log('Status:', JSON.stringify(status, null, 2));

  // Also check the actual assistant messages
  const messages = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('[data-message-author-role=assistant]')).map(m => ({
      text: m.textContent ? m.textContent.trim().substring(0, 100) : '',
      length: m.textContent ? m.textContent.trim().length : 0
    }));
  });

  console.log('\nAssistant messages:', messages);

  await browser.close();
})().catch(console.error);
