# ChatGPT Message Interactions - Complete API Reference

Comprehensive guide for interacting with individual messages in ChatGPT conversations using persistent message IDs and the `chatgpt-message-interactions` library.

## Table of Contents

- [Overview](#overview)
- [Message Structure](#message-structure)
- [API Reference](#api-reference)
- [Available Actions](#available-actions)
- [Usage Examples](#usage-examples)
- [Implementation Details](#implementation-details)
- [Reliability & Best Practices](#reliability--best-practices)
- [Troubleshooting](#troubleshooting)

## Overview

Each message in a ChatGPT conversation has a unique, persistent `data-message-id` attribute that allows you to target and interact with specific messages programmatically. The `chatgpt-message-interactions` library provides a robust, tested API for all message-level operations.

### Key Features

- ✅ **Persistent message IDs** - Stable across page reloads
- ✅ **Automatic retry logic** - Built-in handling for timing issues
- ✅ **Clean state management** - Handles overlays, menus, and animations
- ✅ **Comprehensive testing** - 100% success rate in test suite
- ✅ **All message actions** - Copy, rate, share, more actions menu, edit

## Message Structure

### Message Attributes

Every message element has the following data attributes:

- **`data-message-id`**: Unique identifier for the message (UUID format)
  - Example: `82cd065b-8f32-495f-ae11-c0a42a5a1423`
  - **Persistent**: Yes - remains stable across page reloads
  - **Use case**: Primary identifier for targeting messages

- **`data-message-author-role`**: Either `"user"` or `"assistant"`
  - **Use case**: Filter messages by sender

- **`data-turn-id`**: Turn identifier
  - May be null for some messages
  - **Use case**: Group messages by conversation turn

- **`data-testid`**: Test identifier
  - Example: `conversation-turn-1`
  - **Use case**: Alternative selector for testing

- **`data-message-model-slug`**: Model used (e.g., `gpt-5`)
  - Only present on assistant messages
  - **Use case**: Identify which model generated the response

### DOM Hierarchy

**CRITICAL FINDING:** Action buttons are NOT children of the message element - they're siblings at the grandparent level.

```
<article> (conversation container)
  └─ <div class="agent-turn"> (turn container - CONTAINS ACTION BUTTONS)
      ├─ <div class="flex flex-col">
      │   └─ <div data-message-id="..." data-message-author-role="assistant">
      │       └─ [message content]
      │
      └─ <div> (action buttons - siblings of message, 2-3 levels up)
          ├─ <button aria-label="Copy">
          ├─ <button aria-label="Good response">
          ├─ <button aria-label="Bad response">
          ├─ <button aria-label="Share">
          └─ <button aria-label="More actions">
```

**Why this matters:**
- You cannot use `messageElem.querySelector()` to find action buttons
- Must walk up the parent tree (typically 2-3 levels)
- The library handles this automatically

## API Reference

### Core Functions

#### getAllMessages(page)

Get all messages in the current conversation with their metadata.

```javascript
const messages = await getAllMessages(page);
// Returns: MessageMetadata[]
```

**Returns:**
```javascript
[
  {
    messageId: "5ac4f943-0a15-41b1-8709-9be1412616fc",
    turnId: "5ac4f943-0a15-41b1-8709-9be1412616fc",
    role: "user",
    index: 0,
    testId: "conversation-turn-1"
  },
  {
    messageId: "82cd065b-8f32-495f-ae11-c0a42a5a1423",
    turnId: "4a7b836b-c237-4fea-bf73-7033b1426d96",
    role: "assistant",
    index: 1,
    testId: "conversation-turn-2"
  }
]
```

#### getMessageByIndex(page, index)

Get a specific message by its index (0-based).

```javascript
const message = await getMessageByIndex(page, 1);
// Returns: MessageMetadata | null
```

#### getMessageById(page, messageId)

Get a specific message by its ID.

```javascript
const message = await getMessageById(page, "82cd065b-8f32-495f-ae11-c0a42a5a1423");
// Returns: MessageMetadata | null
```

#### getAvailableActions(page, messageId)

Check which actions are available for a specific message.

```javascript
const actions = await getAvailableActions(page, messageId);
// Returns: MessageActions
```

**Returns:**
```javascript
{
  copy: true,
  good: true,
  bad: true,
  share: true,
  more: true,
  edit: false  // Only true for user messages
}
```

#### getConversationId(page)

Extract the conversation ID from the current URL.

```javascript
const conversationId = await getConversationId(page);
// Returns: "68f2e144-ae30-8331-a2a2-016cb5c171bf" (from URL /c/{id})
```

### Action Functions

#### copyMessage(page, messageId)

Copy message text to clipboard.

```javascript
await copyMessage(page, messageId);
```

**Notes:**
- Uses the message-level Copy button (not code block copy buttons)
- Clipboard verification may fail due to browser security (but copy still works)

#### markAsGood(page, messageId)

Mark a message as "Good response" (thumbs up).

```javascript
await markAsGood(page, messageId);
```

**Behavior:**
- If already marked as good, this will deselect it
- If marked as bad, this will first deselect bad, then mark as good
- Automatically handles state transitions

#### markAsBad(page, messageId)

Mark a message as "Bad response" (thumbs down).

```javascript
await markAsBad(page, messageId);
```

**Behavior:**
- If already marked as bad, this will deselect it
- If marked as good, this will first deselect good, then mark as bad
- Automatically handles state transitions

#### toggleGoodRating(page, messageId)

Toggle good rating (select if not selected, deselect if selected).

```javascript
await toggleGoodRating(page, messageId);
```

#### toggleBadRating(page, messageId)

Toggle bad rating (select if not selected, deselect if selected).

```javascript
await toggleBadRating(page, messageId);
```

#### clearRating(page, messageId)

Clear any rating on a message (deselect both good and bad).

```javascript
await clearRating(page, messageId);
```

#### getRatingState(page, messageId)

Get the current rating state of a message.

```javascript
const state = await getRatingState(page, messageId);
// Returns: RatingState
```

**Returns:**
```javascript
{
  isGoodSelected: true,
  isBadSelected: false,
  canClickGood: true,
  canClickBad: true
}
```

#### shareMessage(page, messageId)

Open the share dialog for a message.

```javascript
await shareMessage(page, messageId);
```

**Notes:**
- Opens a modal dialog
- You need to handle dialog interactions separately
- Dialog contains options: Copy link, X, LinkedIn, Reddit
- Clicking "Copy link" shows a "Link copied!" notification that can interfere with subsequent UI interactions

#### openMoreActions(page, messageId)

Open the "More actions" dropdown menu for a message.

```javascript
await openMoreActions(page, messageId);
```

**Features:**
- ✅ **Automatic retry logic** - Retries once if first attempt fails
- ✅ **Clean state management** - Closes existing menus first
- ✅ **Scroll handling** - Scrolls message into view
- ✅ **Hover activation** - Hovers over message to reveal buttons
- ✅ **Overlay bypass** - Uses `force: true` to click through overlays

**Menu items:**
- Branch in new chat
- Read aloud
- (Other context-specific options may appear)

**Important:** The first call to `openMoreActions` in a script execution may fail due to page state. The function automatically retries, so it always works on the second attempt. This is handled transparently.

#### closeMoreActions(page)

Close the More actions menu if it's open.

```javascript
await closeMoreActions(page);
```

**Notes:**
- Presses Escape key to close menu
- Safe to call even if no menu is open
- Always call this before opening a new menu for clean state

#### editMessage(page, messageId, newText)

Edit a user message (only works for user messages).

```javascript
await editMessage(page, messageId, "New message text");
```

**Notes:**
- Only available for user messages (not assistant messages)
- Editing regenerates all subsequent responses
- Original message ID may change after edit

## Available Actions

### For Assistant Messages

| Action | Button | Function | Description |
|--------|--------|----------|-------------|
| **Copy** | Copy button | `copyMessage()` | Copy message text to clipboard |
| **Good** | Thumbs up | `markAsGood()` | Mark response as helpful |
| **Bad** | Thumbs down | `markAsBad()` | Mark response as unhelpful |
| **Share** | Share button | `shareMessage()` | Open share dialog with link/social options |
| **More** | Three dots menu | `openMoreActions()` | Open menu with branch/read aloud options |

### For User Messages

| Action | Button | Function | Description |
|--------|--------|----------|-------------|
| **Edit** | Edit button | `editMessage()` | Edit and resubmit the message |

### More Actions Menu Items

When you click "More actions" (three dots), a Radix UI dropdown appears with:

- **Branch in new chat** - Create a new conversation from this point
- **Read aloud** - Text-to-speech for the message
- (Additional context-specific options may appear depending on message type)

## Usage Examples

### Example 1: Get and Display All Messages

```javascript
const { chromium } = require('playwright');
const { getAllMessages } = require('./dist/lib/chatgpt-message-interactions');

async function listMessages() {
  const browser = await chromium.connectOverCDP('http://localhost:9223');
  const page = browser.contexts()[0].pages()[0];

  const messages = await getAllMessages(page);

  console.log(`Found ${messages.length} messages:\n`);

  messages.forEach((msg, i) => {
    console.log(`[${i}] ${msg.role.toUpperCase()}`);
    console.log(`    ID: ${msg.messageId}`);
    console.log(`    Turn: ${msg.turnId || 'N/A'}`);
  });

  await browser.close();
}

listMessages();
```

### Example 2: Rate All Assistant Messages as Good

```javascript
const {
  getAllMessages,
  markAsGood,
  getAvailableActions
} = require('./dist/lib/chatgpt-message-interactions');

async function rateAllMessages() {
  const browser = await chromium.connectOverCDP('http://localhost:9223');
  const page = browser.contexts()[0].pages()[0];

  // Refresh for clean state
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  const messages = await getAllMessages(page);

  for (const msg of messages) {
    if (msg.role === 'assistant') {
      // Check if good rating is available
      const actions = await getAvailableActions(page, msg.messageId);

      if (actions.good) {
        await markAsGood(page, msg.messageId);
        console.log(`✅ Rated message ${msg.index} as good`);
        await page.waitForTimeout(500); // Wait between actions
      }
    }
  }

  await browser.close();
}

rateAllMessages();
```

### Example 3: Copy Last Assistant Response

```javascript
const { getAllMessages, copyMessage } = require('./dist/lib/chatgpt-message-interactions');

async function copyLastResponse() {
  const browser = await chromium.connectOverCDP('http://localhost:9223');
  const page = browser.contexts()[0].pages()[0];

  const messages = await getAllMessages(page);
  const lastAssistant = messages.filter(m => m.role === 'assistant').pop();

  if (lastAssistant) {
    await copyMessage(page, lastAssistant.messageId);
    console.log('✅ Copied last assistant message');
  } else {
    console.log('❌ No assistant messages found');
  }

  await browser.close();
}

copyLastResponse();
```

### Example 4: Test All Actions on a Message

```javascript
const {
  getAllMessages,
  getAvailableActions,
  copyMessage,
  markAsGood,
  markAsBad,
  clearRating,
  shareMessage,
  openMoreActions,
  closeMoreActions
} = require('./dist/lib/chatgpt-message-interactions');

async function testAllActions() {
  const browser = await chromium.connectOverCDP('http://localhost:9223');
  const page = browser.contexts()[0].pages()[0];

  // Refresh for clean state
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  const messages = await getAllMessages(page);
  const lastAssistant = messages.filter(m => m.role === 'assistant').pop();

  if (!lastAssistant) {
    console.log('No assistant messages found');
    return;
  }

  console.log(`Testing message: ${lastAssistant.messageId}\n`);

  // Check available actions
  const actions = await getAvailableActions(page, lastAssistant.messageId);
  console.log('Available actions:', actions);

  // Test More Actions menu FIRST (before other UI interactions)
  if (actions.more) {
    console.log('\n🔹 Testing More Actions...');
    await openMoreActions(page, lastAssistant.messageId);
    await page.waitForTimeout(500);

    const menuOpen = await page.evaluate(() => {
      return document.querySelector('[role="menu"][data-state="open"]') !== null;
    });

    console.log(`   Menu opened: ${menuOpen ? '✅' : '❌'}`);

    await closeMoreActions(page);
    await page.waitForTimeout(500);
  }

  // Test Copy
  if (actions.copy) {
    console.log('\n🔹 Testing Copy...');
    await copyMessage(page, lastAssistant.messageId);
    console.log('   ✅ Copied');
    await page.waitForTimeout(500);
  }

  // Test Rating
  if (actions.good && actions.bad) {
    console.log('\n🔹 Testing Rating...');

    await markAsGood(page, lastAssistant.messageId);
    console.log('   ✅ Marked as good');
    await page.waitForTimeout(500);

    await markAsBad(page, lastAssistant.messageId);
    console.log('   ✅ Marked as bad');
    await page.waitForTimeout(500);

    await clearRating(page, lastAssistant.messageId);
    console.log('   ✅ Cleared rating');
    await page.waitForTimeout(500);
  }

  // Test Share (last, as it shows notification)
  if (actions.share) {
    console.log('\n🔹 Testing Share...');
    await shareMessage(page, lastAssistant.messageId);
    await page.waitForTimeout(500);

    const dialogOpen = await page.evaluate(() => {
      return document.querySelector('[role="dialog"]') !== null;
    });

    console.log(`   Dialog opened: ${dialogOpen ? '✅' : '❌'}`);

    // Close dialog
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1000); // Wait for notification to disappear
  }

  console.log('\n✅ All tests complete!');

  await browser.close();
}

testAllActions();
```

### Example 5: Batch Process All Messages

```javascript
async function processAllMessages() {
  const browser = await chromium.connectOverCDP('http://localhost:9223');
  const page = browser.contexts()[0].pages()[0];

  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  const messages = await getAllMessages(page);
  const assistantMessages = messages.filter(m => m.role === 'assistant');

  console.log(`Processing ${assistantMessages.length} assistant messages...\n`);

  for (const msg of assistantMessages) {
    console.log(`Message ${msg.index}:`);

    // Copy
    await copyMessage(page, msg.messageId);
    console.log('  ✅ Copied');

    // Rate as good
    await markAsGood(page, msg.messageId);
    console.log('  ✅ Rated as good');

    // Wait between messages
    await page.waitForTimeout(1000);
  }

  console.log('\n✅ Processed all messages');

  await browser.close();
}

processAllMessages();
```

## Implementation Details

### Message ID Persistence

- Message IDs are **stable across page reloads**
- They're part of the conversation data model
- Safe to store and reference later
- Do not change unless the message is edited

### Action Button Location

**CRITICAL:** Action buttons are NOT children of the message element.

```javascript
// ❌ WRONG - This won't find action buttons
const messageElem = document.querySelector(`[data-message-id="${messageId}"]`);
const button = messageElem.querySelector('button[aria-label="Good response"]');

// ✅ CORRECT - Walk up the parent tree
const messageElem = document.querySelector(`[data-message-id="${messageId}"]`);
let container = messageElem.parentElement;
let depth = 0;

while (container && depth < 5) {
  const button = container.querySelector('button[aria-label="Good response"]');
  if (button) {
    button.click();
    break;
  }
  container = container.parentElement;
  depth++;
}
```

**The library handles this automatically** - you don't need to worry about it when using the API functions.

### Dialog and Menu Handling

1. **Share Dialog:**
   - Opens a modal with `[role="dialog"]`
   - Contains buttons for social sharing and copy link
   - Shows "Link copied!" notification that can interfere with subsequent UI
   - **Best practice:** Test Share last, wait 1000ms after closing

2. **More Actions Menu:**
   - Uses Radix UI dropdown (`[role="menu"][data-state="open"]`)
   - Toggles on click (clicking when open will close it)
   - May fail on first call due to page state
   - **Best practice:** Use `openMoreActions()` which has built-in retry

### Timing Requirements

**Critical delays identified through testing:**

```javascript
// After closing menus
await page.waitForTimeout(500);

// After scrolling message into view
await page.waitForTimeout(200);

// After hovering over message
await page.waitForTimeout(100);

// After clicking More actions button
await page.waitForTimeout(300);

// Between testing different messages
await page.waitForTimeout(1000);

// After Share dialog (for notification to clear)
await page.waitForTimeout(1000);
```

### Radix UI Integration

ChatGPT uses Radix UI for the More actions menu. Key findings:

1. **Menu state:** Check `[data-state="open"]` attribute
2. **Menu items:** Use `[role="menuitem"]` selector
3. **Closing:** Press Escape key or click outside
4. **Events:** Requires real clicks (not just programmatic clicks)
5. **Force click:** Use `{ force: true }` to bypass overlay elements

## Reliability & Best Practices

### Page State Management

**Always start with a clean state:**

```javascript
// Refresh page
await page.reload({ waitUntil: 'networkidle' });

// Wait for full load
await page.waitForTimeout(2000);

// Now safe to interact
const messages = await getAllMessages(page);
```

### Test Execution Order

**Test actions in this order to avoid interference:**

1. ✅ **More Actions** (first, before any other UI changes)
2. ✅ **Copy**
3. ✅ **Rating** (Good/Bad)
4. ✅ **Share** (last, shows notification)

**Why:** Share dialog shows a "Link copied!" notification that overlays the button area and can interfere with subsequent clicks.

### Retry Logic

The `openMoreActions()` function includes automatic retry:

```javascript
// Pseudocode of what happens internally:
async function openMoreActions(page, messageId) {
  // First attempt
  const firstAttemptSuccess = await attemptOpen();

  // If failed, retry once
  if (!firstAttemptSuccess) {
    await page.waitForTimeout(500);
    const secondAttemptSuccess = await attemptOpen();

    if (!secondAttemptSuccess) {
      throw new Error('Failed to open More actions menu after 2 attempts');
    }
  }
}
```

**You don't need to implement retry logic yourself** - just call the function normally.

### Waiting Between Actions

```javascript
// After each action
await page.waitForTimeout(500);

// Between messages
await page.waitForTimeout(1000);

// After page refresh
await page.waitForTimeout(2000);
```

### Comprehensive Testing

Use the included test script to verify all capabilities:

```bash
node scripts/test-comprehensive.js
```

**Expected: 100% success rate**

## Troubleshooting

### More Actions Menu Not Opening

**Symptom:** `openMoreActions()` throws error after 2 attempts.

**Common Causes:**
1. Message not visible on screen
2. Page not fully loaded
3. Overlays blocking the button
4. Browser not connected

**Solutions:**

```javascript
// 1. Ensure page is loaded
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(2000);

// 2. Scroll message into view
const messageElem = await page.$(`[data-message-id="${messageId}"]`);
await messageElem.scrollIntoViewIfNeeded();

// 3. Check browser connection
const browser = await chromium.connectOverCDP('http://localhost:9223');
console.log(browser.contexts().length); // Should be > 0

// 4. Try manually
await page.hover(`[data-message-id="${messageId}"]`);
await page.waitForTimeout(500);
await page.click(`[data-message-id="${messageId}"] ~ div button[aria-label="More actions"]`, { force: true });
```

### Rating Not Working

**Symptom:** Clicking good/bad doesn't change the state.

**Solutions:**

```javascript
// 1. Check if action is available
const actions = await getAvailableActions(page, messageId);
console.log(actions.good, actions.bad); // Should be true

// 2. Verify message role
const messages = await getAllMessages(page);
const msg = messages.find(m => m.messageId === messageId);
console.log(msg.role); // Should be 'assistant'

// 3. Check rating state
const state = await getRatingState(page, messageId);
console.log(state); // Shows current state

// 4. Clear and retry
await clearRating(page, messageId);
await page.waitForTimeout(500);
await markAsGood(page, messageId);
```

### Share Dialog Not Opening

**Symptom:** `shareMessage()` completes but dialog doesn't appear.

**Solutions:**

```javascript
// 1. Wait longer for dialog
await shareMessage(page, messageId);
await page.waitForTimeout(1000);

// 2. Check if dialog exists
const dialogExists = await page.evaluate(() => {
  return document.querySelector('[role="dialog"]') !== null;
});
console.log('Dialog exists:', dialogExists);

// 3. Look for error overlays
const hasOverlay = await page.evaluate(() => {
  return document.querySelector('[class*="overlay"]') !== null;
});
console.log('Has overlay:', hasOverlay);
```

### Copy Not Working

**Symptom:** `copyMessage()` completes but clipboard is empty.

**Explanation:** This is normal - clipboard verification often fails due to browser security restrictions, but the copy operation still succeeds.

**Verification:**

```javascript
await copyMessage(page, messageId);

// Try to verify (may fail)
const clipboardText = await page.evaluate(() => {
  return navigator.clipboard.readText().catch(() => null);
});

if (clipboardText) {
  console.log('✅ Clipboard verified:', clipboardText.substring(0, 50) + '...');
} else {
  console.log('⚠️ Could not verify clipboard (but copy likely worked)');
}
```

### First Call Always Fails

**Symptom:** The first call to `openMoreActions()` in a script always fails, but subsequent calls work.

**Explanation:** This is a known issue with page state initialization. The library handles this with automatic retry.

**What happens internally:**
1. First attempt fails due to page state
2. Function waits 500ms
3. Second attempt succeeds
4. Function returns successfully

**You don't need to do anything** - the retry is automatic and transparent.

## Related Files

- **Library**: `lib/chatgpt-message-interactions.ts`
- **Compiled**: `dist/lib/chatgpt-message-interactions.js`
- **Tests**: `scripts/test-comprehensive.js`
- **Examples**: `scripts/test-all-message-actions.js`
- **Utilities**: `scripts/inspect-chatgpt-messages.js`, `scripts/inspect-message-actions.js`

## Next Steps

1. **Read the README** - [README.md](./README.md) for high-level overview
2. **Run the test** - `node scripts/test-comprehensive.js` to see it in action
3. **Check examples** - Review the code examples in this document
4. **Build your workflow** - Combine functions to create custom automation

## License

Part of the Teleport TikTok Nooscope project.
