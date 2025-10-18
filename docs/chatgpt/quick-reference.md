# ChatGPT Scope - Quick Reference

Fast lookup guide for ChatGPT automation commands and API functions.

## CLI Commands

```bash
# Setup
docker compose up -d                          # Start browser
npm run build                                  # Compile TypeScript

# Authentication
node chatgptscope.js auth                     # Authenticate
node chatgptscope.js status                   # Check status

# Conversations
node chatgptscope.js chat                     # Interactive chat
node chatgptscope.js send "message"           # Single message
node chatgptscope.js batch file.txt           # Batch conversation
node chatgptscope.js export-all               # Export all conversations

# Testing
node scripts/test-comprehensive.js            # Test all message interactions
node scripts/test-all-message-actions.js      # Alternative test
node scripts/inspect-chatgpt-messages.js      # Inspect messages
node scripts/inspect-message-actions.js       # Inspect actions
```

## Message Interactions API

### Import

```javascript
const { chromium } = require('playwright');
const {
  // Get messages
  getAllMessages,
  getMessageByIndex,
  getMessageById,
  getConversationId,
  getAvailableActions,

  // Actions
  copyMessage,
  markAsGood,
  markAsBad,
  toggleGoodRating,
  toggleBadRating,
  clearRating,
  getRatingState,
  shareMessage,
  openMoreActions,
  closeMoreActions,
  editMessage
} = require('./dist/lib/chatgpt-message-interactions');
```

### Connect to Browser

```javascript
const browser = await chromium.connectOverCDP('http://localhost:9223');
const page = browser.contexts()[0].pages()[0];

// Refresh for clean state
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
```

### Get Messages

```javascript
// All messages
const messages = await getAllMessages(page);

// By index
const msg = await getMessageByIndex(page, 1);

// By ID
const msg = await getMessageById(page, "82cd065b-...");

// Conversation ID
const convId = await getConversationId(page);

// Filter assistant messages
const assistantMsgs = messages.filter(m => m.role === 'assistant');

// Check available actions
const actions = await getAvailableActions(page, messageId);
// Returns: { copy, good, bad, share, more, edit }
```

### Copy Message

```javascript
await copyMessage(page, messageId);
```

### Rate Messages

```javascript
// Mark as good (thumbs up)
await markAsGood(page, messageId);

// Mark as bad (thumbs down)
await markAsBad(page, messageId);

// Toggle ratings
await toggleGoodRating(page, messageId);
await toggleBadRating(page, messageId);

// Clear rating
await clearRating(page, messageId);

// Get rating state
const state = await getRatingState(page, messageId);
// Returns: { isGoodSelected, isBadSelected, canClickGood, canClickBad }
```

### Share Message

```javascript
// Open share dialog
await shareMessage(page, messageId);

// Wait for dialog
await page.waitForTimeout(500);

// Close dialog
await page.keyboard.press('Escape');
await page.waitForTimeout(1000); // Wait for notification
```

### More Actions Menu

```javascript
// Open menu (auto-retries if first attempt fails)
await openMoreActions(page, messageId);

// Wait for menu
await page.waitForTimeout(200);

// Check if menu is open
const isOpen = await page.evaluate(() => {
  return document.querySelector('[role="menu"][data-state="open"]') !== null;
});

// Close menu
await closeMoreActions(page);
await page.waitForTimeout(500);
```

### Edit Message

```javascript
// Only works for user messages
await editMessage(page, messageId, "New message text");
```

## Common Patterns

### Process All Assistant Messages

```javascript
const browser = await chromium.connectOverCDP('http://localhost:9223');
const page = browser.contexts()[0].pages()[0];

await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(2000);

const messages = await getAllMessages(page);

for (const msg of messages) {
  if (msg.role === 'assistant') {
    // Your processing here
    await copyMessage(page, msg.messageId);
    await markAsGood(page, msg.messageId);

    await page.waitForTimeout(1000); // Wait between messages
  }
}

await browser.close();
```

### Test All Actions on Last Message

```javascript
const messages = await getAllMessages(page);
const lastAssistant = messages.filter(m => m.role === 'assistant').pop();

if (lastAssistant) {
  const messageId = lastAssistant.messageId;

  // Test in this order to avoid UI interference:
  // 1. More actions (first)
  await openMoreActions(page, messageId);
  await closeMoreActions(page);
  await page.waitForTimeout(500);

  // 2. Copy
  await copyMessage(page, messageId);
  await page.waitForTimeout(500);

  // 3. Rating
  await markAsGood(page, messageId);
  await clearRating(page, messageId);
  await page.waitForTimeout(500);

  // 4. Share (last, shows notification)
  await shareMessage(page, messageId);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1000);
}
```

### Check and Use Available Actions

```javascript
const actions = await getAvailableActions(page, messageId);

if (actions.more) {
  await openMoreActions(page, messageId);
  // ... interact with menu
  await closeMoreActions(page);
}

if (actions.copy) {
  await copyMessage(page, messageId);
}

if (actions.good && actions.bad) {
  await markAsGood(page, messageId);
}

if (actions.share) {
  await shareMessage(page, messageId);
}
```

## Timing Guide

```javascript
// Page refresh
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(2000);

// After closing menus
await page.waitForTimeout(500);

// After scrolling
await page.waitForTimeout(200);

// After hovering
await page.waitForTimeout(100);

// After clicking More actions
await page.waitForTimeout(300);

// Between messages
await page.waitForTimeout(1000);

// After Share dialog (notification)
await page.waitForTimeout(1000);
```

## Selectors

```javascript
// Messages
`[data-message-id="${messageId}"]`
`[data-message-author-role="assistant"]`
`[data-message-author-role="user"]`

// More Actions menu
`[role="menu"][data-state="open"]`
`[role="menuitem"]`

// Share dialog
`[role="dialog"]`

// Action buttons (2-3 levels up from message)
`button[aria-label="Copy"]`
`button[aria-label="Good response"]`
`button[aria-label="Bad response"]`
`button[aria-label="Share"]`
`button[aria-label="More actions"]`
`button[aria-label="Edit message"]`
```

## Message Metadata

```javascript
{
  messageId: "82cd065b-8f32-495f-ae11-c0a42a5a1423",
  turnId: "4a7b836b-c237-4fea-bf73-7033b1426d96",
  role: "assistant",         // or "user"
  index: 1,                   // 0-based position
  testId: "conversation-turn-2"
}
```

## Available Actions

```javascript
{
  copy: true,
  good: true,    // Only for assistant messages
  bad: true,     // Only for assistant messages
  share: true,
  more: true,
  edit: false    // Only for user messages
}
```

## Best Practices

1. **Always refresh page first** for clean state
2. **Test in order:** More actions → Copy → Rating → Share
3. **Wait between actions** (500-1000ms)
4. **Use built-in retry** - `openMoreActions()` auto-retries
5. **Test Share last** - notification interferes with UI

## Troubleshooting

```bash
# Container not running
docker compose ps
docker compose up -d

# TypeScript not compiled
npm run build

# Connection refused
# Check browser at http://localhost:8080 (neko/neko)

# More actions not opening
# Use openMoreActions() - has built-in retry

# First call fails
# This is normal - library auto-retries

# Share notification interferes
# Wait 1000ms after closing Share dialog
```

## Output Files

```
output/
├── chatgpt-auth-{timestamp}.json              # Session
└── chatgpt/
    └── conversations/
        ├── conversation-{timestamp}.json      # Saved conversations
        └── export-{timestamp}/                # Exported conversations
            ├── {id}.json
            └── _export-summary.json
```

## Related Docs

- [README.md](./README.md) - Complete user guide
- [message-interactions.md](./message-interactions.md) - Full API reference
- [chatgpt-selectors.md](./chatgpt-selectors.md) - DOM structure

## Test Results

Run `node scripts/test-comprehensive.js`:
- Expected: **100% success rate**
- Tests: More actions, Copy, Rating, Share
- On all assistant messages in conversation
