# User Message Interactions - Copy & Edit Guide

Complete guide for interacting with user messages in ChatGPT conversations.

## Overview

User messages in ChatGPT have special interaction capabilities:
- **Copy**: Copy the message text to clipboard
- **Edit**: Modify and resubmit the message (regenerates subsequent responses)

Both actions are revealed when you hover over a user message.

## Quick Start

```javascript
const { chromium } = require('playwright');

const browser = await chromium.connectOverCDP('http://localhost:9223');
const page = browser.contexts()[0].pages()[0];

// Get all user messages
const userMessages = await page.evaluate(() => {
  return Array.from(document.querySelectorAll('[data-message-author-role="user"]'))
    .map(msg => ({
      messageId: msg.getAttribute('data-message-id'),
      text: msg.textContent?.trim()
    }));
});

// Copy a user message
await copyUserMessage(page, userMessages[0].messageId);

// Edit a user message (with send)
await editUserMessage(page, userMessages[0].messageId, "New text here", true);
```

## Key Findings from CDP Testing

### Button Visibility
- **Default state**: Copy and Edit buttons are NOT visible
- **After hover**: Buttons appear in the action bar
- **DOM location**: Buttons are 1 level up from the message element in the parent tree
- **Transition delay**: Buttons use CSS transitions with delays (~300ms)

### Copy Button
- **aria-label**: `"Copy"`
- **data-testid**: `"copy-turn-action-button"`
- **Behavior**: Copies message text to clipboard
- **Note**: Multiple copy buttons may exist (e.g., in code blocks) - must filter for the message-level copy button

### Edit Button
- **aria-label**: `"Edit message"`
- **Behavior**: Opens inline edit mode with textarea
- **UI Changes**:
  - Message is replaced with a `<textarea>` containing the original text
  - "Cancel" and "Send" buttons appear
  - Textarea is auto-focused and editable

### Edit Flow
1. Click "Edit message" button
2. Textarea appears with original message text
3. User modifies the text
4. Click "Send" → Regenerates all subsequent responses
5. Click "Cancel" → Reverts to original message (or press Escape)

## API Functions

### getUserMessages(page)

Get all user messages in the current conversation.

```javascript
const userMessages = await getUserMessages(page);
// Returns: Array<{index, messageId, text}>
```

**Returns:**
```javascript
[
  {
    index: 0,
    messageId: "5ac4f943-0a15-41b1-8709-9be1412616fc",
    text: "tell me about monads"
  },
  {
    index: 1,
    messageId: "c441c87a-5dd9-4483-9534-28138f1e4452",
    text: "tell me more about functional programming concepts!"
  }
]
```

### hoverMessage(page, messageId)

Hover over a message to reveal action buttons.

```javascript
await hoverMessage(page, messageId);
```

**What it does:**
1. Scrolls message into view (centered)
2. Hovers over the message element
3. Waits for CSS transitions to complete (500ms)

**When to use:**
- Before clicking Copy or Edit buttons
- To ensure buttons are visible and clickable

### copyUserMessage(page, messageId)

Copy a user message to clipboard.

```javascript
await copyUserMessage(page, messageId);
```

**Process:**
1. Hovers over message to reveal buttons
2. Finds the Copy button (excludes code block copy buttons)
3. Clicks the button
4. Message text is copied to clipboard

**Note:** Clipboard verification may fail due to browser security, but the copy action still works.

### editUserMessage(page, messageId, newText, shouldSend)

Edit a user message with new text.

```javascript
// Edit without sending (cancel)
await editUserMessage(page, messageId, "New text", false);

// Edit and send (regenerates responses)
await editUserMessage(page, messageId, "New text", true);
```

**Parameters:**
- `page` - Playwright page object
- `messageId` - The message ID to edit
- `newText` - The new message text
- `shouldSend` - (boolean) true = send, false = cancel

**Process:**
1. Hovers over message to reveal Edit button
2. Clicks "Edit message" button
3. Finds the textarea that appears
4. Updates textarea value with newText
5. If `shouldSend = true`:
   - Clicks "Send" button
   - Waits for ChatGPT to finish generating response
6. If `shouldSend = false`:
   - Clicks "Cancel" button
   - Reverts to original message

**Important:** Editing and sending will regenerate ALL subsequent responses in the conversation.

## Complete Example

```javascript
const { chromium } = require('playwright');

async function demonstrateUserMessageInteractions() {
  const browser = await chromium.connectOverCDP('http://localhost:9223');
  const page = browser.contexts()[0].pages()[0];

  // Get all user messages
  const userMessages = await getUserMessages(page);
  console.log(`Found ${userMessages.length} user messages`);

  // Example 1: Copy all user messages
  for (const msg of userMessages) {
    console.log(`Copying: ${msg.text}`);
    await copyUserMessage(page, msg.messageId);
    await page.waitForTimeout(500);
  }

  // Example 2: Edit first message (without sending)
  if (userMessages.length > 0) {
    const firstMsg = userMessages[0];
    const newText = firstMsg.text + " [EDITED]";

    console.log(`Editing: "${firstMsg.text}" → "${newText}"`);
    await editUserMessage(page, firstMsg.messageId, newText, false);
    console.log('Edit canceled');
  }

  // Example 3: Edit and send (regenerates responses)
  // WARNING: This will modify your conversation!
  // await editUserMessage(page, userMessages[0].messageId, "Tell me about monads in simple terms", true);

  await browser.close();
}

demonstrateUserMessageInteractions();
```

## Testing Scripts

The repository includes verified test scripts in `scripts/`:

### explore-user-message-buttons.js ✅
Explores the DOM structure and button visibility.

```bash
node scripts/explore-user-message-buttons.js
```

**Shows:**
- User message count and IDs
- Button visibility before/after hover
- Button depth in DOM tree
- Button HTML structure
- Copy button click test

**Result:** All tests pass, buttons found at depth 1

### test-edit-flow-v2.js ✅
Analyzes the edit mode UI.

```bash
node scripts/test-edit-flow-v2.js
```

**Shows:**
- Edit button click behavior
- Textarea appearance and content
- Cancel/Send button locations
- Screenshot saved to `output/edit-mode-screenshot.png`

**Result:** Successfully opens edit mode, finds textareas

### visual-edit-test.js ✅
Visual confirmation of edit workflow with slow typing.

```bash
node scripts/visual-edit-test.js
```

**Watch at:** http://localhost:8080 (Neko browser viewer)

**Demonstrates:**
- Scrolling to message
- Hovering to reveal buttons
- Clicking Edit button
- Typing new text slowly (50ms per char)
- Clicking Cancel
- Verification of revert

**Result:** Full edit-cancel workflow works, text reverts correctly

### demo-edit-cancel-and-send.js ✅ RECOMMENDED
Complete demonstration of BOTH edit workflows.

```bash
node scripts/demo-edit-cancel-and-send.js
```

**Watch at:** http://localhost:8080 (Neko browser viewer)

**Demonstrates:**
- **Part 1:** Edit first message + CANCEL (text reverts)
- **Part 2:** Edit second message + SEND (regenerates response)
- Full visual confirmation of both paths

**Result:** Both workflows work perfectly
- Cancel: Message reverts to original ✅
- Send: Message updated, ChatGPT regenerates response ✅

## Integration with chatgpt-message-interactions.ts

These functions should be added to the main library:

```typescript
// lib/chatgpt-message-interactions.ts

/**
 * Get all user messages in the current conversation
 */
export async function getUserMessages(page: Page): Promise<MessageMetadata[]> {
  const messages = await getAllMessages(page);
  return messages.filter(m => m.role === 'user');
}

/**
 * Hover over a message to reveal action buttons
 */
export async function hoverMessage(page: Page, messageId: string): Promise<void> {
  // Implementation from demo script
}

/**
 * Copy a user message (combines hover + copy)
 */
export async function copyUserMessage(page: Page, messageId: string): Promise<void> {
  await hoverMessage(page, messageId);
  await copyMessage(page, messageId);
}

/**
 * Edit a user message with new text
 */
export async function editUserMessage(
  page: Page,
  messageId: string,
  newText: string,
  shouldSend: boolean = false
): Promise<void> {
  // Implementation from demo script
}
```

## DOM Selectors Reference

### User Message Element
```javascript
document.querySelector(`[data-message-id="${messageId}"][data-message-author-role="user"]`)
```

### Copy Button (message-level)
```javascript
// Must filter out code block copy buttons
const copyButtons = container.querySelectorAll('button[aria-label="Copy"]');
const messageCopyBtn = Array.from(copyButtons).find(btn =>
  !btn.closest('pre, code, [class*="code-block"]')
);
```

### Edit Button
```javascript
container.querySelector('button[aria-label="Edit message"]')
```

### Edit Mode Textarea
```javascript
// After clicking Edit, find visible textarea with content
const textarea = Array.from(document.querySelectorAll('textarea'))
  .find(ta => ta.offsetParent !== null && ta.value?.trim().length > 0);
```

### Cancel Button
```javascript
const buttons = document.querySelectorAll('button');
const cancelBtn = Array.from(buttons).find(btn =>
  btn.textContent?.includes('Cancel') && btn.offsetParent !== null
);
```

### Send Button
```javascript
const buttons = document.querySelectorAll('button');
const sendBtn = Array.from(buttons).find(btn =>
  btn.textContent?.includes('Send') && btn.offsetParent !== null
);
```

## Best Practices

### 1. Always Hover Before Action
```javascript
// ❌ BAD - Buttons may not be visible
await copyMessage(page, messageId);

// ✅ GOOD - Ensure buttons are visible
await hoverMessage(page, messageId);
await copyMessage(page, messageId);

// ✅ BETTER - Use convenience function
await copyUserMessage(page, messageId);
```

### 2. Wait Between Actions
```javascript
for (const msg of userMessages) {
  await copyUserMessage(page, msg.messageId);
  await page.waitForTimeout(500); // Wait between copies
}
```

### 3. Handle Edit Carefully
```javascript
// Always consider the impact of editing
const shouldActuallySend = false; // Set to true only when you want to modify conversation

await editUserMessage(page, messageId, newText, shouldActuallySend);

if (shouldActuallySend) {
  console.log('⚠️  Message sent - conversation has been modified!');
}
```

### 4. Error Handling
```javascript
try {
  await copyUserMessage(page, messageId);
  console.log('✅ Message copied');
} catch (error) {
  console.error('❌ Copy failed:', error.message);
  // Retry or handle error
}
```

## Limitations & Notes

1. **Clipboard Access**: Browser security may prevent clipboard verification, but copy still works
2. **Edit Impact**: Editing a message regenerates ALL subsequent responses
3. **Rate Limiting**: ChatGPT may rate limit rapid edits/sends
4. **Session Required**: User must be authenticated
5. **Timing Sensitive**: Buttons appear with CSS transitions - must wait for visibility

## Related Files

### Working Test Scripts (Keep)
- **`scripts/demo-edit-cancel-and-send.js`** ✅ - RECOMMENDED: Full demo of cancel + send
- **`scripts/visual-edit-test.js`** ✅ - Visual confirmation with slow typing
- **`scripts/explore-user-message-buttons.js`** ✅ - DOM exploration
- **`scripts/test-edit-flow-v2.js`** ✅ - Edit UI analysis

### Documentation
- **`docs/chatgpt/user-message-interactions.md`** - This file (API guide)
- **`docs/chatgpt/TESTING-SUMMARY.md`** - Testing summary
- **`docs/chatgpt/message-interactions.md`** - General message docs

### Library
- **`lib/chatgpt-message-interactions.ts`** - Main library (needs new functions added)

### Screenshot
- **`output/edit-mode-screenshot.png`** - Edit mode UI

## Testing Results Summary

| Test | Status | Result |
|------|--------|--------|
| Button discovery | ✅ PASS | Buttons found at depth 1 |
| Copy functionality | ✅ PASS | Clipboard copy works |
| Edit + Cancel | ✅ PASS | Text reverts to original |
| Edit + Send | ✅ PASS | Message updates, response regenerates |
| Visual confirmation | ✅ PASS | Visible in Neko browser |

## Next Steps

1. ✅ Tested copy functionality with CDP
2. ✅ Tested edit functionality with CDP (both cancel and send)
3. ✅ Created demo scripts
4. ✅ Verified visual confirmation in browser
5. ⏳ Integrate into main library (`lib/chatgpt-message-interactions.ts`)
6. ⏳ Add to chatgptscope.js CLI
7. ⏳ Build TypeScript

## License

Part of the Teleport TikTok Nooscope project.
