/**
 * Tests for MRP authentication functionality
 */

import { assertEquals, assertExists, assert } from "@std/assert";
import {
  generateCredentials,
  storeCredentials,
  getCredentials,
  removeCredentials,
  hasValidCredentials,
  validateToken,
  refreshCredentials,
  getStoredDeviceIds,
  clearAllCredentials,
  createAuthChallenge,
  verifyAuthChallenge
} from "./auth.ts";

Deno.test("generateCredentials creates valid credentials", () => {
  const deviceId = "test-device-123";
  const creds = generateCredentials(deviceId);

  assertEquals(creds.deviceId, deviceId);
  assertExists(creds.token);
  assertExists(creds.sessionId);
  assertExists(creds.timestamp);
  assertEquals(typeof creds.token, "string");
  assertEquals(typeof creds.sessionId, "string");
  assertEquals(creds.token.length, 64); // 32 bytes * 2 hex chars
  assertEquals(creds.sessionId.length, 32); // 16 bytes * 2 hex chars
});

Deno.test("storeCredentials and getCredentials work together", () => {
  const deviceId = "test-device-456";
  const creds = generateCredentials(deviceId);

  storeCredentials(deviceId, creds);
  const retrieved = getCredentials(deviceId);

  assertEquals(retrieved, creds);
});

Deno.test("getCredentials returns undefined for unknown device", () => {
  const result = getCredentials("nonexistent-device");
  assertEquals(result, undefined);
});

Deno.test("removeCredentials removes stored credentials", () => {
  const deviceId = "test-device-789";
  const creds = generateCredentials(deviceId);

  storeCredentials(deviceId, creds);
  assertEquals(removeCredentials(deviceId), true);
  assertEquals(getCredentials(deviceId), undefined);
});

Deno.test("removeCredentials returns false for nonexistent device", () => {
  const result = removeCredentials("nonexistent-device-999");
  assertEquals(result, false);
});

Deno.test("hasValidCredentials returns true for fresh credentials", () => {
  const deviceId = "test-device-valid";
  generateCredentials(deviceId);

  assertEquals(hasValidCredentials(deviceId), true);
});

Deno.test("hasValidCredentials returns false for nonexistent device", () => {
  assertEquals(hasValidCredentials("nonexistent-device"), false);
});

Deno.test("hasValidCredentials returns false for expired credentials", () => {
  const deviceId = "test-device-expired";
  const expiredCreds = {
    deviceId,
    token: "test-token",
    sessionId: "test-session",
    timestamp: Date.now() - (25 * 60 * 60 * 1000) // 25 hours ago
  };

  storeCredentials(deviceId, expiredCreds);
  assertEquals(hasValidCredentials(deviceId), false);
});

Deno.test("validateToken validates correct token", () => {
  const deviceId = "test-device-token";
  const creds = generateCredentials(deviceId);

  assertEquals(validateToken(deviceId, creds.token), true);
});

Deno.test("validateToken rejects incorrect token", () => {
  const deviceId = "test-device-wrong-token";
  generateCredentials(deviceId);

  assertEquals(validateToken(deviceId, "wrong-token"), false);
});

Deno.test("validateToken rejects token for nonexistent device", () => {
  assertEquals(validateToken("nonexistent-device", "any-token"), false);
});

Deno.test("refreshCredentials creates new credentials", () => {
  const deviceId = "test-device-refresh";
  const original = generateCredentials(deviceId);

  // Wait a tiny bit to ensure timestamp differs
  const refreshed = refreshCredentials(deviceId);

  assertExists(refreshed);
  if (!refreshed) {
    throw new Error("Expected refreshed credentials to exist");
  }

  assertEquals(refreshed.deviceId, deviceId);
  assert(refreshed.token !== original.token, "Token should be different");
  assert(refreshed.sessionId !== original.sessionId, "SessionId should be different");
  assert(refreshed.timestamp >= original.timestamp, "Timestamp should be newer or equal");
});

Deno.test("refreshCredentials returns null for nonexistent device", () => {
  const result = refreshCredentials("nonexistent-device");
  assertEquals(result, null);
});

Deno.test("getStoredDeviceIds returns all stored device IDs", () => {
  clearAllCredentials(); // Start fresh

  const deviceIds = ["device-1", "device-2", "device-3"];
  for (const id of deviceIds) {
    generateCredentials(id);
  }

  const stored = getStoredDeviceIds();
  assertEquals(stored.length, 3);
  for (const id of deviceIds) {
    assert(stored.includes(id), `Should include ${id}`);
  }
});

Deno.test("clearAllCredentials removes all credentials", () => {
  generateCredentials("device-a");
  generateCredentials("device-b");
  generateCredentials("device-c");

  clearAllCredentials();

  const stored = getStoredDeviceIds();
  assertEquals(stored.length, 0);
});

Deno.test("createAuthChallenge generates challenge and sessionId", async () => {
  const deviceId = "test-device-challenge";
  const result = await createAuthChallenge(deviceId);

  assertExists(result.challenge);
  assertExists(result.sessionId);
  assertEquals(typeof result.challenge, "string");
  assertEquals(typeof result.sessionId, "string");
  assertEquals(result.challenge.length, 64); // SHA-256 hash in hex
  assertEquals(result.sessionId.length, 32); // 16 bytes in hex
});

Deno.test("verifyAuthChallenge validates correct response", async () => {
  const deviceId = "test-device-verify";
  const challenge = "test-challenge-123";

  // Calculate expected response
  const data = `${deviceId}:${challenge}`;
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
  const hashArray = new Uint8Array(hashBuffer);
  const expectedResponse = Array.from(hashArray, byte => byte.toString(16).padStart(2, '0')).join('');

  const isValid = await verifyAuthChallenge(deviceId, challenge, expectedResponse);
  assertEquals(isValid, true);
});

Deno.test("verifyAuthChallenge rejects incorrect response", async () => {
  const deviceId = "test-device-verify-wrong";
  const challenge = "test-challenge-456";
  const wrongResponse = "wrong-response";

  const isValid = await verifyAuthChallenge(deviceId, challenge, wrongResponse);
  assertEquals(isValid, false);
});

Deno.test("generateCredentials creates unique tokens for different devices", () => {
  const creds1 = generateCredentials("device-unique-1");
  const creds2 = generateCredentials("device-unique-2");

  assert(creds1.token !== creds2.token, "Tokens should be unique");
  assert(creds1.sessionId !== creds2.sessionId, "SessionIds should be unique");
});

Deno.test("generateCredentials creates unique tokens for same device on subsequent calls", () => {
  const deviceId = "device-unique-same";
  const creds1 = generateCredentials(deviceId);
  const creds2 = generateCredentials(deviceId);

  assert(creds1.token !== creds2.token, "Tokens should be unique even for same device");
  assert(creds1.sessionId !== creds2.sessionId, "SessionIds should be unique even for same device");
});
