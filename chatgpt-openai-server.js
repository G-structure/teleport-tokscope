#!/usr/bin/env node
/**
 * ChatGPT OpenAI-Compatible API Server
 *
 * Express server that provides OpenAI-compatible API endpoints
 * using ChatGPT browser automation
 *
 * Usage:
 *   node chatgpt-openai-server.js [--port 3000] [--cdp http://localhost:9223]
 *
 * Example client:
 *   curl http://localhost:3000/v1/chat/completions \
 *     -H "Content-Type: application/json" \
 *     -d '{
 *       "model": "gpt-4",
 *       "messages": [{"role": "user", "content": "Hello!"}]
 *     }'
 */

const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');

const ChatGPTOpenAIAPI = require('./dist/lib/chatgpt-openai-api').default;
const RequestQueue = require('./dist/lib/request-queue').default;

const SESSION_DIR = path.join(__dirname, 'output');

// Parse command line args
const argv = yargs(hideBin(process.argv))
  .option('port', {
    alias: 'p',
    type: 'number',
    description: 'Server port',
    default: 3000
  })
  .option('cdp', {
    type: 'string',
    description: 'Chrome DevTools Protocol URL',
    default: 'http://localhost:9223'
  })
  .option('host', {
    type: 'string',
    description: 'Host to bind to',
    default: '0.0.0.0'
  })
  .help()
  .argv;

// Load most recent ChatGPT session
async function loadSession() {
  try {
    const files = await fs.readdir(SESSION_DIR);
    const sessionFiles = files
      .filter(f => f.startsWith('chatgpt-auth-') && f.endsWith('.json'))
      .sort()
      .reverse();

    if (sessionFiles.length > 0) {
      const sessionPath = path.join(SESSION_DIR, sessionFiles[0]);
      const content = await fs.readFile(sessionPath, 'utf8');
      console.log(`📂 Loaded session: ${sessionFiles[0]}`);
      return JSON.parse(content);
    }

    console.warn('⚠️  No session found. Run: node chatgptscope.js auth');
    return { cookies: [] };
  } catch (err) {
    console.error('❌ Failed to load session:', err.message);
    return { cookies: [] };
  }
}

// Main server setup
async function main() {
  console.log('\n╔═══════════════════════════════════════════════════════════════╗');
  console.log('║                                                               ║');
  console.log('║         ChatGPT OpenAI-Compatible API Server                  ║');
  console.log('║                                                               ║');
  console.log('╚═══════════════════════════════════════════════════════════════╝\n');

  // Load session
  const sessionData = await loadSession();

  if (!sessionData.cookies || sessionData.cookies.length === 0) {
    console.error('\n❌ No valid session found. Please authenticate first:');
    console.error('   node chatgptscope.js auth\n');
    process.exit(1);
  }

  // Initialize API handler and queue
  const api = new ChatGPTOpenAIAPI({
    sessionData,
    cdpUrl: argv.cdp,
    stateDir: 'output/chatgpt/state'
  });

  const queue = new RequestQueue();

  // Create Express app
  const app = express();
  app.use(express.json());

  // Health check endpoint
  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      queue: queue.getStatus(),
      cdp_url: argv.cdp,
      session: {
        email: sessionData.user?.email || 'unknown',
        has_cookies: sessionData.cookies?.length > 0
      }
    });
  });

  // Main chat completions endpoint
  app.post('/v1/chat/completions', async (req, res) => {
    const requestId = `req_${Date.now()}_${Math.random().toString(36).substring(7)}`;

    console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`📨 [${requestId}] New request`);
    console.log(`   Messages: ${req.body.messages?.length || 0}`);
    console.log(`   Stream: ${req.body.stream || false}`);

    try {
      // Validate request
      if (!req.body.messages || !Array.isArray(req.body.messages)) {
        return res.status(400).json({
          error: {
            message: 'messages field is required and must be an array',
            type: 'invalid_request_error',
            param: 'messages',
            code: null
          }
        });
      }

      if (req.body.messages.length === 0) {
        return res.status(400).json({
          error: {
            message: 'messages array must not be empty',
            type: 'invalid_request_error',
            param: 'messages',
            code: null
          }
        });
      }

      // Process request
      const startTime = Date.now();
      const response = await api.handleChatCompletion(req.body);
      const duration = Date.now() - startTime;

      console.log(`\n✅ [${requestId}] Completed in ${(duration / 1000).toFixed(2)}s`);
      console.log(`   Response length: ${response.choices[0].message.content.length} chars`);
      console.log(`   Conversation: ${response.chatgpt_metadata?.conversation_id}`);

      // Check if streaming is requested
      if (req.body.stream) {
        console.log(`   📡 Streaming response...`);
        console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

        // Set SSE headers
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering

        // Stream the response
        const content = response.choices[0].message.content;
        const metadata = response.chatgpt_metadata;

        for await (const chunk of api.streamResponse(
          content,
          metadata.conversation_id,
          metadata.branch_path,
          metadata.match_type
        )) {
          res.write(chunk);
        }

        res.end();
      } else {
        console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
        res.json(response);
      }

    } catch (error) {
      console.error(`\n❌ [${requestId}] Error:`, error.message);
      console.error(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

      // Check if error has OpenAI format
      if (error.openai_error) {
        return res.status(400).json(error.openai_error);
      }

      // Generic error
      res.status(500).json({
        error: {
          message: error.message || 'Internal server error',
          type: 'server_error',
          param: null,
          code: null
        }
      });
    }
  });

  // List models endpoint (for compatibility)
  app.get('/v1/models', (req, res) => {
    res.json({
      object: 'list',
      data: [
        {
          id: 'gpt-4',
          object: 'model',
          created: 1687882411,
          owned_by: 'openai',
          permission: [],
          root: 'gpt-4',
          parent: null
        },
        {
          id: 'gpt-3.5-turbo',
          object: 'model',
          created: 1677610602,
          owned_by: 'openai',
          permission: [],
          root: 'gpt-3.5-turbo',
          parent: null
        }
      ]
    });
  });

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({
      error: {
        message: `Unknown endpoint: ${req.method} ${req.path}`,
        type: 'invalid_request_error',
        param: null,
        code: null
      }
    });
  });

  // Start server
  app.listen(argv.port, argv.host, () => {
    console.log('🚀 Server started successfully!\n');
    console.log('Configuration:');
    console.log(`   • URL: http://${argv.host}:${argv.port}`);
    console.log(`   • CDP: ${argv.cdp}`);
    console.log(`   • Session: ${sessionData.user?.email || 'anonymous'}\n`);
    console.log('Endpoints:');
    console.log(`   • POST   http://localhost:${argv.port}/v1/chat/completions`);
    console.log(`   • GET    http://localhost:${argv.port}/v1/models`);
    console.log(`   • GET    http://localhost:${argv.port}/health\n`);
    console.log('Example:');
    console.log(`   curl http://localhost:${argv.port}/v1/chat/completions \\`);
    console.log(`     -H "Content-Type: application/json" \\`);
    console.log(`     -d '{"messages": [{"role": "user", "content": "Hello!"}]}'\n`);
    console.log('Ready to accept requests!\n');
  });
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n👋 Shutting down gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n\n👋 Shutting down gracefully...');
  process.exit(0);
});

// Start server
main().catch(err => {
  console.error('\n❌ Failed to start server:', err);
  process.exit(1);
});
