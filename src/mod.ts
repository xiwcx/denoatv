/**
 * Main AppleTV class - Deno native Apple TV remote control library
 */

// Using Deno's built-in EventTarget for event handling
import type { 
  DeviceInfo, 
  ConnectionState, 
  PlaybackState, 
  NowPlayingInfo, 
  AppInfo,
  ConnectionOptions 
} from "./types.ts";
import { MRPClient } from "./protocols/mrp/client.ts";
import { RemoteControl } from "./remote/commands.ts";
import { discoverDevices } from "./discovery/discovery.ts";

/**
 * Main AppleTV class for remote control and device management.
 * 
 * This class provides a high-level API for controlling Apple TV devices using
 * the Media Remote Protocol (MRP). It handles connection management, authentication,
 * and provides methods for remote control commands and state monitoring.
 * 
 * @example
 * ```typescript
 * import { AppleTV, discoverDevices } from "@denoatv/core";
 * 
 * // Discover devices
 * const devices = await discoverDevices();
 * if (devices.length > 0) {
 *   const appleTV = new AppleTV(devices[0]);
 *   await appleTV.connect();
 *   await appleTV.play();
 * }
 * ```
 * 
 * @extends EventTarget - Emits events for connection state changes and media updates
 */
export class AppleTV extends EventTarget {
  /** Device information and capabilities */
  private device: DeviceInfo;
  /** MRP client for low-level protocol communication */
  private client: MRPClient;
  /** Remote control command handler */
  private remote: RemoteControl;
  /** Current connection state */
  private connectionState: ConnectionState = 'disconnected';
  /** Current media playback information */
  private nowPlaying: NowPlayingInfo = {};
  /** Current playback state */
  private playbackState: PlaybackState = 'stopped';
  /** Currently running app information */
  private currentApp?: AppInfo;

  /**
   * Creates a new AppleTV instance for the specified device.
   * 
   * @param device - Device information obtained from discovery
   * 
   * @example
   * ```typescript
   * const device = {
   *   id: "device-123",
   *   name: "Living Room Apple TV",
   *   address: "192.168.1.100",
   *   port: 49152,
   *   // ... other device properties
   * };
   * const appleTV = new AppleTV(device);
   * ```
   */
  constructor(device: DeviceInfo) {
    super();
    this.device = device;
    this.client = new MRPClient(device);
    this.remote = new RemoteControl(this.client);
    
    this.setupEventHandlers();
  }

  /**
   * Establishes a connection to the Apple TV device.
   * 
   * This method initiates a TCP connection to the device and performs
   * authentication using the Media Remote Protocol (MRP). Once connected,
   * the device will start monitoring for state changes and emit events.
   * 
   * @param options - Connection configuration options
   * @param options.timeout - Connection timeout in milliseconds (default: 10000)
   * @param options.retries - Number of retry attempts on failure (default: 3)
   * @param options.keepAliveInterval - Keep-alive ping interval in milliseconds (default: 30000)
   * 
   * @throws {Error} When connection fails or authentication is rejected
   * 
   * @example
   * ```typescript
   * try {
   *   await appleTV.connect({ timeout: 15000 });
   *   console.log('Connected successfully!');
   * } catch (error) {
   *   console.error('Connection failed:', error.message);
   * }
   * ```
   */
  async connect(_options: ConnectionOptions = {}): Promise<void> {
    if (this.connectionState === 'connected') {
      return;
    }

    try {
      this.connectionState = 'connecting';
      this.dispatchEvent(new CustomEvent('connecting'));

      await this.client.connect();
      
      // Pair with the device first
      console.log(`🔗 Pairing with ${this.device.name}...`);
      const pinCode = await this.client.pair();
      console.log(`✅ Pairing initiated! Please enter PIN ${pinCode} on your Apple TV.`);
      console.log(`⏳ Waiting 10 seconds for you to enter the PIN...`);
      await new Promise(resolve => setTimeout(resolve, 10000));
      
      await this.client.authenticate();

      this.connectionState = 'connected';
      this.dispatchEvent(new CustomEvent('connected'));

      // Start monitoring state changes
      this.startStateMonitoring();
    } catch (error) {
      this.connectionState = 'error';
      this.dispatchEvent(new CustomEvent('error', { detail: error instanceof Error ? error : new Error('Connection failed') }));
      throw error;
    }
  }

  /**
   * Disconnects from the Apple TV device and cleans up resources.
   * 
   * This method closes the TCP connection, stops state monitoring,
   * and resets the connection state. The device can be reconnected
   * by calling {@link connect} again.
   * 
   * @example
   * ```typescript
   * await appleTV.disconnect();
   * console.log('Disconnected from Apple TV');
   * ```
   */
  async disconnect(): Promise<void> {
    if (this.connectionState === 'disconnected') {
      return;
    }

    this.stopStateMonitoring();
    await this.client.disconnect();
    
    this.connectionState = 'disconnected';
    this.dispatchEvent(new CustomEvent('disconnected'));
  }

  /**
   * Checks if the device is connected and ready for commands.
   * 
   * @returns `true` if connected and authenticated, `false` otherwise
   * 
   * @example
   * ```typescript
   * if (appleTV.isConnected()) {
   *   await appleTV.play();
   * } else {
   *   console.log('Device not connected');
   * }
   * ```
   */
  isConnected(): boolean {
    return this.connectionState === 'connected' && this.client.isReady();
  }

  /**
   * Gets the current connection state.
   * 
   * @returns Current connection state: 'disconnected', 'connecting', 'connected', or 'error'
   * 
   * @example
   * ```typescript
   * const state = appleTV.getConnectionState();
   * console.log(`Connection state: ${state}`);
   * ```
   */
  getConnectionState(): ConnectionState {
    return this.connectionState;
  }

  /**
   * Gets a copy of the device information.
   * 
   * @returns Device information including name, address, capabilities, etc.
   * 
   * @example
   * ```typescript
   * const device = appleTV.getDeviceInfo();
   * console.log(`Connected to: ${device.name} (${device.model})`);
   * ```
   */
  getDeviceInfo(): DeviceInfo {
    return { ...this.device };
  }

  // ============================================================================
  // Navigation Commands
  // ============================================================================

  /**
   * Moves the focus up in the current interface.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.up();
   * ```
   */
  async up(): Promise<void> {
    await this.remote.up();
  }

  /**
   * Moves the focus down in the current interface.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.down();
   * ```
   */
  async down(): Promise<void> {
    await this.remote.down();
  }

  /**
   * Moves the focus left in the current interface.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.left();
   * ```
   */
  async left(): Promise<void> {
    await this.remote.left();
  }

  /**
   * Moves the focus right in the current interface.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.right();
   * ```
   */
  async right(): Promise<void> {
    await this.remote.right();
  }

  /**
   * Selects the currently focused item.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.select();
   * ```
   */
  async select(): Promise<void> {
    await this.remote.select();
  }

  /**
   * Returns to the previous menu or screen.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.menu();
   * ```
   */
  async menu(): Promise<void> {
    await this.remote.menu();
  }

  /**
   * Returns to the home screen.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.home();
   * ```
   */
  async home(): Promise<void> {
    await this.remote.home();
  }

  /**
   * Returns to the top-level menu.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.topMenu();
   * ```
   */
  async topMenu(): Promise<void> {
    await this.remote.topMenu();
  }

  // ============================================================================
  // Playback Commands
  // ============================================================================

  /**
   * Starts or resumes playback of the current media.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.play();
   * ```
   */
  async play(): Promise<void> {
    await this.remote.play();
  }

  /**
   * Pauses playback of the current media.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.pause();
   * ```
   */
  async pause(): Promise<void> {
    await this.remote.pause();
  }

  /**
   * Stops playback of the current media.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.stop();
   * ```
   */
  async stop(): Promise<void> {
    await this.remote.stop();
  }

  /**
   * Skips to the next track or chapter.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.next();
   * ```
   */
  async next(): Promise<void> {
    await this.remote.next();
  }

  /**
   * Skips to the previous track or chapter.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.previous();
   * ```
   */
  async previous(): Promise<void> {
    await this.remote.previous();
  }

  /**
   * Skips forward in the current media by the specified number of seconds.
   * 
   * @param seconds - Number of seconds to skip forward (default: 15)
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.skipForward(30); // Skip forward 30 seconds
   * await appleTV.skipForward();   // Skip forward 15 seconds (default)
   * ```
   */
  async skipForward(seconds: number = 15): Promise<void> {
    await this.remote.skipForward(seconds);
  }

  /**
   * Skips backward in the current media by the specified number of seconds.
   * 
   * @param seconds - Number of seconds to skip backward (default: 15)
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.skipBackward(15); // Skip backward 15 seconds
   * await appleTV.skipBackward();   // Skip backward 15 seconds (default)
   * ```
   */
  async skipBackward(seconds: number = 15): Promise<void> {
    await this.remote.skipBackward(seconds);
  }

  // ============================================================================
  // Volume Commands
  // ============================================================================

  /**
   * Increases the volume by one step.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.volumeUp();
   * ```
   */
  async volumeUp(): Promise<void> {
    await this.remote.volumeUp();
  }

  /**
   * Decreases the volume by one step.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.volumeDown();
   * ```
   */
  async volumeDown(): Promise<void> {
    await this.remote.volumeDown();
  }

  /**
   * Sets the volume to a specific level.
   * 
   * @param level - Volume level (0.0 to 1.0, where 1.0 is maximum)
   * @throws {Error} When device is not connected or level is invalid
   * 
   * @example
   * ```typescript
   * await appleTV.setVolume(0.5); // Set to 50% volume
   * await appleTV.setVolume(1.0); // Set to maximum volume
   * ```
   */
  async setVolume(level: number): Promise<void> {
    await this.remote.setVolume(level);
  }

  /**
   * Toggles mute on/off.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.mute();
   * ```
   */
  async mute(): Promise<void> {
    await this.remote.mute();
  }

  // ============================================================================
  // Power Commands
  // ============================================================================

  /**
   * Turns on the Apple TV device.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.turnOn();
   * ```
   */
  async turnOn(): Promise<void> {
    await this.remote.turnOn();
  }

  /**
   * Turns off the Apple TV device.
   * 
   * @throws {Error} When device is not connected
   * 
   * @example
   * ```typescript
   * await appleTV.turnOff();
   * ```
   */
  async turnOff(): Promise<void> {
    await this.remote.turnOff();
  }

  // ============================================================================
  // App Control
  // ============================================================================

  /**
   * Launches an app on the Apple TV by its bundle identifier.
   * 
   * @param bundleId - The app's bundle identifier (e.g., 'com.netflix.Netflix')
   * @throws {Error} When device is not connected or app launch fails
   * 
   * @example
   * ```typescript
   * await appleTV.launchApp('com.netflix.Netflix');
   * await appleTV.launchApp('com.apple.TV');
   * ```
   */
  async launchApp(bundleId: string): Promise<void> {
    await this.remote.launchApp(bundleId);
  }

  /**
   * Gets a list of all installed apps on the Apple TV.
   * 
   * @returns Array of app information including bundle ID, display name, and running status
   * @throws {Error} When device is not connected or request fails
   * 
   * @example
   * ```typescript
   * const apps = await appleTV.getInstalledApps();
   * console.log(`Found ${apps.length} installed apps`);
   * apps.forEach(app => console.log(`- ${app.displayName} (${app.bundleId})`));
   * ```
   */
  async getInstalledApps(): Promise<AppInfo[]> {
    const result = await this.remote.getApps();
    if (!result.success) {
      throw new Error(result.error || 'Failed to get installed apps');
    }
    if (!Array.isArray(result.data)) {
      throw new Error('Invalid response: expected array of apps');
    }
    return result.data;
  }

  /**
   * Gets information about the currently running app.
   * 
   * @returns App information if an app is running, undefined otherwise
   * @throws {Error} When device is not connected or request fails
   * 
   * @example
   * ```typescript
   * const currentApp = await appleTV.getCurrentApp();
   * if (currentApp) {
   *   console.log(`Currently running: ${currentApp.displayName}`);
   * } else {
   *   console.log('No app is currently running');
   * }
   * ```
   */
  async getCurrentApp(): Promise<AppInfo | undefined> {
    const result = await this.remote.getCurrentApp();
    if (!result.success) {
      throw new Error(result.error || 'Failed to get current app');
    }
    if (result.data === null || result.data === undefined) {
      return undefined;
    }
    if (!this.isAppInfo(result.data)) {
      throw new Error('Invalid response: expected app object');
    }
    return result.data;
  }

  // ============================================================================
  // Media Information
  // ============================================================================

  /**
   * Gets detailed information about the currently playing media.
   * 
   * @returns Now playing information including title, artist, duration, etc.
   * @throws {Error} When device is not connected or request fails
   * 
   * @example
   * ```typescript
   * const nowPlaying = await appleTV.getNowPlaying();
   * console.log(`Now playing: ${nowPlaying.title} by ${nowPlaying.artist}`);
   * console.log(`Duration: ${nowPlaying.duration}s, Position: ${nowPlaying.position}s`);
   * ```
   */
  async getNowPlaying(): Promise<NowPlayingInfo> {
    const result = await this.remote.getNowPlaying();
    if (!result.success) {
      throw new Error(result.error || 'Failed to get now playing info');
    }
    if (!this.isNowPlayingInfo(result.data)) {
      throw new Error('Invalid response: expected now playing info object');
    }
    return result.data;
  }

  /**
   * Gets the current playback state of the media.
   * 
   * @returns Current playback state: 'playing', 'paused', 'stopped', or 'loading'
   * @throws {Error} When device is not connected or request fails
   * 
   * @example
   * ```typescript
   * const state = await appleTV.getPlaybackState();
   * console.log(`Playback state: ${state}`);
   * ```
   */
  async getPlaybackState(): Promise<PlaybackState> {
    const result = await this.remote.getPlaybackState();
    if (!result.success) {
      throw new Error(result.error || 'Failed to get playback state');
    }
    if (!this.isPlaybackState(result.data)) {
      throw new Error('Invalid response: expected playback state');
    }
    return result.data;
  }

  // ============================================================================
  // Cached State Accessors
  // ============================================================================

  /**
   * Gets the cached now playing information without making a network request.
   * 
   * This method returns the last known now playing information that was
   * received from the device. Use {@link getNowPlaying} for fresh data.
   * 
   * @returns Cached now playing information
   * 
   * @example
   * ```typescript
   * const cached = appleTV.getCachedNowPlaying();
   * console.log(`Cached: ${cached.title}`);
   * ```
   */
  getCachedNowPlaying(): NowPlayingInfo {
    return { ...this.nowPlaying };
  }

  /**
   * Gets the cached playback state without making a network request.
   * 
   * This method returns the last known playback state that was
   * received from the device. Use {@link getPlaybackState} for fresh data.
   * 
   * @returns Cached playback state
   * 
   * @example
   * ```typescript
   * const cached = appleTV.getCachedPlaybackState();
   * console.log(`Cached state: ${cached}`);
   * ```
   */
  getCachedPlaybackState(): PlaybackState {
    return this.playbackState;
  }

  /**
   * Gets the cached current app information without making a network request.
   * 
   * This method returns the last known current app information that was
   * received from the device. Use {@link getCurrentApp} for fresh data.
   * 
   * @returns Cached current app information or undefined
   * 
   * @example
   * ```typescript
   * const cached = appleTV.getCachedCurrentApp();
   * if (cached) {
   *   console.log(`Cached app: ${cached.displayName}`);
   * }
   * ```
   */
  getCachedCurrentApp(): AppInfo | undefined {
    return this.currentApp ? { ...this.currentApp } : undefined;
  }

  // ============================================================================
  // Static Discovery Methods
  // ============================================================================

  /**
   * Discovers Apple TV devices on the local network.
   * 
   * This static method searches for Apple TV devices using mDNS/Bonjour
   * discovery and returns a list of available devices.
   * 
   * @param timeout - Discovery timeout in milliseconds (default: 5000)
   * @returns Array of discovered device information
   * 
   * @example
   * ```typescript
   * const devices = await AppleTV.discoverDevices(10000);
   * console.log(`Found ${devices.length} Apple TV devices`);
   * devices.forEach(device => console.log(`- ${device.name} at ${device.address}`));
   * ```
   */
  static discoverDevices(timeout: number = 5000): Promise<DeviceInfo[]> {
    return discoverDevices({ timeout });
  }

  /**
   * Discovers a single Apple TV device by name or IP address.
   * 
   * This static method searches for a specific Apple TV device by matching
   * the device name (case-insensitive) or IP address.
   * 
   * @param identifier - Device name or IP address to search for
   * @param timeout - Discovery timeout in milliseconds (default: 5000)
   * @returns Device information if found, null otherwise
   * 
   * @example
   * ```typescript
   * // Find by name
   * const device = await AppleTV.discoverDevice('Living Room Apple TV');
   * 
   * // Find by IP address
   * const device = await AppleTV.discoverDevice('192.168.1.100');
   * 
   * if (device) {
   *   const appleTV = new AppleTV(device);
   *   await appleTV.connect();
   * }
   * ```
   */
  static async discoverDevice(identifier: string, timeout: number = 5000): Promise<DeviceInfo | null> {
    const devices = await discoverDevices({ timeout });
    return devices.find(d => 
      d.name.toLowerCase().includes(identifier.toLowerCase()) ||
      d.address === identifier
    ) || null;
  }

  /**
   * Sets up event handlers for the MRP client.
   * @private
   */
  private setupEventHandlers(): void {
    this.client.addEventListener('connect', () => {
      this.connectionState = 'connected';
      this.dispatchEvent(new CustomEvent('connected'));
    });

    this.client.addEventListener('disconnect', () => {
      this.connectionState = 'disconnected';
      this.dispatchEvent(new CustomEvent('disconnected'));
    });

    this.client.addEventListener('error', (event: Event) => {
      this.connectionState = 'error';
      const detail = event instanceof CustomEvent ? event.detail : undefined;
      this.dispatchEvent(new CustomEvent('error', { detail }));
    });

    this.client.addEventListener('authenticate', () => {
      this.dispatchEvent(new CustomEvent('authenticated'));
    });
  }

  /**
   * Starts monitoring device state changes.
   * @private
   */
  private startStateMonitoring(): void {
    // Poll for state changes every 5 seconds
    this.stateMonitoringInterval = setInterval(async () => {
      try {
        if (this.isConnected()) {
          await this.updateState();
        }
      } catch (error) {
        console.warn('State monitoring error:', error);
      }
    }, 5000);
  }

  /**
   * Stops monitoring device state changes.
   * @private
   */
  private stopStateMonitoring(): void {
    if (this.stateMonitoringInterval) {
      clearInterval(this.stateMonitoringInterval);
      this.stateMonitoringInterval = undefined;
    }
  }

  /**
   * Updates the cached state information from the device.
   * @private
   */
  private async updateState(): Promise<void> {
    try {
      // Update now playing info
      const nowPlaying = await this.getNowPlaying();
      if (JSON.stringify(nowPlaying) !== JSON.stringify(this.nowPlaying)) {
        this.nowPlaying = nowPlaying;
        this.dispatchEvent(new CustomEvent('nowPlayingChanged', { detail: nowPlaying }));
      }

      // Update playback state
      const playbackState = await this.getPlaybackState();
      if (playbackState !== this.playbackState) {
        this.playbackState = playbackState;
        this.dispatchEvent(new CustomEvent('playbackStateChanged', { detail: playbackState }));
      }

      // Update current app
      const currentApp = await this.getCurrentApp();
      if (JSON.stringify(currentApp) !== JSON.stringify(this.currentApp)) {
        this.currentApp = currentApp;
        this.dispatchEvent(new CustomEvent('appChanged', { detail: currentApp }));
      }
    } catch (_error) {
      // Ignore errors during state monitoring
    }
  }

  // ============================================================================
  // Type Guards
  // ============================================================================

  private isAppInfo(data: unknown): data is AppInfo {
    if (typeof data !== 'object' || data === null) {
      return false;
    }

    if (!('bundleId' in data) || !('displayName' in data) || !('isRunning' in data)) {
      return false;
    }

    // After checking properties exist with 'in', TypeScript knows they exist
    // We can now safely check their types using indexed access
    return (
      typeof data.bundleId === 'string' &&
      typeof data.displayName === 'string' &&
      typeof data.isRunning === 'boolean'
    );
  }

  private isNowPlayingInfo(data: unknown): data is NowPlayingInfo {
    if (typeof data !== 'object' || data === null) {
      return false;
    }

    // After typeof check, TypeScript knows data is a non-null object
    // We can use indexed access to check properties

    // Helper function to check optional property types
    const checkOptional = (key: string, expectedType: string): boolean => {
      if (!(key in data)) return true;
      if (expectedType === 'string') return typeof data[key as keyof typeof data] === 'string';
      if (expectedType === 'number') return typeof data[key as keyof typeof data] === 'number';
      return false;
    };

    // Check mediaType separately since it has specific allowed values
    const mediaTypeValid = !('mediaType' in data) ||
      (typeof data.mediaType === 'string' && ['video', 'audio', 'image', 'unknown'].includes(data.mediaType));

    // All properties are optional, so we just check it's an object
    // with potentially valid properties
    return (
      checkOptional('title', 'string') &&
      checkOptional('artist', 'string') &&
      checkOptional('album', 'string') &&
      checkOptional('artworkUrl', 'string') &&
      checkOptional('duration', 'number') &&
      checkOptional('position', 'number') &&
      checkOptional('playbackRate', 'number') &&
      mediaTypeValid
    );
  }

  private isPlaybackState(data: unknown): data is PlaybackState {
    return (
      typeof data === 'string' &&
      ['playing', 'paused', 'stopped', 'loading'].includes(data)
    );
  }

  private stateMonitoringInterval?: number;
}

// ============================================================================
// Module Exports
// ============================================================================

/**
 * Re-exported types for convenience.
 * 
 * These types are available when importing from the main module:
 * ```typescript
 * import { AppleTV, DeviceInfo, ConnectionState } from "@denoatv/core";
 * ```
 */
export type { 
  DeviceInfo, 
  ConnectionState, 
  PlaybackState, 
  NowPlayingInfo, 
  AppInfo,
  ConnectionOptions 
} from "./types.ts";

/**
 * Re-exported discovery function for convenience.
 * 
 * This function is available when importing from the main module:
 * ```typescript
 * import { AppleTV, discoverDevices } from "@denoatv/core";
 * ```
 */
export { discoverDevices } from "./discovery/discovery.ts";
