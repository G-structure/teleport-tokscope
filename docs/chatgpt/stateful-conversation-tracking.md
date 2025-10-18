# Stateful Conversation Tracking

## Overview

The ChatGPT automation system now includes **stateful conversation tracking** with file locking, enabling:
- Real-time branch tracking during automation
- Resume conversations across sessions
- Navigate and explore conversation branches programmatically
- Prevent concurrent access conflicts
- Derive current state from browser DOM

## Architecture

### Event-Sourced State Files

State is stored as **append-only event logs** in `output/chatgpt/state/{uuid}.json`:

```json
{
  "conversationId": "68f39858-fd64-8325-b9cb-a80f3d3c9c22",
  "url": "https://chatgpt.com/c/68f39858...",
  "created": "2025-10-18T...",
  "lastUpdated": "2025-10-18T...",

  "tree": [
    {
      "position": 0,
      "role": "user",
      "branches": [
        {
          "branchIndex": 1,
          "messageId": "e3bd8864...",
          "turnId": null,
          "text": "What is a prime number?",
          "createdAt": "2025-10-18T...",
          "createdBy": "user"
        }
      ]
    },
    {
      "position": 1,
      "role": "assistant",
      "branches": [
        {
          "branchIndex": 1,
          "messageId": "8304d60f...",
          "text": "A prime number is...",
          "createdAt": "2025-10-18T...",
          "createdBy": "response"
        },
        {
          "branchIndex": 2,
          "messageId": "9405e71a...",
          "text": "Prime numbers are...",
          "createdAt": "2025-10-18T...",
          "createdBy": "regenerate"
        }
      ]
    }
  ],

  "operations": [
    {
      "timestamp": "2025-10-18T...",
      "type": "message_sent",
      "position": 0,
      "messageId": "e3bd8864...",
      "role": "user"
    },
    {
      "timestamp": "2025-10-18T...",
      "type": "regenerate",
      "position": 1,
      "messageId": "9405e71a...",
      "branchIndex": 2
    }
  ],

  "metadata": {
    "totalMessages": 2,
    "totalBranches": 3,
    "branchOperations": 1
  }
}
```

### File Locking

Lock files prevent concurrent access: `output/chatgpt/state/{uuid}.lock`

```json
{
  "pid": 12345,
  "timestamp": "2025-10-18T14:30:00.000Z",
  "hostname": "mycomputer.local"
}
```

**Lock behavior:**
- Acquired on conversation load/start
- Released on cleanup
- Stale lock detection (checks if process alive)
- Force unlock: `ConversationStateManager.forceUnlock(uuid)`

### Derivable State (Not Stored)

**Current location is NEVER stored** - it's always derived from the browser DOM:

```typescript
// Derive current branch path
const path = await client.getCurrentBranchPath();
// Returns: [1, 2, 1, 3] - branch indices at each position

// Derive current message IDs
const messages = await getAllMessages(page);
```

**Why this design:**
- Browser DOM is source of truth
- No stale state issues
- Works across conversation switches
- Simpler state management

## Core Components

### 1. ConversationStateManager (`lib/chatgpt-conversation-state.ts`)

Manages persistent state with file locking:

```typescript
const stateManager = new ConversationStateManager(conversationId);
await stateManager.initialize(); // Acquires lock, loads/creates state

// Record operations
await stateManager.recordMessage(position, role, messageId, text, branchIndex, createdBy);
await stateManager.recordRegenerate(position, newMessageId, newBranchIndex, text);
await stateManager.recordEdit(position, newMessageId, newBranchIndex, text);

// Query state
const branches = stateManager.getBranchesAtPosition(position);
const message = stateManager.findMessageById(messageId);
const tree = stateManager.getTree();
const operations = stateManager.getOperations();

// Cleanup
await stateManager.cleanup(); // Releases lock, saves state
```

### 2. Branch Navigation (`lib/chatgpt-message-interactions.ts`)

Low-level browser automation for branches:

```typescript
// Get branch info
const info = await getBranchInfo(page, messageId);
// Returns: { current: 2, total: 3, hasPrevious: true, hasNext: true }

// Navigate branches
await navigateToBranch(page, messageId, 2); // Go to branch 2
await navigateNextBranch(page, messageId);
await navigatePreviousBranch(page, messageId);

// Regenerate (creates new branch)
const newBranchIndex = await regenerateResponse(page, messageId);
```

### 3. ChatGPTAutomationClient Integration

High-level API with automatic state tracking:

```typescript
const client = new ChatGPTAutomationClient({ cookies: [] }, { cdpUrl: 'http://localhost:9223' });
await client.initialize();

// Start new conversation (auto-creates state file)
await client.startNewConversation(true); // trackState = true

// Send messages (auto-records to state)
await client.sendMessage("What is 2+2?");

// Regenerate (auto-records branch to state)
const newBranch = await client.regenerateAssistantMessage(messageId);

// Navigate branches
await client.navigateToMessageBranch(messageId, 2);

// Derive current state from DOM
const path = await client.getCurrentBranchPath(); // [1, 2, 1, 3]

// Query state
const branches = client.getBranchesAtPosition(1);
const state = client.getConversationState();

// Cleanup (releases lock, saves state)
await client.cleanup();

// Resume conversation
await client.loadConversation(conversationId, true);
await client.syncStateFromDOM(); // Sync any manual browser changes
```

## Usage Examples

### Example 1: Create Conversation with State Tracking

```typescript
const client = new ChatGPTAutomationClient({}, { cdpUrl: 'http://localhost:9223' });
await client.initialize();

// Start with state tracking
await client.startNewConversation(true);

// State file created at: output/chatgpt/state/{uuid}.json
// Lock file created at: output/chatgpt/state/{uuid}.lock

await client.sendMessage("Tell me about prime numbers");
// → State automatically updated with message + response

await client.cleanup();
// → Lock released, state saved
```

### Example 2: Regenerate and Explore Branches

```typescript
await client.loadConversation(conversationId);

// Get assistant messages
const assistantMessages = await getAssistantMessages(client.page);
const firstResponse = assistantMessages[0];

// Regenerate (creates branch)
const newBranch = await client.regenerateAssistantMessage(firstResponse.messageId);
console.log(`Created branch ${newBranch}`);

// Get all branches at this position
const branches = client.getBranchesAtPosition(1);
console.log(`Found ${branches.length} branches:`);
branches.forEach(b => {
  console.log(`  Branch ${b.branchIndex}: "${b.text.substring(0, 50)}..."`);
});

// Navigate between branches
await client.navigateToMessageBranch(firstResponse.messageId, 1);
await client.navigateToMessageBranch(firstResponse.messageId, 2);
```

### Example 3: Resume Conversation

```typescript
// Load existing conversation
await client.loadConversation(conversationId, true);
// → Loads state from file
// → Acquires lock
// → Navigates browser to conversation

// Sync any manual changes
await client.syncStateFromDOM();
// → Queries DOM for current messages
// → Updates state file with any new branches discovered

// Continue automation
await client.sendMessage("Tell me more");

await client.cleanup();
```

### Example 4: Derive Current State

```typescript
await client.loadConversation(conversationId);

// Get current branch path (from DOM)
const path = await client.getCurrentBranchPath();
console.log(`Current path: [${path.join(', ')}]`);
// → [1, 2, 1, 3] means:
//   Position 0: branch 1
//   Position 1: branch 2
//   Position 2: branch 1
//   Position 3: branch 3

// This is DERIVED from browser DOM, not stored in file
```

## File Organization

```
output/chatgpt/
├── state/
│   ├── {uuid}.json          # Active conversation state (event log)
│   └── {uuid}.lock          # Lock file (pid, timestamp, hostname)
├── conversations/
│   └── {uuid}.json          # Archived exports (same format as state)
└── sessions/
    └── chatgpt-auth-*.json  # Authentication sessions
```

## Testing

### Run Comprehensive Test

```bash
# Start browser container
docker compose up -d

# Run regeneration & branch navigation test
node tests/test-regenerate-and-branches.js
```

**Test coverage:**
- ✅ State file creation with locking
- ✅ Message recording
- ✅ Regeneration creates branches
- ✅ Branch navigation
- ✅ Branch path derivation from DOM
- ✅ State persistence across sessions
- ✅ Lock acquisition/release
- ✅ Stale lock detection
- ✅ syncStateFromDOM()

### Run Full Test Suite

```bash
node tests/test-chatgpt-comprehensive.js
```

## Key Design Principles

### 1. Append-Only State
- Never modify existing entries
- Only add new messages/branches/operations
- Complete audit trail

### 2. DOM as Source of Truth
- Current position NEVER stored
- Always query browser for current state
- Prevents stale state issues

### 3. File Locking
- Prevents concurrent access
- Detects stale locks (dead processes)
- Force unlock available for emergencies

### 4. Auto-Sync
- `syncStateFromDOM()` discovers manual changes
- Compares DOM state with tree
- Adds any new branches found

### 5. Same Format for State & Export
- State files and exports use identical JSON structure
- Export is just a copy of state file
- Consistency across the system

## CLI Integration (Future)

```bash
# Future chatgptscope.js commands
chatgptscope resume {uuid}           # Resume conversation from state
chatgptscope branches {uuid}          # Show branch tree
chatgptscope path {uuid}              # Show current branch path
chatgptscope unlock {uuid}            # Force remove lock
chatgptscope export-state {uuid}      # Copy state to conversations/
```

## Benefits

✅ **Stateful automation** - Track all branches during automation
✅ **Resume conversations** - Load state + sync DOM = ready to continue
✅ **Branch exploration** - Navigate and query branch trees programmatically
✅ **Concurrent safety** - File locking prevents conflicts
✅ **Debugging** - Complete operation history
✅ **Testing** - Verify state after each operation
✅ **No stale state** - Current position always derived from DOM
✅ **Simple exports** - State file format = export format

## Related Files

- `lib/chatgpt-conversation-state.ts` - State management with locking
- `lib/chatgpt-automation-client.ts` - Integrated automation client
- `lib/chatgpt-message-interactions.ts` - Branch navigation functions
- `tests/test-regenerate-and-branches.js` - Comprehensive test
- `tests/test-chatgpt-comprehensive.js` - Full test suite
- `docs/chatgpt-branch-extraction.md` - Branch extraction details
