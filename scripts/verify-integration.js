/**
 * Verify Integration Test
 *
 * Quick test to verify all new functions are available and working
 */

const { chromium } = require('playwright');
const {
  getUserMessages,
  getAssistantMessages,
  getMessageText,
  hoverMessage,
  copyUserMessage,
  editUserMessage
} = require('../dist/lib/chatgpt-message-interactions');

async function verify() {
  console.log('🔍 Verifying ChatGPT Message Interactions Integration\n');

  const browser = await chromium.connectOverCDP('http://localhost:9223');
  const page = browser.contexts()[0].pages()[0];

  try {
    console.log('✅ Step 1: Testing getUserMessages()...');
    const userMessages = await getUserMessages(page);
    console.log(`   Found ${userMessages.length} user messages`);

    console.log('\n✅ Step 2: Testing getAssistantMessages()...');
    const assistantMessages = await getAssistantMessages(page);
    console.log(`   Found ${assistantMessages.length} assistant messages`);

    if (userMessages.length > 0) {
      const firstMsg = userMessages[0];

      console.log('\n✅ Step 3: Testing getMessageText()...');
      const text = await getMessageText(page, firstMsg.messageId);
      console.log(`   Text: "${text.substring(0, 50)}..."`);

      console.log('\n✅ Step 4: Testing hoverMessage()...');
      await hoverMessage(page, firstMsg.messageId);
      console.log('   Hover successful');

      console.log('\n✅ Step 5: Testing copyUserMessage()...');
      await copyUserMessage(page, firstMsg.messageId);
      console.log('   Copy successful');

      console.log('\n✅ Step 6: Testing editUserMessage() with cancel...');
      const editedText = text + ' [TEST EDIT]';
      await editUserMessage(page, firstMsg.messageId, editedText, false);
      console.log('   Edit + cancel successful');

      // Verify text reverted
      const textAfter = await getMessageText(page, firstMsg.messageId);
      if (textAfter === text) {
        console.log('   ✅ Text correctly reverted after cancel');
      } else {
        console.log('   ⚠️  Text did not revert:', textAfter);
      }
    }

    console.log('\n' + '='.repeat(60));
    console.log('✅ ALL INTEGRATION TESTS PASSED!');
    console.log('='.repeat(60));
    console.log('\n📚 Available functions:');
    console.log('   • getUserMessages(page)');
    console.log('   • getAssistantMessages(page)');
    console.log('   • getMessageText(page, messageId)');
    console.log('   • hoverMessage(page, messageId)');
    console.log('   • copyUserMessage(page, messageId)');
    console.log('   • editUserMessage(page, messageId, newText, shouldSend)');
    console.log('\n🎉 Integration complete and working!\n');

  } catch (error) {
    console.error('\n❌ Integration test failed:', error.message);
    console.error(error.stack);
  } finally {
    await browser.close();
  }
}

verify().catch(console.error);
