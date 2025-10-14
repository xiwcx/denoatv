/**
 * Remote control command types
 */

export interface CommandResult {
  success: boolean;
  error?: string;
  data?: unknown;
}

export interface VolumeCommand {
  level?: number;
  delta?: number;
}

export interface SkipCommand {
  seconds: number;
}

export interface AppLaunchCommand {
  bundleId: string;
}

export interface RemoteControlOptions {
  /** Timeout for command execution in milliseconds */
  timeout?: number;
  /** Retry attempts on failure */
  retries?: number;
  /** Delay between retries in milliseconds */
  retryDelay?: number;
}
