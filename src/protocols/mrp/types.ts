/**
 * MRP (Media Remote Protocol) specific types
 */

/**
 * MRP Protocol Message Types
 * 
 * Based on Apple's Media Remote Protocol implementation.
 * These correspond to the message types used in the actual MRP protocol.
 */
export enum MRPMessageType {
  // Protocol wrapper message
  PROTOCOL_MESSAGE = 0,
  
  // Pairing messages
  PAIR_SETUP_MESSAGE = 1,
  PAIR_VERIFY_MESSAGE = 2,
  PAIR_ADD_MESSAGE = 3,
  PAIR_REMOVE_MESSAGE = 4,
  PAIR_LIST_MESSAGE = 5,
  
  // Authentication messages
  AUTHENTICATE_MESSAGE = 6,
  AUTHENTICATE_RESPONSE_MESSAGE = 7,
  
  // Command messages
  SEND_COMMAND_MESSAGE = 8,
  SEND_COMMAND_RESPONSE_MESSAGE = 9,
  
  // State messages
  CLIENT_UPDATES_CONFIG_MESSAGE = 10,
  CLIENT_UPDATES_CONFIG_RESPONSE_MESSAGE = 11,
  GET_DEVICE_INFO_MESSAGE = 12,
  DEVICE_INFO_MESSAGE = 13,
  
  // Media control messages
  SEND_HID_EVENT_MESSAGE = 14,
  SEND_HID_EVENT_RESPONSE_MESSAGE = 15,
  SEND_DPAD_EVENT_MESSAGE = 16,
  SEND_DPAD_EVENT_RESPONSE_MESSAGE = 17,
  
  // Volume control messages
  SET_VOLUME_MESSAGE = 18,
  SET_VOLUME_RESPONSE_MESSAGE = 19,
  
  // App control messages
  LAUNCH_APPLICATION_MESSAGE = 20,
  LAUNCH_APPLICATION_RESPONSE_MESSAGE = 21,
  GET_APPLICATION_INFO_MESSAGE = 22,
  APPLICATION_INFO_MESSAGE = 23,
  
  // Media info messages
  GET_NOW_PLAYING_INFO_MESSAGE = 24,
  NOW_PLAYING_INFO_MESSAGE = 25,
  GET_PLAYBACK_STATE_MESSAGE = 26,
  PLAYBACK_STATE_MESSAGE = 27,
  
  // Keep-alive messages
  PING_MESSAGE = 28,
  PONG_MESSAGE = 29,
}

export enum MRPCommandType {
  // Navigation
  UP = 1,
  DOWN = 2,
  LEFT = 3,
  RIGHT = 4,
  SELECT = 5,
  MENU = 6,
  HOME = 7,
  TOP_MENU = 8,
  
  // Playback
  PLAY = 9,
  PAUSE = 10,
  STOP = 11,
  NEXT = 12,
  PREVIOUS = 13,
  SKIP_FORWARD = 14,
  SKIP_BACKWARD = 15,
  
  // Volume
  VOLUME_UP = 16,
  VOLUME_DOWN = 17,
  SET_VOLUME = 18,
  MUTE = 19,
  
  // Power
  TURN_ON = 20,
  TURN_OFF = 21,
  
  // App control
  LAUNCH_APP = 22,
  GET_APPS = 23,
  GET_CURRENT_APP = 24,
  
  // Media info
  GET_NOW_PLAYING = 25,
  GET_PLAYBACK_STATE = 26,
}

/**
 * Protocol Message wrapper - the top-level message that contains all MRP messages
 * This is the actual message format sent over the wire
 */
export interface ProtocolMessage {
  /** Length of the message (4-byte big-endian) */
  length: number;
  /** The actual MRP message payload */
  message: MRPMessage;
}

/**
 * Base MRP message interface
 * All MRP messages extend this interface
 */
export interface MRPMessage {
  /** Message type identifier */
  type: MRPMessageType;
  /** Unique message ID for request/response matching */
  id: number;
  /** Message payload data */
  data?: Uint8Array;
  /** Timestamp when message was created */
  timestamp: number;
}

export interface MRPCommand {
  type: MRPCommandType;
  parameters?: Record<string, unknown>;
}

export interface MRPResponse {
  success: boolean;
  data?: unknown;
  error?: string;
}

/**
 * Pairing Setup Message - initiates the pairing process
 */
export interface PairSetupMessage {
  /** Device name for pairing */
  deviceName: string;
  /** Device model */
  deviceModel: string;
  /** Device identifier */
  deviceId: string;
  /** Pairing state */
  state: number;
  /** Pairing method */
  method: number;
}

/**
 * Pair Verify Message - verifies pairing with PIN
 */
export interface PairVerifyMessage {
  /** Pairing state */
  state: number;
  /** Verification data */
  data: Uint8Array;
}

/**
 * Pair Add Message - adds a new paired device
 */
export interface PairAddMessage {
  /** Device name */
  deviceName: string;
  /** Device model */
  deviceModel: string;
  /** Device identifier */
  deviceId: string;
  /** Pairing data */
  data: Uint8Array;
}

/**
 * Send Command Message - sends a remote control command
 */
export interface SendCommandMessage {
  /** Command type */
  command: MRPCommandType;
  /** Command options */
  options: Record<string, unknown>;
}

/**
 * Send Command Response Message - response to a command
 */
export interface SendCommandResponseMessage {
  /** Whether command was successful */
  success: boolean;
  /** Response data */
  data?: unknown;
  /** Error message if failed */
  error?: string;
}

/**
 * Client Updates Config Message - configures state updates
 */
export interface ClientUpdatesConfigMessage {
  /** Whether to receive now playing updates */
  nowPlayingUpdates: boolean;
  /** Whether to receive playback state updates */
  playbackStateUpdates: boolean;
  /** Whether to receive app updates */
  appUpdates: boolean;
}

/**
 * Device Info Message - contains device information
 */
export interface DeviceInfoMessage {
  /** Device name */
  name: string;
  /** Device model */
  model: string;
  /** Device identifier */
  deviceId: string;
  /** OS version */
  osVersion: string;
  /** Device capabilities */
  capabilities: string[];
}

/**
 * Now Playing Info Message - contains current media information
 */
export interface NowPlayingInfoMessage {
  /** Media title */
  title?: string;
  /** Media artist */
  artist?: string;
  /** Media album */
  album?: string;
  /** Media genre */
  genre?: string;
  /** Playback position */
  position?: number;
  /** Media duration */
  duration?: number;
  /** Playback rate */
  rate?: number;
  /** Media type */
  mediaType?: string;
}

/**
 * Playback State Message - contains current playback state
 */
export interface PlaybackStateMessage {
  /** Current state */
  state: 'playing' | 'paused' | 'stopped' | 'loading';
  /** Playback rate */
  rate: number;
  /** Current position */
  position: number;
  /** Media duration */
  duration: number;
}

/**
 * Application Info Message - contains app information
 */
export interface ApplicationInfoMessage {
  /** App display name */
  displayName: string;
  /** App bundle identifier */
  bundleIdentifier: string;
  /** App version */
  version: string;
  /** App state */
  state: 'running' | 'notRunning' | 'background';
}

/**
 * HID Event Message - sends HID input events
 */
export interface HIDEventMessage {
  /** HID event type */
  type: number;
  /** HID event data */
  data: Uint8Array;
}

/**
 * D-Pad Event Message - sends directional pad events
 */
export interface DPadEventMessage {
  /** D-Pad direction */
  direction: 'up' | 'down' | 'left' | 'right' | 'select';
  /** Button state */
  state: 'pressed' | 'released';
}

/**
 * Volume Message - controls volume
 */
export interface VolumeMessage {
  /** Volume level (0.0 to 1.0) */
  volume: number;
  /** Whether to show volume UI */
  showUI: boolean;
}

/**
 * Launch Application Message - launches an app
 */
export interface LaunchApplicationMessage {
  /** App bundle identifier */
  bundleIdentifier: string;
  /** Launch options */
  options?: Record<string, unknown>;
}

export interface MRPAuthentication {
  /** Device identifier */
  deviceId: string;
  /** Authentication token */
  token: string;
  /** Session identifier */
  sessionId: string;
  /** Timestamp when credentials were created */
  timestamp: number;
}

export interface MRPConnectionOptions {
  /** Connection timeout in milliseconds */
  timeout?: number;
  /** Keep-alive interval in milliseconds */
  keepAliveInterval?: number;
  /** Maximum retry attempts */
  maxRetries?: number;
  /** Retry delay in milliseconds */
  retryDelay?: number;
}

/**
 * MRP Connection State
 */
export enum MRPConnectionState {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  PAIRING = 'pairing',
  AUTHENTICATING = 'authenticating',
  AUTHENTICATED = 'authenticated',
  ERROR = 'error',
}

/**
 * MRP Pairing State
 */
export enum MRPPairingState {
  NOT_PAIRED = 'not_paired',
  PAIRING_INITIATED = 'pairing_initiated',
  PAIRING_VERIFYING = 'pairing_verifying',
  PAIRED = 'paired',
  PAIRING_FAILED = 'pairing_failed',
}

export interface MRPState {
  /** Current connection state */
  connectionState: MRPConnectionState;
  /** Current pairing state */
  pairingState: MRPPairingState;
  /** Whether authenticated */
  authenticated: boolean;
  /** Last ping timestamp */
  lastPing?: number;
  /** Last pong timestamp */
  lastPong?: number;
  /** Connection error if any */
  error?: Error;
  /** Device information */
  deviceInfo?: DeviceInfoMessage;
  /** Current now playing info */
  nowPlaying?: NowPlayingInfoMessage;
  /** Current playback state */
  playbackState?: PlaybackStateMessage;
  /** Current application info */
  currentApp?: ApplicationInfoMessage;
}

export interface MRPEventHandlers {
  onConnect?: () => void;
  onDisconnect?: () => void;
  onPairingStarted?: () => void;
  onPairingCompleted?: () => void;
  onPairingFailed?: (error: Error) => void;
  onAuthenticate?: () => void;
  onError?: (error: Error) => void;
  onStateChange?: (state: MRPState) => void;
  onNowPlayingChanged?: (info: NowPlayingInfoMessage) => void;
  onPlaybackStateChanged?: (state: PlaybackStateMessage) => void;
  onAppChanged?: (app: ApplicationInfoMessage) => void;
}

/**
 * Cross-runtime TCP connection type
 */
export interface CrossRuntimeConnection {
  read?(buffer: Uint8Array): Promise<number | null>;
  write(data: Uint8Array): Promise<number> | boolean;
  close(): void;
  on?(event: string, listener: (...args: unknown[]) => void): void;
}
