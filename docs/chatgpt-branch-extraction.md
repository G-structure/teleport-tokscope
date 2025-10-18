# ChatGPT Conversation Branch Extraction

## Overview

ChatGPT creates conversation branches when you:
1. **Edit a user message and send** - Creates an alternate path from that point
2. **Regenerate an assistant response** - Creates variant responses
3. **Use "Try again" button** - Generates alternative responses

This document explains how to extract and work with these branches.

## Branch Structure

### UI Indicators
- Branch navigation appears as "Previous response" / "Next response" buttons
- Branch counters show as "1 / 3" (current branch / total branches)
- Each message can have multiple branches independently

### Data Structure

```typescript
interface MessageBranch {
  branchIndex: number;      // Which branch number (1, 2, 3, etc.)
  messageId: string;        // Unique ID for this message variant
  turnId: string | null;    // Turn ID in conversation flow
  text: string;             // Full message content
}

interface ConversationTreeNode {
  position: number;         // Message position in conversation (0-indexed)
  role: 'user' | 'assistant' | 'system';
  branches: MessageBranch[]; // All branch variants for this position
}

interface Conversation {
  id: string;
  title: string;
  messages: Message[];      // Linear path (first branch of each message)
  created_at: string;
  updated_at: string;
  tree?: ConversationTreeNode[];  // Full branch tree
}
```

## Extraction Methods

### 1. Using ChatGPTAutomationClient

```javascript
const ChatGPTAutomationClient = require('./dist/lib/chatgpt-automation-client');

const client = new ChatGPTAutomationClient(
  { cookies: [] },
  { cdpUrl: 'http://localhost:9223' }
);

await client.initialize();

// Extract conversation with all branches
const conversation = await client.extractConversationWithBranches(
  'https://chatgpt.com/c/CONVERSATION_ID'
);

console.log(`Title: ${conversation.title}`);
console.log(`Total nodes: ${conversation.tree.length}`);

// Find branched messages
const branchedNodes = conversation.tree.filter(n => n.branches.length > 1);
console.log(`Messages with branches: ${branchedNodes.length}`);

branchedNodes.forEach(node => {
  console.log(`Position ${node.position} (${node.role}): ${node.branches.length} branches`);
  node.branches.forEach((branch, idx) => {
    console.log(`  Branch ${idx + 1}: ${branch.text.substring(0, 50)}...`);
  });
});
```

### 2. Using Standalone Script

```bash
node scripts/navigate-and-extract-branches.js
```

This will:
- Connect to the current ChatGPT conversation
- Navigate through all branches
- Save complete tree to `output/chatgpt/conversation-{id}-branches.json`

## Export Format

### Full Conversation Export
```json
{
  "conversationId": "68f39858-fd64-8325-b9cb-a80f3d3c9c22",
  "title": "Prime number definition",
  "messages": [
    {
      "role": "user",
      "content": "What is a prime number?",
      "timestamp": "2025-10-18T13:51:43.765Z"
    }
  ],
  "tree": [
    {
      "position": 0,
      "role": "user",
      "branches": [
        {
          "branchIndex": 1,
          "messageId": "e3bd8864-cbbd-4017-bcf7-76e792801d9d",
          "turnId": null,
          "text": "What is a prime number?"
        },
        {
          "branchIndex": 2,
          "messageId": "e3bd8864-cbbd-4017-bcf7-76e792801d9d",
          "turnId": null,
          "text": "What is a prime number? [EDITED VERSION]"
        }
      ]
    }
  ]
}
```

## Common Patterns

### Detecting Branches

```javascript
function hasBranches(conversation) {
  return conversation.tree.some(node => node.branches.length > 1);
}
```

### Getting All Branch Variants

```javascript
function getAllVariants(conversation, position) {
  const node = conversation.tree.find(n => n.position === position);
  return node?.branches || [];
}
```

### Exporting Linear Path

The `messages` array contains the linear conversation path (first branch of each message). This is useful for:
- Simple conversation exports
- Backward compatibility
- Quick previews

### Exporting Complete Tree

The `tree` array contains ALL branches. Use this for:
- Full conversation reconstruction
- Branch comparison
- Understanding edit history

## Limitations

### Current Implementation
- Branches are extracted via UI navigation (clicking Previous/Next buttons)
- Extraction time scales with number of branches (800ms per branch click)
- Large conversations with many branches may take several minutes

### Future Improvements
1. **API-based extraction**: Intercept `/backend-api/conversation/{id}` responses
   - ChatGPT stores full tree in `mapping` field
   - Would be instant, no UI navigation needed
   - Requires understanding ChatGPT's internal data format

2. **WebSocket monitoring**: Listen for real-time branch updates
   - Would capture branches as they're created
   - Better for live conversation monitoring

3. **localStorage parsing**: ChatGPT caches conversation data
   - Key: `cache/user-{userId}/{sessionId}/conversation-history`
   - Contains recent conversations with branches
   - Limited to cached conversations

## Example: Export All Conversations with Branches

```javascript
const client = new ChatGPTAutomationClient({ cookies: [] }, { cdpUrl: 'http://localhost:9223' });
await client.initialize();

// Get all conversations
const conversations = await client.getAllConversations();

// Extract each with branches
for (const conv of conversations) {
  console.log(`Extracting: ${conv.title}`);

  const fullConv = await client.extractConversationWithBranches(conv.url);

  const branchCount = fullConv.tree.filter(n => n.branches.length > 1).length;
  console.log(`  → ${branchCount} messages with branches`);

  // Save to file
  fs.writeFileSync(
    `output/chatgpt/conversations/${conv.id}.json`,
    JSON.stringify(fullConv, null, 2)
  );
}
```

## Debugging

### Check Current Branch State
```bash
node scripts/debug-branch-buttons.js
```

Shows:
- Current branch for each message
- Available navigation buttons
- Button states (enabled/disabled)

### Monitor Branch Navigation
```bash
node scripts/explore-chatgpt-branches.js
```

Provides detailed analysis of:
- Branch UI elements
- Message relationships
- React state (if available)
- Network activity

## Integration with chatgptscope.js

The main CLI tool can be extended to support branch extraction:

```bash
# Future implementation
node chatgptscope.js export-all --include-branches
node chatgptscope.js export CONVERSATION_ID --include-branches
```

This would use `extractConversationWithBranches()` instead of the basic `extractConversationData()`.

## Related Files

- `lib/chatgpt-automation-client.ts` - Main extraction logic
- `scripts/navigate-and-extract-branches.js` - Standalone extraction script
- `scripts/explore-chatgpt-branches.js` - Branch structure investigation
- `scripts/debug-branch-buttons.js` - Branch navigation debugging
- `tests/test-chatgpt-comprehensive.js` - Includes branch-related tests
