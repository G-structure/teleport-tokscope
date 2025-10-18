#!/usr/bin/env node
/**
 * Monitor network requests to find ChatGPT API patterns
 */

const { chromium } = require('playwright');

(async () => {
  console.log('🔌 Connecting to browser...');
  const browser = await chromium.connectOverCDP('http://localhost:9223', { timeout: 10000 });
  const context = browser.contexts()[0];
  const page = context.pages()[0];

  console.log('📍 Current URL:', page.url());
  console.log('\n📡 Monitoring network requests...\n');
  console.log('Press Ctrl+C to stop\n');
  console.log('='.repeat(80));

  const seenUrls = new Set();

  // Monitor all requests
  page.on('request', request => {
    const url = request.url();

    // Only show ChatGPT backend API calls
    if (url.includes('chatgpt.com') &&
        (url.includes('/backend-api/') || url.includes('/api/')) &&
        !seenUrls.has(url)) {

      seenUrls.add(url);

      console.log(`\n🌐 ${request.method()} ${url}`);
      console.log(`   Resource Type: ${request.resourceType()}`);

      // Show headers that might be interesting
      const headers = request.headers();
      if (headers['content-type']) {
        console.log(`   Content-Type: ${headers['content-type']}`);
      }
    }
  });

  // Monitor responses
  page.on('response', async response => {
    const url = response.url();

    if (url.includes('chatgpt.com') &&
        (url.includes('/backend-api/') || url.includes('/api/')) &&
        response.status() === 200) {

      const contentType = response.headers()['content-type'] || '';

      if (contentType.includes('application/json')) {
        try {
          const data = await response.json();

          // Check if this looks like conversation data
          if (data.mapping || data.conversation_id || data.message) {
            console.log(`\n✅ Response from ${url}`);
            console.log(`   Status: ${response.status()}`);
            console.log(`   Has mapping: ${!!data.mapping}`);
            console.log(`   Has conversation_id: ${!!data.conversation_id}`);

            if (data.mapping) {
              console.log(`   Mapping nodes: ${Object.keys(data.mapping).length}`);
            }
          }
        } catch (e) {
          // Not JSON or parsing failed
        }
      }
    }
  });

  console.log('\nℹ️  Waiting for network activity...');
  console.log('   Try navigating to different branches or refreshing the page\n');

  // Keep the script running
  await new Promise(() => {});

})().catch(console.error);
