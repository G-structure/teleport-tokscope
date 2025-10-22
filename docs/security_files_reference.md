# Security Patterns Reference Guide

**A quick lookup for security-relevant files and their patterns**

---

## Key Security Files

### 1. Session & Encryption Management
| File | Pattern | Status | Issue |
|------|---------|--------|-------|
| `tokscope-enclave/server.ts:142-210` | SessionManager class | ✅ Implemented | In-memory only |
| `tokscope-enclave/server.ts:239-267` | Encryption functions | ✅ Implemented | Uses deprecated crypto |
| `tokscope-enclave/server.ts:52-106` | AuthSessionManager | ✅ Implemented | No CSRF tokens |

**Location:** `/Users/wikigen/Projects/flashbotsx/teleport-tokscope/tokscope-enclave/server.ts`

---

### 2. Module Verification & Validation
| File | Pattern | Status | Issue |
|------|---------|--------|-------|
| `lib/verifier.ts:14-61` | ModuleAnalysis interface | ✅ Implemented | Incomplete AST analysis |
| `lib/verifier.ts:63-73` | analyzeCryptoUsage() | ✅ Implemented | Missing dangerous pattern detection |
| `lib/enclave-module-loader.ts:99-139` | validateModule() | ✅ Implemented | No signature verification |

**Location:** `/Users/wikigen/Projects/flashbotsx/teleport-tokscope/lib/verifier.ts`

---

### 3. Browser Container Management
| File | Pattern | Status | Issue |
|------|---------|--------|-------|
| `tokscope-enclave/browser-manager.ts:47-150` | Container creation | ✅ Implemented | Missing resource limits |
| `tokscope-enclave/browser-manager.ts:200-220` | Cleanup interval | ✅ Implemented | No memory monitoring |

**Location:** `/Users/wikigen/Projects/flashbotsx/teleport-tokscope/tokscope-enclave/browser-manager.ts`

---

### 4. API Input Validation
| File | Pattern | Status | Issue |
|------|---------|--------|-------|
| `chatgpt-openai-server.js:130-149` | Basic validation | ✅ Partial | Not applied to all endpoints |
| `tokscope-enclave/server.ts:269-296` | /upload-session | ❌ Missing | No encryptedSession validation |
| `tokscope-enclave/server.ts:534-575` | /sample/:sessionId | ❌ Missing | No count bounds checking |

**Location:** `/Users/wikigen/Projects/flashbotsx/teleport-tokscope/tokscope-enclave/server.ts`

---

### 5. Network Interception & Data Handling
| File | Pattern | Status | Issue |
|------|---------|--------|-------|
| `lib/tiktok-automation-client.ts:79-136` | Network interception | ✅ Implemented | No HTTPS validation |
| `workbench-tools/network-interceptor.js` | Debug interceptor | ✅ Implemented | No filtering |

**Location:** `/Users/wikigen/Projects/flashbotsx/teleport-tokscope/lib/tiktok-automation-client.ts`

---

### 6. Error Handling
| File | Pattern | Status | Issue |
|------|---------|--------|-------|
| `tokscope-enclave/server.ts:269-296` | Error responses | ✅ Partial | Exposes error details |
| `chatgpt-openai-server.js:120-150` | Error validation | ✅ Partial | Inconsistent |

**Location:** Multiple files, see above

---

## Security Patterns by Category

### Authentication Patterns
```
GOOD:
- crypto.randomUUID() for session IDs (server.ts:156)
- Session ID format: UUID (36 chars)

MISSING:
- No API key validation
- No JWT/Bearer token support
- No CORS middleware
- No CSRF tokens
```

### Input Validation Patterns
```
GOOD:
- Array type checking (chatgpt-openai-server.js:130)
- Module whitelist (enclave-module-loader.ts:15-16)

MISSING:
- No max length validation on strings
- No bounds checking on numbers
- No URI/URL validation
- No content-type validation
```

### Encryption Patterns
```
GOOD:
- Random IV generation (server.ts:241)
- 256-bit keys (server.ts:230, 235)

DANGEROUS:
- createCipher() instead of createCipheriv() (server.ts:242)
- CBC mode without HMAC (server.ts:242)
- Mismatch: encrypt with CBC, decrypt with GCM
```

### Rate Limiting Patterns
```
MISSING:
- No express-rate-limit middleware
- No per-session request limits
- No per-IP request limits
- No quota enforcement
```

### Audit Logging Patterns
```
GOOD:
- Timestamp logging (server.ts:284)

MISSING:
- No structured JSON logs
- No audit trail persistence
- No user action tracking
- No security event classification
```

---

## Attack Vectors vs. Current Protections

| Attack Vector | Scenario | Protected? | Mitigation |
|---------------|----------|-----------|-----------|
| **Session Hijacking** | Guess valid sessionId | ❌ NO | Need auth middleware |
| **Brute Force Auth** | Repeatedly call /auth/start | ❌ NO | Need rate limiting |
| **Resource Exhaustion** | POST count=999999999 | ❌ NO | Need bounds checking |
| **Crypto Bypass** | Manipulate IV/ciphertext | ⚠️ WEAK | Fix GCM implementation |
| **Module Injection** | Load malicious module | ⚠️ WEAK | Need signature verification |
| **Info Disclosure** | Read error messages | ❌ NO | Need error sanitization |
| **DoS via Containers** | Create 1000 containers | ❌ NO | Need quotas + limits |
| **Code Injection** | Inject via page.evaluate | ❌ NO | Need hardened DSL |

---

## Configuration & Constants

### Session Timeouts
```typescript
// server.ts:36-40, 147
session_timeout_ms: 3600000        // 1 hour (in-memory)
AUTH_TIMEOUT_MS: 120000            // 2 minutes (auth session)

// browser-manager.ts:24-26
container_idle_timeout_ms: 600000  // 10 minutes
```

### Crypto Settings
```typescript
// server.ts:230, 235
ALGORITHM: 'aes-256-gcm'           // Intended (GCM)
ACTUAL_ALGO: 'aes-256-cbc'         // Used (CBC) ← MISMATCH
KEY_SIZE: 32 bytes (256 bits)
IV_SIZE: 16 bytes
```

### Module Whitelist
```typescript
// enclave-module-loader.ts:15-16
maxRequiredModules: ['crypto']
allowedCryptoUsage: 'builtin-only'
allowExternalAccess: false
```

---

## Recommendations by File

### HIGH PRIORITY

**`tokscope-enclave/server.ts`**
- [ ] Line 242: Fix createCipher() → createCipheriv()
- [ ] Line 255: Fix createDecipheriv() algorithm mismatch
- [ ] Add input validation middleware before all routes
- [ ] Add rate limiting for /auth/start and /sample endpoints
- [ ] Add structured error logging
- [ ] Add CORS headers

**`lib/verifier.ts`**
- [ ] Add detection for Function constructor
- [ ] Add detection for eval() patterns
- [ ] Add detection for Object.defineProperty
- [ ] Add detection for Reflect API abuse

**`tokscope-enclave/browser-manager.ts`**
- [ ] Add --memory limit to docker run
- [ ] Add --cpus limit to docker run
- [ ] Add --cap-drop ALL for security
- [ ] Add --security-opt no-new-privileges

### MEDIUM PRIORITY

**`chatgpt-openai-server.js`**
- [ ] Extend validation to all endpoints
- [ ] Add request size limit
- [ ] Add authentication middleware

**`lib/enclave-module-loader.ts`**
- [ ] Add cryptographic signature verification
- [ ] Add module version management
- [ ] Fix temp file cleanup race condition

---

## File Locations Summary

```
Security-Critical Files:
  tokscope-enclave/
    ├── server.ts                    (Session management, encryption, API endpoints)
    └── browser-manager.ts           (Container management)
  
  lib/
    ├── verifier.ts                  (Module verification)
    ├── enclave-module-loader.ts     (Module loading)
    ├── tiktok-automation-client.ts (Network interception)
    └── web-api-client.ts            (API requests)
  
  Entry Points:
    ├── tokscope.js                  (CLI - uses TikTokAutomationClient)
    ├── chatgptscope.js              (CLI - uses ChatGPTAutomationClient)
    └── chatgpt-openai-server.js     (API server - validation example)
```

---

## Testing Security Improvements

### Phase 1 Tests (Critical)
```javascript
// Test: Input validation
POST /load-session
{ "encryptedSession": "x".repeat(1000000) } // Should reject oversized

// Test: Session bounds
POST /sample/session-abc
{ "count": 1000000 } // Should reject out of bounds

// Test: Rate limiting
for(let i=0; i<20; i++) POST /auth/start/sess1 // Should 429 after 5

// Test: Auth check
GET /sessions [no auth header] // Should 401
```

### Phase 2 Tests (High)
```javascript
// Test: Encryption fix
POST /upload-session + POST /load-session // Should round-trip correctly

// Test: Module verification
POST /modules/sample (malicious module) // Should reject

// Test: Error sanitization
POST /sample/nonexistent // Should not reveal paths
```

---

