const ChatGPTAutomationClient = require('../dist/lib/chatgpt-automation-client');

(async () => {
  console.log('Testing sendMessage fix...\n');

  const client = new ChatGPTAutomationClient(
    { cookies: [] },
    { cdpUrl: 'http://localhost:9223' }
  );

  try {
    await client.initialize();
    console.log('✅ Client initialized\n');

    const isAuth = await client.isAuthenticated();
    console.log(`Authentication: ${isAuth}\n`);

    if (isAuth) {
      await client.startNewConversation();
      console.log('✅ New conversation started\n');

      const testQuestion = 'What is 5+5? Answer with just the number.';
      console.log(`Sending: "${testQuestion}"\n`);

      const response = await client.sendMessage(testQuestion);

      if (response && response.length > 0) {
        console.log(`\n✅ SUCCESS! Received response: "${response}"`);
        console.log(`Response length: ${response.length} characters`);
      } else {
        console.log('\n❌ FAILED: Empty response');
      }
    }
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error.stack);
  } finally {
    await client.cleanup();
  }
})().catch(console.error);
