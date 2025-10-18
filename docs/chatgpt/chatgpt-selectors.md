# ChatGPT Automation

This document contains the verified selectors for automating ChatGPT interactions, discovered through Neko browser inspection via Playwright CDP.

## Discovery Process

Using the Neko browser viewer (http://localhost:8080) and Playwright's CDP connection, I inspected the live ChatGPT page to find the actual DOM elements.

## Login Flow

ChatGPT uses OpenAI's centralized auth at `https://auth.openai.com/log-in-or-create-account`

### Login Options:
1. **OAuth/SSO** - Continue with Google, Apple, Microsoft, Phone
2. **Email + Password** - Traditional login flow

### Recommended Approach:
**Manual login via Neko browser** - Most reliable method:
1. Navigate to chatgpt.com
2. User manually logs in via http://localhost:8080
3. Extract session cookies after successful login
4. Save cookies for future automation

This avoids OAuth complexity and MFA challenges.

## Verified Selectors

### Main Page Login Button
```typescript
// Desktop login button
button[data-testid="login-button"]
// Mobile login button
button[data-testid="mobile-login-button"]

// Text content: "Log in"
// Classes: btn relative btn-primary
```

### Main Input Area
**Important:** ChatGPT uses a ProseMirror contenteditable div, NOT a textarea!

```typescript
// The input element
div#prompt-textarea

// Alternative selectors
div.ProseMirror
[contenteditable="true"]#prompt-textarea
```

**How to type:**
```typescript
await page.click('div#prompt-textarea');
await page.keyboard.type('Your message here');
```

**Don't use:**
- `textarea#prompt-textarea` - This exists in DOM but is NOT visible
- `.fill()` method - Won't work reliably with contenteditable
- `textarea[placeholder*="Message"]` - Wrong element

### Send Button
```typescript
button[data-testid="send-button"]

// Additional attributes:
// aria-label: "Send prompt"
// Has SVG icon (up arrow in circle)
// Only enabled when input has text
```

### Response Area
```typescript
// Assistant message containers
[data-message-author-role="assistant"]
.agent-turn

// To get the latest response:
const messages = document.querySelectorAll('[data-message-author-role="assistant"]');
const latestResponse = messages[messages.length - 1].textContent;
```

### Login Page Selectors (auth.openai.com)
```typescript
// Email input
input[name="email"]

// Continue button (after entering email) - IMPORTANT: Use type="submit" to avoid OAuth buttons!
button[type="submit"]:has-text("Continue")
// DON'T USE: button:has-text("Continue") - This will match OAuth buttons first!

// Password input (on /log-in/password page)
input[name="current-password"]
input[type="password"]

// Submit button (after password)
button[type="submit"]

// OAuth buttons (if you want to click these instead)
button:has-text("Continue with Google")
button:has-text("Continue with Apple")
button:has-text("Continue with Microsoft")
button:has-text("Continue with phone")
```

**Complete Email/Password Login Flow:**
```typescript
// 1. Go to login page
await page.click('button[data-testid="login-button"]');

// 2. Enter email
await page.fill('input[name="email"]', email);

// 3. Click Continue (submit button, not OAuth!)
await page.click('button[type="submit"]:has-text("Continue")');

// 4. Enter password
await page.fill('input[name="current-password"]', password);

// 5. Submit
await page.click('button[type="submit"]');

// 6. Wait for redirect to chatgpt.com
await page.waitForURL('https://chatgpt.com/');
```

### Authentication Check
```typescript
// Logged out: URL contains /auth/ or login button exists
window.location.href.includes('/auth/')
document.querySelector('button[data-testid="login-button"]') !== null

// Logged in: Can access div#prompt-textarea
document.querySelector('div#prompt-textarea') !== null

// Alternative: Check for auth cookies
document.cookie.includes('__Secure-next-auth.session-token')
```

## Complete Flow Example

```typescript
const { chromium } = require('playwright');

const browser = await chromium.connectOverCDP('http://localhost:9223');
const page = browser.contexts()[0].pages()[0];

// Navigate
await page.goto('https://chatgpt.com/');

// Check if logged in
const isLoggedIn = await page.evaluate(() => {
  return !window.location.href.includes('/auth/') &&
         document.querySelector('button[data-testid="login-button"]') === null;
});

if (isLoggedIn) {
  // Type message
  await page.click('div#prompt-textarea');
  await page.keyboard.type('Hello, ChatGPT!');

  // Send
  await page.click('button[data-testid="send-button"]');

  // Wait for response (button becomes enabled again)
  await page.waitForFunction(() => {
    const btn = document.querySelector('button[data-testid="send-button"]');
    return btn && !btn.disabled;
  });

  // Extract response
  const response = await page.evaluate(() => {
    const messages = document.querySelectorAll('[data-message-author-role="assistant"]');
    return messages[messages.length - 1]?.textContent || '';
  });

  console.log('Response:', response);
}
```

## Common Issues

### Issue: "Element not visible"
**Cause:** Trying to use `textarea#prompt-textarea` instead of `div#prompt-textarea`
**Solution:** Use `div#prompt-textarea` (the ProseMirror editor)

### Issue: "Fill action failed"
**Cause:** Using `.fill()` on contenteditable div
**Solution:** Use `page.click()` then `page.keyboard.type()`

### Issue: "Cannot find send button"
**Cause:** Button only appears after typing text
**Solution:** Type message first, then look for send button

### Issue: "Response detection unreliable"
**Cause:** Checking for response too early
**Solution:** Wait for send button to become enabled again (indicates response complete)

## Screenshots

See inspection output in `/output/`:
- `chatgpt-screenshot.png` - Initial page state
- `chatgpt-typed.png` - After typing a message (shows send button)

## Inspection Scripts

Located in project root:
- `inspect-chatgpt.js` - Full page analysis
- `inspect-chatgpt-input.js` - Input element analysis
- `test-chatgpt-typing.js` - Test typing and send button
- `screenshot-chatgpt.js` - Take page screenshots

Run with: `node <script-name>.js`
