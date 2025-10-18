# ChatGPT Scope - Complete Guide

ChatGPT Scope is a comprehensive command-line tool for automating ChatGPT interactions, enabling programmatic conversations, batch processing, conversation history export, and fine-grained message manipulation.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Core Features](#core-features)
- [Commands](#commands)
- [Message Interactions](#message-interactions)
- [Authentication](#authentication)
- [Usage Examples](#usage-examples)
- [Testing](#testing)
- [Output Structure](#output-structure)
- [Troubleshooting](#troubleshooting)
- [Advanced Usage](#advanced-usage)

## Prerequisites

1. **Browser container running:**
   ```bash
   docker compose up -d
   ```

2. **TypeScript compiled:**
   ```bash
   npm run build
   ```

3. **Dependencies installed:**
   ```bash
   npm install
   ```

## Quick Start

```bash
# 1. Authenticate with ChatGPT
node chatgptscope.js auth

# 2. Start chatting
node chatgptscope.js chat

# Or send a single message
node chatgptscope.js send "What is TypeScript?"
```

## Core Features

### Conversation Automation
- **Interactive chat** - Real-time conversations with ChatGPT
- **Single messages** - Send individual queries programmatically
- **Batch processing** - Process multiple messages from files
- **Conversation export** - Extract and save conversation history

### Message-Level Interactions
- **Rate messages** - Mark responses as good/bad
- **Copy messages** - Extract message content to clipboard
- **Share messages** - Generate share links
- **Access More actions menu** - Branch conversations, read aloud, etc.
- **Edit messages** - Modify and regenerate responses

### Session Management
- **Persistent sessions** - Saved cookies for reuse
- **Multiple auth methods** - Automated or manual login
- **Session verification** - Check authentication status

## Commands

### Interactive Menu
```bash
node chatgptscope.js
```
Display an interactive menu with available options based on authentication status.

### Authentication
```bash
node chatgptscope.js auth
```
Authenticate with ChatGPT using one of two methods:
1. **Email & Password (automated)** - Automated login via credentials
2. **Manual login via browser** - Login through Neko browser viewer (http://localhost:8080)

Session data is saved to `output/chatgpt-auth-{timestamp}.json`.

**Neko viewer credentials:**
- Username: `neko`
- Password: `neko`

### Interactive Chat
```bash
node chatgptscope.js chat
```
Start an interactive chat session. Type messages and press Enter. Type `exit` or `quit` to end the session and save the conversation.

**Features:**
- Real-time responses from ChatGPT
- Automatic conversation saving on exit
- Full message history tracking with timestamps

### Send Single Message
```bash
node chatgptscope.js send "your message here"
```
Send a single message to ChatGPT and receive a response. Automatically creates a new conversation and saves it.

**Example:**
```bash
node chatgptscope.js send "Explain quantum computing in simple terms"
```

### Batch Conversation
```bash
node chatgptscope.js batch messages.txt
```
Run a batch conversation from a file containing multiple messages. Sends messages sequentially and saves the complete conversation.

**Supported formats:**
- **Line-by-line**: One message per line
- **JSON array**: `["message 1", "message 2", ...]`

### Export All Conversations
```bash
node chatgptscope.js export-all
```
Export all existing conversations from your ChatGPT sidebar. Creates a timestamped directory with:
- Individual JSON files for each conversation
- `_export-summary.json` with metadata and statistics

### Status
```bash
node chatgptscope.js status
```
Display current status including:
- Authentication status
- Session information
- Conversation count
- Latest conversations
- Next steps

## Message Interactions

ChatGPT Scope provides fine-grained control over individual messages using the `chatgpt-message-interactions` library.

### Available Actions

| Action | Description | Function |
|--------|-------------|----------|
| **Copy** | Copy message text to clipboard | `copyMessage(page, messageId)` |
| **Good/Bad** | Rate message quality | `markAsGood()`, `markAsBad()` |
| **Share** | Open share dialog | `shareMessage(page, messageId)` |
| **More actions** | Access additional menu | `openMoreActions(page, messageId)` |
| **Edit** | Modify user messages | `editMessage(page, messageId, newText)` |

### Quick Example

```javascript
const { chromium } = require('playwright');
const {
  getAllMessages,
  markAsGood,
  copyMessage,
  openMoreActions
} = require('./dist/lib/chatgpt-message-interactions');

const browser = await chromium.connectOverCDP('http://localhost:9223');
const page = browser.contexts()[0].pages()[0];

// Get all messages
const messages = await getAllMessages(page);

// Find last assistant message
const lastAssistant = messages.filter(m => m.role === 'assistant').pop();

// Rate it as good
await markAsGood(page, lastAssistant.messageId);

// Copy it
await copyMessage(page, lastAssistant.messageId);

// Open more actions menu
await openMoreActions(page, lastAssistant.messageId);
```

See [message-interactions.md](./message-interactions.md) for complete API documentation.

## Authentication

### Method 1: Email & Password (Automated)

```bash
node chatgptscope.js auth
# Choose option 1
# Enter email and password when prompted
```

**Process:**
1. Connects to browser via CDP (Chrome DevTools Protocol)
2. Navigates to chatgpt.com
3. Clicks login button
4. Fills in credentials
5. Submits login form
6. Extracts and saves session cookies

### Method 2: Manual Login (Browser)

```bash
node chatgptscope.js auth
# Choose option 2
```

**Process:**
1. Opens browser at chatgpt.com
2. Prompts you to visit http://localhost:8080
3. You log in manually in the Neko browser viewer
4. Press Enter when login is complete
5. Extracts and saves session cookies

### Session Files

Sessions are saved as `output/chatgpt-auth-{timestamp}.json`:

```json
{
  "user": {
    "email": "user@example.com"
  },
  "cookies": [...],
  "timestamp": "2025-10-17T12:00:00.000Z"
}
```

The most recent session file is automatically loaded for all commands.

## Usage Examples

### Example 1: Quick Single Message
```bash
# Start browser container
docker compose up -d

# Authenticate
node chatgptscope.js auth

# Send a message
node chatgptscope.js send "What are the benefits of TypeScript over JavaScript?"
```

### Example 2: Interactive Conversation
```bash
# Start interactive chat
node chatgptscope.js chat

# Chat session
You: What is Node.js?
ChatGPT: Node.js is a JavaScript runtime built on Chrome's V8 engine...

You: Can you give me an example?
ChatGPT: Sure! Here's a simple Node.js example...

You: exit
# Conversation saved automatically
```

### Example 3: Batch Processing

Create `questions.txt`:
```
What is TypeScript?
How does async/await work in JavaScript?
What are the benefits of using Docker?
```

Run batch:
```bash
node chatgptscope.js batch questions.txt
```

### Example 4: Export All Conversations
```bash
node chatgptscope.js export-all
```

Output:
```
📦 Exporting All Conversations
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✅ Export complete!
   Exported: 15 conversations
   Saved to: output/chatgpt/conversations/export-2025-10-17T12-00-00-000Z

📊 Summary:
   Total messages: 245
   Average messages per conversation: 16
```

### Example 5: Rate All Assistant Messages

```javascript
const { chromium } = require('playwright');
const {
  getAllMessages,
  markAsGood,
  getAvailableActions
} = require('./dist/lib/chatgpt-message-interactions');

async function rateAllMessages() {
  const browser = await chromium.connectOverCDP('http://localhost:9223');
  const page = browser.contexts()[0].pages()[0];

  const messages = await getAllMessages(page);

  for (const msg of messages) {
    if (msg.role === 'assistant') {
      const actions = await getAvailableActions(page, msg.messageId);

      if (actions.good) {
        await markAsGood(page, msg.messageId);
        console.log(`✅ Rated message ${msg.index} as good`);
      }
    }
  }

  await browser.close();
}

rateAllMessages();
```

## Testing

### Comprehensive Test Suite

Run the comprehensive test to verify all message interaction capabilities:

```bash
# Ensure browser is running with a ChatGPT conversation open
docker compose up -d

# Run comprehensive test
node scripts/test-comprehensive.js
```

The test will:
- ✅ Refresh page for clean state
- ✅ Test all assistant messages in the conversation
- ✅ Test More Actions menu
- ✅ Test Copy button
- ✅ Test Rating buttons (Good/Bad)
- ✅ Test Share dialog
- ✅ Display detailed results with success rate

**Expected output:**
```
╔═══════════════════════════════════════════════════════════════════╗
║  COMPREHENSIVE CHATGPT MESSAGE INTERACTIONS TEST                  ║
║  Testing ALL capabilities on ALL assistant messages                ║
╚═══════════════════════════════════════════════════════════════════╝

🔌 Connecting to browser...
📍 Current URL: https://chatgpt.com/c/...
🔄 Refreshing page for clean state...
✅ Page refreshed

🤖 Found 2 assistant messages to test

═══════════════════════════════════════════════════════════════════
📨 Testing Message 1/2
   Message ID: 82cd065b-...
═══════════════════════════════════════════════════════════════════

🔹 Test 1: More Actions Menu
   ✅ Menu opened with 2 items
      1. Branch in new chat
      2. Read aloud

🔹 Test 2: Copy Button
   ⚠️  Could not verify clipboard (may still have worked)

🔹 Test 3: Rating Buttons
   ✅ Good rating works
   ✅ Bad rating works (Good deselected)
   ✅ Clear rating works

🔹 Test 4: Share Dialog
   ✅ Share dialog opened (11 buttons)

📊 Results: 4/4 tests passed

═══════════════════════════════════════════════════════════════════
📊 FINAL RESULTS
═══════════════════════════════════════════════════════════════════
   Total Tests: 8
   Passed: 8
   Failed: 0
   Success Rate: 100.0%
═══════════════════════════════════════════════════════════════════

✅ ALL TESTS PASSED! All capabilities working reliably.
```

### Other Test Scripts

```bash
# Test all message actions (alternative comprehensive test)
node scripts/test-all-message-actions.js

# Find all action buttons in current conversation
node scripts/find-all-action-buttons.js

# Inspect all messages and their metadata
node scripts/inspect-chatgpt-messages.js

# Inspect available actions for each message
node scripts/inspect-message-actions.js
```

## Output Structure

```
output/
├── chatgpt-auth-{timestamp}.json              # Session files
└── chatgpt/
    └── conversations/
        ├── conversation-{timestamp}.json      # Individual conversations
        └── export-{timestamp}/                # Exported conversations
            ├── {conversation-id}.json
            ├── {conversation-id}.json
            └── _export-summary.json           # Export metadata
```

### Conversation File Format

`conversation-{timestamp}.json`:
```json
{
  "id": "conv-abc123",
  "title": "TypeScript Discussion",
  "created_at": "2025-10-17T12:00:00.000Z",
  "messages": [
    {
      "role": "user",
      "content": "What is TypeScript?",
      "timestamp": "2025-10-17T12:00:00.000Z"
    },
    {
      "role": "assistant",
      "content": "TypeScript is a strongly typed programming language...",
      "timestamp": "2025-10-17T12:00:05.000Z"
    }
  ]
}
```

### Export Summary Format

`_export-summary.json`:
```json
{
  "export_date": "2025-10-17T12:00:00.000Z",
  "total_conversations": 15,
  "conversations": [
    {
      "id": "conv-abc123",
      "title": "TypeScript Discussion",
      "message_count": 8,
      "created_at": "2025-10-17T12:00:00.000Z"
    }
  ]
}
```

## Troubleshooting

### Connection refused on port 9223

**Problem:** Cannot connect to browser container.

**Solution:**
```bash
# Check container status
docker compose ps

# Start container if not running
docker compose up -d

# Check logs
docker compose logs dev-browser
```

### Authentication fails

**Problem:** Login not completing successfully.

**Solutions:**
1. **For automated login:**
   - Verify credentials are correct
   - Check if ChatGPT requires 2FA (use manual login instead)
   - Try manual login method

2. **For manual login:**
   - Ensure you fully complete the login process
   - Wait for the page to fully load before pressing Enter
   - Check browser at http://localhost:8080 to verify login state

### "Authentication required" error

**Problem:** Session expired or not found.

**Solution:**
```bash
# Re-authenticate
node chatgptscope.js auth

# Check session files exist
ls -la output/chatgpt-auth-*.json

# Check status
node chatgptscope.js status
```

### Message interactions not working

**Problem:** Cannot interact with messages (copy, rate, etc.)

**Solutions:**
1. **Ensure you're on a conversation page:**
   ```javascript
   // URL should be like: https://chatgpt.com/c/{conversation-id}
   console.log(page.url());
   ```

2. **Wait for page to fully load:**
   ```javascript
   await page.waitForTimeout(2000);
   ```

3. **Refresh page for clean state:**
   ```javascript
   await page.reload({ waitUntil: 'networkidle' });
   ```

4. **Check if messages exist:**
   ```javascript
   const messages = await getAllMessages(page);
   console.log(`Found ${messages.length} messages`);
   ```

### More Actions menu not opening

**Problem:** `openMoreActions()` fails or menu doesn't appear.

**Solution:** The library includes automatic retry logic. If it still fails:

```javascript
// The function automatically:
// 1. Closes any existing menus
// 2. Scrolls message into view
// 3. Hovers over message
// 4. Clicks with force to bypass overlays
// 5. Retries once if first attempt fails

// Just call it normally:
await openMoreActions(page, messageId);

// If it throws an error after 2 attempts, check:
// - Message is visible on screen
// - Page is fully loaded
// - No overlays blocking the button
```

### TypeScript compilation errors

**Problem:** Module not found or compilation errors.

**Solution:**
```bash
# Rebuild TypeScript
npm run build

# Check for syntax errors
npm run check

# Verify modules exist
ls -la dist/lib/chatgpt-*.js
```

## Advanced Usage

### Using with SOCKS5 Proxy

```bash
# Set proxy environment variable
export SOCKS5_PROXY=socks5://host:port

# Run commands normally
node chatgptscope.js auth
node chatgptscope.js chat
```

### Programmatic Usage

```javascript
const {
  authenticate,
  interactiveChat,
  sendMessage,
  batchConversation,
  exportAllConversations
} = require('./chatgptscope.js');

// Send a message programmatically
await sendMessage("What is TypeScript?");

// Run batch conversation
await batchConversation("messages.txt");

// Export all conversations
await exportAllConversations();
```

### Custom Message Workflows

```javascript
const { chromium } = require('playwright');
const {
  getAllMessages,
  markAsGood,
  markAsBad,
  copyMessage,
  shareMessage,
  openMoreActions,
  closeMoreActions
} = require('./dist/lib/chatgpt-message-interactions');

async function customWorkflow() {
  const browser = await chromium.connectOverCDP('http://localhost:9223');
  const page = browser.contexts()[0].pages()[0];

  // Refresh for clean state
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // Get all messages
  const messages = await getAllMessages(page);
  const assistantMessages = messages.filter(m => m.role === 'assistant');

  console.log(`Found ${assistantMessages.length} assistant messages`);

  // Process each message
  for (const msg of assistantMessages) {
    console.log(`\nProcessing message ${msg.index}...`);

    // Copy message
    await copyMessage(page, msg.messageId);
    console.log('✅ Copied');

    // Rate it
    await markAsGood(page, msg.messageId);
    console.log('✅ Rated as good');

    // Open more actions menu
    await openMoreActions(page, msg.messageId);
    console.log('✅ Opened more actions menu');

    // Close it
    await closeMoreActions(page);

    // Wait between messages
    await page.waitForTimeout(1000);
  }

  await browser.close();
}

customWorkflow();
```

## Related Documentation

- **[message-interactions.md](./message-interactions.md)** - Complete API reference for message interactions
- **[chatgpt-selectors.md](./chatgpt-selectors.md)** - DOM selectors and page structure
- **[quick-reference.md](./quick-reference.md)** - Quick command reference
- **[../architecture.md](../architecture.md)** - Overall system architecture
- **[../workbench.md](../workbench.md)** - Development workflow

## Key Findings & Best Practices

### Message Interaction Reliability

1. **More Actions Menu:**
   - First call may fail due to page state
   - Library includes automatic retry logic (up to 2 attempts)
   - Always works on second attempt

2. **Page State Management:**
   - Refresh page before running tests for clean state
   - Wait 2 seconds after page load
   - Close any open menus before opening new ones

3. **Action Button Location:**
   - Buttons are NOT children of message elements
   - Located 2-3 DOM levels up (grandparent/ancestor)
   - Library handles this automatically

4. **Timing:**
   - 500ms delay after closing menus
   - 200ms delay after scrolling
   - 100ms delay after hovering
   - 300ms delay after clicking More actions button

### Testing Best Practices

1. **Always refresh page first** for clean state
2. **Test in order:** More actions → Copy → Rating → Share (Share shows notification that can interfere)
3. **Wait between actions** (500-1000ms)
4. **Verify menu state** before and after operations
5. **Use comprehensive test** (`test-comprehensive.js`) to verify all capabilities

### Known Issues

1. **First More Actions call may fail:**
   - **Cause:** Page state/initialization timing
   - **Solution:** Built-in retry logic handles this automatically

2. **Share dialog notification interference:**
   - **Cause:** "Link copied!" notification overlays button area
   - **Solution:** Test Share last, wait 1000ms for notification to disappear

3. **Clipboard verification:**
   - **Cause:** Browser security restrictions
   - **Solution:** Copy still works, just can't verify programmatically

## License

Part of the Teleport TikTok Nooscope project.
