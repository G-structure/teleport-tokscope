# ChatGPT API Extraction via CDP

## Overview

This document explains how to use Chrome DevTools Protocol (CDP) to map out and extract ChatGPT's internal API structure, enabling direct API-based conversation extraction instead of UI navigation.

## CDP Connection Details

### Development Environment
- **CDP Server**: `http://localhost:9223`
- **Container**: `dev-browser` (defined in `docker-compose.yml`)
- **Internal CDP**: `127.0.0.1:9222` (inside container)
- **External CDP**: `0.0.0.0:9223` (exposed via socat bridge)

### Why socat Bridge?
The container uses `socat` to bridge external connections to Chromium's CDP:
```bash
socat TCP-LISTEN:9223,fork,reuseaddr TCP:127.0.0.1:9222
```

Chromium's CDP doesn't reliably accept external connections directly, so we proxy through socat. This may be version-specific and could be investigated for removal in future.

### Connecting to CDP

**Using Playwright:**
```javascript
const { chromium } = require('playwright');

const browser = await chromium.connectOverCDP('http://localhost:9223', {
  timeout: 10000
});

const context = browser.contexts()[0];
const page = context.pages()[0];
```

**Using Chrome DevTools:**
```
chrome://inspect/#devices
→ Configure... → Add: localhost:9223
```

## ChatGPT API Architecture

### Backend API Endpoints

ChatGPT uses these primary endpoints:

#### 1. **Conversation Fetch**
```
GET /backend-api/conversation/{conversation_id}
Host: chatgpt.com
```

**Response Structure:**
```json
{
  "title": "Conversation title",
  "create_time": "2025-10-18T12:34:56.789Z",
  "update_time": "2025-10-18T13:00:00.000Z",
  "model_slug": "gpt-4",
  "mapping": {
    "node-id-1": {
      "id": "node-id-1",
      "parent": null,
      "children": ["node-id-2"],
      "message": {
        "id": "msg-id-1",
        "author": { "role": "system" },
        "content": { "parts": ["System message"] },
        "create_time": 1234567890.123
      }
    },
    "node-id-2": {
      "id": "node-id-2",
      "parent": "node-id-1",
      "children": ["node-id-3", "node-id-4"],  // Multiple children = branches!
      "message": {
        "id": "msg-id-2",
        "author": { "role": "user" },
        "content": { "parts": ["User question"] }
      }
    },
    "node-id-3": {
      "id": "node-id-3",
      "parent": "node-id-2",
      "children": [],
      "message": {
        "id": "msg-id-3",
        "author": { "role": "assistant" },
        "content": { "parts": ["First response variant"] }
      }
    },
    "node-id-4": {
      "id": "node-id-4",
      "parent": "node-id-2",
      "children": [],
      "message": {
        "id": "msg-id-4",
        "author": { "role": "assistant" },
        "content": { "parts": ["Second response variant (branch!)"] }
      }
    }
  },
  "current_node": "node-id-3",  // Which branch is currently active
  "conversation_id": "68f39858-fd64-8325-b9cb-a80f3d3c9c22"
}
```

**Key Fields:**
- `mapping`: Complete conversation tree (all nodes and branches!)
- `parent`: Points to parent node
- `children`: Array of child nodes (multiple = branches)
- `current_node`: Currently visible branch path

#### 2. **Conversation List**
```
GET /backend-api/conversations?offset=0&limit=28
Host: chatgpt.com
```

Response includes conversation metadata but NOT full tree.

#### 3. **Send Message**
```
POST /backend-api/conversation
Host: chatgpt.com
Content-Type: application/json

{
  "action": "next",
  "messages": [...],
  "conversation_id": "...",
  "parent_message_id": "...",
  "model": "text-davinci-002-render-sha"
}
```

Streams response via Server-Sent Events (SSE).

## Intercepting API Calls with CDP

### Method 1: Network Request Interception

```javascript
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.connectOverCDP('http://localhost:9223');
  const context = browser.contexts()[0];
  const page = context.pages()[0];

  // Enable request interception
  await context.route('**/*', route => {
    const url = route.request().url();

    if (url.includes('/backend-api/conversation')) {
      console.log('📡 API Request:', route.request().method(), url);

      // Let request continue
      route.continue();
    } else {
      route.continue();
    }
  });

  // Monitor responses
  page.on('response', async response => {
    const url = response.url();

    if (url.includes('/backend-api/conversation/') &&
        !url.includes('?') &&  // Exclude query params
        response.status() === 200) {

      const contentType = response.headers()['content-type'] || '';

      if (contentType.includes('application/json')) {
        try {
          const data = await response.json();

          console.log('✅ Conversation API Response:');
          console.log(`   Conversation ID: ${data.conversation_id}`);
          console.log(`   Title: ${data.title}`);
          console.log(`   Nodes in tree: ${Object.keys(data.mapping).length}`);

          // Find branch points
          const branches = Object.values(data.mapping).filter(
            node => node.children && node.children.length > 1
          );

          console.log(`   Branch points: ${branches.length}`);

          // Save full response
          const fs = require('fs');
          fs.writeFileSync(
            `conversation-api-${data.conversation_id}.json`,
            JSON.stringify(data, null, 2)
          );
        } catch (e) {
          console.error('Failed to parse JSON:', e.message);
        }
      }
    }
  });

  console.log('🎧 Listening for API calls... (Navigate ChatGPT to trigger)');

  // Keep script running
  await new Promise(() => {});
})();
```

### Method 2: Direct API Fetch

```javascript
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.connectOverCDP('http://localhost:9223');
  const context = browser.contexts()[0];
  const page = context.pages()[0];

  // Navigate to conversation to ensure auth cookies
  await page.goto('https://chatgpt.com/c/CONVERSATION_ID');
  await page.waitForTimeout(2000);

  // Get cookies for authentication
  const cookies = await context.cookies();
  const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');

  // Fetch conversation data directly
  const conversationId = 'CONVERSATION_ID';
  const apiUrl = `https://chatgpt.com/backend-api/conversation/${conversationId}`;

  const response = await page.evaluate(async ({ url, cookieHeader }) => {
    const res = await fetch(url, {
      headers: {
        'Cookie': cookieHeader,
        'Accept': 'application/json',
        'User-Agent': navigator.userAgent
      }
    });

    return {
      ok: res.ok,
      status: res.status,
      statusText: res.statusText,
      data: res.ok ? await res.json() : null
    };
  }, { url: apiUrl, cookieHeader });

  if (response.ok) {
    console.log('✅ API fetch successful!');
    console.log(JSON.stringify(response.data, null, 2));
  } else {
    console.error(`❌ API fetch failed: ${response.status} ${response.statusText}`);
  }

  await browser.close();
})();
```

## Parsing the Mapping Tree

### Building Conversation Tree from `mapping`

```javascript
function parseConversationMapping(mapping) {
  // Find root node (no parent)
  const rootNode = Object.values(mapping).find(
    node => !node.parent || node.parent === null
  );

  if (!rootNode) {
    throw new Error('No root node found');
  }

  // Recursive tree builder
  function buildTree(nodeId, depth = 0) {
    const node = mapping[nodeId];
    if (!node) return null;

    const message = node.message;
    const role = message?.author?.role || 'unknown';
    const content = message?.content?.parts?.join(' ') || '';

    const treeNode = {
      id: nodeId,
      messageId: message?.id,
      role,
      content,
      createTime: message?.create_time,
      depth,
      branches: []
    };

    // Process all children (branches)
    if (node.children && node.children.length > 0) {
      treeNode.branches = node.children.map(childId =>
        buildTree(childId, depth + 1)
      );
    }

    return treeNode;
  }

  return buildTree(rootNode.id);
}

// Usage
const tree = parseConversationMapping(apiResponse.mapping);

// Find nodes with multiple branches
function findBranchPoints(node) {
  const branchPoints = [];

  if (node.branches.length > 1) {
    branchPoints.push({
      nodeId: node.id,
      role: node.role,
      content: node.content.substring(0, 50),
      branchCount: node.branches.length
    });
  }

  // Recurse into children
  node.branches.forEach(child => {
    branchPoints.push(...findBranchPoints(child));
  });

  return branchPoints;
}

const branchPoints = findBranchPoints(tree);
console.log(`Found ${branchPoints.length} branch points`);
```

## Complete Extraction Script

See: `scripts/intercept-conversation-api.js`

```bash
# Run the interceptor
node scripts/intercept-conversation-api.js

# This will:
# 1. Connect to CDP on localhost:9223
# 2. Extract conversation ID from current URL
# 3. Fetch conversation data from API
# 4. Parse the mapping tree
# 5. Identify all branch points
# 6. Save to output/conversation-{id}.json
```

## Network Monitoring Script

See: `scripts/monitor-network-requests.js`

```bash
# Monitor all ChatGPT API calls in real-time
node scripts/monitor-network-requests.js

# Then in browser, navigate ChatGPT to trigger API calls
# The script will log all /backend-api/ requests and responses
```

## Advantages of API-Based Extraction

### vs. UI Navigation

| Feature | UI Navigation | API Extraction |
|---------|--------------|----------------|
| Speed | ~800ms per branch | Instant (single request) |
| Reliability | Depends on UI state | Direct data access |
| Branch detection | Click through all | Complete tree in response |
| Network overhead | Multiple page loads | Single API call |
| Fragility | UI changes break it | API more stable |

### Complete Data Access

The API provides:
- **Full conversation tree** in one response
- **All branches** without navigation
- **Exact timestamps** for each message
- **Node relationships** (parent/child)
- **Message metadata** (author, role, create_time)
- **Current active path** (current_node field)

## Authentication

### Cookie Requirements

ChatGPT API requires authentication via cookies:

**Essential cookies:**
- `__Secure-next-auth.session-token`
- `__Secure-next-auth.callback-url`

**Getting cookies from browser:**
```javascript
const context = browser.contexts()[0];
const cookies = await context.cookies('https://chatgpt.com');

// Filter to essential cookies
const authCookies = cookies.filter(c =>
  c.name.includes('auth') || c.name.includes('session')
);
```

### Session Persistence

Store cookies in session file:
```javascript
const sessionData = {
  cookies: await context.cookies(),
  extractedAt: new Date().toISOString()
};

fs.writeFileSync('chatgpt-session.json', JSON.stringify(sessionData, null, 2));
```

Load for future use:
```javascript
const session = JSON.parse(fs.readFileSync('chatgpt-session.json'));
await context.addCookies(session.cookies);
```

## Integrating API Extraction into Library

### Enhanced extractConversationWithBranches()

```typescript
async extractConversationWithBranches(
  conversationUrl: string,
  useApi: boolean = true  // New parameter
): Promise<Conversation> {

  if (useApi) {
    // API-based extraction (fast)
    return await this.extractViaAPI(conversationUrl);
  } else {
    // UI-based extraction (fallback)
    return await this.extractViaUI(conversationUrl);
  }
}

private async extractViaAPI(conversationUrl: string): Promise<Conversation> {
  const conversationId = conversationUrl.match(/\/c\/([a-f0-9-]+)/)?.[1];
  if (!conversationId) throw new Error('Invalid conversation URL');

  const cookies = await this.page!.context().cookies();
  const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');

  const apiUrl = `https://chatgpt.com/backend-api/conversation/${conversationId}`;

  const response = await this.page!.evaluate(async ({ url, cookieHeader }) => {
    const res = await fetch(url, {
      headers: {
        'Cookie': cookieHeader,
        'Accept': 'application/json'
      }
    });

    return {
      ok: res.ok,
      status: res.status,
      data: res.ok ? await res.json() : null
    };
  }, { url: apiUrl, cookieHeader });

  if (!response.ok || !response.data) {
    throw new Error(`API fetch failed: ${response.status}`);
  }

  // Parse mapping tree into our format
  return this.parseAPIResponse(response.data);
}

private parseAPIResponse(apiData: any): Conversation {
  const tree: ConversationTreeNode[] = [];
  const messages: Message[] = [];

  // Build tree from mapping...
  // (Implementation details in next section)

  return {
    id: apiData.conversation_id,
    title: apiData.title,
    messages,
    created_at: apiData.create_time,
    updated_at: apiData.update_time,
    tree
  };
}
```

## Future Implementation Roadmap

### Phase 1: API Discovery ✅
- [x] Map ChatGPT API endpoints
- [x] Understand `mapping` structure
- [x] Document API authentication

### Phase 2: Direct API Integration (Next)
- [ ] Implement `extractViaAPI()` method
- [ ] Parse `mapping` tree into `ConversationTreeNode[]`
- [ ] Handle API errors and fallback to UI
- [ ] Add `--use-api` flag to CLI

### Phase 3: WebSocket Monitoring (Future)
- [ ] Intercept SSE streams for real-time updates
- [ ] Capture message generation events
- [ ] Live branch creation tracking

### Phase 4: Offline Analysis (Future)
- [ ] Parse localStorage cache
- [ ] Extract from browser profile data
- [ ] Batch processing of multiple conversations

## Debugging & Troubleshooting

### Check CDP Connection
```bash
curl http://localhost:9223/json
```

Should return list of pages/targets.

### Verify Browser Container
```bash
docker compose ps
# Should show dev-browser running

docker compose logs dev-browser
# Should show no errors
```

### Test CDP Access
```bash
node -e "
const { chromium } = require('playwright');
chromium.connectOverCDP('http://localhost:9223')
  .then(() => console.log('✅ CDP connected'))
  .catch(err => console.error('❌', err.message));
"
```

### Monitor Network in DevTools
1. Open Chrome DevTools for page
2. Network tab → Filter: `backend-api`
3. Navigate ChatGPT
4. Observe API calls and responses

## Security Considerations

### Cookie Handling
- Never commit session files to git
- Add `*-session.json` to `.gitignore`
- Rotate sessions periodically

### API Rate Limiting
- ChatGPT may rate-limit API calls
- Use caching for repeated extractions
- Add delays between bulk operations

### Data Privacy
- Conversation data may contain sensitive info
- Encrypt exports at rest
- Respect user privacy in multi-user scenarios

## Related Files

- `scripts/intercept-conversation-api.js` - API interception example
- `scripts/monitor-network-requests.js` - Real-time API monitoring
- `lib/chatgpt-automation-client.ts` - Main extraction library
- `docs/chatgpt-branch-extraction.md` - Branch extraction guide
- `docker-compose.yml` - CDP server configuration

## References

- Chrome DevTools Protocol: https://chromedevtools.github.io/devtools-protocol/
- Playwright CDP: https://playwright.dev/docs/api/class-cdpsession
- ChatGPT Architecture: Reverse-engineered from network analysis
