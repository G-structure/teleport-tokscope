#!/usr/bin/env node
/**
 * Example: OpenAI API Streaming
 *
 * Demonstrates how to use the streaming API endpoint
 *
 * Usage:
 *   node examples/openai-api-streaming.js
 */

const http = require('http');

const API_URL = 'http://localhost:3000';

async function streamCompletion(messages) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      model: 'gpt-4',
      messages,
      stream: true
    });

    const req = http.request(`${API_URL}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, (res) => {
      console.log('\n🌊 Streaming response:\n');

      let fullContent = '';

      res.on('data', (chunk) => {
        const lines = chunk.toString().split('\n').filter(line => line.trim());

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.substring(6);

            if (data === '[DONE]') {
              console.log('\n\n✅ Stream complete!\n');
              continue;
            }

            try {
              const parsed = JSON.parse(data);

              // Print role on first chunk
              if (parsed.choices[0]?.delta?.role) {
                console.log(`[${parsed.choices[0].delta.role}] `);
              }

              // Print content chunks
              if (parsed.choices[0]?.delta?.content) {
                const content = parsed.choices[0].delta.content;
                process.stdout.write(content);
                fullContent += content;
              }

              // Print metadata on final chunk
              if (parsed.choices[0]?.finish_reason === 'stop') {
                if (parsed.chatgpt_metadata) {
                  console.log(`\n\n📊 Metadata:`);
                  console.log(`   Conversation: ${parsed.chatgpt_metadata.conversation_url}`);
                  console.log(`   Match type: ${parsed.chatgpt_metadata.match_type}`);
                  console.log(`   Branch path: [${parsed.chatgpt_metadata.branch_path.join(', ')}]`);
                }
              }
            } catch (e) {
              // Skip invalid JSON
            }
          }
        }
      });

      res.on('end', () => {
        resolve(fullContent);
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

async function main() {
  console.log('\n╔═══════════════════════════════════════════════════════════════╗');
  console.log('║                                                               ║');
  console.log('║            OpenAI API Streaming Example                       ║');
  console.log('║                                                               ║');
  console.log('╚═══════════════════════════════════════════════════════════════╝\n');

  try {
    // Example 1: Simple streaming
    console.log('📝 Example 1: Simple Streaming\n');
    await streamCompletion([
      { role: 'user', content: 'Write a haiku about programming.' }
    ]);

    // Example 2: Continue conversation with streaming
    console.log('\n\n📝 Example 2: Continue Conversation (Streaming)\n');
    await streamCompletion([
      { role: 'user', content: 'Write a haiku about programming.' },
      { role: 'assistant', content: 'Code flows like water\nBugs hide in silent shadows\nTests bring clarity' },
      { role: 'user', content: 'Now write one about debugging.' }
    ]);

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { streamCompletion };
