/**
 * Discovery-related types
 */

export interface ServiceInfo {
  /** Service name */
  name: string;
  /** Service type */
  type: string;
  /** Hostname */
  hostname: string;
  /** IP address */
  address: string;
  /** Port number */
  port: number;
  /** TXT record data */
  txt: Record<string, string>;
}

export interface DiscoveryResult {
  /** List of discovered devices */
  devices: ServiceInfo[];
  /** Whether discovery is still running */
  isRunning: boolean;
  /** Error if discovery failed */
  error?: Error;
}

export interface DiscoveryCallbacks {
  /** Called when a new device is discovered */
  onDeviceFound?: (device: import("../types.ts").DeviceInfo) => void;
  /** Called when discovery completes */
  onComplete?: (devices: import("../types.ts").DeviceInfo[]) => void;
  /** Called when an error occurs */
  onError?: (error: Error) => void;
}
