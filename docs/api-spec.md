# Xordi Enclave API Specification

## Endpoints

### Authentication

#### TikTok Authentication

**POST /tiktok/auth/start/:sessionId** ✨ *Preferred*

Start TikTok QR code authentication flow (new namespaced endpoint).

```json
Request: {}
Response: {
  "authSessionId": "uuid",
  "status": "awaiting_scan"
}
```

**POST /auth/start/:sessionId** ⚠️ *Legacy - Deprecated*

Start TikTok QR code authentication flow (backward compatible endpoint).

```json
Request: {}
Response: {
  "authSessionId": "uuid",
  "status": "awaiting_scan"
}
```

**Note**: The `/auth/start` endpoint is maintained for backward compatibility but will be deprecated in favor of the namespaced `/tiktok/auth/start` endpoint. New integrations should use the namespaced endpoints.

#### ChatGPT Authentication

**POST /chatgpt/auth/start/:sessionId**

Start ChatGPT manual login authentication flow.

```json
Request: {}
Response: {
  "authSessionId": "uuid",
  "status": "awaiting_scan",
  "message": "Navigate to the browser viewer to complete login"
}
```

#### Authentication Polling (Both Services)

**GET /auth/poll/:authSessionId**

Poll for authentication completion. Works for both TikTok and ChatGPT auth flows.

```json
Response (pending): {
  "status": "awaiting_scan",
  "qrCodeData": "data:image/png;base64,..."  // Only for TikTok
}

Response (complete): {
  "status": "complete",
  "sessionData": SessionData  // Structure depends on service type
}

Response (failed): {
  "status": "failed"
}
```

**Note**: The `qrCodeData` field is only returned for TikTok authentication (QR code based). ChatGPT authentication uses manual browser login, so no QR code is provided.

### Session Management

**POST /load-session**
```json
Request: {
  "sessionData": SessionData
}
Response: {
  "sessionId": "string",
  "status": "loaded"
}
```

**GET /sessions**
```json
Response: {
  "count": number,
  "sessions": [
    { "id": "truncated", "fullId": "full_sec_user_id" }
  ]
}
```

### Sampling - Playwright (Browser Automation)

**POST /playwright/foryoupage/sample/:sessionId**
```json
Request: {
  "count": number
}
Response: {
  "success": boolean,
  "videos": Video[],
  "method": "browser_automation",
  "sampled_at": "ISO8601"
}
```

**POST /playwright/watchhistory/sample/:sessionId**
```json
Request: {
  "count": number
}
Response: {
  "success": boolean,
  "videos": Video[],
  "method": "browser_automation",
  "sampled_at": "ISO8601"
}
```

### Sampling - Module (API Calls)

**POST /modules/foryoupage/sample/:sessionId**
```json
Request: {
  "count": number,
  "module_type": "web" | "mobile",
  "proxy"?: {
    "type": "socks5",
    "host": "string",
    "port": number,
    "username"?: "string",
    "password"?: "string"
  }
}
Response: {
  "success": boolean,
  "raw": any,  // Raw TikTok API response (no transformation in enclave)
  "statusCode": number
}
```

**Note**: The enclave returns the **raw API response** to keep the TCB minimal. Clients should transform the response outside the enclave. The raw response for For You Page contains `itemList[]` array. See `enclave-examples/response-transformers.js` for transformation examples.

**POST /modules/watchhistory/sample/:sessionId**
```json
Request: {
  "count": number,
  "module_type": "web" | "mobile",
  "proxy"?: {
    "type": "socks5",
    "host": "string",
    "port": number,
    "username"?: "string",
    "password"?: "string"
  }
}
Response: {
  "success": boolean,
  "raw": any,  // Raw TikTok API response (no transformation in enclave)
  "statusCode": number
}
```

**Note**: The enclave returns the **raw API response** to keep the TCB minimal. Clients should transform the response outside the enclave. The raw response for Watch History contains `aweme_list[]` array. See `enclave-examples/response-transformers.js` for transformation examples.

### Browser Container Management

**POST /containers/create**
```json
Request: {
  "proxy"?: {
    "type": "socks5",
    "host": "string",
    "port": number,
    "username"?: "string",
    "password"?: "string"
  }
}
Response: {
  "containerId": "string",
  "ip": "string",
  "cdpUrl": "string",
  "status": "available"
}
```

**DELETE /containers/:containerId**
```json
Response: {
  "success": boolean
}
```

**GET /containers**
```json
Response: {
  "total": number,
  "available": number,
  "assigned": number,
  "containers": [
    {
      "containerId": "string",
      "ip": "string",
      "status": "available" | "assigned",
      "sessionId": "string" | null,
      "createdAt": number,
      "lastUsed": number
    }
  ]
}
```

### System

**GET /health**
```json
Response: {
  "status": "healthy" | "degraded",
  "system": "healthy" | "degraded",
  "sessions": number,
  "activeSessions": number,
  "maxSessions": number,
  "uptime": number,
  "dstack": boolean,
  "encryption": boolean,
  "browserContainers": {
    "total": number,
    "available": number,
    "assigned": number
  },
  "modules": {
    "web": boolean,
    "mobile": boolean
  }
}
```

## Data Types

**SessionData**

SessionData uses a **unified schema** with common fields across all services, plus service-specific fields for backward compatibility.

### Unified Schema Structure
```typescript
{
  service?: "tiktok" | "chatgpt";  // Service identifier
  user: {
    // Universal fields (present in all services)
    userId: string;         // Unique user identifier
    identifier?: string;    // Alternative identifier (username or email)
    displayName?: string;   // Display name

    // Service-specific fields (for backward compatibility)
    // TikTok: sec_user_id, username, nickname, uid
    // ChatGPT: email, name
    ...serviceSpecificFields
  };
  cookies: Array<Cookie>;
  tokens?: any;
  timestamp?: string;
  metadata?: any;
}
```

### TikTok SessionData
```typescript
{
  service: "tiktok";
  user: {
    // Universal fields (auto-populated)
    userId: string;         // Maps to sec_user_id
    identifier: string;     // Maps to username
    displayName: string;    // Maps to nickname

    // TikTok-specific fields
    sec_user_id: string;
    username: string;
    nickname: string;
    uid: string;
  };
  cookies: Array<Cookie>;
  tokens: {
    device_id: string;
    install_id: string;
    sessionid: string;
    msToken: string;
  };
  device_id?: string;
  timestamp?: string;
  metadata?: any;
}
```

### ChatGPT SessionData
```typescript
{
  service: "chatgpt";
  user: {
    // Universal fields (auto-populated)
    userId: string;         // Maps to email or userId
    identifier: string;     // Maps to email
    displayName?: string;   // Maps to name

    // ChatGPT-specific fields
    email: string;
    name?: string;
  };
  cookies: Array<Cookie>;
  tokens?: any;
  timestamp?: string;
  metadata?: any;
}
```

### Cookie Type
```typescript
{
  name: string;
  value: string;
  domain?: string;
  path?: string;
  expires?: number;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "Strict" | "Lax" | "None";
}
```

### Unified Session Management

The enclave's SessionManager uses the **universal `userId` field** for all services:

**Session Key Priority:**
1. **First**: `user.userId` (universal field - preferred)
2. **Fallback for TikTok**: `user.sec_user_id`
3. **Fallback for ChatGPT**: `user.email` or `user.identifier`
4. **Last resort**: Generate random UUID

**Benefits:**
- Service-agnostic session management
- Consistent API for all services
- Backward compatible with existing sessions
- Easy to add new services

**Video**
```typescript
{
  id: string;
  description: string;
  author: string;
  url: string;
  method: string;
}
```

## Error Responses

All endpoints return HTTP status codes:
- 200: Success
- 400: Bad request
- 404: Not found
- 410: Endpoint deprecated
- 500: Internal server error

Error response body:
```json
{
  "error": "string"
}
```

## Proxy Configuration

**Per-container proxy (browser automation):**
- Set at container creation time via `/containers/create`
- All browser requests from that container use the configured proxy
- Proxy is applied via Chromium launch args

**Per-request proxy (module API calls):**
- Specified in each `/modules/*/sample/:sessionId` request
- Overrides default `SOCKS_PROXY`/`HTTPS_PROXY` environment variables
- Proxy is applied via axios/SocksProxyAgent

## Multi-Service Support

The enclave supports multiple services (TikTok and ChatGPT) with isolated session management:

### Service Identification
- Sessions include a `service` field: `"tiktok"` or `"chatgpt"`
- The SessionManager uses the universal `userId` field for all services
- Falls back to service-specific fields if `userId` is not populated

### Authentication Endpoints

**Namespaced Endpoints (Preferred):**
- **TikTok**: `/tiktok/auth/start/:sessionId`
- **ChatGPT**: `/chatgpt/auth/start/:sessionId`

**Legacy Endpoints (Backward Compatible):**
- **TikTok**: `/auth/start/:sessionId` (maps to TikTok, will be deprecated)

### Authentication Flows
- **TikTok**: QR code based
  - Endpoints: `/tiktok/auth/start/:sessionId` or `/auth/start/:sessionId` (legacy)
  - 2-minute timeout
  - Returns QR code in poll response
  - User scans with mobile app

- **ChatGPT**: Manual browser login
  - Endpoint: `/chatgpt/auth/start/:sessionId`
  - 5-minute timeout
  - No QR code provided
  - User logs in via browser viewer

### Session Storage
- Multiple concurrent users per service
- Sessions isolated by service + user identifier
- Automatic cleanup after 1 hour of inactivity
- In-memory storage (TEE mode) or file-based (CLI mode)

## TODO

**Not yet implemented or exercised:**
- Container management endpoints (`/containers/create`, `/containers/:containerId`, `/containers`)
- Module-based sampling endpoints (`/modules/foryoupage/sample/:sessionId` and `/modules/watchhistory/sample/:sessionId`)
- Module loading system (gist-based proprietary modules)
- Manual session loading UI in dashboard (currently only happens automatically after auth)
- Dashboard UI for browser container management
- ChatGPT-specific sampling endpoints (conversation export, message sending, etc.)