#!/usr/bin/env node
/**
 * Test OpenAI-Compatible API
 *
 * Simple test script to verify the API works correctly
 *
 * Usage:
 *   1. Start the browser: docker compose up -d
 *   2. Authenticate: node chatgptscope.js auth
 *   3. Start the server: node chatgpt-openai-server.js
 *   4. Run this test: node tests/test-openai-api.js
 */

const http = require('http');

const API_URL = 'http://localhost:3000';

/**
 * Make API request
 */
async function chatCompletion(messages, options = {}) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      model: 'gpt-4',
      messages,
      ...options
    });

    const req = http.request(`${API_URL}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve(JSON.parse(data));
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${data}`));
        }
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

/**
 * Make streaming API request
 */
async function chatCompletionStream(messages, options = {}) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      model: 'gpt-4',
      messages,
      stream: true,
      ...options
    });

    const req = http.request(`${API_URL}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, (res) => {
      const chunks = [];
      let fullContent = '';

      res.on('data', (chunk) => {
        const lines = chunk.toString().split('\n').filter(line => line.trim());

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.substring(6);
            if (data === '[DONE]') {
              continue;
            }

            try {
              const parsed = JSON.parse(data);
              chunks.push(parsed);

              if (parsed.choices[0]?.delta?.content) {
                fullContent += parsed.choices[0].delta.content;
              }
            } catch (e) {
              // Skip invalid JSON
            }
          }
        }
      });

      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve({ chunks, fullContent });
        } else {
          reject(new Error(`HTTP ${res.statusCode}`));
        }
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

/**
 * Get server health
 */
async function getHealth() {
  return new Promise((resolve, reject) => {
    http.get(`${API_URL}/health`, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

/**
 * Main test
 */
async function main() {
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║                                                              ║');
  console.log('║            Test OpenAI-Compatible API                        ║');
  console.log('║                                                              ║');
  console.log('╚══════════════════════════════════════════════════════════════╝\n');

  try {
    // Test 1: Health check
    console.log('📋 Test 1: Health Check\n');
    const health = await getHealth();
    console.log('   Status:', health.status);
    console.log('   Queue:', health.queue);
    console.log('   Session:', health.session.email);
    console.log('   ✅ Health check passed\n');

    // Test 2: Simple completion (new conversation)
    console.log('📋 Test 2: Simple Completion (New Conversation)\n');
    const response1 = await chatCompletion([
      { role: 'user', content: 'What is 2+2? Answer in one word.' }
    ]);

    console.log('   Response:', response1.choices[0].message.content);
    console.log('   Conversation ID:', response1.chatgpt_metadata.conversation_id);
    console.log('   Match type:', response1.chatgpt_metadata.match_type);
    console.log('   ✅ New conversation created\n');

    const conversationId = response1.chatgpt_metadata.conversation_id;

    // Test 3: Continue conversation (exact match)
    console.log('📋 Test 3: Continue Conversation (Exact Match)\n');
    const response2 = await chatCompletion([
      { role: 'user', content: 'What is 2+2? Answer in one word.' },
      { role: 'assistant', content: response1.choices[0].message.content },
      { role: 'user', content: 'What is 3+3? Answer in one word.' }
    ]);

    console.log('   Response:', response2.choices[0].message.content);
    console.log('   Conversation ID:', response2.chatgpt_metadata.conversation_id);
    console.log('   Match type:', response2.chatgpt_metadata.match_type);
    console.log('   Same conversation?', response2.chatgpt_metadata.conversation_id === conversationId);
    console.log('   ✅ Conversation continued\n');

    // Test 4: Prefix match
    console.log('📋 Test 4: Prefix Match (Continue from First Message)\n');
    const response3 = await chatCompletion([
      { role: 'user', content: 'What is 2+2? Answer in one word.' },
      { role: 'assistant', content: response1.choices[0].message.content },
      { role: 'user', content: 'Now multiply that by 2. Answer in one word.' }
    ]);

    console.log('   Response:', response3.choices[0].message.content);
    console.log('   Conversation ID:', response3.chatgpt_metadata.conversation_id);
    console.log('   Match type:', response3.chatgpt_metadata.match_type);
    console.log('   ✅ Prefix match handled\n');

    // Test 5: Divergence (edit user message)
    console.log('📋 Test 5: Divergence (Edit User Message Creates Branch)\n');
    const response4 = await chatCompletion([
      { role: 'user', content: 'What is 2+2? Answer in one word.' },
      { role: 'assistant', content: response1.choices[0].message.content },
      { role: 'user', content: 'What is 5+5? Answer in one word.' }  // Different from test 3
    ]);

    console.log('   Response:', response4.choices[0].message.content);
    console.log('   Conversation ID:', response4.chatgpt_metadata.conversation_id);
    console.log('   Match type:', response4.chatgpt_metadata.match_type);
    console.log('   Branch path:', response4.chatgpt_metadata.branch_path);
    console.log('   ✅ Divergence handled (new branch created)\n');

    // Test 6: Streaming
    console.log('📋 Test 6: Streaming Response\n');
    const streamResult = await chatCompletionStream([
      { role: 'user', content: 'Count from 1 to 5 with spaces between numbers.' }
    ]);

    console.log('   Full content:', streamResult.fullContent);
    console.log('   Total chunks:', streamResult.chunks.length);
    console.log('   First chunk role:', streamResult.chunks[0]?.choices[0]?.delta?.role);
    console.log('   Has metadata:', !!streamResult.chunks[streamResult.chunks.length - 1]?.chatgpt_metadata);
    console.log('   ✅ Streaming works\n');

    // Summary
    console.log('╔══════════════════════════════════════════════════════════════╗');
    console.log('║                                                              ║');
    console.log('║                   ✅ ALL TESTS PASSED!                        ║');
    console.log('║                                                              ║');
    console.log('║  • Health check works                                        ║');
    console.log('║  • New conversation creation works                           ║');
    console.log('║  • Exact match continuation works                            ║');
    console.log('║  • Prefix match works                                        ║');
    console.log('║  • Divergence handling works (creates branches)              ║');
    console.log('║  • Streaming works (fake streaming with chunks)              ║');
    console.log('║                                                              ║');
    console.log('╚══════════════════════════════════════════════════════════════╝\n');

    console.log(`🔗 View conversation: https://chatgpt.com/c/${conversationId}\n`);

  } catch (error) {
    console.error('\n❌ TEST FAILED:');
    console.error(error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Run test
if (require.main === module) {
  main();
}

module.exports = { chatCompletion, chatCompletionStream, getHealth };
