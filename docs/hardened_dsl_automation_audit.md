# Hardened DSL Automation Audit

**Critical Analysis: Can Existing Automations Be Implemented?**

**Date:** 2025-10-21
**Status:** ⚠️ GAPS IDENTIFIED

---

## Executive Summary

**Verdict: NO** - The current hardened DSL specification **cannot express all existing automations** in `lib/browser-automation-client.ts` and `lib/chatgpt-automation-client.ts`.

**Critical Issue:** Both automation clients heavily rely on `page.evaluate()` to execute arbitrary JavaScript for:
1. Extracting data from JavaScript globals (`window.SIGI_STATE`, `__NEXT_DATA__`, `localStorage`)
2. Complex DOM traversal and manipulation
3. Conditional logic based on dynamic page state

The hardened DSL **intentionally removes** the `javascript` action type to prevent code injection, creating a fundamental capability gap.

---

## Detailed Automation Inventory

### 1. BrowserAutomationClient (TikTok)

| Method | Operations | Uses `page.evaluate()`? | Can DSL Express? |
|--------|------------|------------------------|------------------|
| `initialize()` | Connect, load cookies, setup network interception | ❌ No | ✅ Yes |
| `connectToBrowser()` | CDP connection | ❌ No | ✅ Yes |
| `setupNetworkInterception()` | Listen for API responses | ❌ No | ✅ Yes (intercept action) |
| `loadSessionCookies()` | Add cookies to context | ❌ No | ✅ Yes (load-session) |
| `navigateToTikTok()` | `page.goto()` | ❌ No | ✅ Yes (navigate) |
| `sampleForYouFeed()` | Scroll + API interception | ✅ **YES** | ❌ **NO** |
| `sampleWatchHistory()` | Navigate + scroll + intercept | ✅ **YES** | ❌ **NO** |
| `testConnection()` | Navigate to test | ❌ No | ✅ Yes |
| `extractUserData()` (static) | Extract from `window.SIGI_STATE` | ✅ **YES** | ❌ **NO** |
| `extractAuthData()` (static) | Navigate + extract user data | ✅ **YES** | ❌ **NO** |

**`page.evaluate()` Usage in BrowserAutomationClient:**

#### Line 182-199: Smart Scrolling Logic
```javascript
await this.page.evaluate(() => {
  const containers = document.querySelectorAll('[data-e2e="recommend-list-item-container"]');
  let currentVisibleIndex = -1;

  for (let j = 0; j < containers.length; j++) {
    const rect = containers[j].getBoundingClientRect();
    const isFullyVisible = rect.top >= 0 && rect.bottom <= window.innerHeight;
    if (isFullyVisible) {
      currentVisibleIndex = j;
      break;
    }
  }

  if (currentVisibleIndex >= 0 && currentVisibleIndex + 1 < containers.length) {
    const nextContainer = containers[currentVisibleIndex + 1];
    nextContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
});
```

**Problem:** Complex DOM traversal, visibility checks, conditional scrolling logic

#### Line 279-335: Extract User Data from JavaScript Globals
```javascript
const domResult = await page.evaluate(() => {
  try {
    const methods = [
      () => {
        const sigiState = (window as any).SIGI_STATE;
        if (sigiState?.UserModule?.currentUser) {
          const user = sigiState.UserModule.currentUser;
          return {
            sec_user_id: user.id,
            username: user.uniqueId,
            nickname: user.nickname,
            uid: user.uid || user.id
          };
        }
        return null;
      },
      () => {
        const universalEl = document.querySelector('#__UNIVERSAL_DATA_FOR_REHYDRATION__');
        if (universalEl) {
          const data = JSON.parse(universalEl.textContent || '{}');
          // ... complex nested object traversal
        }
      }
    ];

    for (const method of methods) {
      try {
        const result = method();
        if (result && (result.sec_user_id || result.username)) {
          return result;
        }
      } catch (e) {
        // Continue to next method
      }
    }
  } catch (error) {
    return null;
  }
});
```

**Problem:**
- Accesses `window.SIGI_STATE` (JavaScript global)
- Parses JSON from script tag `#__UNIVERSAL_DATA_FOR_REHYDRATION__`
- Complex try/catch with fallback strategies
- Conditional logic with multiple extraction methods

---

### 2. ChatGPTAutomationClient

| Method | Operations | Uses `page.evaluate()`? | Can DSL Express? |
|--------|------------|------------------------|------------------|
| `initialize()` | Connect, load cookies | ❌ No | ✅ Yes |
| `navigateToChatGPT()` | Navigate + wait | ❌ No | ✅ Yes |
| `isAuthenticated()` | Check if on login page | ✅ **YES** | ❌ **NO** |
| `startNewConversation()` | Click "New chat" button | ❌ No | ✅ Yes (click) |
| `sendMessage()` | Type + click send + wait for response | ✅ **YES** | ❌ **NO** |
| `extractLatestResponse()` | Extract message from DOM | ✅ **YES** | ❌ **NO** |
| `batchConversation()` | Loop sendMessage | Indirect | ⚠️ Partially |
| `getAllConversations()` | Extract conversation list | ✅ **YES** | ❌ **NO** |
| `extractConversationData()` | Extract full conversation | ✅ **YES** | ❌ **NO** |
| `extractUserData()` (static) | Extract from `__NEXT_DATA__` | ✅ **YES** | ❌ **NO** |
| `extractConversationWithBranches()` | Complex branch navigation | ✅ **YES** | ❌ **NO** |

**`page.evaluate()` Usage in ChatGPTAutomationClient (26 instances!):**

#### Line 126-129: Authentication Check
```javascript
const isLoginPage = await this.page.evaluate(() => {
  return window.location.href.includes('/auth/login') ||
         document.querySelector('button[data-testid="login-button"]') !== null;
});
```

**Problem:** Access to `window.location` and conditional DOM query

#### Line 195-205: Response Detection After Refresh
```javascript
const responseAfterRefresh = await this.page.evaluate(() => {
  const messages = Array.from(document.querySelectorAll('[data-message-author-role="assistant"]'));
  const lastMessage = messages[messages.length - 1];
  const text = lastMessage?.textContent?.trim() || '';
  const isGenerating = document.querySelector('button[aria-label*="Stop"]') !== null;

  return {
    text: text.length > 0 ? text : null,
    isGenerating
  };
});
```

**Problem:** Complex DOM queries, optional chaining, conditional returns

#### Line 482-505: Extract All Conversations from Sidebar
```javascript
const conversations = await this.page.evaluate(() => {
  const chatLinks = Array.from(document.querySelectorAll('a'))
    .filter(el => {
      const href = el.getAttribute('href');
      return href && href.startsWith('/c/');
    })
    .map(el => {
      const href = el.getAttribute('href') || '';
      const id = href.replace('/c/', '');
      return {
        id,
        title: el.textContent?.trim() || 'Untitled',
        url: `https://chatgpt.com${href}`
      };
    });

  // Deduplicate by id
  const seen = new Set();
  return chatLinks.filter(conv => {
    if (seen.has(conv.id)) return false;
    seen.add(conv.id);
    return true;
  });
});
```

**Problem:**
- Array methods (filter, map)
- String manipulation
- Set for deduplication
- Complex data transformation pipeline

#### Line 773-822: Extract User Data from __NEXT_DATA__
```javascript
const userData = await page.evaluate(() => {
  try {
    const methods = [
      () => {
        const nextData = document.querySelector('#__NEXT_DATA__');
        if (nextData) {
          const data = JSON.parse(nextData.textContent || '{}');
          const user = data.props?.pageProps?.user;
          if (user) {
            return {
              email: user.email,
              name: user.name,
              userId: user.id
            };
          }
        }
        return null;
      },
      () => {
        const userStr = localStorage.getItem('user');
        if (userStr) {
          const user = JSON.parse(userStr);
          return { email: user.email, name: user.name, userId: user.id };
        }
        return null;
      }
    ];

    for (const method of methods) {
      try {
        const result = method();
        if (result && (result.email || result.name)) {
          return result;
        }
      } catch (e) {
        // Continue
      }
    }
  } catch (error) {
    return null;
  }
});
```

**Problem:**
- JSON parsing from script tag
- `localStorage` access
- Try/catch fallback strategies
- Complex nested conditionals

---

## Capability Gaps in Hardened DSL

### Gap 1: No Access to JavaScript Globals

**Required for:**
- `window.SIGI_STATE` (TikTok user data)
- `window.__NEXT_DATA__` (ChatGPT user data)
- `window.location` (URL checks)
- `localStorage` / `sessionStorage` (session data)

**Hardened DSL:**
- ❌ No `javascript` action type
- ❌ No access to window/global scope
- ✅ Has `extract-state` for cookies/localStorage, but **cannot parse JSON from extracted data**

### Gap 2: No Complex DOM Traversal

**Required for:**
- Find all elements matching criteria, filter by attribute, map to data structure
- Visibility checks (`getBoundingClientRect()`)
- Conditional element selection
- Deduplication logic

**Hardened DSL:**
- ✅ Has `extract` with `selector`
- ❌ Cannot filter results
- ❌ Cannot transform/map results
- ❌ Cannot check element visibility

### Gap 3: No Conditional DOM Operations

**Required for:**
- "Find visible element and scroll to it"
- "Extract data using method A, fallback to method B if null"
- "Check if element exists, then do X else do Y"

**Hardened DSL:**
- ✅ Has `conditional` action
- ❌ Conditions can only check variables/results, not live DOM state
- ❌ Cannot evaluate "does element X exist?" as condition

### Gap 4: No Data Transformation

**Required for:**
- Parse JSON from extracted text
- Filter array results
- Map/transform extracted data
- Deduplicate results

**Hardened DSL:**
- ✅ Has JMESPath for data transformation
- ❌ **But only works on already-extracted JSON data**
- ❌ Cannot transform DOM text → JSON → filtered results in one action

### Gap 5: No Dynamic Selectors

**Required for:**
- Build selector from variable: ``#item-${itemId}``
- Conditional selector based on page state

**Hardened DSL:**
- ✅ Has variable substitution: `$variableName`
- ⚠️ **Limited to simple string interpolation**
- ❌ Cannot build complex selectors with expressions

---

## Specific Automation Failures

### Example 1: TikTok Smart Scrolling

**Current Implementation:**
```javascript
await this.page.evaluate(() => {
  const containers = document.querySelectorAll('[data-e2e="recommend-list-item-container"]');
  let currentVisibleIndex = -1;

  for (let j = 0; j < containers.length; j++) {
    const rect = containers[j].getBoundingClientRect();
    const isFullyVisible = rect.top >= 0 && rect.bottom <= window.innerHeight;
    if (isFullyVisible) {
      currentVisibleIndex = j;
      break;
    }
  }

  if (currentVisibleIndex >= 0 && currentVisibleIndex + 1 < containers.length) {
    const nextContainer = containers[currentVisibleIndex + 1];
    nextContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
});
```

**Hardened DSL Attempt:**
```json
{
  "id": "scroll-to-next",
  "type": "scroll",
  "params": { "y": 800 }  // ❌ Fixed scroll distance, not intelligent
}
```

**Why it fails:**
- Cannot query all containers
- Cannot check which is visible
- Cannot conditionally scroll to next container
- Cannot use `scrollIntoView()` with specific options

---

### Example 2: Extract User Data with Fallbacks

**Current Implementation:**
```javascript
// Try method 1: window.SIGI_STATE
const sigiState = (window as any).SIGI_STATE;
if (sigiState?.UserModule?.currentUser) {
  return sigiState.UserModule.currentUser;
}

// Fallback method 2: __UNIVERSAL_DATA_FOR_REHYDRATION__
const universalEl = document.querySelector('#__UNIVERSAL_DATA_FOR_REHYDRATION__');
if (universalEl) {
  const data = JSON.parse(universalEl.textContent || '{}');
  // ... nested traversal
}
```

**Hardened DSL Attempt:**
```json
{
  "id": "extract-user",
  "type": "extract",
  "selector": "#__UNIVERSAL_DATA_FOR_REHYDRATION__",
  "params": {
    "type": "text"
    // ❌ Now what? Cannot parse JSON, cannot access window.SIGI_STATE
  }
}
```

**Why it fails:**
- Cannot access `window.SIGI_STATE` at all
- Can extract text from script tag, but cannot JSON.parse it
- Cannot implement fallback logic
- Cannot do nested object traversal even if JSON was parsed

---

### Example 3: Wait for ChatGPT Response

**Current Implementation:**
```javascript
// Count messages before sending
const messageCountBefore = await this.page.evaluate(() => {
  return document.querySelectorAll('[data-message-author-role="assistant"]').length;
});

// Send message...

// Wait for new message to appear
while (attempts < maxWaitSeconds && !newMessageAppeared) {
  const messageCountNow = await this.page.evaluate(() => {
    return document.querySelectorAll('[data-message-author-role="assistant"]').length;
  });

  if (messageCountNow > messageCountBefore) {
    // Check if still generating
    const isGenerating = await this.page.evaluate(() => {
      return document.querySelector('button[aria-label*="Stop"]') !== null;
    });

    if (!isGenerating) {
      newMessageAppeared = true;
      break;
    }
  }
}
```

**Hardened DSL Attempt:**
```json
{
  "id": "wait-for-response",
  "type": "wait-selector",
  "selector": "[data-message-author-role='assistant']",
  "params": { "state": "visible" }
  // ❌ Cannot count elements before/after
  // ❌ Cannot check if "Stop" button is gone
  // ❌ Cannot implement polling loop with conditional exit
}
```

**Why it fails:**
- Cannot count elements
- Cannot poll and compare values
- Cannot check for absence of element
- Cannot implement complex waiting logic

---

## Proposed Solutions

### Option 1: Add Restricted `evaluate` Action (Sandboxed)

Allow limited JavaScript execution with strict sandboxing:

```json
{
  "id": "extract-user",
  "type": "evaluate",
  "params": {
    "script": "return window.SIGI_STATE?.UserModule?.currentUser",
    "sandbox": {
      "allowedGlobals": ["window.SIGI_STATE", "window.__NEXT_DATA__"],
      "allowedAPIs": ["JSON.parse", "Array.from", "document.querySelector"],
      "timeout": 5000,
      "maxDepth": 5  // Prevent deep recursion
    }
  }
}
```

**Security via AST Analysis:**
```typescript
function validateEvaluateScript(script: string, sandbox: SandboxConfig): boolean {
  const ast = parse(script)

  // Walk AST and check:
  // 1. Only accesses allowed globals
  // 2. No function definitions
  // 3. No loops (or limited iterations)
  // 4. No network APIs (fetch, XMLHttpRequest)
  // 5. No file APIs
  // 6. Only allowed built-in methods

  return isValid
}
```

**Pros:**
- ✅ Can implement all current automations
- ✅ AST validation can enforce security policies
- ✅ Fine-grained allowlist per workflow

**Cons:**
- ⚠️ Still allows code execution (but limited scope)
- ⚠️ AST validation is complex
- ⚠️ May have bypass vulnerabilities

---

### Option 2: Add Specialized High-Level Actions

Add action types that encapsulate common patterns:

```typescript
// New action types
export type ActionType =
  | ... existing types ...
  | 'extract-from-global'     // Extract from window.X
  | 'extract-json-script'     // Extract + parse JSON from script tag
  | 'scroll-to-visible'       // Smart scroll like TikTok
  | 'wait-for-count-change'   // Wait for element count to change
  | 'filter-elements'         // Filter elements by attribute
  | 'map-elements'            // Map elements to data structure
```

**Example Usage:**
```json
{
  "id": "extract-user",
  "type": "extract-from-global",
  "params": {
    "globalPath": "window.SIGI_STATE.UserModule.currentUser",
    "fallback": {
      "type": "extract-json-script",
      "selector": "#__UNIVERSAL_DATA_FOR_REHYDRATION__",
      "jsonPath": "$..__DEFAULT_SCOPE__..userInfo.user"
    }
  }
}
```

**Pros:**
- ✅ No arbitrary code execution
- ✅ Security via whitelisted operations
- ✅ Easy to validate and audit

**Cons:**
- ❌ Limited to predefined patterns
- ❌ May need many specialized actions
- ❌ Less flexible than evaluate

---

### Option 3: Hybrid Approach

Use **Option 2** for common patterns, **Option 1** for edge cases:

```json
{
  "version": "1.0",
  "capabilities": {
    "allowedDomains": ["tiktok.com"],
    "allowedActionTypes": [
      "navigate", "click", "wait",
      "extract-from-global",  // ✅ Specialized
      "scroll-to-visible"     // ✅ Specialized
    ],
    "evaluatePolicy": {
      "allowed": true,
      "maxScripts": 2,  // Limit to 2 evaluate actions per workflow
      "allowedGlobals": ["window.SIGI_STATE"],
      "allowedAPIs": ["JSON.parse", "Array.from"],
      "prohibitedAPIs": ["fetch", "XMLHttpRequest", "eval", "Function"]
    }
  }
}
```

**Pros:**
- ✅ Best of both worlds
- ✅ Common patterns are safe by default
- ✅ Escape hatch for complex cases with strict limits

**Cons:**
- ⚠️ More complex to implement
- ⚠️ Still has some code execution risk

---

## Recommendation

**For this codebase, I recommend Option 3 (Hybrid Approach):**

### Phase 1: Add Specialized Actions (Immediate)

Implement high-level actions for the most common patterns:

1. **`extract-from-global`** - Extract from `window.X` with path traversal
2. **`extract-json-script`** - Extract JSON from script tag and query with JSONPath
3. **`scroll-to-visible`** - Intelligent scrolling (find visible, scroll to next)
4. **`wait-for-count-change`** - Wait for element count to change
5. **`extract-with-fallback`** - Try multiple extraction methods

**Coverage:** This would handle ~80% of current automation patterns.

### Phase 2: Add Restricted `evaluate` (For Edge Cases)

Add sandboxed JavaScript evaluation with:
- AST-based validation
- Strict allowlist of globals/APIs
- Per-workflow quota (max 2-3 evaluate actions)
- Timeout enforcement
- Complexity limits (max AST depth, no recursion)

**Coverage:** Handles remaining 20% of complex cases.

### Phase 3: Migrate and Deprecate

1. Migrate existing automations to use specialized actions where possible
2. Use `evaluate` only for truly custom logic
3. Document security trade-offs
4. Audit all `evaluate` usage in production

---

## Updated Hardened DSL Specification

### New Action Types

```typescript
export type ActionType =
  | ... existing types ...

  // Specialized extraction
  | 'extract-from-global'     // Extract from window.X
  | 'extract-json-script'     // Extract + parse JSON from script tag
  | 'extract-with-fallback'   // Try multiple extraction methods

  // Advanced interaction
  | 'scroll-to-visible'       // Smart scroll to next visible element
  | 'wait-for-count-change'   // Wait for element count to change
  | 'wait-for-condition'      // Wait for custom DOM condition

  // Data transformation
  | 'filter-results'          // Filter extracted data
  | 'map-results'             // Transform extracted data

  // Sandboxed evaluation (restricted)
  | 'evaluate'                // Execute sandboxed JavaScript
```

### Action Schemas

#### `extract-from-global`
```json
{
  "type": "extract-from-global",
  "params": {
    "path": "window.SIGI_STATE.UserModule.currentUser",
    "default": null,
    "transform": {
      "type": "jmespath",
      "query": "{id: id, username: uniqueId}"
    }
  }
}
```

#### `extract-json-script`
```json
{
  "type": "extract-json-script",
  "selector": "#__NEXT_DATA__",
  "params": {
    "jsonPath": "$.props.pageProps.user",
    "default": {}
  }
}
```

#### `scroll-to-visible`
```json
{
  "type": "scroll-to-visible",
  "selector": "[data-e2e='recommend-list-item-container']",
  "params": {
    "direction": "next",
    "behavior": "smooth"
  }
}
```

#### `evaluate` (Sandboxed)
```json
{
  "type": "evaluate",
  "params": {
    "script": "return Array.from(document.querySelectorAll('a')).filter(el => el.href.startsWith('/c/')).map(el => ({id: el.href.replace('/c/', ''), title: el.textContent}))",
    "sandbox": {
      "allowedGlobals": ["document", "Array", "window.location"],
      "allowedMethods": ["querySelectorAll", "getAttribute", "filter", "map"],
      "timeout": 5000,
      "maxComplexity": 100
    }
  }
}
```

---

## Implementation Checklist

- [ ] Implement `extract-from-global` action
- [ ] Implement `extract-json-script` action
- [ ] Implement `scroll-to-visible` action
- [ ] Implement `wait-for-count-change` action
- [ ] Design sandboxed `evaluate` security model
- [ ] Implement AST validator for `evaluate` scripts
- [ ] Add complexity metrics to AST analysis
- [ ] Create migration guide for existing automations
- [ ] Add workflow linter to detect unsafe patterns
- [ ] Update hardened DSL specification document

---

## Conclusion

**The hardened DSL as originally specified CANNOT express all existing automations.**

However, with the addition of:
1. **Specialized high-level actions** (80% coverage, zero code execution)
2. **Sandboxed `evaluate` action** (20% coverage, restricted code execution)

We can achieve **100% automation coverage** while maintaining strong security:

- ✅ No arbitrary code execution in common cases
- ✅ AST-validated code execution for edge cases
- ✅ Per-workflow quotas and limits
- ✅ Capability-based security model preserved
- ✅ Full auditability maintained

This hybrid approach balances **security** (goal of hardened DSL) with **expressiveness** (requirement for real automation).

---

**Next Steps:**
1. Update `/docs/cdp_hardened_dsl.md` with new action types
2. Implement specialized actions in `HardenedActionGraph`
3. Design and implement sandboxed `evaluate` validator
4. Migrate existing automations to new DSL

**Document Status:** ⚠️ Specification requires updates before implementation
