#!/usr/bin/env node
/**
 * ChatGPT Scope - CLI Tool for ChatGPT Automation
 *
 * A command-line tool for automating ChatGPT interactions:
 * - Authenticate and save sessions
 * - Send messages and get responses
 * - Run batch conversations
 * - Export conversation history
 * - Organize conversations in structured output
 *
 * Usage:
 *   node chatgptscope.js                    # Interactive menu
 *   node chatgptscope.js auth               # Authenticate with ChatGPT
 *   node chatgptscope.js chat               # Start interactive chat
 *   node chatgptscope.js send "message"     # Send single message
 *   node chatgptscope.js batch file.txt     # Batch conversation from file
 *   node chatgptscope.js status             # Show status
 */

const fs = require('fs').promises;
const path = require('path');
const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');
const readline = require('readline');
const ChatGPTAutomationClient = require('./dist/lib/chatgpt-automation-client');

const OUTPUT_DIR = path.join(__dirname, 'output', 'chatgpt');
const CONVERSATIONS_DIR = path.join(OUTPUT_DIR, 'conversations');
const SESSION_DIR = path.join(__dirname, 'output');

// Ensure output directories exist
async function ensureDirectories() {
  await fs.mkdir(CONVERSATIONS_DIR, { recursive: true });
}

// Find most recent session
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
      return JSON.parse(content);
    }
    return null;
  } catch (err) {
    return null;
  }
}

// Save session
async function saveSession(sessionData) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `chatgpt-auth-${timestamp}.json`;
  const filepath = path.join(SESSION_DIR, filename);

  sessionData.timestamp = new Date().toISOString();
  await fs.writeFile(filepath, JSON.stringify(sessionData, null, 2));

  console.log(`✅ Session saved to: ${filepath}`);
  return filepath;
}

// Save conversation
async function saveConversation(conversation) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `conversation-${timestamp}.json`;
  const filepath = path.join(CONVERSATIONS_DIR, filename);

  await fs.writeFile(filepath, JSON.stringify(conversation, null, 2));

  console.log(`\n📁 Conversation saved to: ${filepath}`);
  return filepath;
}

// Authenticate with email/password
async function authenticateWithPassword(email, password) {
  const { chromium } = require('playwright');

  console.log('🔌 Connecting to browser...');
  const browser = await chromium.connectOverCDP('http://localhost:9223', { timeout: 10000 });

  const contexts = browser.contexts();
  const context = contexts[0] || await browser.newContext();
  const pages = context.pages();
  const page = pages[0] || await context.newPage();

  try {
    console.log('🌐 Navigating to ChatGPT...');
    await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    console.log('🔍 Clicking login button...');
    await page.click('button[data-testid="login-button"]');
    await page.waitForTimeout(2000);

    console.log('📧 Entering email...');
    await page.fill('input[name="email"]', email);
    await page.waitForTimeout(500);

    console.log('🖱️  Clicking Continue...');
    await page.click('button[type="submit"]:has-text("Continue")');
    await page.waitForTimeout(2000);

    console.log('🔐 Entering password...');
    await page.fill('input[name="current-password"]', password);
    await page.waitForTimeout(500);

    console.log('🖱️  Submitting login...');
    await page.click('button[type="submit"]');
    await page.waitForTimeout(5000);

    // Check if logged in
    const isLoggedIn = await page.evaluate(() => {
      return !window.location.href.includes('/auth/') &&
             document.querySelector('div#prompt-textarea') !== null;
    });

    if (isLoggedIn) {
      console.log('\n✅ Login successful!');

      const cookies = await context.cookies();
      const sessionData = {
        user: { email },
        cookies,
        timestamp: new Date().toISOString()
      };

      await saveSession(sessionData);
      console.log('   Session saved');
      console.log('\nNext steps:');
      console.log('  node chatgptscope.js chat              # Start interactive chat');
      console.log('  node chatgptscope.js send "message"    # Send a message');

    } else {
      console.log('\n❌ Login failed. Current URL:', page.url());
    }

    await browser.close();
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    await browser.close();
    throw error;
  }
}

// Authenticate (manual or with credentials)
async function authenticate() {
  console.log('\n🔐 ChatGPT Authentication');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('\nAuthentication method:');
  console.log('  1. Email & Password (automated)');
  console.log('  2. Manual login via browser\n');

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const choice = await new Promise(resolve => {
    rl.question('Choose method (1 or 2): ', answer => {
      resolve(answer.trim());
    });
  });

  if (choice === '1') {
    const email = await new Promise(resolve => {
      rl.question('Email: ', answer => resolve(answer.trim()));
    });

    const password = await new Promise(resolve => {
      rl.question('Password: ', answer => resolve(answer.trim()));
    });

    rl.close();

    await authenticateWithPassword(email, password);

  } else {
    rl.close();

    console.log('\n📱 Opening browser viewer at http://localhost:8080...');
    console.log('(Default credentials: user=neko, pass=neko)\n');

    const { chromium } = require('playwright');

    console.log('🔌 Connecting to browser...');
    const browser = await chromium.connectOverCDP('http://localhost:9223', { timeout: 10000 });

    const contexts = browser.contexts();
    const context = contexts[0] || await browser.newContext();
    const pages = context.pages();
    const page = pages[0] || await context.newPage();

    console.log('🌐 Navigating to ChatGPT...');
    await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    console.log('\n⚠️  Please complete the following steps:');
    console.log('   1. Open http://localhost:8080 in your browser');
    console.log('   2. Log in to ChatGPT in the Neko viewer');
    console.log('   3. Press Enter here when login is complete\n');

    const rl2 = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    await new Promise(resolve => {
      rl2.question('Press Enter when login is complete...', () => {
        rl2.close();
        resolve();
      });
    });

    console.log('\n🔍 Extracting session data...');
    const sessionData = await ChatGPTAutomationClient.extractAuthData(page);

    if (sessionData.cookies && sessionData.cookies.length > 0) {
      await saveSession(sessionData);
      console.log('\n✅ Authentication complete!');
      if (sessionData.user?.email) {
        console.log(`   Logged in as: ${sessionData.user.email}`);
      }
      console.log('\nNext steps:');
      console.log('  node chatgptscope.js chat              # Start interactive chat');
      console.log('  node chatgptscope.js send "message"    # Send a message');
    } else {
      console.log('\n⚠️  No session cookies found. Please try again.');
    }

    await browser.close();
  }
}

// Interactive chat
async function interactiveChat() {
  const session = await loadSession();

  if (!session) {
    console.log('\n❌ Authentication required');
    console.log('   Run: node chatgptscope.js auth');
    process.exit(1);
  }

  console.log('\n💬 Starting Interactive Chat');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('Type your messages and press Enter. Type "exit" or "quit" to stop.\n');

  const client = new ChatGPTAutomationClient(session, {
    cdpUrl: 'http://localhost:9223'
  });

  try {
    await client.initialize();
    await client.startNewConversation();

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    const askQuestion = () => {
      rl.question('\nYou: ', async (input) => {
        const message = input.trim();

        if (message.toLowerCase() === 'exit' || message.toLowerCase() === 'quit') {
          console.log('\n👋 Exiting chat...');

          // Save conversation
          const conversation = client.getCurrentConversation();
          await saveConversation(conversation);

          rl.close();
          await client.cleanup();
          return;
        }

        if (!message) {
          askQuestion();
          return;
        }

        try {
          const response = await client.sendMessage(message);
          console.log(`\nChatGPT: ${response}`);
          askQuestion();
        } catch (error) {
          console.error(`\n❌ Error: ${error.message}`);
          askQuestion();
        }
      });
    };

    askQuestion();
  } catch (error) {
    console.error(`\n❌ Error: ${error.message}`);
    await client.cleanup();
    throw error;
  }
}

// Send single message
async function sendMessage(message) {
  const session = await loadSession();

  if (!session) {
    console.log('\n❌ Authentication required');
    console.log('   Run: node chatgptscope.js auth');
    process.exit(1);
  }

  console.log('\n💬 Sending Message to ChatGPT');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  const client = new ChatGPTAutomationClient(session, {
    cdpUrl: 'http://localhost:9223'
  });

  try {
    await client.initialize();
    await client.startNewConversation();

    console.log(`\nYou: ${message}`);
    const response = await client.sendMessage(message);
    console.log(`\nChatGPT: ${response}`);

    // Save conversation
    const conversation = client.getCurrentConversation();
    await saveConversation(conversation);

    await client.cleanup();
  } catch (error) {
    console.error(`\n❌ Error: ${error.message}`);
    await client.cleanup();
    throw error;
  }
}

// Batch conversation from file
async function batchConversation(filepath) {
  const session = await loadSession();

  if (!session) {
    console.log('\n❌ Authentication required');
    console.log('   Run: node chatgptscope.js auth');
    process.exit(1);
  }

  console.log('\n🔄 Starting Batch Conversation');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  // Read messages from file (one per line or JSON array)
  let messages;
  try {
    const content = await fs.readFile(filepath, 'utf8');
    try {
      // Try parsing as JSON array
      messages = JSON.parse(content);
    } catch {
      // Fall back to line-by-line
      messages = content.split('\n').filter(line => line.trim().length > 0);
    }
  } catch (error) {
    console.error(`\n❌ Error reading file: ${error.message}`);
    process.exit(1);
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    console.error('\n❌ No messages found in file');
    process.exit(1);
  }

  console.log(`📝 Loaded ${messages.length} messages from ${filepath}\n`);

  const client = new ChatGPTAutomationClient(session, {
    cdpUrl: 'http://localhost:9223'
  });

  try {
    await client.initialize();
    const conversation = await client.batchConversation(messages);

    // Save conversation
    await saveConversation(conversation);

    console.log('\n📊 Conversation Summary:');
    console.log(`   Messages sent: ${messages.length}`);
    console.log(`   Total exchanges: ${conversation.messages.length / 2}`);

    await client.cleanup();
  } catch (error) {
    console.error(`\n❌ Error: ${error.message}`);
    await client.cleanup();
    throw error;
  }
}

// Export all conversations
async function exportAllConversations() {
  const session = await loadSession();

  if (!session) {
    console.log('\n❌ Authentication required');
    console.log('   Run: node chatgptscope.js auth');
    process.exit(1);
  }

  console.log('\n📦 Exporting All Conversations');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  const client = new ChatGPTAutomationClient(session, {
    cdpUrl: 'http://localhost:9223'
  });

  try {
    await client.initialize();
    const conversations = await client.exportAllConversations();

    // Save each conversation
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const exportDir = path.join(CONVERSATIONS_DIR, `export-${timestamp}`);
    await fs.mkdir(exportDir, { recursive: true });

    for (const conv of conversations) {
      const filename = `${conv.id}.json`;
      const filepath = path.join(exportDir, filename);
      await fs.writeFile(filepath, JSON.stringify(conv, null, 2));
    }

    // Also save a summary
    const summary = {
      export_date: new Date().toISOString(),
      total_conversations: conversations.length,
      conversations: conversations.map(c => ({
        id: c.id,
        title: c.title,
        message_count: c.messages.length,
        created_at: c.created_at
      }))
    };

    const summaryPath = path.join(exportDir, '_export-summary.json');
    await fs.writeFile(summaryPath, JSON.stringify(summary, null, 2));

    console.log(`\n✅ Export complete!`);
    console.log(`   Exported: ${conversations.length} conversations`);
    console.log(`   Saved to: ${exportDir}`);

    // Show summary
    console.log('\n📊 Summary:');
    const totalMessages = conversations.reduce((sum, c) => sum + c.messages.length, 0);
    console.log(`   Total messages: ${totalMessages}`);
    console.log(`   Average messages per conversation: ${Math.round(totalMessages / conversations.length)}`);

    await client.cleanup();
  } catch (error) {
    console.error(`\n❌ Error: ${error.message}`);
    await client.cleanup();
    throw error;
  }
}

// Show status
async function showStatus() {
  const session = await loadSession();

  console.log('\n📊 ChatGPT Scope Status');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  // Authentication status
  console.log('\n🔐 Authentication:');
  if (session) {
    if (session.user?.email) {
      console.log(`   ✅ Logged in as ${session.user.email}`);
    } else {
      console.log('   ✅ Authenticated');
    }
    console.log(`   📅 Session from ${new Date(session.timestamp).toLocaleString()}`);
  } else {
    console.log('   ❌ Not authenticated');
    console.log('   💡 Run: node chatgptscope.js auth');
  }

  // Count conversations
  const conversationCount = await countFiles(CONVERSATIONS_DIR);

  console.log('\n📁 Conversations:');
  console.log(`   💬 Total: ${conversationCount} conversations`);

  if (conversationCount > 0) {
    console.log('\n📅 Latest Conversations:');
    const latest = await getLatestFiles(CONVERSATIONS_DIR, 3);
    for (const file of latest) {
      console.log(`   ${file}`);
    }
  }

  console.log('\n💡 Next Steps:');
  if (!session) {
    console.log('   1. node chatgptscope.js auth               # Authenticate');
    console.log('   2. node chatgptscope.js chat               # Start chatting');
  } else {
    console.log('   • node chatgptscope.js chat                # Interactive chat');
    console.log('   • node chatgptscope.js send "message"      # Send a message');
    console.log('   • node chatgptscope.js batch messages.txt  # Batch conversation');
  }

  console.log('\n📂 Data location: output/chatgpt/');
}

// Helper: Count files in directory
async function countFiles(dir) {
  try {
    const files = await fs.readdir(dir);
    return files.filter(f => f.endsWith('.json')).length;
  } catch {
    return 0;
  }
}

// Helper: Get latest files
async function getLatestFiles(dir, count = 3) {
  try {
    const files = await fs.readdir(dir);
    const jsonFiles = files.filter(f => f.endsWith('.json')).sort().reverse().slice(0, count);

    const results = [];
    for (const file of jsonFiles) {
      const stat = await fs.stat(path.join(dir, file));
      results.push(`${file} (${new Date(stat.mtime).toLocaleString()})`);
    }
    return results;
  } catch {
    return [];
  }
}

// Interactive menu
async function showMenu() {
  const session = await loadSession();

  console.log('\n🤖 ChatGPT Scope');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('\nWhat would you like to do?\n');

  if (!session) {
    console.log('  1. Authenticate with ChatGPT');
  } else {
    console.log('  1. Start interactive chat');
    console.log('  2. Send a single message');
    console.log('  3. Run batch conversation from file');
  }
  console.log('  4. Show status');
  console.log('  0. Exit');

  console.log('\nOr use commands directly:');
  console.log('  node chatgptscope.js auth               # Authenticate');
  if (session) {
    console.log('  node chatgptscope.js chat               # Interactive chat');
    console.log('  node chatgptscope.js send "message"     # Send message');
    console.log('  node chatgptscope.js batch file.txt     # Batch conversation');
  }
  console.log('  node chatgptscope.js status             # Show status');
}

// Main CLI
async function main() {
  await ensureDirectories();

  const argv = yargs(hideBin(process.argv))
    .command('auth', 'Authenticate with ChatGPT')
    .command('chat', 'Start interactive chat')
    .command('send <message>', 'Send a single message', {
      message: {
        type: 'string',
        describe: 'The message to send'
      }
    })
    .command('batch <file>', 'Run batch conversation from file', {
      file: {
        type: 'string',
        describe: 'Path to file containing messages (one per line or JSON array)'
      }
    })
    .command('export-all', 'Export all existing conversations')
    .command('status', 'Show status')
    .help()
    .argv;

  const command = argv._[0];

  if (!command) {
    await showMenu();
    return;
  }

  switch (command) {
    case 'auth':
      await authenticate();
      break;

    case 'chat':
      await interactiveChat();
      break;

    case 'send':
      if (!argv.message) {
        console.log('❌ Error: message required');
        console.log('Usage: node chatgptscope.js send "your message here"');
        process.exit(1);
      }
      await sendMessage(argv.message);
      break;

    case 'batch':
      if (!argv.file) {
        console.log('❌ Error: file path required');
        console.log('Usage: node chatgptscope.js batch messages.txt');
        process.exit(1);
      }
      await batchConversation(argv.file);
      break;

    case 'export-all':
      await exportAllConversations();
      break;

    case 'status':
      await showStatus();
      break;

    default:
      console.log(`Unknown command: ${command}`);
      console.log('Run "node chatgptscope.js --help" for usage');
  }
}

if (require.main === module) {
  main().catch(err => {
    console.error('\n❌ Error:', err.message);
    process.exit(1);
  });
}

module.exports = {
  authenticate,
  interactiveChat,
  sendMessage,
  batchConversation,
  exportAllConversations,
  showStatus
};
