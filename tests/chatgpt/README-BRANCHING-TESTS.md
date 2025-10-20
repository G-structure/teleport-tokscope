# OpenAI API Branching Tests

Comprehensive test suite for debugging and validating the OpenAI API server's conversation branching and matching logic.

## Overview

The OpenAI API server needs to:
1. Find existing conversations that match incoming message histories
2. Navigate to the correct branch path within conversations
3. Handle divergences (creating new branches when messages differ)
4. Support prefix matching (continuing conversations)
5. Ensure idempotency (same request → same conversation)

These tests verify all of these behaviors work correctly.

## Test Files

### 1. `test-openai-api-branching.js` - Comprehensive API Tests

**What it tests:**
- Conversation creation and state file generation
- Exact match continuation
- Divergence handling (creating branches)
- Branch path navigation
- Forced conversation/branch selection
- Branch path enumeration
- Prefix matching with branches
- Multi-level branching
- State file validation
- Conversation matcher logic

**Usage:**
```bash
# Prerequisites
docker compose up -d
node chatgptscope.js auth
node chatgpt-openai-server.js

# Run tests (in another terminal)
node tests/test-openai-api-branching.js
```

**Output:**
- Creates a new conversation with multiple branches
- Validates state files are correct
- Tests all matching scenarios
- Reports any issues with tree structure or matching logic

### 2. `test-branch-path-matching.js` - Branch Path Matching Debugger

**What it tests:**
- Verifies ALL branch paths in a conversation are findable
- Tests prefix matching for each branch
- Tests divergence detection
- Tests handling of non-existent messages
- Validates branch path generation logic
- Checks for common tree structure issues:
  - Missing branch indices
  - Gaps in branch numbering
  - Duplicate message IDs
  - Invalid branch paths

**Usage:**
```bash
# Test all conversations in state directory
node tests/test-branch-path-matching.js

# Test specific conversation
node tests/test-branch-path-matching.js <conversation-id>
```

**Output:**
- Shows tree structure for each conversation
- Validates tree structure correctness
- Tests that all generated branch paths can be matched
- Reports specific issues with branch indexing or structure

**Key validations:**
1. Each position has at least one branch
2. Branch indices start at 1
3. No gaps in branch indices (1, 2, 3... not 1, 3, 5)
4. No duplicate messageIds across branches
5. All generated paths are valid and unique

### 3. `test-real-world-branch-scenarios.js` - Real-World Usage Patterns

**What it tests:**
- **Scenario 1:** Linear conversation, then branch back
  - Create 3-exchange conversation
  - Go back to message 2 and create divergence
  - Continue original branch

- **Scenario 2:** Multiple clients accessing same conversation
  - Simulate 3 concurrent requests to same conversation
  - Test different access patterns (beginning, middle, continuation)

- **Scenario 3:** Rapid branching at different positions
  - Create branches at position 0 and position 2
  - Verify state is correct

- **Scenario 4:** Retry logic (idempotency)
  - Send same request 3 times
  - Verify all return same conversation

- **Scenario 5:** Deep conversation tree
  - Create 2 branches at each of 3 levels
  - Results in complex tree with multiple paths

**Usage:**
```bash
# Prerequisites
docker compose up -d
node chatgptscope.js auth
node chatgpt-openai-server.js

# Run scenarios
node tests/test-real-world-branch-scenarios.js
```

**Output:**
- Creates multiple complex conversations
- Tests realistic usage patterns
- Reports URLs for manual inspection

## Running the Full Test Suite

To comprehensively test the branching system:

```bash
# 1. Start infrastructure
docker compose up -d
node chatgptscope.js auth

# 2. Start OpenAI API server (in one terminal)
node chatgpt-openai-server.js

# 3. Run all tests (in another terminal)
node tests/test-openai-api-branching.js
node tests/test-real-world-branch-scenarios.js
node tests/test-branch-path-matching.js
```

## Common Issues Found

### Issue 1: Duplicate Message IDs Across Branches

**Problem:** Multiple branches at the same position share the same messageId.

**Detection:** `test-branch-path-matching.js` will report:
```
⚠️  Tree Validation Issues for <conversation-id>:
   • Position 0: Duplicate messageIds found across branches
```

**Impact:** Navigation between branches may fail or navigate to wrong branch.

### Issue 2: Missing Branch Indices

**Problem:** Branches are numbered [1, 3] instead of [1, 2].

**Detection:** `test-branch-path-matching.js` will report:
```
⚠️  Tree Validation Issues for <conversation-id>:
   • Position 2: Gap in branch indices between 1 and 3
```

**Impact:** Matcher cannot find branch path [1, 1, 2, 1] because branch 2 doesn't exist at position 2.

### Issue 3: Incorrect Branch Path Matching

**Problem:** Matcher returns wrong branch path for a message sequence.

**Detection:** `test-branch-path-matching.js` Test 1 will report:
```
❌ MISMATCH:
   Expected path: [1, 2, 1, 1]
   Got path: [1, 1, 1, 1]
```

**Impact:** API returns wrong conversation branch or fails to find existing conversations.

### Issue 4: Non-Idempotent Requests

**Problem:** Same request creates different conversations.

**Detection:** `test-real-world-branch-scenarios.js` Scenario 4 will report:
```
⚠️  Requests created different conversations (not idempotent!)
```

**Impact:** Duplicate conversations created, wasted API calls, inconsistent behavior.

## Debugging Workflow

When branching issues occur:

1. **Run validation on existing state files:**
   ```bash
   node tests/test-branch-path-matching.js
   ```
   This will identify structural issues in the conversation trees.

2. **Inspect specific conversation:**
   ```bash
   node tests/test-branch-path-matching.js <conversation-id>
   ```
   Shows detailed tree structure and tests all paths.

3. **Test specific scenario:**
   ```bash
   node tests/test-real-world-branch-scenarios.js
   ```
   Reproduces realistic usage patterns that might trigger the bug.

4. **Full API test:**
   ```bash
   node tests/test-openai-api-branching.js
   ```
   Comprehensive test of all API functionality.

## State File Structure

Valid conversation state files should look like:

```json
{
  "conversationId": "...",
  "tree": [
    {
      "position": 0,
      "role": "user",
      "branches": [
        {
          "branchIndex": 1,
          "messageId": "unique-id-1",
          "text": "First message",
          "createdBy": "user"
        },
        {
          "branchIndex": 2,
          "messageId": "unique-id-2",  // Different!
          "text": "Edited first message",
          "createdBy": "edit"
        }
      ]
    },
    {
      "position": 1,
      "role": "assistant",
      "branches": [
        {
          "branchIndex": 1,
          "messageId": "unique-id-3",
          "text": "Response to branch 1",
          "createdBy": "response"
        },
        {
          "branchIndex": 2,
          "messageId": "unique-id-4",  // Different!
          "text": "Response to branch 2",
          "createdBy": "response"
        }
      ]
    }
  ]
}
```

**Key requirements:**
- Branch indices are consecutive: 1, 2, 3, ... (no gaps)
- Each branch has unique messageId
- All positions have at least branch 1
- If position N has only branch 2, there's a problem (branch 1 is missing)

## Related Files

- `lib/conversation-matcher.ts` - Core matching logic
- `lib/chatgpt-openai-api.ts` - API handler that uses matcher
- `lib/chatgpt-conversation-state.ts` - State management
- `lib/chatgpt-automation-client.ts` - Browser automation
- `chatgpt-openai-server.js` - API server

## Contributing

When adding new tests:
1. Add to appropriate test file (or create new one)
2. Document what the test verifies
3. Include clear success/failure messages
4. Update this README with test description

## License

Same as parent project.
