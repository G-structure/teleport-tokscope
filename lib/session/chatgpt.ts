/**
 * ChatGPT Session Management Module
 *
 * Handles ChatGPT session lifecycle:
 * - Session file management (save/load)
 * - Email/password authentication flow
 * - Manual browser authentication
 * - Login state detection
 * - Auth data extraction
 * - Multi-session support (enclave mode)
 * - TEE encryption support
 *
 * Supports two modes:
 * 1. **File-based sessions** (CLI mode) - Sessions saved to disk as JSON files
 * 2. **In-memory sessions** (Enclave mode) - Sessions encrypted and stored in RAM
 */

import * as fs from 'fs/promises';
import * as path from 'path';

const ChatGPTAutomationClient = require('../chatgpt-automation-client');

export interface ChatGPTUser {
  // Universal fields (populated from ChatGPT data)
  userId?: string;        // Maps to userId or email
  identifier?: string;    // Maps to email
  displayName?: string;   // Maps to name

  // ChatGPT-specific fields (for service-specific needs)
  email?: string;
  name?: string;
}

export interface Cookie {
  name: string;
  value: string;
  domain?: string;
  path?: string;
  expires?: number;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: 'Strict' | 'Lax' | 'None';
}

export interface ChatGPTSessionData {
  user?: ChatGPTUser;
  cookies?: Cookie[];
  tokens?: any;
  metadata?: any;
  timestamp?: string;
  service?: 'chatgpt';  // Service identifier for multi-service enclave
}

/**
 * Encrypted session data (for enclave mode)
 */
export interface EncryptedSessionData {
  encrypted: string;
  iv: string;
  authTag: string;
  userId?: string;  // AAD for GCM encryption
}

/**
 * Find the most recent ChatGPT session file
 * @param outputDir - Directory containing session files (default: ./output)
 * @returns Path to most recent session file, or null if none found
 */
export async function findRecentSession(outputDir: string = path.join(process.cwd(), 'output')): Promise<string | null> {
  try {
    const files = await fs.readdir(outputDir);
    const sessionFiles = files
      .filter(f => f.startsWith('chatgpt-auth-') && f.endsWith('.json'))
      .map(f => ({ name: f, path: path.join(outputDir, f) }))
      .sort((a, b) => b.name.localeCompare(a.name)); // Sort by filename (newest first)

    return sessionFiles.length > 0 ? sessionFiles[0].path : null;
  } catch (error) {
    return null;
  }
}

/**
 * Load ChatGPT session data from file
 * @param sessionPath - Path to session file (if not provided, loads most recent)
 * @param outputDir - Directory containing session files
 * @returns Session data, or null if not found
 */
export async function loadSession(
  sessionPath?: string,
  outputDir: string = path.join(process.cwd(), 'output')
): Promise<ChatGPTSessionData | null> {
  try {
    const filePath = sessionPath || await findRecentSession(outputDir);
    if (!filePath) {
      return null;
    }

    const content = await fs.readFile(filePath, 'utf8');
    return JSON.parse(content);
  } catch (error) {
    return null;
  }
}

/**
 * Save ChatGPT session data to file
 * @param sessionData - Session data to save
 * @param outputDir - Directory to save session file
 * @returns Path to saved session file
 */
export async function saveSession(
  sessionData: ChatGPTSessionData,
  outputDir: string = path.join(process.cwd(), 'output')
): Promise<string> {
  // Ensure output directory exists
  await fs.mkdir(outputDir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `chatgpt-auth-${timestamp}.json`;
  const filepath = path.join(outputDir, filename);

  // Add timestamp to session data
  const dataWithTimestamp = {
    ...sessionData,
    timestamp: new Date().toISOString()
  };

  await fs.writeFile(filepath, JSON.stringify(dataWithTimestamp, null, 2));

  return filepath;
}

/**
 * Normalize ChatGPT session data to include universal fields
 * Maps ChatGPT-specific fields to common schema
 * @param rawData - Raw session data from ChatGPTAutomationClient
 * @returns Normalized session data with universal fields
 */
function normalizeSessionData(rawData: any): ChatGPTSessionData {
  const normalized: ChatGPTSessionData = {
    ...rawData,
    service: 'chatgpt'
  };

  // Populate universal fields from ChatGPT-specific fields
  if (rawData.user) {
    normalized.user = {
      ...rawData.user,
      // Universal field mappings
      userId: rawData.user.userId || rawData.user.email,  // userId or email -> userId
      identifier: rawData.user.email,                      // email -> identifier
      displayName: rawData.user.name,                      // name -> displayName
    };
  }

  return normalized;
}

/**
 * Extract authentication data from current page
 * Uses ChatGPTAutomationClient static method
 * @param page - Playwright page instance
 * @returns ChatGPT session data with normalized universal fields
 */
export async function extractAuthData(page: any): Promise<ChatGPTSessionData> {
  console.log('🔍 Extracting authentication data...');
  const rawAuthData = await ChatGPTAutomationClient.extractAuthData(page);
  const authData = normalizeSessionData(rawAuthData);

  console.log('✅ Authentication data extracted');
  if (authData.user?.email) {
    console.log(`   User: ${authData.user.email} (${authData.user.userId})`);
  }
  console.log(`   Cookies: ${authData.cookies?.length} items`);
  return authData;
}

/**
 * Check if user is already logged into ChatGPT
 * @param page - Playwright page instance
 * @returns true if logged in, false otherwise
 */
export async function checkIfLoggedIn(page: any): Promise<boolean> {
  try {
    await page.goto('https://chatgpt.com/', {
      waitUntil: 'domcontentloaded',
      timeout: 30000
    });

    await page.waitForTimeout(2000);

    const isLoginPage = await page.evaluate(() => {
      return window.location.href.includes('/auth/login') ||
             document.querySelector('button[data-testid="login-button"]') !== null;
    });

    return !isLoginPage;
  } catch (error) {
    return false;
  }
}

/**
 * Navigate to ChatGPT home page
 * @param page - Playwright page instance
 */
export async function navigateToChatGPT(page: any): Promise<void> {
  console.log('🌐 Navigating to ChatGPT...');
  await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  console.log('✅ Navigated to ChatGPT');
}

/**
 * Perform automated email/password authentication
 * @param page - Playwright page instance
 * @param email - User email
 * @param password - User password
 * @returns Session data after successful login
 */
export async function authenticateWithPassword(
  page: any,
  email: string,
  password: string
): Promise<ChatGPTSessionData> {
  console.log('🌐 Navigating to ChatGPT...');
  await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  console.log('🔍 Clicking login button...');
  await page.click('button[data-testid="login-button"]');
  await page.waitForTimeout(2000);

  console.log('📧 Entering email...');
  await page.fill('input[name="email"]', email);
  await page.waitForTimeout(500);

  console.log('🖱️  Clicking Continue...');
  await page.click('button[type="submit"]:has-text("Continue")');
  await page.waitForTimeout(2000);

  console.log('🔐 Entering password...');
  await page.fill('input[name="current-password"]', password);
  await page.waitForTimeout(500);

  console.log('🖱️  Submitting login...');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);

  // Check if logged in
  const isLoggedIn = await page.evaluate(() => {
    return !window.location.href.includes('/auth/') &&
           document.querySelector('div#prompt-textarea') !== null;
  });

  if (!isLoggedIn) {
    throw new Error('Login failed - not redirected to chat interface');
  }

  console.log('✅ Login successful!');

  // Extract session data
  const sessionData = await extractAuthData(page);

  return sessionData;
}

/**
 * Wait for manual login to complete
 * Monitors page for successful login (checks for chat interface)
 * @param page - Playwright page instance
 * @param timeoutMs - Timeout in milliseconds (default: 300000 = 5 minutes)
 * @returns true if login successful, throws error on timeout
 */
export async function waitForManualLogin(page: any, timeoutMs: number = 300000): Promise<boolean> {
  const startTime = Date.now();

  console.log('⏳ Waiting for manual login (timeout: 5 minutes)...');

  while (Date.now() - startTime < timeoutMs) {
    try {
      const isLoggedIn = await page.evaluate(() => {
        return !window.location.href.includes('/auth/') &&
               document.querySelector('div#prompt-textarea') !== null;
      });

      if (isLoggedIn) {
        console.log('✅ Login successful - chat interface detected');
        return true;
      }

      await new Promise(resolve => setTimeout(resolve, 1000));

    } catch (error) {
      // Continue waiting
    }
  }

  throw new Error('Login timeout - manual login not completed within 5 minutes');
}

/**
 * Perform full authentication flow with manual browser login
 * - Navigates to ChatGPT
 * - Waits for user to manually log in via browser
 * - Extracts and returns session data
 * @param page - Playwright page instance
 * @returns Session data
 */
export async function performManualAuth(page: any): Promise<ChatGPTSessionData> {
  // Check if already logged in
  const isLoggedIn = await checkIfLoggedIn(page);

  if (isLoggedIn) {
    console.log('✅ Already logged in, extracting session data...');
  } else {
    // Navigate to ChatGPT
    await navigateToChatGPT(page);

    // Wait for manual login
    await waitForManualLogin(page);
  }

  // Extract auth data
  const sessionData = await extractAuthData(page);

  return sessionData;
}

/**
 * Perform full authentication flow with email/password
 * - Checks if already logged in
 * - If not, performs automated login
 * - Extracts and returns session data
 * @param page - Playwright page instance
 * @param email - User email
 * @param password - User password
 * @returns Session data
 */
export async function performFullAuth(
  page: any,
  email: string,
  password: string
): Promise<ChatGPTSessionData> {
  // Check if already logged in
  const isLoggedIn = await checkIfLoggedIn(page);

  if (isLoggedIn) {
    console.log('✅ Already logged in, extracting session data...');
    return await extractAuthData(page);
  } else {
    // Perform automated login
    return await authenticateWithPassword(page, email, password);
  }
}

// ============================================================================
// Enclave / Multi-Session Support
// ============================================================================

/**
 * Prepare session data for enclave upload
 * Adds service identifier for multi-service enclave support
 * @param sessionData - Session data to prepare
 * @returns Session data with service identifier
 */
export function prepareSessionForEnclave(sessionData: ChatGPTSessionData): ChatGPTSessionData {
  return {
    ...sessionData,
    service: 'chatgpt'
  };
}

/**
 * Upload session to enclave API
 * @param sessionData - Session data to upload
 * @param enclaveUrl - Enclave API URL (e.g., 'http://localhost:3000')
 * @returns Object with sessionId and encrypted session data
 */
export async function uploadSessionToEnclave(
  sessionData: ChatGPTSessionData,
  enclaveUrl: string = 'http://localhost:3000'
): Promise<{ sessionId: string; encrypted: string }> {
  const preparedSession = prepareSessionForEnclave(sessionData);

  const response = await fetch(`${enclaveUrl}/upload-session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionData: preparedSession })
  });

  if (!response.ok) {
    throw new Error(`Failed to upload session: ${response.statusText}`);
  }

  return await response.json();
}

/**
 * Load session into enclave API
 * @param encryptedSession - Encrypted session data
 * @param enclaveUrl - Enclave API URL
 * @returns Session ID for use in API calls
 */
export async function loadSessionToEnclave(
  encryptedSession: EncryptedSessionData,
  enclaveUrl: string = 'http://localhost:3000'
): Promise<string> {
  const response = await fetch(`${enclaveUrl}/load-session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ encryptedSession })
  });

  if (!response.ok) {
    throw new Error(`Failed to load session: ${response.statusText}`);
  }

  const result = await response.json();
  return result.sessionId;
}

/**
 * Start ChatGPT authentication in enclave
 * @param sessionId - Client-provided session ID
 * @param enclaveUrl - Enclave API URL
 * @returns Object with authSessionId and status
 */
export async function startEnclaveAuth(
  sessionId: string,
  enclaveUrl: string = 'http://localhost:3000'
): Promise<{ authSessionId: string; status: string; message?: string }> {
  const response = await fetch(`${enclaveUrl}/chatgpt/auth/start/${sessionId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  });

  if (!response.ok) {
    throw new Error(`Failed to start auth: ${response.statusText}`);
  }

  return await response.json();
}

/**
 * Poll for ChatGPT authentication completion in enclave
 * @param authSessionId - Auth session ID from startEnclaveAuth
 * @param enclaveUrl - Enclave API URL
 * @returns Auth status and session data (if complete)
 */
export async function pollEnclaveAuth(
  authSessionId: string,
  enclaveUrl: string = 'http://localhost:3000'
): Promise<{ status: string; sessionData?: ChatGPTSessionData }> {
  const response = await fetch(`${enclaveUrl}/auth/poll/${authSessionId}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' }
  });

  if (!response.ok) {
    throw new Error(`Failed to poll auth: ${response.statusText}`);
  }

  return await response.json();
}

/**
 * Get session identifier for multi-session support
 * Uses universal userId field first, then service-specific fields
 * @param sessionData - Session data
 * @returns Session identifier string
 */
export function getSessionId(sessionData: ChatGPTSessionData): string {
  // Prefer universal userId field
  if (sessionData.user?.userId) {
    return sessionData.user.userId;
  }
  // Fallback to service-specific fields
  if (sessionData.user?.email) {
    return sessionData.user.email;
  }
  if (sessionData.user?.identifier) {
    return sessionData.user.identifier;
  }
  // Last resort: generate UUID
  const crypto = require('crypto');
  return crypto.randomUUID();
}
