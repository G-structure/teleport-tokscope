# ChatGPT OpenAI-Compatible API

An OpenAI-compatible HTTP API that uses ChatGPT browser automation to provide chat completions.

## Features

- ✅ **OpenAI-compatible** - Works with existing OpenAI client libraries
- ✅ **Stateful conversations** - Automatically maps message history to ChatGPT conversations
- ✅ **Branch tracking** - Tracks and navigates conversation branches
- ✅ **Exact matching** - Uses exact message matching to find conversations
- ✅ **Divergence handling** - Creates new branches when message history diverges
- ✅ **Sequential processing** - One request at a time (single browser instance)
- ✅ **Streaming support** - Fake streaming (chunks complete response)

## Quick Start

### 1. Prerequisites

```bash
# Start browser container
docker compose up -d

# Authenticate with ChatGPT
node chatgptscope.js auth

# Build TypeScript
npm run build
```

### 2. Start the API Server

```bash
# Start on default port (3000)
node chatgpt-openai-server.js

# Or specify custom port and CDP URL
node chatgpt-openai-server.js --port 8080 --cdp http://localhost:9223
```

### 3. Make API Requests

```bash
# Simple completion
curl http://localhost:3000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-4",
    "messages": [{"role": "user", "content": "Hello!"}]
  }'
```

## API Endpoints

### POST /v1/chat/completions

OpenAI-compatible chat completions endpoint.

**Request:**

```json
{
  "model": "gpt-4",
  "messages": [
    {"role": "user", "content": "What is 2+2?"}
  ],
  "stream": false,
  "conversation_id": "optional-uuid",
  "branch_path": [1, 2, 1]
}
```

**Response:**

```json
{
  "id": "chatcmpl-abc123",
  "object": "chat.completion",
  "created": 1234567890,
  "model": "gpt-4",
  "choices": [{
    "index": 0,
    "message": {
      "role": "assistant",
      "content": "4"
    },
    "finish_reason": "stop"
  }],
  "usage": {
    "prompt_tokens": 0,
    "completion_tokens": 0,
    "total_tokens": 0
  },
  "chatgpt_metadata": {
    "conversation_id": "68f39858-fd64-8325-b9cb-a80f3d3c9c22",
    "conversation_url": "https://chatgpt.com/c/68f39858...",
    "branch_path": [1, 1, 1],
    "match_type": "exact"
  }
}
```

**Custom fields:**

- `conversation_id` (optional) - Force specific conversation UUID
- `branch_path` (optional) - Force specific branch path [1, 2, 1]
- `chatgpt_metadata` - Metadata about the ChatGPT conversation

### GET /v1/models

List available models (for compatibility).

```bash
curl http://localhost:3000/v1/models
```

### GET /health

Server health check.

```bash
curl http://localhost:3000/health
```

**Response:**

```json
{
  "status": "ok",
  "queue": {
    "queueLength": 0,
    "processing": false,
    "currentRequest": null
  },
  "cdp_url": "http://localhost:9223",
  "session": {
    "email": "user@example.com",
    "has_cookies": true
  }
}
```

## Conversation Matching

The API automatically maps OpenAI message history to ChatGPT conversations using **exact matching**.

### Match Types

#### 1. Exact Match

Message history perfectly matches an existing conversation/branch.

**Action:** Navigate to that conversation, send next message

```javascript
// Request 1: Creates new conversation
[
  {role: "user", content: "What is 2+2?"}
]
// Response: "4", conversation_id: "abc123", match_type: "new"

// Request 2: Exact match - continues conversation
[
  {role: "user", content: "What is 2+2?"},
  {role: "assistant", content: "4"},
  {role: "user", content: "What is 3+3?"}
]
// Response: "6", conversation_id: "abc123", match_type: "exact"
```

#### 2. Prefix Match

Message history is a prefix of an existing conversation.

**Action:** Continue from that point with new messages

```javascript
// Existing conversation has: [user: "A", assistant: "B", user: "C", assistant: "D"]

// Request: Match first 2 messages, add new one
[
  {role: "user", content: "A"},
  {role: "assistant", content: "B"},
  {role: "user", content: "E"}  // New message
]
// Response: ChatGPT's response to "E", match_type: "prefix"
```

#### 3. Diverged

History matches up to a point, then diverges.

**Action:** Edit user message at divergence point (creates new branch)

```javascript
// Existing conversation has: [user: "A", assistant: "B", user: "C", assistant: "D"]

// Request: Match first 2, then diverge
[
  {role: "user", content: "A"},
  {role: "assistant", content: "B"},
  {role: "user", content: "X"}  // Different from "C"
]
// Response: New branch created via edit, match_type: "diverged"
```

**Important:** Can only diverge at user messages. Diverging at assistant messages will error (can't edit assistant responses).

#### 4. New

No matching conversation found.

**Action:** Create new conversation

```javascript
[
  {role: "user", content: "Hello!"}
]
// Response: New conversation created, match_type: "new"
```

## Limitations

### Streaming

The API supports **fake streaming** via `stream: true`:

```bash
curl http://localhost:3000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [{"role": "user", "content": "Hello!"}],
    "stream": true
  }'
```

**How it works:**
1. Gets complete response from ChatGPT
2. Splits response into word chunks (3 words per chunk)
3. Streams chunks via Server-Sent Events with 50ms delays
4. Sends proper OpenAI SSE format with deltas

**Note:** This is "fake streaming" - the complete response is generated first, then streamed in chunks to simulate real-time streaming.

### Not Supported

- ❌ **System messages** - ChatGPT UI doesn't support per-message system prompts
- ❌ **Temperature/top_p/max_tokens** - Not exposed in UI
- ❌ **Function calling** - Not available in UI
- ❌ **Token counts** - Not available (usage fields return 0)
- ❌ **Multiple completions** (`n > 1`) - UI only shows one response
- ❌ **Real-time streaming** - Streams after response is complete (fake streaming)

### Known Limitations

1. **Sequential processing**: One request at a time (single browser)
2. **Exact matching only**: No fuzzy matching of message content
3. **Single session**: One ChatGPT account per server instance
4. **No concurrent conversations**: Can't have multiple active conversations simultaneously
5. **Assistant message matching**: Can't force specific assistant responses

## Using with OpenAI Client Libraries

### Python (openai)

```python
from openai import OpenAI

# Point to local server
client = OpenAI(
    base_url="http://localhost:3000/v1",
    api_key="not-needed"  # API key not required
)

response = client.chat.completions.create(
    model="gpt-4",
    messages=[
        {"role": "user", "content": "What is 2+2?"}
    ]
)

print(response.choices[0].message.content)
print(f"Conversation: {response.chatgpt_metadata['conversation_url']}")
```

### Node.js (openai)

```javascript
const OpenAI = require('openai');

const client = new OpenAI({
  baseURL: 'http://localhost:3000/v1',
  apiKey: 'not-needed'
});

async function main() {
  const response = await client.chat.completions.create({
    model: 'gpt-4',
    messages: [
      { role: 'user', content: 'What is 2+2?' }
    ]
  });

  console.log(response.choices[0].message.content);
  console.log(`Conversation: ${response.chatgpt_metadata.conversation_url}`);
}

main();
```

### cURL

```bash
curl http://localhost:3000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-4",
    "messages": [
      {"role": "user", "content": "What is 2+2?"},
      {"role": "assistant", "content": "4"},
      {"role": "user", "content": "What is 3+3?"}
    ]
  }'
```

## Testing

Run the comprehensive test suite:

```bash
# Ensure server is running
node chatgpt-openai-server.js

# In another terminal
node tests/test-openai-api.js
```

**Test coverage:**
- ✅ Health check
- ✅ New conversation creation
- ✅ Exact match continuation
- ✅ Prefix match
- ✅ Divergence handling (branch creation)

## Architecture

```
Client (OpenAI library)
    ↓ HTTP POST
Express Server (chatgpt-openai-server.js)
    ↓
ConversationMatcher (finds matching conversation)
    ↓
ChatGPTOpenAIAPI (handles request based on match type)
    ↓
ChatGPTAutomationClient (browser automation)
    ↓
ConversationStateManager (tracks branches)
    ↓
ChatGPT via Browser
```

### Key Components

1. **ConversationMatcher** (`lib/conversation-matcher.ts`)
   - Scans all state files
   - Generates all branch path combinations
   - Finds best matching conversation
   - Returns match type and divergence point

2. **ChatGPTOpenAIAPI** (`lib/chatgpt-openai-api.ts`)
   - Main request handler
   - Routes requests based on match type
   - Formats OpenAI responses
   - Handles errors

3. **RequestQueue** (`lib/request-queue.ts`)
   - Sequential request processing
   - One request at a time
   - Future: Can be upgraded to browser pool

4. **Express Server** (`chatgpt-openai-server.js`)
   - HTTP API endpoints
   - Request validation
   - Error handling
   - Logging

## Configuration

### Command Line Options

```bash
node chatgpt-openai-server.js \
  --port 3000 \              # Server port (default: 3000)
  --cdp http://localhost:9223 \  # Chrome DevTools Protocol URL
  --host 0.0.0.0             # Bind address (default: 0.0.0.0)
```

### Environment Variables

```bash
# Use SOCKS5 proxy
export SOCKS5_PROXY=socks5://host:port

# Start server
node chatgpt-openai-server.js
```

## Troubleshooting

### Server won't start

```bash
# Check if browser is running
docker compose ps

# Start browser if not running
docker compose up -d

# Check if session exists
ls -la output/chatgpt-auth-*.json

# Re-authenticate if needed
node chatgptscope.js auth
```

### Requests timing out

- Check browser is accessible: `curl http://localhost:9223/json`
- Check logs in server output
- Verify session is valid (cookies not expired)

### Wrong conversation matched

- Verify exact message matching (whitespace matters)
- Check state files: `ls -la output/chatgpt/state/`
- Force specific conversation: use `conversation_id` and `branch_path` in request

### Divergence errors

- Can only diverge at user messages
- Can't edit assistant responses
- Ensure message history is correct

## Advanced Usage

### Force Specific Conversation

```bash
curl http://localhost:3000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [{"role": "user", "content": "Continue this conversation"}],
    "conversation_id": "68f39858-fd64-8325-b9cb-a80f3d3c9c22",
    "branch_path": [1, 2, 1]
  }'
```

### Access Metadata

```javascript
const response = await client.chat.completions.create({
  model: 'gpt-4',
  messages: [{ role: 'user', content: 'Hello' }]
});

// Access ChatGPT-specific metadata
const metadata = response.chatgpt_metadata;
console.log(`Conversation: ${metadata.conversation_url}`);
console.log(`Match type: ${metadata.match_type}`);
console.log(`Branch path: [${metadata.branch_path.join(', ')}]`);
```

## Related Documentation

- `stateful-conversation-tracking.md` - State management details
- `chatgpt-branch-extraction.md` - Branch extraction system
- `message-interactions.md` - Message interaction functions
- `../architecture.md` - Overall system architecture

## Future Enhancements

Planned features:

- [ ] Streaming support via Server-Sent Events
- [ ] Browser pool for concurrent requests
- [ ] API key authentication
- [ ] Rate limiting
- [ ] Request caching
- [ ] Multi-user session management
- [ ] Webhooks for long-running requests
- [ ] Metrics and monitoring
