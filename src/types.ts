/**
 * Core types for the denoatv library.
 * 
 * This module defines all the TypeScript interfaces and types used throughout
 * the denoatv library for device information, connection states, media playback,
 * and remote control operations.
 * 
 * @module Types
 */

/**
 * Information about a discovered Apple TV device.
 * 
 * This interface contains all the necessary information to connect to and
 * control an Apple TV device, including network details, capabilities,
 * and device identification.
 * 
 * @example
 * ```typescript
 * const device: DeviceInfo = {
 *   id: "device-123",
 *   name: "Living Room Apple TV",
 *   address: "192.168.1.100",
 *   port: 49152,
 *   model: "Apple TV 4K (3rd generation)",
 *   osVersion: "17.0",
 *   mrpPort: 49152,
 *   capabilities: {
 *     mrp: true,
 *     airplay: true,
 *     airplay2: true,
 *     video: true,
 *     audio: true
 *   }
 * };
 * ```
 */
export interface DeviceInfo {
  /** Unique device identifier */
  readonly id: string;
  /** Device name as shown in Apple TV settings */
  readonly name: string;
  /** IP address of the device */
  readonly address: string;
  /** Port for MRP connection */
  readonly port: number;
  /** Hardware model (e.g., "Apple TV 4K (3rd generation)") */
  model: string;
  /** Operating system version */
  osVersion: string;
  /** MRP port (usually same as port) */
  mrpPort: number;
  /** Device capabilities */
  readonly capabilities: DeviceCapabilities;
}

/**
 * Device capabilities and supported features.
 * 
 * This interface describes what features and protocols the Apple TV device
 * supports, which can be used to determine available functionality.
 */
export interface DeviceCapabilities {
  /** Supports Media Remote Protocol */
  readonly mrp: boolean;
  /** Supports AirPlay */
  readonly airplay: boolean;
  /** Supports AirPlay 2 */
  readonly airplay2: boolean;
  /** Supports video streaming */
  readonly video: boolean;
  /** Supports audio streaming */
  readonly audio: boolean;
}

/**
 * Connection state of the Apple TV device.
 * 
 * Represents the current state of the connection to the Apple TV device.
 * Used for monitoring connection status and handling state changes.
 */
export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';

/**
 * Media playback state.
 * 
 * Represents the current state of media playback on the Apple TV device.
 * Used for monitoring what's currently playing and controlling playback.
 */
export type PlaybackState = 'playing' | 'paused' | 'stopped' | 'loading';

export interface NowPlayingInfo {
  /** Title of the current media */
  title?: string;
  /** Artist name */
  artist?: string;
  /** Album name */
  album?: string;
  /** Artwork URL */
  artworkUrl?: string;
  /** Duration in seconds */
  duration?: number;
  /** Current position in seconds */
  position?: number;
  /** Playback rate (1.0 = normal, 2.0 = 2x speed, etc.) */
  playbackRate?: number;
  /** Media type */
  mediaType?: 'video' | 'audio' | 'image' | 'unknown';
}

export interface AppInfo {
  /** Bundle identifier */
  bundleId: string;
  /** Display name */
  displayName: string;
  /** Whether the app is currently running */
  isRunning: boolean;
  /** App icon URL (if available) */
  iconUrl?: string;
}

export enum RemoteCommand {
  // Navigation
  UP = 'up',
  DOWN = 'down',
  LEFT = 'left',
  RIGHT = 'right',
  SELECT = 'select',
  MENU = 'menu',
  HOME = 'home',
  TOP_MENU = 'topMenu',
  
  // Playback
  PLAY = 'play',
  PAUSE = 'pause',
  STOP = 'stop',
  NEXT = 'next',
  PREVIOUS = 'previous',
  SKIP_FORWARD = 'skipForward',
  SKIP_BACKWARD = 'skipBackward',
  
  // Volume
  VOLUME_UP = 'volumeUp',
  VOLUME_DOWN = 'volumeDown',
  MUTE = 'mute',
  
  // Power
  TURN_ON = 'turnOn',
  TURN_OFF = 'turnOff',
}

export interface CommandResult {
  success: boolean;
  error?: string;
  data?: unknown;
}

export interface DiscoveryOptions {
  /** Timeout in milliseconds */
  timeout?: number;
  /** Filter by device name pattern */
  namePattern?: RegExp;
  /** Filter by model pattern */
  modelPattern?: RegExp;
}

export interface ConnectionOptions {
  /** Connection timeout in milliseconds */
  readonly timeout?: number;
  /** Retry attempts on connection failure */
  readonly retries?: number;
  /** Keep-alive interval in milliseconds */
  readonly keepAliveInterval?: number;
}

export interface AppleTVEvents {
  'connected': () => void;
  'disconnected': () => void;
  'error': (error: Error) => void;
  'nowPlayingChanged': (info: NowPlayingInfo) => void;
  'playbackStateChanged': (state: PlaybackState) => void;
  'appChanged': (app: AppInfo) => void;
}
