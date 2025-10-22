/**
 * TikTok Session Management Module
 *
 * Handles TikTok session lifecycle:
 * - Session file management (save/load)
 * - QR code authentication flow
 * - Login state detection
 * - Auth data extraction
 */

import * as fs from 'fs/promises';
import * as path from 'path';

const TikTokAutomationClient = require('../tiktok-automation-client');

export interface TikTokUser {
  // Universal fields (populated from TikTok data)
  userId?: string;        // Maps to sec_user_id
  identifier?: string;    // Maps to username
  displayName?: string;   // Maps to nickname

  // TikTok-specific fields (for service-specific needs)
  sec_user_id?: string;
  username?: string;
  nickname?: string;
  uid?: string;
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

export interface TikTokSessionData {
  user?: TikTokUser;
  cookies?: Cookie[];
  tokens?: any;
  device_id?: string;
  timestamp?: string;
  service?: 'tiktok';  // Service identifier for multi-service enclave
}

/**
 * Find the most recent TikTok session file
 * @param outputDir - Directory containing session files (default: ./output)
 * @returns Path to most recent session file, or null if none found
 */
export async function findRecentSession(outputDir: string = path.join(process.cwd(), 'output')): Promise<string | null> {
  try {
    const files = await fs.readdir(outputDir);
    const sessionFiles = files
      .filter(f => f.startsWith('tiktok-auth-') && f.endsWith('.json'))
      .map(f => ({ name: f, path: path.join(outputDir, f) }))
      .sort((a, b) => b.name.localeCompare(a.name)); // Sort by filename (newest first)

    return sessionFiles.length > 0 ? sessionFiles[0].path : null;
  } catch (error) {
    return null;
  }
}

/**
 * Load TikTok session data from file
 * @param sessionPath - Path to session file (if not provided, loads most recent)
 * @param outputDir - Directory containing session files
 * @returns Session data, or null if not found
 */
export async function loadSession(
  sessionPath?: string,
  outputDir: string = path.join(process.cwd(), 'output')
): Promise<TikTokSessionData | null> {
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
 * Save TikTok session data to file
 * @param sessionData - Session data to save
 * @param outputDir - Directory to save session file
 * @returns Path to saved session file
 */
export async function saveSession(
  sessionData: TikTokSessionData,
  outputDir: string = path.join(process.cwd(), 'output')
): Promise<string> {
  // Ensure output directory exists
  await fs.mkdir(outputDir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19);
  const filename = `tiktok-auth-${timestamp}.json`;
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
 * Normalize TikTok session data to include universal fields
 * Maps TikTok-specific fields to common schema
 * @param rawData - Raw session data from TikTokAutomationClient
 * @returns Normalized session data with universal fields
 */
function normalizeSessionData(rawData: any): TikTokSessionData {
  const normalized: TikTokSessionData = {
    ...rawData,
    service: 'tiktok'
  };

  // Populate universal fields from TikTok-specific fields
  if (rawData.user) {
    normalized.user = {
      ...rawData.user,
      // Universal field mappings
      userId: rawData.user.sec_user_id,        // sec_user_id -> userId
      identifier: rawData.user.username,       // username -> identifier
      displayName: rawData.user.nickname,      // nickname -> displayName
    };
  }

  return normalized;
}

/**
 * Extract authentication data from current page
 * @param page - Playwright page instance
 * @returns TikTok session data with normalized universal fields
 */
export async function extractAuthData(page: any): Promise<TikTokSessionData> {
  console.log('🔍 Extracting authentication data...');
  const rawAuthData = await TikTokAutomationClient.extractAuthData(page);
  const authData = normalizeSessionData(rawAuthData);

  console.log('✅ Authentication data extracted');
  console.log(`   User: @${authData.user?.username} (${authData.user?.userId})`);
  console.log(`   Cookies: ${authData.cookies?.length} items`);
  console.log(`   Tokens: ${Object.keys(authData.tokens || {}).length} items`);
  return authData;
}

/**
 * Wait for user to complete login via QR code
 * Polls page URL to detect successful login
 * @param page - Playwright page instance
 * @param timeoutMs - Timeout in milliseconds (default: 120000 = 2 minutes)
 * @returns true if login successful, throws error on timeout
 */
export async function waitForLogin(page: any, timeoutMs: number = 120000): Promise<boolean> {
  const startTime = Date.now();

  console.log('⏳ Waiting for login (timeout: 2 minutes)...');

  while (Date.now() - startTime < timeoutMs) {
    try {
      const url = page.url();

      if (url.includes('/foryou') ||
          url.includes('/home') ||
          (url.includes('tiktok.com') && !url.includes('/login'))) {
        console.log('✅ Login successful - redirected to home page');
        return true;
      }

      await new Promise(resolve => setTimeout(resolve, 1000));

    } catch (error) {
      // Continue waiting
    }
  }

  throw new Error('Login timeout - QR code not scanned within 2 minutes');
}

/**
 * Check if user is already logged into TikTok
 * @param page - Playwright page instance
 * @returns true if logged in, false otherwise
 */
export async function checkIfLoggedIn(page: any): Promise<boolean> {
  try {
    await page.goto('https://www.tiktok.com/', {
      waitUntil: 'domcontentloaded',
      timeout: 30000
    });

    await page.waitForTimeout(2000);

    const url = page.url();
    const isOnLoginPage = url.includes('/login');

    if (!isOnLoginPage) {
      // Try to detect login state by checking for user-specific elements
      const hasUserProfile = await page.evaluate(() => {
        // Look for profile menu or user-specific UI elements
        const profileButton = document.querySelector('[data-e2e="profile-icon"]');
        const uploadButton = document.querySelector('[data-e2e="upload-icon"]');
        return !!(profileButton || uploadButton);
      });

      return hasUserProfile;
    }

    return false;
  } catch (error) {
    return false;
  }
}

/**
 * Navigate to TikTok QR code login page
 * @param page - Playwright page instance
 */
export async function navigateToQRLogin(page: any): Promise<void> {
  console.log('🌐 Navigating to TikTok QR login...');

  await page.goto('https://www.tiktok.com/login/qrcode', {
    waitUntil: 'domcontentloaded',
    timeout: 30000
  });

  await page.waitForTimeout(3000);
  console.log('✅ Navigated to QR login page');
}

/**
 * Extract QR code data URL from current page
 * @param page - Playwright page instance
 * @returns QR code as data URL (base64 PNG), or null if not found
 */
export async function extractQRCodeFromPage(page: any): Promise<string | null> {
  const QRExtractor = require('../qr-extractor');
  return await QRExtractor.extractQRCodeFromPage(page);
}

/**
 * Complete TikTok QR authentication flow
 * Assumes page is already on QR login page with QR code visible
 * @param page - Playwright page instance
 * @returns Session data
 */
export async function completeQRAuth(page: any): Promise<TikTokSessionData> {
  // Wait for login
  await waitForLogin(page);

  // Extract auth data
  const authData = await extractAuthData(page);

  return authData;
}

/**
 * Perform full authentication flow
 * - Navigates to QR login page (or detects existing login)
 * - Returns QR code for display
 * - Waits for login
 * - Extracts and returns session data
 * @param page - Playwright page instance
 * @returns Object with qrCodeData and sessionData
 */
export async function performFullAuth(page: any): Promise<{
  qrCodeData: string | null;
  sessionData: TikTokSessionData;
}> {
  // Check if already logged in
  const isLoggedIn = await checkIfLoggedIn(page);

  let qrCodeData: string | null = null;

  if (isLoggedIn) {
    console.log('✅ Already logged in, extracting session data...');
  } else {
    // Navigate to QR login
    await navigateToQRLogin(page);

    // Extract QR code
    qrCodeData = await extractQRCodeFromPage(page);
    if (!qrCodeData) {
      throw new Error('Could not extract QR code from page');
    }

    // Wait for login
    await waitForLogin(page);
  }

  // Extract auth data
  const sessionData = await extractAuthData(page);

  return { qrCodeData, sessionData };
}

// ============================================================================
// Enclave / Multi-Session Support
// ============================================================================

/**
 * Prepare session data for enclave upload
 * Adds service identifier and ensures universal fields are populated
 * @param sessionData - Session data to prepare
 * @returns Session data with service identifier
 */
export function prepareSessionForEnclave(sessionData: TikTokSessionData): TikTokSessionData {
  return normalizeSessionData({
    ...sessionData,
    service: 'tiktok'
  });
}

/**
 * Start TikTok authentication in enclave
 * @param sessionId - Client-provided session ID
 * @param enclaveUrl - Enclave API URL
 * @param useNamespacedEndpoint - Use new /tiktok/auth/start endpoint (default: true)
 * @returns Object with authSessionId and status
 */
export async function startEnclaveAuth(
  sessionId: string,
  enclaveUrl: string = 'http://localhost:3000',
  useNamespacedEndpoint: boolean = true
): Promise<{ authSessionId: string; status: string }> {
  // Use new namespaced endpoint by default, fallback to legacy for backward compat
  const endpoint = useNamespacedEndpoint
    ? `${enclaveUrl}/tiktok/auth/start/${sessionId}`
    : `${enclaveUrl}/auth/start/${sessionId}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  });

  if (!response.ok) {
    throw new Error(`Failed to start auth: ${response.statusText}`);
  }

  return await response.json();
}

/**
 * Poll for TikTok authentication completion in enclave
 * @param authSessionId - Auth session ID from startEnclaveAuth
 * @param enclaveUrl - Enclave API URL
 * @returns Auth status, QR code data, and session data (if complete)
 */
export async function pollEnclaveAuth(
  authSessionId: string,
  enclaveUrl: string = 'http://localhost:3000'
): Promise<{ status: string; qrCodeData?: string; sessionData?: TikTokSessionData }> {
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
export function getSessionId(sessionData: TikTokSessionData): string {
  // Prefer universal userId field
  if (sessionData.user?.userId) {
    return sessionData.user.userId;
  }
  // Fallback to service-specific fields
  if (sessionData.user?.sec_user_id) {
    return sessionData.user.sec_user_id;
  }
  if (sessionData.user?.identifier) {
    return sessionData.user.identifier;
  }
  // Last resort: generate UUID
  const crypto = require('crypto');
  return crypto.randomUUID();
}
