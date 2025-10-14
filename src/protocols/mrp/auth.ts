/**
 * MRP authentication and pairing logic
 */

// Using Deno's built-in crypto API
import type { MRPAuthentication } from "./types.ts";

// In-memory credential storage
const credentials = new Map<string, MRPAuthentication>();

/**
 * Generate a random authentication token using Deno crypto
 */
function generateToken(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Generate a session ID using Deno crypto
 */
function generateSessionId(): string {
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Generate device fingerprint for authentication using Deno crypto
 */
async function generateDeviceFingerprint(deviceId: string, timestamp: number): Promise<string> {
  const data = `${deviceId}:${timestamp}`;
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
  const hashArray = new Uint8Array(hashBuffer);
  return Array.from(hashArray, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Store authentication credentials for a device
 */
export function storeCredentials(deviceId: string, auth: MRPAuthentication): void {
  credentials.set(deviceId, auth);
}

/**
 * Retrieve authentication credentials for a device
 */
export function getCredentials(deviceId: string): MRPAuthentication | undefined {
  return credentials.get(deviceId);
}

/**
 * Remove authentication credentials for a device
 */
export function removeCredentials(deviceId: string): boolean {
  return credentials.delete(deviceId);
}

/**
 * Check if device has valid credentials
 */
export function hasValidCredentials(deviceId: string): boolean {
  const auth = credentials.get(deviceId);
  if (!auth) return false;
  
  // Check if credentials are not expired (24 hours)
  const now = Date.now();
  const maxAge = 24 * 60 * 60 * 1000; // 24 hours
  return (now - auth.timestamp) < maxAge;
}

/**
 * Generate new authentication credentials
 */
export function generateCredentials(deviceId: string): MRPAuthentication {
  const now = Date.now();
  const auth: MRPAuthentication = {
    deviceId,
    token: generateToken(),
    sessionId: generateSessionId(),
    timestamp: now,
  };
  
  storeCredentials(deviceId, auth);
  return auth;
}

/**
 * Validate authentication token
 */
export function validateToken(deviceId: string, token: string): boolean {
  const auth = credentials.get(deviceId);
  if (!auth) return false;
  
  return auth.token === token && hasValidCredentials(deviceId);
}

/**
 * Refresh authentication credentials
 */
export function refreshCredentials(deviceId: string): MRPAuthentication | null {
  const existing = credentials.get(deviceId);
  if (!existing) return null;
  
  const refreshed = generateCredentials(deviceId);
  return refreshed;
}

/**
 * Get all stored device IDs
 */
export function getStoredDeviceIds(): string[] {
  return Array.from(credentials.keys());
}

/**
 * Clear all stored credentials
 */
export function clearAllCredentials(): void {
  credentials.clear();
}

/**
 * Create authentication challenge for pairing
 */
export async function createAuthChallenge(deviceId: string): Promise<{
  challenge: string;
  sessionId: string;
}> {
  const sessionId = generateSessionId();
  const challenge = await generateDeviceFingerprint(deviceId, Date.now());
  
  return { challenge, sessionId };
}

/**
 * Verify authentication challenge response using Deno crypto
 */
export async function verifyAuthChallenge(
  deviceId: string,
  challenge: string,
  response: string
): Promise<boolean> {
  // Simple challenge-response verification
  // In a real implementation, this would be more sophisticated
  const data = `${deviceId}:${challenge}`;
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
  const hashArray = new Uint8Array(hashBuffer);
  const expectedResponse = Array.from(hashArray, byte => byte.toString(16).padStart(2, '0')).join('');
  
  return response === expectedResponse;
}
