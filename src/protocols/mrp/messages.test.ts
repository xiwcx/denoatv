/**
 * Tests for MRP message serialization/deserialization
 */

import { assertEquals, assertExists } from "@std/assert";
import { 
  serializeMRPMessage, 
  deserializeMRPMessage,
  serializeMRPCommand,
  deserializeMRPCommand,
  serializeMRPResponse,
  deserializeMRPResponse,
  createMRPMessage,
  createPingMessage,
  createPongMessage
} from "./messages.ts";
import { MRPMessageType, MRPCommandType } from "./types.ts";

Deno.test("MRP message serialization roundtrip", () => {
  const original = {
    type: MRPMessageType.PROTOCOL_MESSAGE,
    id: 123,
    data: new Uint8Array([1, 2, 3, 4]),
    timestamp: Date.now(),
  };

  const serialized = serializeMRPMessage(original);
  const deserialized = deserializeMRPMessage(serialized);

  assertEquals(deserialized.type, original.type);
  assertEquals(deserialized.id, original.id);
  assertEquals(deserialized.data, original.data);
  assertEquals(deserialized.timestamp, original.timestamp);
});

Deno.test("MRP command serialization roundtrip", () => {
  const original = {
    type: MRPCommandType.PLAY,
    parameters: { volume: 50 },
  };
  
  const serialized = serializeMRPCommand(original);
  const deserialized = deserializeMRPCommand(serialized);
  
  assertEquals(deserialized.type, original.type);
  assertEquals(deserialized.parameters, original.parameters);
});

Deno.test("MRP response serialization roundtrip", () => {
  const original = {
    success: true,
    data: { result: "ok" },
    error: undefined,
  };
  
  const serialized = serializeMRPResponse(original);
  const deserialized = deserializeMRPResponse(serialized);
  
  assertEquals(deserialized.success, original.success);
  assertEquals(deserialized.data, original.data);
  assertEquals(deserialized.error, original.error);
});

Deno.test("createMRPMessage creates valid message", () => {
  const message = createMRPMessage(10, 456);

  assertEquals(message.type, 10);
  assertEquals(message.id, 456);
  assertExists(message.timestamp);
});

Deno.test("createPingMessage creates ping", () => {
  const ping = createPingMessage(789);

  assertEquals(ping.type, 10); // PING_MESSAGE type
  assertEquals(ping.id, 789);
});

Deno.test("createPongMessage creates pong", () => {
  const pong = createPongMessage(101112);

  assertEquals(pong.type, 11); // PONG_MESSAGE type
  assertEquals(pong.id, 101112);
});
