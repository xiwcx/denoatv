/**
 * MRP message serialization and deserialization using JSR protobuf.
 * 
 * This module provides functions for converting MRP (Media Remote Protocol) messages
 * between their TypeScript object representation and binary protobuf format. It handles
 * all message types including commands, responses, authentication, and general messages.
 * 
 * The module uses the @mary/protobuf library for efficient binary serialization that
 * is compatible with Apple's MRP protocol implementation.
 * 
 * MRP Protocol Format:
 * - Messages are length-prefixed (4-byte big-endian length + payload)
 * - Payload is a protobuf-encoded message
 * - Message types are defined in the MRPMessageType enum
 */

import * as protobuf from "@mary/protobuf";
import type {
  MRPMessage,
  MRPCommand,
  MRPResponse,
  MRPAuthentication,
  ProtocolMessage,
  PairSetupMessage,
  PairVerifyMessage as _PairVerifyMessage,
  PairAddMessage as _PairAddMessage,
  SendCommandMessage,
  SendCommandResponseMessage,
  ClientUpdatesConfigMessage,
  DeviceInfoMessage,
  NowPlayingInfoMessage,
  PlaybackStateMessage,
  ApplicationInfoMessage,
  HIDEventMessage as _HIDEventMessage,
  DPadEventMessage as _DPadEventMessage,
  VolumeMessage as _VolumeMessage,
  LaunchApplicationMessage as _LaunchApplicationMessage,
  MRPMessageType as _MRPMessageType
} from "./types.ts";

/**
 * Protocol Message wrapper schema - the top-level message format
 */
const ProtocolMessageSchema = protobuf.message({
  type: protobuf.int32(),
  id: protobuf.int32(),
  data: protobuf.bytes(),
  timestamp: protobuf.int64(),
}, {
  type: 1,
  id: 2,
  data: 3,
  timestamp: 4,
});

/**
 * Pair Setup Message schema
 */
const PairSetupMessageSchema = protobuf.message({
  deviceName: protobuf.string(),
  deviceModel: protobuf.string(),
  deviceId: protobuf.string(),
  state: protobuf.int32(),
  method: protobuf.int32(),
}, {
  deviceName: 1,
  deviceModel: 2,
  deviceId: 3,
  state: 4,
  method: 5,
});

/**
 * Pair Verify Message schema
 */
const _PairVerifyMessageSchema = protobuf.message({
  state: protobuf.int32(),
  data: protobuf.bytes(),
}, {
  state: 1,
  data: 2,
});

/**
 * Send Command Message schema
 */
const SendCommandMessageSchema = protobuf.message({
  command: protobuf.int32(),
  options: protobuf.string(),
}, {
  command: 1,
  options: 2,
});

/**
 * Send Command Response Message schema
 */
const SendCommandResponseMessageSchema = protobuf.message({
  success: protobuf.boolean(),
  data: protobuf.string(),
  error: protobuf.string(),
}, {
  success: 1,
  data: 2,
  error: 3,
});

/**
 * Client Updates Config Message schema
 */
const ClientUpdatesConfigMessageSchema = protobuf.message({
  nowPlayingUpdates: protobuf.boolean(),
  playbackStateUpdates: protobuf.boolean(),
  appUpdates: protobuf.boolean(),
}, {
  nowPlayingUpdates: 1,
  playbackStateUpdates: 2,
  appUpdates: 3,
});

/**
 * Device Info Message schema
 */
const DeviceInfoMessageSchema = protobuf.message({
  name: protobuf.string(),
  model: protobuf.string(),
  deviceId: protobuf.string(),
  osVersion: protobuf.string(),
  capabilities: protobuf.string(),
}, {
  name: 1,
  model: 2,
  deviceId: 3,
  osVersion: 4,
  capabilities: 5,
});

/**
 * Now Playing Info Message schema
 */
const NowPlayingInfoMessageSchema = protobuf.message({
  title: protobuf.string(),
  artist: protobuf.string(),
  album: protobuf.string(),
  genre: protobuf.string(),
  position: protobuf.double(),
  duration: protobuf.double(),
  rate: protobuf.double(),
  mediaType: protobuf.string(),
}, {
  title: 1,
  artist: 2,
  album: 3,
  genre: 4,
  position: 5,
  duration: 6,
  rate: 7,
  mediaType: 8,
});

/**
 * Playback State Message schema
 */
const PlaybackStateMessageSchema = protobuf.message({
  state: protobuf.string(),
  rate: protobuf.double(),
  position: protobuf.double(),
  duration: protobuf.double(),
}, {
  state: 1,
  rate: 2,
  position: 3,
  duration: 4,
});

/**
 * Application Info Message schema
 */
const ApplicationInfoMessageSchema = protobuf.message({
  displayName: protobuf.string(),
  bundleIdentifier: protobuf.string(),
  version: protobuf.string(),
  state: protobuf.string(),
}, {
  displayName: 1,
  bundleIdentifier: 2,
  version: 3,
  state: 4,
});

/**
 * HID Event Message schema
 */
const _HIDEventMessageSchema = protobuf.message({
  type: protobuf.int32(),
  data: protobuf.bytes(),
}, {
  type: 1,
  data: 2,
});

/**
 * D-Pad Event Message schema
 */
const _DPadEventMessageSchema = protobuf.message({
  direction: protobuf.string(),
  state: protobuf.string(),
}, {
  direction: 1,
  state: 2,
});

/**
 * Volume Message schema
 */
const _VolumeMessageSchema = protobuf.message({
  volume: protobuf.double(),
  showUI: protobuf.boolean(),
}, {
  volume: 1,
  showUI: 2,
});

/**
 * Launch Application Message schema
 */
const _LaunchApplicationMessageSchema = protobuf.message({
  bundleIdentifier: protobuf.string(),
  options: protobuf.string(),
}, {
  bundleIdentifier: 1,
  options: 2,
});

/**
 * Define MRP command schema (legacy)
 */
const MRPCommandSchema = protobuf.message({
  type: protobuf.int32(),
  parameters: protobuf.string(),
}, {
  type: 1,
  parameters: 2,
});

/**
 * Define MRP response schema (legacy)
 */
const MRPResponseSchema = protobuf.message({
  success: protobuf.boolean(),
  data: protobuf.string(),
  error: protobuf.string(),
}, {
  success: 1,
  data: 2,
  error: 3,
});

/**
 * Define MRP authentication schema (legacy)
 */
const MRPAuthSchema = protobuf.message({
  deviceId: protobuf.string(),
  token: protobuf.string(),
  sessionId: protobuf.string(),
  timestamp: protobuf.int64(),
}, {
  deviceId: 1,
  token: 2,
  sessionId: 3,
  timestamp: 4,
});

/**
 * Serializes a Protocol Message to binary format with length prefix.
 * 
 * MRP messages are sent as length-prefixed protobuf messages:
 * [4-byte big-endian length][protobuf payload]
 * 
 * @param message - The Protocol Message to serialize
 * @returns Binary data with length prefix as Uint8Array
 */
export function serializeProtocolMessage(message: ProtocolMessage): Uint8Array {
  // Encode the protobuf message
  const protobufData = protobuf.encode(ProtocolMessageSchema, {
    type: message.message.type,
    id: message.message.id,
    data: message.message.data || new Uint8Array(0),
    timestamp: BigInt(message.message.timestamp),
  });
  
  // Create length prefix (4-byte big-endian)
  const lengthBuffer = new ArrayBuffer(4);
  const lengthView = new DataView(lengthBuffer);
  lengthView.setUint32(0, protobufData.length, false); // big-endian
  
  // Combine length prefix with protobuf data
  const result = new Uint8Array(4 + protobufData.length);
  result.set(new Uint8Array(lengthBuffer), 0);
  result.set(protobufData, 4);
  
  return result;
}

/**
 * Deserializes binary data to a Protocol Message.
 * 
 * @param data - Binary data with length prefix
 * @returns Protocol Message object
 */
export function deserializeProtocolMessage(data: Uint8Array): ProtocolMessage {
  if (data.length < 4) {
    throw new Error('Invalid message: too short for length prefix');
  }
  
  // Read length prefix (4-byte big-endian)
  const lengthView = new DataView(data.buffer, data.byteOffset, 4);
  const length = lengthView.getUint32(0, false); // big-endian
  
  if (data.length < 4 + length) {
    throw new Error(`Invalid message: expected ${4 + length} bytes, got ${data.length}`);
  }
  
  // Extract protobuf payload
  const protobufData = data.slice(4, 4 + length);
  
  // Decode protobuf message
  const decoded = protobuf.decode(ProtocolMessageSchema, protobufData);
  
  return {
    length,
    message: {
      type: decoded.type,
      id: decoded.id,
      data: decoded.data,
      timestamp: Number(decoded.timestamp),
    },
  };
}

/**
 * Serializes an MRP message to binary protobuf format.
 * 
 * This function converts a TypeScript MRPMessage object into its binary
 * representation using protobuf serialization. The resulting bytes can
 * be sent over the network to an Apple TV device.
 * 
 * @param message - The MRP message to serialize
 * @returns Binary protobuf data as Uint8Array
 * 
 * @example
 * ```typescript
 * const message = createMRPMessage(1, 123);
 * const binary = serializeMRPMessage(message);
 * await connection.write(binary);
 * ```
 */
export function serializeMRPMessage(message: MRPMessage): Uint8Array {
  const protocolMessage: ProtocolMessage = {
    length: 0, // Will be calculated
    message,
  };
  
  return serializeProtocolMessage(protocolMessage);
}

/**
 * Deserializes binary protobuf data to an MRP message.
 * 
 * This function converts binary protobuf data received from an Apple TV device
 * back into a TypeScript MRPMessage object for processing.
 * 
 * @param data - Binary protobuf data to deserialize
 * @returns Parsed MRP message object
 * 
 * @example
 * ```typescript
 * const binary = await connection.read();
 * const message = deserializeMRPMessage(binary);
 * console.log(`Received message type: ${message.type}`);
 * ```
 */
export function deserializeMRPMessage(data: Uint8Array): MRPMessage {
  const protocolMessage = deserializeProtocolMessage(data);
  return protocolMessage.message;
}

/**
 * Serialize an MRP command to bytes using protobuf
 */
export function serializeMRPCommand(command: MRPCommand): Uint8Array {
  const data = {
    type: command.type,
    parameters: JSON.stringify(command.parameters || {}),
  };
  
  return protobuf.encode(MRPCommandSchema, data);
}

/**
 * Deserialize bytes to an MRP command using protobuf
 */
export function deserializeMRPCommand(data: Uint8Array): MRPCommand {
  const decoded = protobuf.decode(MRPCommandSchema, data);
  
  return {
    type: decoded.type,
    parameters: JSON.parse(decoded.parameters),
  };
}

/**
 * Serialize an MRP response to bytes using protobuf
 */
export function serializeMRPResponse(response: MRPResponse): Uint8Array {
  const data = {
    success: response.success,
    data: JSON.stringify(response.data || {}),
    error: response.error || "",
  };
  
  return protobuf.encode(MRPResponseSchema, data);
}

/**
 * Deserialize bytes to an MRP response using protobuf
 */
export function deserializeMRPResponse(data: Uint8Array): MRPResponse {
  const decoded = protobuf.decode(MRPResponseSchema, data);
  
  return {
    success: decoded.success,
    data: decoded.data ? JSON.parse(decoded.data) : undefined,
    error: decoded.error || undefined,
  };
}

/**
 * Serialize MRP authentication to bytes using protobuf
 */
export function serializeMRPAuth(auth: MRPAuthentication): Uint8Array {
  const data = {
    deviceId: auth.deviceId,
    token: auth.token,
    sessionId: auth.sessionId,
    timestamp: BigInt(auth.timestamp),
  };
  
  return protobuf.encode(MRPAuthSchema, data);
}

/**
 * Deserialize bytes to MRP authentication using protobuf
 */
export function deserializeMRPAuth(data: Uint8Array): MRPAuthentication {
  const decoded = protobuf.decode(MRPAuthSchema, data);
  
  return {
    deviceId: decoded.deviceId,
    token: decoded.token,
    sessionId: decoded.sessionId,
    timestamp: Number(decoded.timestamp),
  };
}

/**
 * Create a basic MRP message
 */
export function createMRPMessage(
  type: number,
  id: number,
  data?: Uint8Array
): MRPMessage {
  return {
    type,
    id,
    data,
    timestamp: Date.now(),
  };
}

/**
 * Create a ping message
 */
export function createPingMessage(id: number): MRPMessage {
  return createMRPMessage(10, id); // MRPMessageType.PING
}

/**
 * Create a pong message
 */
export function createPongMessage(id: number): MRPMessage {
  return createMRPMessage(11, id); // MRPMessageType.PONG
}

/**
 * Serializes a Pair Setup Message
 */
export function serializePairSetupMessage(message: PairSetupMessage): Uint8Array {
  const data = protobuf.encode(PairSetupMessageSchema, {
    deviceName: message.deviceName,
    deviceModel: message.deviceModel,
    deviceId: message.deviceId,
    state: message.state,
    method: message.method,
  });
  
  return data;
}

/**
 * Deserializes a Pair Setup Message
 */
export function deserializePairSetupMessage(data: Uint8Array): PairSetupMessage {
  const decoded = protobuf.decode(PairSetupMessageSchema, data);
  
  return {
    deviceName: decoded.deviceName,
    deviceModel: decoded.deviceModel,
    deviceId: decoded.deviceId,
    state: decoded.state,
    method: decoded.method,
  };
}

/**
 * Serializes a Send Command Message
 */
export function serializeSendCommandMessage(message: SendCommandMessage): Uint8Array {
  const data = protobuf.encode(SendCommandMessageSchema, {
    command: message.command,
    options: JSON.stringify(message.options || {}),
  });
  
  return data;
}

/**
 * Deserializes a Send Command Response Message
 */
export function deserializeSendCommandResponseMessage(data: Uint8Array): SendCommandResponseMessage {
  const decoded = protobuf.decode(SendCommandResponseMessageSchema, data);
  
  return {
    success: decoded.success,
    data: decoded.data ? JSON.parse(decoded.data) : undefined,
    error: decoded.error,
  };
}

/**
 * Serializes a Client Updates Config Message
 */
export function serializeClientUpdatesConfigMessage(message: ClientUpdatesConfigMessage): Uint8Array {
  const data = protobuf.encode(ClientUpdatesConfigMessageSchema, {
    nowPlayingUpdates: message.nowPlayingUpdates,
    playbackStateUpdates: message.playbackStateUpdates,
    appUpdates: message.appUpdates,
  });
  
  return data;
}

/**
 * Deserializes a Device Info Message
 */
export function deserializeDeviceInfoMessage(data: Uint8Array): DeviceInfoMessage {
  const decoded = protobuf.decode(DeviceInfoMessageSchema, data);
  
  return {
    name: decoded.name,
    model: decoded.model,
    deviceId: decoded.deviceId,
    osVersion: decoded.osVersion,
    capabilities: decoded.capabilities ? decoded.capabilities.split(',') : [],
  };
}

/**
 * Deserializes a Now Playing Info Message
 */
export function deserializeNowPlayingInfoMessage(data: Uint8Array): NowPlayingInfoMessage {
  const decoded = protobuf.decode(NowPlayingInfoMessageSchema, data);
  
  return {
    title: decoded.title,
    artist: decoded.artist,
    album: decoded.album,
    genre: decoded.genre,
    position: decoded.position,
    duration: decoded.duration,
    rate: decoded.rate,
    mediaType: decoded.mediaType,
  };
}

/**
 * Type guard to validate playback state strings
 */
function isValidPlaybackState(state: unknown): state is 'playing' | 'paused' | 'stopped' | 'loading' {
  return (
    typeof state === 'string' &&
    ['playing', 'paused', 'stopped', 'loading'].includes(state)
  );
}

/**
 * Deserializes a Playback State Message
 */
export function deserializePlaybackStateMessage(data: Uint8Array): PlaybackStateMessage {
  const decoded = protobuf.decode(PlaybackStateMessageSchema, data);

  if (!isValidPlaybackState(decoded.state)) {
    throw new Error(`Invalid playback state: ${decoded.state}`);
  }

  return {
    state: decoded.state,
    rate: decoded.rate,
    position: decoded.position,
    duration: decoded.duration,
  };
}

/**
 * Type guard to validate application state strings
 */
function isValidApplicationState(state: unknown): state is 'running' | 'notRunning' | 'background' {
  return (
    typeof state === 'string' &&
    ['running', 'notRunning', 'background'].includes(state)
  );
}

/**
 * Deserializes an Application Info Message
 */
export function deserializeApplicationInfoMessage(data: Uint8Array): ApplicationInfoMessage {
  const decoded = protobuf.decode(ApplicationInfoMessageSchema, data);

  if (!isValidApplicationState(decoded.state)) {
    throw new Error(`Invalid application state: ${decoded.state}`);
  }

  return {
    displayName: decoded.displayName,
    bundleIdentifier: decoded.bundleIdentifier,
    version: decoded.version,
    state: decoded.state,
  };
}
