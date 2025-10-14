/**
 * Tests for remote control command functionality
 *
 * Note: These tests verify the RemoteControl class API and command generation.
 * They use a mock MRP client to avoid requiring a real Apple TV device.
 */

import { assertEquals, assertExists } from "@std/assert";
import { RemoteControl } from "./commands.ts";
import { MRPCommandType, MRPConnectionState, MRPPairingState } from "../protocols/mrp/types.ts";
import type { MRPCommand, MRPResponse, MRPState } from "../protocols/mrp/types.ts";

/**
 * Mock MRP client for testing
 *
 * This interface defines only the methods used by RemoteControl,
 * allowing tests to create minimal mocks.
 */
interface TestMRPClient {
  sendCommand(command: MRPCommand): Promise<MRPResponse>;
  getState(): MRPState;
  isReady(): boolean;
}

/**
 * Mock implementation for testing RemoteControl
 */
class MockMRPClient implements TestMRPClient {
  lastCommand: MRPCommand | null = null;
  shouldSucceed = true;
  responseData: unknown = undefined;

  sendCommand(command: MRPCommand): Promise<MRPResponse> {
    this.lastCommand = command;

    if (!this.shouldSucceed) {
      return Promise.resolve({
        success: false,
        error: "Mock error"
      });
    }

    return Promise.resolve({
      success: true,
      data: this.responseData
    });
  }

  getState(): MRPState {
    return {
      connectionState: MRPConnectionState.CONNECTED,
      pairingState: MRPPairingState.PAIRED,
      authenticated: true
    };
  }

  isReady(): boolean {
    return true;
  }
}

Deno.test("RemoteControl constructor creates instance", () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);
  assertExists(remote);
});

// Navigation command tests
Deno.test("RemoteControl up sends UP command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.up();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.UP);
});

Deno.test("RemoteControl down sends DOWN command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.down();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.DOWN);
});

Deno.test("RemoteControl left sends LEFT command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.left();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.LEFT);
});

Deno.test("RemoteControl right sends RIGHT command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.right();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.RIGHT);
});

Deno.test("RemoteControl select sends SELECT command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.select();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.SELECT);
});

Deno.test("RemoteControl menu sends MENU command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.menu();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.MENU);
});

Deno.test("RemoteControl home sends HOME command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.home();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.HOME);
});

Deno.test("RemoteControl topMenu sends TOP_MENU command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.topMenu();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.TOP_MENU);
});

// Playback command tests
Deno.test("RemoteControl play sends PLAY command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.play();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.PLAY);
});

Deno.test("RemoteControl pause sends PAUSE command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.pause();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.PAUSE);
});

Deno.test("RemoteControl stop sends STOP command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.stop();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.STOP);
});

Deno.test("RemoteControl next sends NEXT command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.next();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.NEXT);
});

Deno.test("RemoteControl previous sends PREVIOUS command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.previous();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.PREVIOUS);
});

Deno.test("RemoteControl skipForward sends SKIP_FORWARD with default seconds", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.skipForward();

  assertEquals(result.success, true);
  const mock = mockClient;
  assertEquals(mock.lastCommand?.type, MRPCommandType.SKIP_FORWARD);
  assertEquals(mock.lastCommand?.parameters?.seconds, 15);
});

Deno.test("RemoteControl skipForward sends SKIP_FORWARD with custom seconds", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.skipForward(30);

  assertEquals(result.success, true);
  const mock = mockClient;
  assertEquals(mock.lastCommand?.type, MRPCommandType.SKIP_FORWARD);
  assertEquals(mock.lastCommand?.parameters?.seconds, 30);
});

Deno.test("RemoteControl skipBackward sends SKIP_BACKWARD with default seconds", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.skipBackward();

  assertEquals(result.success, true);
  const mock = mockClient;
  assertEquals(mock.lastCommand?.type, MRPCommandType.SKIP_BACKWARD);
  assertEquals(mock.lastCommand?.parameters?.seconds, 15);
});

Deno.test("RemoteControl skipBackward sends SKIP_BACKWARD with custom seconds", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.skipBackward(30);

  assertEquals(result.success, true);
  const mock = mockClient;
  assertEquals(mock.lastCommand?.type, MRPCommandType.SKIP_BACKWARD);
  assertEquals(mock.lastCommand?.parameters?.seconds, 30);
});

// Volume command tests
Deno.test("RemoteControl volumeUp sends VOLUME_UP command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.volumeUp();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.VOLUME_UP);
});

Deno.test("RemoteControl volumeDown sends VOLUME_DOWN command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.volumeDown();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.VOLUME_DOWN);
});

Deno.test("RemoteControl setVolume sends SET_VOLUME with level", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.setVolume(50);

  assertEquals(result.success, true);
  const mock = mockClient;
  assertEquals(mock.lastCommand?.type, MRPCommandType.SET_VOLUME);
  assertEquals(mock.lastCommand?.parameters?.level, 50);
});

Deno.test("RemoteControl setVolume rejects volume below 0", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.setVolume(-10);

  assertEquals(result.success, false);
  assertEquals(result.error, "Volume level must be between 0 and 100");
});

Deno.test("RemoteControl setVolume rejects volume above 100", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.setVolume(150);

  assertEquals(result.success, false);
  assertEquals(result.error, "Volume level must be between 0 and 100");
});

Deno.test("RemoteControl mute sends MUTE command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.mute();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.MUTE);
});

// Power command tests
Deno.test("RemoteControl turnOn sends TURN_ON command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.turnOn();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.TURN_ON);
});

Deno.test("RemoteControl turnOff sends TURN_OFF command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.turnOff();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.TURN_OFF);
});

// App control command tests
Deno.test("RemoteControl launchApp sends LAUNCH_APP with bundleId", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.launchApp("com.apple.tv");

  assertEquals(result.success, true);
  const mock = mockClient;
  assertEquals(mock.lastCommand?.type, MRPCommandType.LAUNCH_APP);
  assertEquals(mock.lastCommand?.parameters?.bundleId, "com.apple.tv");
});

Deno.test("RemoteControl getApps sends GET_APPS command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.getApps();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.GET_APPS);
});

Deno.test("RemoteControl getCurrentApp sends GET_CURRENT_APP command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.getCurrentApp();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.GET_CURRENT_APP);
});

// Media info command tests
Deno.test("RemoteControl getNowPlaying sends GET_NOW_PLAYING command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.getNowPlaying();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.GET_NOW_PLAYING);
});

Deno.test("RemoteControl getPlaybackState sends GET_PLAYBACK_STATE command", async () => {
  const mockClient = new MockMRPClient();
  const remote = new RemoteControl(mockClient);

  const result = await remote.getPlaybackState();

  assertEquals(result.success, true);
  assertEquals(mockClient.lastCommand?.type, MRPCommandType.GET_PLAYBACK_STATE);
});

// Error handling tests
Deno.test("RemoteControl handles command errors", async () => {
  const mockClient = new MockMRPClient();
  mockClient.shouldSucceed = false;
  const remote = new RemoteControl(mockClient);

  const result = await remote.play();

  assertEquals(result.success, false);
  assertExists(result.error);
});

Deno.test("RemoteControl returns response data", async () => {
  const mockClient = new MockMRPClient();
  const testData = { foo: "bar" };
  mockClient.responseData = testData;
  const remote = new RemoteControl(mockClient);

  const result = await remote.getNowPlaying();

  assertEquals(result.success, true);
  assertEquals(result.data, testData);
});
